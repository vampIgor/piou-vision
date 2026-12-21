import { useCallback, useEffect, useRef, useState } from 'react';
import { analysePhoto, preloadModels, subscribeModelStatus } from './birdEngine.js';
import { SAMPLES, SAMPLE_CREDITS } from './data/samples.js';
import { BirdIcon, ImageIcon, LockIcon, SearchIcon } from './icons.jsx';
import HowItWorks from './HowItWorks.jsx';
import Credits from './Credits.jsx';
import ReportForm from './ReportForm.jsx';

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

function topBirdLabel(result) {
  const top = result?.birds?.[0]?.predictions?.[0];
  return top ? top.fr || top.en || top.sci || 'Oiseau' : 'Oiseau';
}

const BIRD_COLORS = ['#dd7a3d', '#2f8a7c', '#a4508b'];

const toPercent = (score) => Math.round(score * 100);

function confidence(score) {
  if (score >= 0.7) return { label: 'Très probable', tone: 'high' };
  if (score >= 0.45) return { label: 'Probable', tone: 'mid' };
  return { label: 'Incertain', tone: 'low' };
}

function BotAvatar() {
  return (
    <span className="bot-avatar" aria-hidden="true">
      <BirdIcon />
    </span>
  );
}

function WelcomeCard({ onPick, busy }) {
  return (
    <div className="row bot-row">
      <BotAvatar />
      <div className="bubble bot welcome-bubble">
        <h2>Coucou&nbsp;! C’est quoi, cet oiseau&nbsp;?</h2>
        <p>
          Envoie-moi une photo. Je repère l’oiseau, puis je croise deux modèles d’IA pour te
          donner son nom parmi près de 1 000 espèces, dont les oiseaux de France.
        </p>
        <p className="tip">
          Pour un bon résultat&nbsp;: une photo nette, avec l’oiseau assez grand sur l’image.
        </p>

        <div className="samples-head">
          <span>Pas de photo sous la main&nbsp;?</span>{' '}
          <span className="samples-sub">Essaie avec un exemple&nbsp;:</span>
        </div>
        <div className="samples">
          {SAMPLES.map((sample) => (
            <button
              key={sample.slug}
              type="button"
              className="sample"
              onClick={() => onPick(sample)}
              disabled={busy}
              aria-label={`Essayer avec la photo : ${sample.name}`}
            >
              <img src={sample.src} alt="" loading="lazy" />
              <span className="sample-cap">
                <span className="sample-name">{sample.name}</span>
                <span className="sample-cta">{sample.hint} · essayer</span>
              </span>
            </button>
          ))}
        </div>
        <p className="credits">{SAMPLE_CREDITS}</p>
      </div>
    </div>
  );
}

