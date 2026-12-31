import {
  env,
  AutoImageProcessor,
  AutoModelForImageClassification,
  AutoModelForObjectDetection,
  CLIPVisionModelWithProjection,
  RawImage,
} from '@huggingface/transformers';
import { getSpecies } from './species.js';
import bioclipSpecies from './data/bioclipSpecies.json';

env.allowLocalModels = false;
env.useBrowserCache = true;
if (typeof navigator !== 'undefined') {
  // Le wasm multi-thread a besoin de SharedArrayBuffer, donc d'une page isolée
  // (crossOriginIsolated). Sans isolation, on reste sur un seul thread : plus lent,
  // mais l'analyse fonctionne quand même.
  const isolated = globalThis.crossOriginIsolated === true;
  env.backends.onnx.wasm.numThreads =
    isolated && navigator.hardwareConcurrency > 1
      ? Math.min(4, navigator.hardwareConcurrency)
      : 1;
}
// Le moteur wasm d'ONNX Runtime pèse 26 Mo, au-dessus de la limite de 25 Mo par
// fichier des hébergeurs statiques : on le charge depuis jsDelivr (version figée,
// cache d'un an). Le reste des modèles reste chargé par le navigateur.
const ORT_VERSION = '1.31.0-dev.20260914-8d85527a0';
const ORT_CDN = `https://cdn.jsdelivr.net/npm/onnxruntime-web@${ORT_VERSION}/dist/`;
env.backends.onnx.wasm.wasmPaths = {
  wasm: `${ORT_CDN}ort-wasm-simd-threaded.asyncify.wasm`,
  mjs: `${ORT_CDN}ort-wasm-simd-threaded.asyncify.mjs`,
};

const DETECTOR_MODEL = 'Xenova/yolos-tiny';
const CLASSIFIER_MODEL = 'chriamue/bird-species-classifier';
const BIOCLIP_VISION_MODEL = 'TomHarteveld/bioclip-vision-onnx';
const BIOCLIP_EMBEDDINGS_URL = `${import.meta.env.BASE_URL}models/bioclip-species.bin`;
const BIOCLIP_DIM = 512;
// Échelle officielle de BioCLIP (logit_scale.exp() = 100) pour transformer
// la similarité cosinus en probabilités.
const BIOCLIP_LOGIT_SCALE = 100;
// BioCLIP est le modèle généraliste (995 espèces) : il pèse plus lourd dans le vote.
// Le petit classifieur (525 espèces) sert de renfort quand il est très sûr.
const BIOCLIP_WEIGHT = 0.7;
const SMALL_WEIGHT = 0.3;

// Taille approximative des fichiers téléchargés : détecteur ~10 Mo, classifieur ~34 Mo,
// encodeur d'image BioCLIP ~89 Mo, empreintes des espèces ~2 Mo.
const EXPECTED_MODEL_BYTES = 136_000_000;

const MAX_DIMENSION = 1280;
const MAX_BIRDS = 3;
const DETECTION_THRESHOLD = 0.3;
const BIOCLIP_TOP_CANDIDATES = 20;
const BIOCLIP_PROMPT_PREFIX = 'a photo of a ';

const normalizeLabel = (value) => String(value ?? '').replace(/\s+/g, ' ').trim().toUpperCase();

// Table de correspondance : libellé du petit classifieur -> espèce de la liste unifiée.
const labelToSpeciesIndex = new Map();
bioclipSpecies.forEach((species, index) => {
  for (const label of species.labels || []) {
    labelToSpeciesIndex.set(normalizeLabel(label), index);
  }
});

// transformers.js `pipeline()` checks `tokenizer_config.json` for every
// multimodal task, even for image-only models. The detector and the small
// classifier have no tokenizer, so that check sent two useless 404 requests on
// load. Load the models and their image processors directly instead (ticket #6).
async function loadDetector(modelId, options) {
  const [processor, model] = await Promise.all([
    AutoImageProcessor.from_pretrained(modelId, options),
    AutoModelForObjectDetection.from_pretrained(modelId, options),
  ]);

  const detector = async (input, { threshold = 0.5, percentage = false } = {}) => {
    const image = await RawImage.read(input);
    const { pixel_values, pixel_mask } = await processor([image]);
    const output = await model({ pixel_values, pixel_mask });
    const imageSizes = percentage ? null : [[image.height, image.width]];
    const [processed] = processor.post_process_object_detection(output, threshold, imageSizes);
    const { id2label } = model.config;

    return processed.boxes.map((box, index) => {
      const values = percentage ? box : box.map((value) => value | 0);
      const [xmin, ymin, xmax, ymax] = values;
      return {
        score: processed.scores[index],
        label: id2label[processed.classes[index]],
        box: { xmin, ymin, xmax, ymax },
      };
    });
  };
  detector.processor = { image_processor: processor };
  return detector;
}

