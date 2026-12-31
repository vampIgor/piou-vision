import { useCallback, useEffect, useRef, useState } from 'react';
import { analysePhoto, preloadModels, subscribeModelStatus, subscribeModelProgress, hasCachedModels } from './birdEngine.js';
import { SAMPLES } from './data/samples.js';
import { BirdIcon, ImageIcon, LockIcon, SearchIcon } from './icons.jsx';
import HowItWorks from './HowItWorks.jsx';
import Credits from './Credits.jsx';
import ReportForm from './ReportForm.jsx';
import { useI18n, translateEngineError, LANGUAGES } from './i18n/index.jsx';
import { getSpeciesName, getFamilyName, isOutsideEurope } from './species.js';

const MAX_BYTES = 25 * 1024 * 1024;
// Nombre d'identifications gardées dans l'historique (vignettes de droite).
const HISTORY_LIMIT = 10;

// Pages simples par ancre dans l'adresse (#/reconnaissance, #/credits, #/signaler) :
// pas de serveur à configurer, GitHub Pages les sert sans règle spéciale.
const PAGES = ['reconnaissance', 'credits', 'signaler'];

function routeFromHash() {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [name, query = ''] = raw.split('?');
  const key = name.toLowerCase();
  return {
    page: PAGES.includes(key) ? key : 'chat',
    params: new URLSearchParams(query),
  };
}

// Lien vers le formulaire de signalement du site, avec le détail technique d'une erreur.
function reportUrl(detail) {
  return detail ? `#/signaler?detail=${encodeURIComponent(detail)}` : '#/signaler';
}

function topBirdLabel(result, language) {
  return getSpeciesName(result?.birds?.[0]?.predictions?.[0], language);
}

const BIRD_COLORS = ['#dd7a3d', '#2f8a7c', '#a4508b'];

const toPercent = (score) => Math.round(score * 100);

function confidence(score, t) {
  if (score >= 0.7) return { label: t.veryLikely, tone: 'high' };
  if (score >= 0.45) return { label: t.likely, tone: 'mid' };
  return { label: t.uncertain, tone: 'low' };
}

function BotAvatar() {
  return (
    <span className="bot-avatar" aria-hidden="true">
      <BirdIcon />
    </span>
  );
}

function WelcomeCard({ onPick, busy, showDownload, downloadProgress }) {
  const { t } = useI18n();
  const percent = Math.round(downloadProgress * 100);
  return (
    <div className="row bot-row">
      <BotAvatar />
      <div className="bubble bot welcome-bubble">
        <h2>{t.welcomeTitle}</h2>
        <p>
          {t.welcomeText}
        </p>
        <p className="tip">
          {t.welcomeTip}
        </p>

        {showDownload ? (
          <div className="download-notice">
            <p>{t.downloadNotice}</p>
            <div className="download-meter">
              <span className="download-label">{t.loadingModels} {percent} %</span>
              <div
                className="progress"
                role="progressbar"
                aria-valuemin="0"
                aria-valuemax="100"
                aria-valuenow={percent}
              >
                <span style={{ width: `${Math.max(3, percent)}%` }} />
              </div>
            </div>
          </div>
        ) : null}

        <div className="samples-head">
          <span>{t.noPhoto}</span>{' '}
          <span className="samples-sub">{t.tryExample}</span>
        </div>
        <div className="samples">
          {SAMPLES.map((sample) => (
            <button
              key={sample.slug}
              type="button"
              className="sample"
              onClick={() => onPick(sample)}
              disabled={busy}
              aria-label={`${t.tryPhoto} ${t.samples[sample.slug]?.name ?? sample.name}`}
            >
              <img src={sample.src} alt="" loading="lazy" />
              <span className="sample-cap">
                <span className="sample-name">{t.samples[sample.slug]?.name ?? sample.name}</span>
                <span className="sample-cta">{t.samples[sample.slug]?.hint ?? sample.hint} · {t.try}</span>
              </span>
            </button>
          ))}
        </div>
        <p className="credits">{t.sampleCredits}</p>
      </div>
    </div>
  );
}