function PendingBubble({ message }) {
  return (
    <div className="bubble bot pending-bubble" role="status">
      <div className="typing" aria-hidden="true">
        <i />
        <i />
        <i />
      </div>
      <span className="pending-text">{message.text || 'Je regarde ta photo…'}</span>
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
  return (
    <div className="bubble bot nobird-bubble">
      <div className="nobird-title">
        <SearchIcon />
        <span>Je ne vois pas d’oiseau sur cette photo.</span>
      </div>
      <p>
        L’oiseau est peut-être trop petit, trop loin ou dans l’ombre. Essaie avec une photo plus
        proche et plus nette.
      </p>
      <button type="button" className="ghost-btn" onClick={() => onRetry()} disabled={busy}>
        Identifier quand même
      </button>
      <p className="small-note">Ça analysera toute la photo&nbsp;: le résultat sera moins fiable.</p>
    </div>
  );
}

function ErrorBubble({ message }) {
  return (
    <div className="bubble bot error-bubble" role="alert">
      <p>{message.text}</p>
      {message.detail ? <p className="error-detail">Détail technique&nbsp;: {message.detail}</p> : null}
      <p className="error-report">
        Un souci&nbsp;?{' '}
        <a href={reportUrl(message.detail)}>Signaler le problème</a>
      </p>
    </div>
  );
}

function BirdMatch({ bird, showNumber }) {
  const top = bird.predictions?.[0];
  if (!top) return null;

  const name = top.fr || top.en || top.sci;
  const subtitle = top.fr ? top.en || top.sci : 'Nom anglais';
  const family = top.family || null;
  const level = confidence(top.score);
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
          <div className="bird-sub">{subtitle}</div>
          {family ? <div className="bird-family">Famille&nbsp;: {family}</div> : null}
        </div>
        <span className={`conf-chip ${level.tone}`}>
          {level.label} · {toPercent(top.score)}&nbsp;%
        </span>
      </div>

      <div className="meter" aria-hidden="true">
        <span style={{ width: `${Math.max(4, toPercent(top.score))}%` }} />
      </div>

      {bird.agree ? (
        <div className="bird-consensus">✓ Les deux modèles sont d’accord</div>
      ) : null}

      {alternatives.length > 0 ? (
        <div className="bird-alts">
          <span className="alts-label">Autres possibilités</span>
          {alternatives.map((prediction) => (
            <div className="alt-row" key={prediction.label}>
              <span>
                {prediction.fr || prediction.en}
                {prediction.family ? (
                  <span className="alt-family"> · {prediction.family}</span>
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
  const count = result.birds.length;
  const boxes = result.birds.filter((bird) => bird.box);
  const uncertain = result.birds.every(
    (bird) => (bird.predictions?.[0]?.score ?? 0) < 0.35
  );
  const intro = result.forced
    ? result.forcedReason === 'no-detector'
      ? 'Le repérage automatique n’est pas disponible, alors j’ai analysé toute la photo :'
      : 'Je n’ai pas repéré de zone précise, alors j’ai analysé toute la photo :'
    : count === 1
      ? 'J’ai trouvé 1 oiseau sur ta photo.'
      : `J’ai trouvé ${count} oiseaux sur ta photo.`;

  return (
    <div className="bubble bot result-bubble">
      <p className="result-intro">{intro}</p>
      {uncertain ? (
        <p className="uncertain-note">
          Je ne suis pas convaincu&nbsp;: l’oiseau est peut-être trop petit, flou, ou tout
          simplement absent de la photo.
        </p>
      ) : null}

      <div className="result-media">
        <img src={result.imageUrl} alt="Photo analysée avec les oiseaux repérés" />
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
        Résultat indicatif&nbsp;: l’IA peut se tromper, surtout si la photo est floue ou si
        l’oiseau est rare.
      </p>
    </div>
  );
}

function HistoryRail({ entries, activeId, busy, onSelect }) {
  return (
    <aside className="history-rail" aria-label="Identifications récentes">
      {entries.map((entry) => {
        const active = entry.id === activeId;
        return (
          <button
            key={entry.id}
            type="button"
            className={`history-thumb${active ? ' is-active' : ''}`}
            onClick={() => onSelect(entry.id)}
            disabled={busy}
            aria-label={`Revoir l’identification : ${entry.label}`}
            aria-current={active ? 'true' : undefined}
            title={entry.label}
          >
            <img src={entry.userImageUrl} alt="" />
          </button>
        );
      })}
    </aside>
  );
}

const QUALITY_BRICKS = [
  { key: 'detector', label: 'Repère l’oiseau sur la photo' },
  { key: 'classifier', label: 'Donne un premier avis (525 espèces)' },
  { key: 'bioclip', label: 'Compare la photo à près de 1 000 espèces' },
];

function qualityInfo(status) {
  const ready = QUALITY_BRICKS.filter((brick) => status[brick.key] === 'ready').length;
  const pending = QUALITY_BRICKS.some(
    (brick) => status[brick.key] !== 'ready' && status[brick.key] !== 'failed'
  );

  if (pending) return { tone: 'loading', label: `Préparation… ${ready}/3` };
  if (ready === 3) return { tone: 'high', label: 'Qualité complète' };
  if (ready === 2) return { tone: 'mid', label: 'Bonne qualité' };
  if (ready === 1) return { tone: 'low', label: 'Qualité limitée' };
  return { tone: 'low', label: 'Qualité indisponible' };
}

function QualityChip({ status }) {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef(null);
  const info = qualityInfo(status);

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
        title="Voir ce que cela veut dire"
      >
        <span className="quality-dot" aria-hidden="true" />
        {info.label}
      </button>
      {open ? (
        <div className="quality-panel" role="dialog" aria-label="Qualité du site">
          <h3>Les 3 briques de Piou</h3>
          <p>
            Piou s’appuie sur 3 briques d’intelligence artificielle. Plus il y en a de prêtes,
            plus l’identification est fiable.
          </p>
          <ul>
            {QUALITY_BRICKS.map((brick) => {
              const state = status[brick.key];
              const stateLabel =
                state === 'ready'
                  ? 'prête'
                  : state === 'failed'
                    ? 'indisponible'
                    : 'en préparation';
              return (
                <li key={brick.key} className={state}>
                  <span className="brick-icon" aria-hidden="true">
                    {state === 'ready' ? '✓' : state === 'failed' ? '✗' : '…'}
                  </span>
                  <span className="brick-label">{brick.label}</span>
                  <span className="brick-state">{stateLabel}</span>
                </li>
              );
            })}
          </ul>
          <p className="quality-note">
            Elles se préparent toutes seules à l’ouverture du site, puis restent dans ton
            navigateur. Aucune photo n’est envoyée.
          </p>
        </div>
      ) : null}
    </div>
  );
}

export default function App() {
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

  const busyRef = useRef(false);
  const fileInputRef = useRef(null);
  const endRef = useRef(null);
  const idRef = useRef(0);
  const dragDepth = useRef(0);
  const exchangeRef = useRef(null);

  // Prépare les modèles en arrière-plan dès l'ouverture du site.
  useEffect(() => {
    const unsubscribe = subscribeModelStatus(setModelStatus);
    preloadModels();
    return unsubscribe;
  }, []);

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
                  text: `Téléchargement des modèles d’IA… ${value} %`,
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
            ? { ...prev, bot: { ...prev.bot, text: 'J’analyse la photo…', progress: null } }
            : prev
        );
      }
    };
  }, [updateExchange]);

  const handleFile = useCallback(
    async (file) => {
      if (!file || busyRef.current) return;

      if (!file.type || !file.type.startsWith('image/')) {
        showError('Ce fichier n’est pas une image. Envoie une photo (JPEG, PNG, WebP…).');
        return;
      }
      if (file.size > MAX_BYTES) {
        showError('Cette photo est trop lourde (25 Mo maximum).');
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
        bot: { type: 'pending', text: 'Je regarde ta photo…', progress: null },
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
            label: topBirdLabel(result),
          });
        }
      } catch (error) {
        const readFailure = error && error.message === 'IMAGE_READ';
        const text = readFailure
          ? 'Je n’arrive pas à lire cette image. Essaie avec un fichier JPEG ou PNG.'
          : 'Oups, je n’ai pas réussi à analyser cette photo. Vérifie ta connexion Internet (les modèles se téléchargent au premier lancement), puis réessaie.';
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
        if (!response.ok) throw new Error('Exemple introuvable');
        const blob = await response.blob();
        const file = new File([blob], `${sample.slug}.jpg`, {
          type: blob.type || 'image/jpeg',
        });
        await handleFile(file);
      } catch {
        showError('Impossible de charger la photo d’exemple. Réessaie ou envoie ta propre photo.');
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
        ? { ...prev, bot: { type: 'pending', text: 'Je regarde toute la photo…', progress: null } }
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
        label: topBirdLabel(result),
      });
    } catch (error) {
      updateExchange((prev) =>
        prev && prev.id === id
          ? {
              ...prev,
              bot: {
                type: 'error',
                text: 'Oups, je n’ai pas réussi à analyser cette photo. Réessaie dans un instant.',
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
      showError('Ce fichier n’est pas une image. Envoie une photo (JPEG, PNG, WebP…).');
    }
  };

  const activeEntry = history.find((entry) => entry.id === activeId) || history[0] || null;
  const exchangeKey = exchange ? `${exchange.id}:${exchange.bot.type}` : null;

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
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
          <a className="brand" href="#/" title="Revenir à Piou">
            <span className="logo" aria-hidden="true">
              <BirdIcon />
            </span>
            <div>
              <h1>Piou</h1>
              <p>Ton guide des oiseaux en photo</p>
            </div>
          </a>
          <div className="topbar-tools">
            <QualityChip status={modelStatus} />
            <span className="privacy" title="Les photos ne quittent pas ton appareil.">
              <LockIcon />
              Analyse locale
            </span>
          </div>
        </header>

        {page === 'chat' ? (
          <div className="stage">
            <main className="panel">
              <div className="chat">
                <WelcomeCard onPick={handleSample} busy={busy} />
                {exchange ? (
                  <>
                    {exchange.userImageUrl ? (
                      <div className="row user-row">
                        <div className="bubble user-bubble">
                          <img src={exchange.userImageUrl} alt="Photo envoyée" />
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
                        <img src={activeEntry.userImageUrl} alt="Photo envoyée" />
                      </div>
                    </div>
                    <div className="row bot-row">
                      <BotAvatar />
                      <ResultBubble result={activeEntry.result} />
                    </div>
                  </>
                ) : null}
                <div ref={endRef} />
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
                  {busy ? 'Analyse en cours…' : 'Envoyer une photo'}
                </button>

                 {/* Instructions d’envoi selon le type d’appareil */}
                <p className="hint desktop-hint">ou glisse-dépose une image ici · Ctrl + V pour coller</p>

                <p className="hint mobile-hint">Choisis une photo dans ta galerie ou prends-en une</p>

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
          <nav className="foot-links" aria-label="Informations">
            <a href="#/reconnaissance">Comment Piou reconnaît un oiseau</a>
            <span aria-hidden="true">·</span>
            <a href="#/credits">Crédits et licences</a>
            <span aria-hidden="true">·</span>
            <a href="#/signaler">Signaler un problème</a>
            <span aria-hidden="true">·</span>
            <a href="#/signaler?type=evolution">Proposer une évolution</a>
          </nav>
          <p>
            Détecteur YOLOS-tiny · BioCLIP (995 espèces) + EfficientNet (525 espèces) · tes
            photos restent sur ton appareil.
          </p>
          <p className="model-credits">
            Modèles sous licence libre&nbsp;:{' '}
            <a href="https://huggingface.co/imageomics/bioclip" target="_blank" rel="noreferrer">
              BioCLIP
            </a>{' '}
            (Imageomics, MIT) ·{' '}
            <a
              href="https://huggingface.co/chriamue/bird-species-classifier"
              target="_blank"
              rel="noreferrer"
            >
              EfficientNet oiseaux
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
            <span>Dépose la photo ici</span>
          </div>
        </div>
      ) : null}
    </div>
  );
}