async function loadClassifier(modelId, options) {
  const [processor, model] = await Promise.all([
    AutoImageProcessor.from_pretrained(modelId, options),
    AutoModelForImageClassification.from_pretrained(modelId, options),
  ]);

  return async (input, { top_k = 5 } = {}) => {
    const image = await RawImage.read(input);
    const { pixel_values } = await processor([image]);
    const output = await model({ pixel_values });
    const batch = output.logits[0] ?? output.logits;
    const data = batch.data;

    let max = -Infinity;
    for (let i = 0; i < data.length; i += 1) {
      if (data[i] > max) max = data[i];
    }
    let sum = 0;
    const probs = new Float32Array(data.length);
    for (let i = 0; i < data.length; i += 1) {
      probs[i] = Math.exp(data[i] - max);
      sum += probs[i];
    }

    const { id2label } = model.config;
    return Array.from(probs.keys())
      .sort((a, b) => probs[b] - probs[a])
      .slice(0, top_k)
      .map((index) => ({
        label: id2label ? (id2label[index] ?? `LABEL_${index}`) : `LABEL_${index}`,
        score: probs[index] / sum,
      }));
  };
}

let modelsPromise = null;
let modelsLoaded = false;
let progressSink = null;
let downloadStarted = false;
let downloadProgress = 0;
const downloadedFiles = new Map();
const progressListeners = new Set();

// État des 3 « briques » d'IA de Piou : sert à l'indicateur de qualité du site.
// Une brique échoue sans empêcher les autres de fonctionner.
const componentStatus = { detector: 'idle', classifier: 'idle', bioclip: 'idle' };
const statusListeners = new Set();

function setComponentStatus(name, status) {
  if (componentStatus[name] === status) return;
  componentStatus[name] = status;
  for (const listener of statusListeners) listener({ ...componentStatus });
}

export function subscribeModelStatus(listener) {
  statusListeners.add(listener);
  listener({ ...componentStatus });
  return () => statusListeners.delete(listener);
}

// Download progress is shared by all callers so the home page can show it
// before any analysis starts.
export function subscribeModelProgress(listener) {
  progressListeners.add(listener);
  listener({ started: downloadStarted, progress: downloadProgress });
  return () => progressListeners.delete(listener);
}

// Tells whether the three main model files already exist in the browser cache,
// so returning visitors do not see the first-use download notice.
export async function hasCachedModels() {
  if (typeof caches === 'undefined') return false;
  try {
    const cacheName = env.cacheKey || 'transformers-cache';
    if (!(await caches.has(cacheName))) return false;
    const cache = await caches.open(cacheName);
    const modelUrls = [
      `https://huggingface.co/${DETECTOR_MODEL}/resolve/main/onnx/model_quantized.onnx`,
      `https://huggingface.co/${CLASSIFIER_MODEL}/resolve/main/onnx/model.onnx`,
      `https://huggingface.co/${BIOCLIP_VISION_MODEL}/resolve/main/onnx/vision_model_quantized.onnx`,
    ];
    const matches = await Promise.all(modelUrls.map((url) => cache.match(url)));
    return matches.every(Boolean);
  } catch {
    return false;
  }
}

function trackComponent(name, promise) {
  setComponentStatus(name, 'loading');
  return promise.then(
    (value) => {
      setComponentStatus(name, 'ready');
      return value;
    },
    (error) => {
      setComponentStatus(name, 'failed');
      // On continue avec les autres briques : l'analyse se rabat sur celles qui sont prêtes.
      console.warn(`Model "${name}" unavailable`, error);
      return null;
    }
  );
}