function PendingBubble({ message }) {
  const { t } = useI18n();
  return (
    <div className="bubble bot pending-bubble" role="status">
      <div className="typing" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <span className="pending-text">{message.text === 'loadingModels' ? `${t.loadingModels} ${message.percent} %` : t[message.text || 'pendingPhoto']}</span>
      {typeof message.progress === 'number' ? (
        <div
          className="progress"
          role="progressbar"
          aria-valuemin="0"
          aria-valuemax="100"
          aria-valuenow={Math.round(message.progress * 100)}
        >
          <span style={{ width: `${Math.max(3, Math.round(message.progress * 100))}%` }} />
        </div>
      ) : null}
    </div>
  );
}

function NoBirdBubble({ busy, onRetry }) {
  const { t } = useI18n();
  return (
    <div className="bubble bot nobird-bubble">
      <div className="nobird-title">
        <SearchIcon />
        <span>{t.noBirdTitle}</span>
      </div>
      <p>
        {t.noBirdText}
      </p>
      <button type="button" className="ghost-btn" onClick={() => onRetry()} disabled={busy}>
        {t.identifyAnyway}
      </button>
      <p className="small-note">{t.noBirdNote}</p>
    </div>
  );
}

function ErrorBubble({ message }) {
  const { t } = useI18n();
  return (
    <div className="bubble bot error-bubble" role="alert">
      <p>{t[message.text] ?? message.text}</p>
      {message.detail ? <p className="error-detail">{t.technicalDetail} {translateEngineError(message.detail, t)}</p> : null}
      <p className="error-report">
        {t.problemQuestion}{' '}
        <a href={reportUrl(message.detail)}>{t.reportError}</a>
      </p>
    </div>
  );
}