function reportProgress() {
  let loaded = 0;
  for (const entry of downloadedFiles.values()) loaded += entry.loaded;

  if (loaded > 0) downloadStarted = true;
  downloadProgress = Math.min(0.99, loaded / EXPECTED_MODEL_BYTES);
  for (const listener of progressListeners) {
    listener({ started: downloadStarted, progress: downloadProgress });
  }

  if (!progressSink) return;
  progressSink({ phase: 'loading', progress: downloadProgress });
}

function reportFile(file, loaded, total) {
  downloadedFiles.set(file, { loaded, total });
  reportProgress();
}

function handleModelProgress(stage, event) {
  const file = `${stage}/${event.file || event.name || 'model'}`;

  if (event.status === 'progress' && event.total) {
    downloadedFiles.set(file, { loaded: event.loaded || 0, total: event.total });
  } else if (event.status === 'done') {
    const current = downloadedFiles.get(file);
    if (current && current.total) {
      downloadedFiles.set(file, { loaded: current.total, total: current.total });
    }
  }

  reportProgress();
}

async function fetchEmbeddings() {
  const response = await fetch(BIOCLIP_EMBEDDINGS_URL);
  if (!response.ok) throw new Error(`BIOCLIP_NOT_FOUND (${response.status})`);

  const total = Number(response.headers.get('content-length')) || bioclipSpecies.length * BIOCLIP_DIM * 4;
  const file = 'bioclip/species.bin';
  const reader = response.body?.getReader();
  if (!reader) {
    const buffer = await response.arrayBuffer();
    reportFile(file, buffer.byteLength, buffer.byteLength);
    return new Float32Array(buffer);
  }

  const chunks = [];
  let loaded = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    reportFile(file, Math.min(loaded, total), total);
  }

  const buffer = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    buffer.set(chunk, offset);
    offset += chunk.byteLength;
  }
  reportFile(file, total, total);

  if (buffer.byteLength !== bioclipSpecies.length * BIOCLIP_DIM * 4) {
    throw new Error('BIOCLIP_INVALID');
  }
  return new Float32Array(buffer.buffer);
}

export function loadModels(onProgress) {
  progressSink = onProgress || null;

  if (!modelsPromise) {
    downloadedFiles.clear();
    modelsPromise = Promise.all([
      trackComponent(
        'detector',
        loadDetector(DETECTOR_MODEL, {
          dtype: 'q8',
          device: 'wasm',
          progress_callback: (event) => handleModelProgress('detector', event),
        })
      ),
      trackComponent(
        'classifier',
        loadClassifier(CLASSIFIER_MODEL, {
          dtype: 'fp32',
          device: 'wasm',
          progress_callback: (event) => handleModelProgress('classifier', event),
        })
      ),
      // BioCLIP a besoin de son encodeur d'image ET de la fiche des espèces.
      trackComponent(
        'bioclip',
        Promise.all([
          AutoImageProcessor.from_pretrained(BIOCLIP_VISION_MODEL),
          CLIPVisionModelWithProjection.from_pretrained(BIOCLIP_VISION_MODEL, {
            dtype: 'q8',
            device: 'wasm',
            progress_callback: (event) => handleModelProgress('bioclip', event),
          }),
          fetchEmbeddings(),
        ])
      ),
    ])
      .then(([detector, classifier, bioclipParts]) => {
        const [bioclipProcessor, bioclipModel, bioclipEmbeddings] = bioclipParts || [];

        if (!detector && !classifier && !bioclipParts) {
          throw new Error('MODELS_UNAVAILABLE');
        }

        // YOLOS est beaucoup plus rapide avec une entrée réduite (384 px au lieu de 512 px),
        // et garde une très bonne détection des oiseaux.
        const imageProcessor = detector?.processor?.image_processor;
        if (imageProcessor) {
          imageProcessor.size = { shortest_edge: 384, longest_edge: 576 };
        }

        modelsLoaded = true;
        return {
          detector,
          classifier,
          bioclipProcessor: bioclipParts ? bioclipProcessor : null,
          bioclipModel: bioclipParts ? bioclipModel : null,
          bioclipEmbeddings: bioclipParts ? bioclipEmbeddings : null,
        };
      })
      .catch((error) => {
        modelsPromise = null;
        modelsLoaded = false;
        throw error;
      });
  }

  return modelsPromise;
}

// Démarre le téléchargement des modèles dès l'ouverture du site, sans bloquer l'utilisateur.
export function preloadModels() {
  return loadModels().catch(() => {});
}

async function prepareImage(file) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    throw new Error('IMAGE_READ');
  }

  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const width = Math.max(1, Math.round(bitmap.width * scale));
  const height = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    bitmap.close?.();
    throw new Error('IMAGE_READ');
  }

  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close?.();

  const blob = await new Promise((resolve, reject) => {
    canvas.toBlob(
      (result) => (result ? resolve(result) : reject(new Error('IMAGE_READ'))),
      'image/jpeg',
      0.92
    );
  });

  return { canvas, width, height, url: URL.createObjectURL(blob) };
}

const clamp01 = (value) => Math.min(1, Math.max(0, value));

// Selon la version de la librairie, le détecteur renvoie des coordonnées
// normalisées (0 à 1) ou des pourcentages (0 à 100).
function toBox(rawBox) {
  const maxCoordinate = Math.max(rawBox.xmin, rawBox.ymin, rawBox.xmax, rawBox.ymax);
  const divisor = maxCoordinate > 1.5 ? 100 : 1;
  return {
    xmin: clamp01(rawBox.xmin / divisor),
    ymin: clamp01(rawBox.ymin / divisor),
    xmax: clamp01(rawBox.xmax / divisor),
    ymax: clamp01(rawBox.ymax / divisor),
  };
}

const boxArea = (box) =>
  Math.max(0, box.xmax - box.xmin) * Math.max(0, box.ymax - box.ymin);

function intersectionArea(a, b) {
  const width = Math.min(a.xmax, b.xmax) - Math.max(a.xmin, b.xmin);
  const height = Math.min(a.ymax, b.ymax) - Math.max(a.ymin, b.ymin);
  if (width <= 0 || height <= 0) return 0;
  return width * height;
}

function iou(a, b) {
  const inter = intersectionArea(a, b);
  const union = boxArea(a) + boxArea(b) - inter;
  return union > 0 ? inter / union : 0;
}

// Part de la plus petite boîte recouverte par l'autre (utile quand deux boîtes
// presque identiques ont une taille très différente).
function overlapOfSmaller(a, b) {
  const inter = intersectionArea(a, b);
  const smallest = Math.min(boxArea(a), boxArea(b));
  return smallest > 0 ? inter / smallest : 0;
}

function selectBirds(detections) {
  const candidates = (detections || [])
    .filter(
      (item) =>
        String(item.label).toLowerCase() === 'bird' &&
        item.box &&
        item.score >= DETECTION_THRESHOLD
    )
    .map((item) => ({ score: item.score, box: toBox(item.box) }))
    .filter(
      (item) =>
        item.box.xmax - item.box.xmin > 0.01 &&
        item.box.ymax - item.box.ymin > 0.01
    )
    .sort((a, b) => b.score - a.score);

  const kept = [];
  for (const candidate of candidates) {
    const duplicate = kept.some(
      (existing) =>
        iou(existing.box, candidate.box) > 0.4 ||
        overlapOfSmaller(existing.box, candidate.box) > 0.78
    );
    if (!duplicate) kept.push(candidate);
    if (kept.length >= MAX_BIRDS) break;
  }

  // Numérotation de gauche à droite.
  kept.sort((a, b) => a.box.xmin - b.box.xmin || a.box.ymin - b.box.ymin);
  return kept;
}

function cropForClassification(canvas, box) {
  const W = canvas.width;
  const H = canvas.height;

  const boxWidth = (box.xmax - box.xmin) * W;
  const boxHeight = (box.ymax - box.ymin) * H;
  const centerX = ((box.xmin + box.xmax) / 2) * W;
  const centerY = ((box.ymin + box.ymax) / 2) * H;

  // Zone carrée autour de l'oiseau, avec un peu de marge.
  let side = Math.max(boxWidth, boxHeight) * 1.18;
  side = Math.max(32, Math.min(side, Math.max(W, H)));

  const cropWidth = Math.min(side, W);
  const cropHeight = Math.min(side, H);
  const x0 = Math.max(0, Math.min(W - cropWidth, centerX - side / 2));
  const y0 = Math.max(0, Math.min(H - cropHeight, centerY - side / 2));

  const output = document.createElement('canvas');
  output.width = 320;
  output.height = 320;

  const ctx = output.getContext('2d');
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(canvas, x0, y0, cropWidth, cropHeight, 0, 0, 320, 320);

  return output.toDataURL('image/jpeg', 0.92);
}