function BirdMatch({ bird, showNumber }) {
  const { t, language } = useI18n();
  const top = bird.predictions?.[0];
  if (!top) return null;

  const name = getSpeciesName(top, language);
  // Some records store the scientific name in `en`: treat it as scientific only.
  const englishName = top.en && top.sci && top.en.toLowerCase() === top.sci.toLowerCase() ? null : top.en;
  let subtitle = null;
  let scientificSubtitle = false;
  if (language === 'fr') {
    if (top.fr) {
      if (englishName) {
        subtitle = englishName;
      } else if (top.sci) {
        subtitle = `${t.scientificName}\u00a0: ${top.sci}`;
        scientificSubtitle = true;
      }
    } else {
      subtitle = t.englishName;
    }
  } else if (top.sci && top.sci !== name) {
    subtitle = `${t.scientificName}\u00a0: ${top.sci}`;
    scientificSubtitle = true;
  }
  const family = getFamilyName(top.family, language);
  const level = confidence(top.score, t);
  const alternatives = bird.predictions.slice(1, 3);

  return (
    <div className="bird-match">
      <div className="bird-head">
        {showNumber ? (
          <span
            className="bird-num"
            style={{ background: BIRD_COLORS[(bird.index - 1) % BIRD_COLORS.length] }}
          >
            {bird.index}
          </span>
        ) : null}
        <div className="bird-title">
          <div className="bird-name">{name}</div>
          {subtitle ? (
            <div className={`bird-sub${scientificSubtitle ? ' bird-sub-sci' : ''}`}>{subtitle}</div>
          ) : null}
          {family ? <div className="bird-family">{t.family} {family}</div> : null}
        </div>
        <span className={`conf-chip ${level.tone}`}>
          {level.label} · {toPercent(top.score)}&nbsp;%
        </span>
      </div>

      <div className="meter" aria-hidden="true">
        <span style={{ width: `${Math.max(4, toPercent(top.score))}%` }} />
      </div>

      {bird.agree ? (
        <div className="bird-consensus">{t.consensus}</div>
      ) : null}

      {alternatives.length > 0 ? (
        <div className="bird-alts">
          <span className="alts-label">{t.alternatives}</span>
          {alternatives.map((prediction) => (
            <div className="alt-row" key={prediction.label}>
              <span>
                {getSpeciesName(prediction, language)}
                {prediction.family ? (
                  <span className="alt-family"> · {getFamilyName(prediction.family, language)}</span>
                ) : null}
                {isOutsideEurope(prediction) ? (
                  <span className="alt-outside">{t.outsideEurope}</span>
                ) : null}
              </span>
              <span className="alt-score">{toPercent(prediction.score)}&nbsp;%</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

function ResultBubble({ result }) {
  const { t } = useI18n();
  const count = result.birds.length;
  const boxes = result.birds.filter((bird) => bird.box);
  const uncertain = result.birds.every(
    (bird) => (bird.predictions?.[0]?.score ?? 0) < 0.35
  );
  const intro = result.forced
    ? result.forcedReason === 'no-detector'
      ? t.noDetector
      : t.forcedResult
    : count === 1
      ? t.oneBird
      : t.multipleBirds.replace('{count}', count);

  return (
    <div className="bubble bot result-bubble">
      <p className="result-intro">{intro}</p>
      {uncertain ? (
        <p className="uncertain-note">
          {t.uncertainNote}
        </p>
      ) : null}

      <div className="result-media">
        <img src={result.imageUrl} alt={t.resultAlt} />
        {boxes.length > 0 ? (
          <svg
            className="result-boxes"
            viewBox="0 0 100 100"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            {boxes.map((bird) => (
              <rect
                key={bird.index}
                x={bird.box.xmin * 100}
                y={bird.box.ymin * 100}
                width={(bird.box.xmax - bird.box.xmin) * 100}
                height={(bird.box.ymax - bird.box.ymin) * 100}
                stroke={BIRD_COLORS[(bird.index - 1) % BIRD_COLORS.length]}
                vectorEffect="non-scaling-stroke"
              />
            ))}
          </svg>
        ) : null}
        {boxes.map((bird) => (
          <span
            key={bird.index}
            className="result-badge"
            style={{
              left: `${bird.box.xmin * 100}%`,
              top: `${bird.box.ymin * 100}%`,
              background: BIRD_COLORS[(bird.index - 1) % BIRD_COLORS.length],
            }}
          >
            {bird.index}
          </span>
        ))}
      </div>

      <div className="bird-list">
        {result.birds.map((bird) => (
          <BirdMatch key={bird.index} bird={bird} showNumber={count > 1} />
        ))}
      </div>

      <p className="disclaimer">
        {t.disclaimer}
      </p>
    </div>
  );
}

// A forced result (whole photo, no bird box) or a low score is not a sure identification.
function isUncertainResult(result) {
  if (!result?.birds?.length) return false;
  if (result.forced) return true;
  return result.birds.every((bird) => (bird.predictions?.[0]?.score ?? 0) < 0.35);
}

function HistoryRail({ entries, activeId, busy, onSelect }) {
  const { t, language } = useI18n();
  const activeEntry = entries.find((entry) => entry.id === activeId) || entries[0];
  const activeLabel = activeEntry ? topBirdLabel(activeEntry.result, language) : '';
  const activeUncertain = activeEntry ? isUncertainResult(activeEntry.result) : false;
  return (
    <aside className="history-rail" aria-label={t.history}>
      <p className="history-current">
        {activeLabel}
        {activeUncertain ? <span className="history-current-flag"> · {t.uncertain}</span> : null}
      </p>
      <div className="history-strip">
        {entries.map((entry) => {
          const active = entry.id === activeId;
          const label = topBirdLabel(entry.result, language);
          const uncertain = isUncertainResult(entry.result);
          const accessibleLabel = `${t.historyReview} ${label}${uncertain ? ` (${t.uncertain})` : ''}`;
          return (
            <button
              key={entry.id}
              type="button"
              className={`history-thumb${active ? ' is-active' : ''}${uncertain ? ' is-uncertain' : ''}`}
              onClick={() => onSelect(entry.id)}
              disabled={busy}
              aria-label={accessibleLabel}
              aria-current={active ? 'true' : undefined}
              title={accessibleLabel}
            >
              <span className="history-frame">
                <img src={entry.userImageUrl} alt="" />
                {uncertain ? <span className="history-flag" aria-hidden="true">?</span> : null}
              </span>
              <span className="history-name" aria-hidden="true">{label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
}

const QUALITY_TOOLS = [
  { key: 'detector', label: 'detector' },
  { key: 'classifier', label: 'classifier' },
  { key: 'bioclip', label: 'bioclip' },
];

function qualityInfo(status, t) {
  const ready = QUALITY_TOOLS.filter((tool) => status[tool.key] === 'ready').length;
  const pending = QUALITY_TOOLS.some(
    (tool) => status[tool.key] !== 'ready' && status[tool.key] !== 'failed'
  );

  if (pending) return { tone: 'loading', label: `${t.qualityPreparing} ${ready}/3` };
  if (ready === 3) return { tone: 'high', label: t.qualityFull };
  if (ready === 2) return { tone: 'mid', label: t.qualityGood };
  if (ready === 1) return { tone: 'low', label: t.qualityLimited };
  return { tone: 'low', label: t.qualityUnavailable };
}

function QualityChip({ status }) {
  const { t } = useI18n();
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const info = qualityInfo(status, t);

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (event) => {
      if (wrapRef.current && !wrapRef.current.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event) => {
      if (event.key === 'Escape') setOpen(false);
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div className="quality-wrap" ref={wrapRef}>
      <button
        type="button"
        className={`quality-chip ${info.tone}`}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        title={t.qualityDetails}
      >
        <span className="quality-dot" aria-hidden="true" />
        {info.label}
      </button>
      {open ? (
        <div className="quality-panel" role="dialog" aria-label={t.qualityDialog}>
          <h3>{t.qualityTitle}</h3>
          <p>
            {t.qualityDescription}
          </p>
          <ul>
            {QUALITY_TOOLS.map((tool) => {
              const state = status[tool.key];
              const stateLabel =
                state === 'ready'
                  ? t.modelReady
                  : state === 'failed'
                    ? t.modelFailed
                    : t.modelLoading;
              return (
                <li key={tool.key} className={state}>
                  <span className="brick-icon" aria-hidden="true">
                    {state === 'ready' ? '✓' : state === 'failed' ? '✗' : '…'}
                  </span>
                  <span className="brick-label">{t[tool.label]}</span>
                  <span className="brick-state">{stateLabel}</span>
                </li>
              );
            })}
          </ul>
          <p className="quality-note">
            {t.qualityNote}
          </p>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
  const { t, language, changeLanguage } = useI18n();
  const [route, setRoute] = useState(routeFromHash);
  const page = route.page;
  // Échange en cours : photo envoyée + bulle du bot (chargement, pas d'oiseau, erreur).
  const [exchange, setExchange] = useState(null);
  // Identifications terminées, de la plus récente à la plus ancienne (10 maximum).
  const [history, setHistory] = useState([]);
  const [activeId, setActiveId] = useState(null);
  const [busy, setBusy] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [modelStatus, setModelStatus] = useState({
    detector: 'idle',
    classifier: 'idle',
    bioclip: 'idle',
  });
  const [download, setDownload] = useState({ started: false, progress: 0 });
  const [showDownloadNotice, setShowDownloadNotice] = useState(false);
  const [cachedModels, setCachedModels] = useState(null);

  const busyRef = useRef(false);
  const downloadRef = useRef({ started: false, progress: 0 });
  const fileInputRef = useRef(null);
  const chatRef = useRef(null);
  const idRef = useRef(0);
  const dragDepth = useRef(0);
  const exchangeRef = useRef(null);

  // Prépare les modèles en arrière-plan dès l'ouverture du site.
  useEffect(() => {
    const unsubscribe = subscribeModelStatus(setModelStatus);
    preloadModels();
    return unsubscribe;
  }, []);

  useEffect(
    () =>
      subscribeModelProgress((info) => {
        downloadRef.current = info;
        setDownload(info);
      }),
    []
  );

  useEffect(() => {
    let active = true;
    hasCachedModels().then((cached) => {
      if (active) setCachedModels(cached);
    });
    return () => {
      active = false;
    };
  }, []);

  const modelsPending = QUALITY_TOOLS.some(
    (tool) => modelStatus[tool.key] === 'idle' || modelStatus[tool.key] === 'loading'
  );

  // Show the first-use notice only when the model files are not cached yet and
  // a real download is under way.
  useEffect(() => {
    if (!modelsPending || cachedModels !== false) {
      setShowDownloadNotice(false);
      return undefined;
    }
    if (showDownloadNotice) return undefined;
    const timer = setInterval(() => {
      if (downloadRef.current.started) setShowDownloadNotice(true);
    }, 300);
    return () => clearInterval(timer);
  }, [modelsPending, showDownloadNotice, cachedModels]);

  // Navigation entre la discussion et les pages d'information (ancre #/...).
  useEffect(() => {
    const onHashChange = () => {
      setRoute(routeFromHash());
      setDragging(false);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  const updateExchange = useCallback((updater) => {
    setExchange((prev) => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      exchangeRef.current = next;
      return next;
    });
  }, []);

  const showError = useCallback(
    (text, detail = null) => {
      const prev = exchangeRef.current;
      if (prev?.userImageUrl) URL.revokeObjectURL(prev.userImageUrl);
      updateExchange({
        id: null,
        file: null,
        userImageUrl: null,
        bot: { type: 'error', text, detail },
      });
    },
    [updateExchange]
  );

  // Ajoute une identification à l'historique et libère les photos au-delà des 10 dernières.
  const addHistoryEntry = useCallback((entry) => {
    setHistory((prev) => {
      const next = [entry, ...prev];
      for (const old of next.slice(HISTORY_LIMIT)) {
        if (old.userImageUrl) URL.revokeObjectURL(old.userImageUrl);
        if (old.result?.imageUrl) URL.revokeObjectURL(old.result.imageUrl);
      }
      return next.slice(0, HISTORY_LIMIT);
    });
    setActiveId(entry.id);
  }, []);

  const showHistoryEntry = useCallback(
    (id) => {
      if (busyRef.current) return;
      const prev = exchangeRef.current;
      if (prev?.userImageUrl) URL.revokeObjectURL(prev.userImageUrl);
      updateExchange(null);
      setActiveId(id);
    },
    [updateExchange]
  );

  const makeProgress = useCallback(() => {
    let lastPhase = '';
    let lastValue = -1;

    return (info) => {
      if (info.phase === 'loading') {
        const value = Math.round((info.progress || 0) * 100);
        if (lastPhase === 'loading' && value === lastValue) return;
        lastPhase = 'loading';
        lastValue = value;
        updateExchange((prev) =>
          prev && prev.bot.type === 'pending'
            ? {
                ...prev,
                bot: {
                  ...prev.bot,
                  text: 'loadingModels',
                  percent: value,
                  progress: info.progress || 0,
                },
              }
            : prev
        );
      } else if (info.phase === 'analyzing') {
        if (lastPhase === 'analyzing') return;
        lastPhase = 'analyzing';
        lastValue = 100;
        updateExchange((prev) =>
          prev && prev.bot.type === 'pending'
            ? { ...prev, bot: { ...prev.bot, text: 'analysingPhoto', progress: null } }
            : prev
        );
      }
    };
  }, [updateExchange]);

  const handleFile = useCallback(
    async (file) => {
      if (!file || busyRef.current) return;

      if (!file.type || !file.type.startsWith('image/')) {
        showError('invalidImage');
        return;
      }
      if (file.size > MAX_BYTES) {
        showError('largeImage');
        return;
      }

      busyRef.current = true;
      setBusy(true);

      // Remplace l'éventuelle vue en cours (photo sans oiseau ou erreur).
      const previous = exchangeRef.current;
      if (previous?.userImageUrl) URL.revokeObjectURL(previous.userImageUrl);

      const id = (idRef.current += 1);
      const userImageUrl = URL.createObjectURL(file);

      updateExchange({
        id,
        file,
        userImageUrl,
        bot: { type: 'pending', text: 'pendingPhoto', progress: null },
      });

      try {
        const result = await analysePhoto(file, { onProgress: makeProgress() });

        if (!result.detected) {
          updateExchange((prev) =>
            prev && prev.id === id ? { ...prev, bot: { type: 'nobird' } } : prev
          );
        } else {
          // La photo envoyée et le résultat passent dans l'historique.
          updateExchange((prev) => (prev && prev.id === id ? null : prev));
          addHistoryEntry({
            id,
            userImageUrl,
            result,
          });
        }
      } catch (error) {
        const readFailure = error && error.message === 'IMAGE_READ';
        const text = readFailure
          ? 'readFailure'
          : 'analysisFailure';
        updateExchange((prev) =>
          prev && prev.id === id
            ? {
                ...prev,
                bot: {
                  type: 'error',
                  text,
                  detail: readFailure ? null : String(error?.message || error),
                },
              }
            : prev
        );
      } finally {
        busyRef.current = false;
        setBusy(false);
      }
    },
    [addHistoryEntry, makeProgress, showError, updateExchange]
  );

  const handleSample = useCallback(
    async (sample) => {
      if (busyRef.current) return;
      try {
        const response = await fetch(sample.src);
        if (!response.ok) throw new Error('SAMPLE_NOT_FOUND');
        const blob = await response.blob();
        const file = new File([blob], `${sample.slug}.jpg`, {
          type: blob.type || 'image/jpeg',
        });
        await handleFile(file);
      } catch {
        showError('sampleFailure');
      }
    },
    [handleFile, showError]
  );

  const classifyAnyway = useCallback(async () => {
    if (busyRef.current) return;
    const current = exchangeRef.current;
    if (!current?.file) return;

    busyRef.current = true;
    setBusy(true);
    const id = current.id;

    updateExchange((prev) =>
      prev && prev.id === id
        ? { ...prev, bot: { type: 'pending', text: 'pendingFull', progress: null } }
        : prev
    );

    try {
      const result = await analysePhoto(current.file, {
        forceFullImage: true,
        onProgress: makeProgress(),
      });
      updateExchange((prev) => (prev && prev.id === id ? null : prev));
      addHistoryEntry({
        id,
        userImageUrl: current.userImageUrl,
        result,
      });
    } catch (error) {
      updateExchange((prev) =>
        prev && prev.id === id
          ? {
              ...prev,
              bot: {
                type: 'error',
                text: 'retryFailure',
                detail: String(error?.message || error),
              },
            }
          : prev
      );
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }, [addHistoryEntry, makeProgress, updateExchange]);

  // Coller une image avec Ctrl + V (seulement sur la page de discussion).
  useEffect(() => {
    if (page !== 'chat') return undefined;
    const onPaste = (event) => {
      const items = event.clipboardData?.items || [];
      for (const item of items) {
        if (item.type && item.type.startsWith('image/')) {
          const file = item.getAsFile();
          if (file) {
            event.preventDefault();
            handleFile(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', onPaste);
    return () => window.removeEventListener('paste', onPaste);
  }, [handleFile, page]);

  const hasFiles = (event) =>
    Array.from(event.dataTransfer?.types || []).includes('Files');

  const onDragEnter = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current += 1;
    setDragging(true);
  };

  const onDragOver = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    event.dataTransfer.dropEffect = 'copy';
  };

  const onDragLeave = (event) => {
    if (!hasFiles(event)) return;
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setDragging(false);
  };

  const onDrop = (event) => {
    if (!hasFiles(event)) return;
    event.preventDefault();
    dragDepth.current = 0;
    setDragging(false);
    const files = Array.from(event.dataTransfer.files || []);
    const image = files.find((file) => file.type.startsWith('image/'));
    if (image) {
      handleFile(image);
    } else if (files.length > 0) {
      showError('invalidImage');
    }
  };

  const activeEntry = history.find((entry) => entry.id === activeId) || history[0] || null;
  const exchangeKey = exchange ? `${exchange.id}:${exchange.bot.type}` : null;

  // After an identification, scroll the chat to the end of the result. On small
  // screens the result is taller than the chat: anchor on the first bird card
  // instead, so the bird name and its confidence stay visible without scrolling.
  // The result photo is decoded after the render: wait for it before measuring.
  useEffect(() => {
    const chat = chatRef.current;
    if (!chat) return undefined;
    const scrollToResult = () => {
      const bottom = chat.scrollHeight - chat.clientHeight;
      const match = chat.querySelector('.bird-match');
      let target = bottom;
      if (match) {
        const chatTop = chat.getBoundingClientRect().top;
        const matchTop = match.getBoundingClientRect().top - chatTop + chat.scrollTop;
        if (matchTop < bottom) {
          target = Math.max(0, matchTop - 8);
        }
      }
      chat.scrollTo({ top: target, behavior: 'smooth' });
    };
    const resultImage = chat.querySelector('.result-media img');
    if (resultImage && !resultImage.complete) {
      resultImage.addEventListener('load', scrollToResult, { once: true });
      return () => resultImage.removeEventListener('load', scrollToResult);
    }
    scrollToResult();
    return undefined;
  }, [exchangeKey, activeEntry?.id]);

  return (
    <div
      className={`app${dragging && page === 'chat' ? ' is-dragging' : ''}`}
      {...(page === 'chat'
        ? { onDragEnter, onDragOver, onDragLeave, onDrop }
        : {})}
    >
      <div className="shell">
        <header className="topbar">
          <a className="brand" href="#/" title={t.backToHome}>
            <span className="logo" aria-hidden="true">
              <BirdIcon />
            </span>
            <div>
              <h1>Piou</h1>
              <p>{t.tagline}</p>
            </div>
          </a>
          <div className="topbar-tools">
            <QualityChip status={modelStatus} />
            <span className="privacy" title={t.privacy}>
              <LockIcon />
              {t.localAnalysis}
            </span>
            <select className="language-select" aria-label={t.language} value={language} onChange={(event) => changeLanguage(event.target.value)}>
              {LANGUAGES.map(({ code, label }) => (
                <option key={code} value={code} lang={code}>{label}</option>
              ))}
            </select>
          </div>
        </header>

        {page === 'chat' ? (
          <div className="stage">
            <main className="panel">
              <div className="chat" ref={chatRef}>
                <WelcomeCard
                  onPick={handleSample}
                  busy={busy}
                  showDownload={showDownloadNotice}
                  downloadProgress={download.progress}
                />
                {exchange ? (
                  <>
                    {exchange.userImageUrl ? (
                      <div className="row user-row">
                        <div className="bubble user-bubble">
                          <img src={exchange.userImageUrl} alt={t.uploadedAlt} />
                        </div>
                      </div>
                    ) : null}
                    <div className="row bot-row">
                      <BotAvatar />
                      {exchange.bot.type === 'pending' ? (
                        <PendingBubble message={exchange.bot} />
                      ) : null}
                      {exchange.bot.type === 'nobird' ? (
                        <NoBirdBubble busy={busy} onRetry={classifyAnyway} />
                      ) : null}
                      {exchange.bot.type === 'error' ? <ErrorBubble message={exchange.bot} /> : null}
                    </div>
                  </>
                ) : activeEntry ? (
                  <>
                    <div className="row user-row">
                      <div className="bubble user-bubble">
                        <img src={activeEntry.userImageUrl} alt={t.uploadedAlt} />
                      </div>
                    </div>
                    <div className="row bot-row">
                      <BotAvatar />
                      <ResultBubble result={activeEntry.result} />
                    </div>
                  </>
                ) : null}
              </div>

              <div className="composer">
                <input
                  ref={fileInputRef}
                  className="file-input"
                  type="file"
                  accept="image/*"
                  tabIndex={-1}
                  aria-hidden="true"
                  onChange={(event) => {
                    const file = event.target.files?.[0];
                    event.target.value = '';
                    if (file) handleFile(file);
                  }}
                />
                <button
                  type="button"
                  className="send-btn"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={busy}
                >
                  <ImageIcon />
                  {busy ? t.analysing : t.upload}
                </button>
                <p className="hint desktop-hint">{t.uploadHint}</p>
                <p className="hint mobile-hint">{t.mobileUploadHint}</p>
              </div>
            </main>

            {history.length > 1 ? (
              <HistoryRail
                entries={history}
                activeId={activeEntry?.id}
                busy={busy}
                onSelect={showHistoryEntry}
              />
            ) : null}
          </div>
        ) : (
          <main className="panel page-panel">
            {page === 'reconnaissance' ? <HowItWorks /> : null}
            {page === 'credits' ? <Credits /> : null}
            {page === 'signaler' ? (
              <ReportForm key={route.params.toString()} params={route.params} />
            ) : null}
          </main>
        )}

        <footer className="footnote">
          <nav className="foot-links" aria-label={t.information}>
            <a href="#/reconnaissance">{t.howItWorks}</a>
            <span aria-hidden="true">·</span>
            <a href="#/credits">{t.credits}</a>
            <span aria-hidden="true">·</span>
            <a href="#/signaler">{t.reportProblem}</a>
            <span aria-hidden="true">·</span>
            <a href="#/signaler?type=evolution">{t.suggestFeature}</a>
          </nav>
          <p>
            {t.footerDescription}
          </p>
          <p className="model-credits">
            {t.modelCredits}{' '}
            <a href="https://huggingface.co/imageomics/bioclip" target="_blank" rel="noreferrer">
              BioCLIP
            </a>{' '}
            (Imageomics, MIT) ·{' '}
            <a
              href="https://huggingface.co/chriamue/bird-species-classifier"
              target="_blank"
              rel="noreferrer"
            >
              {t.efficientNetBirds}
            </a>{' '}
            (chriamue, MIT) ·{' '}
            <a href="https://huggingface.co/hustvl/yolos-tiny" target="_blank" rel="noreferrer">
              YOLOS-tiny
            </a>{' '}
            (HUST Vision Lab, Apache 2.0) ·{' '}
            <a
              href="https://github.com/huggingface/transformers.js"
              target="_blank"
              rel="noreferrer"
            >
              Transformers.js
            </a>{' '}
            (Hugging Face, Apache 2.0).
          </p>
        </footer>
      </div>

      {dragging && page === 'chat' ? (
        <div className="drop-overlay" aria-hidden="true">
          <div className="drop-card">
            <ImageIcon />
            <span>{t.dropPhoto}</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