async function classifySmall(classifier, input) {
  let output = await classifier(input, { topk: 5 });
  if (Array.isArray(output) && output.length && Array.isArray(output[0])) {
    output = output[0];
  }

  return (output || []).slice(0, 5).map((prediction) => {
    const species = getSpecies(prediction.label);
    const normalized = normalizeLabel(prediction.label);
    return {
      raw: prediction.label,
      sci: null,
      en: species.en,
      fr: species.fr,
      family: species.family || null,
      score: prediction.score,
      speciesIndex: labelToSpeciesIndex.has(normalized)
        ? labelToSpeciesIndex.get(normalized)
        : -1,
    };
  });
}

// BioCLIP est un modèle zéro-shot : on calcule l'empreinte de l'image, puis on la
// compare aux empreintes texte des espèces (fichier bioclip-species.bin).
async function classifyBioclip(bioclipModel, bioclipProcessor, embeddings, input) {
  const image = await RawImage.read(input);
  const { pixel_values } = await bioclipProcessor(image);
  const output = await bioclipModel({ pixel_values });
  const data = output.image_embeds.data;

  let norm = 0;
  for (let d = 0; d < BIOCLIP_DIM; d += 1) norm += data[d] * data[d];
  const invNorm = norm > 0 ? 1 / Math.sqrt(norm) : 0;

  const count = bioclipSpecies.length;
  const sims = new Float32Array(count);
  let maxLogit = -Infinity;
  for (let i = 0; i < count; i += 1) {
    const offset = i * BIOCLIP_DIM;
    let similarity = 0;
    for (let d = 0; d < BIOCLIP_DIM; d += 1) {
      similarity += data[d] * invNorm * embeddings[offset + d];
    }
    sims[i] = similarity;
    const logit = similarity * BIOCLIP_LOGIT_SCALE;
    if (logit > maxLogit) maxLogit = logit;
  }

  const probs = new Float32Array(count);
  let sum = 0;
  for (let i = 0; i < count; i += 1) {
    const value = Math.exp(sims[i] * BIOCLIP_LOGIT_SCALE - maxLogit);
    probs[i] = value;
    sum += value;
  }
  for (let i = 0; i < count; i += 1) probs[i] /= sum;

  const top = Array.from(probs.keys())
    .sort((a, b) => probs[b] - probs[a])
    .slice(0, BIOCLIP_TOP_CANDIDATES);

  return { probs, top };
}

// Vote pondéré : BioCLIP (généraliste) compte pour 70 %, le petit classifieur pour 30 %.
// S'ils sont d'accord, la confiance reste élevée ; s'ils divergent, le plus solide gagne.
function fusePredictions(small, bioclip) {
  const smallBySpecies = new Map();
  for (const prediction of small) {
    if (prediction.speciesIndex >= 0) {
      const current = smallBySpecies.get(prediction.speciesIndex) || 0;
      smallBySpecies.set(prediction.speciesIndex, current + prediction.score);
    }
  }

  const candidates = new Map();
  const addSpecies = (speciesIndex) => {
    if (candidates.has(speciesIndex)) return;
    candidates.set(speciesIndex, {
      speciesIndex,
      bio: bioclip.probs[speciesIndex] || 0,
      small: smallBySpecies.get(speciesIndex) || 0,
    });
  };

  for (const index of bioclip.top) addSpecies(index);
  for (const index of smallBySpecies.keys()) addSpecies(index);

  const fused = [];
  for (const candidate of candidates.values()) {
    const species = bioclipSpecies[candidate.speciesIndex];
    fused.push({
      label: species.sci,
      sci: species.sci,
      en: species.en,
      fr: species.fr,
      family: species.family || null,
      score: BIOCLIP_WEIGHT * candidate.bio + SMALL_WEIGHT * candidate.small,
    });
  }

  // Espèces connues du seul petit classifieur (absentes de la liste BioCLIP).
  for (const prediction of small) {
    if (prediction.speciesIndex >= 0) continue;
    fused.push({
      label: prediction.raw,
      sci: null,
      en: prediction.en,
      fr: prediction.fr,
      family: prediction.family || null,
      score: SMALL_WEIGHT * prediction.score,
    });
  }

  fused.sort((a, b) => b.score - a.score);

  const smallTop = small[0];
  const bioclipTopIndex = bioclip.top[0];
  const bioclipTop = bioclipSpecies[bioclipTopIndex];
  const agree =
    Boolean(smallTop) &&
    smallTop.speciesIndex >= 0 &&
    smallTop.speciesIndex === bioclipTopIndex &&
    fused[0].label === bioclipTop.sci;

  return { predictions: fused.slice(0, 3), agree };
}

async function classify(models, input) {
  const { classifier, bioclipProcessor, bioclipModel, bioclipEmbeddings } = models;
  const hasSmall = Boolean(classifier);
  const hasBioclip = Boolean(bioclipModel && bioclipProcessor && bioclipEmbeddings);

  // Cas normal : les deux modèles sont là, on croise leurs avis.
  if (hasSmall && hasBioclip) {
    const small = await classifySmall(classifier, input);
    const bioclip = await classifyBioclip(bioclipModel, bioclipProcessor, bioclipEmbeddings, input);
    return fusePredictions(small, bioclip);
  }

  // Si une brique manque, on se rabat sur celle qui reste.
  if (hasBioclip) {
    const bioclip = await classifyBioclip(bioclipModel, bioclipProcessor, bioclipEmbeddings, input);
    const predictions = bioclip.top.map((index) => {
      const species = bioclipSpecies[index];
      return {
        label: species.sci,
        sci: species.sci,
        en: species.en,
        fr: species.fr,
        family: species.family || null,
        score: bioclip.probs[index],
      };
    });
    return { predictions, agree: false };
  }

  if (hasSmall) {
    const small = await classifySmall(classifier, input);
    const predictions = small.map((prediction) => ({
      label: prediction.raw,
      sci: prediction.sci,
      en: prediction.en,
      fr: prediction.fr,
      family: prediction.family,
      score: prediction.score,
    }));
    return { predictions, agree: false };
  }

  throw new Error('RECOGNITION_UNAVAILABLE');
}

/**
 * Analyse une photo.
 * @returns {Promise<
 *   | { detected: false }
 *   | {
 *       detected: true,
 *       forced: boolean,
 *       imageUrl: string,
 *       width: number,
 *       height: number,
 *       birds: Array<{
 *         index: number,
 *         box: { xmin: number, ymin: number, xmax: number, ymax: number } | null,
 *         detScore: number | null,
 *         agree: boolean,
 *         predictions: Array<{ label: string, sci: string | null, en: string | null, fr: string | null, family: string | null, score: number }>
 *       }>
 *     }
 * >}
 */
export async function analysePhoto(file, { forceFullImage = false, onProgress } = {}) {
  const report = (info) => {
    if (onProgress) onProgress(info);
  };

  const image = await prepareImage(file);

  try {
    if (!modelsLoaded) report({ phase: 'loading', progress: 0 });

    const models = await loadModels((info) => report(info));
    report({ phase: 'analyzing' });
    // Laisse le navigateur afficher le message « J’analyse la photo… » avant le calcul.
    await new Promise((resolve) => setTimeout(resolve, 50));

    const { detector } = models;

    if (forceFullImage || !detector) {
      const { predictions, agree } = await classify(models, image.url);
      return {
        detected: true,
        forced: true,
        forcedReason: forceFullImage ? 'user' : 'no-detector',
        imageUrl: image.url,
        width: image.width,
        height: image.height,
        birds: [{ index: 1, box: null, detScore: null, agree, predictions }],
      };
    }

    const detections = await detector(image.url, {
      threshold: DETECTION_THRESHOLD,
      percentage: true,
    });

    const birds = selectBirds(detections);

    if (!birds.length) {
      URL.revokeObjectURL(image.url);
      return { detected: false };
    }

    const results = [];
    for (const bird of birds) {
      const crop = cropForClassification(image.canvas, bird.box);
      const { predictions, agree } = await classify(models, crop);
      results.push({
        index: results.length + 1,
        box: bird.box,
        detScore: bird.score,
        agree,
        predictions,
      });
    }

    return {
      detected: true,
      forced: false,
      imageUrl: image.url,
      width: image.width,
      height: image.height,
      birds: results,
    };
  } catch (error) {
    URL.revokeObjectURL(image.url);
    throw error;
  }
}
