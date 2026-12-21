import { useI18n, translateEngineError } from './i18n/index.jsx';
import { useState } from 'react';

// Forminit (https://forminit.com) reçoit le formulaire et prévient l'auteur par e-mail.
// Le formulaire est en mode public : aucun compte n'est demandé à l'utilisateur.
const FORM_ID = 'bh1z7p5v6mi';
const FORM_ENDPOINT = `https://forminit.com/f/${FORM_ID}`;
// Forminit accepte 25 Mo au total par envoi : on garde une marge pour le texte.
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

function ReportSent() {
  const { t } = useI18n();
  return (
    <>
      <div className="report-done" role="status">
        <h3>{t.reportThanks}</h3>
        <p>
          {t.reportSent}
        </p>
      </div>
      <div className="info-actions">
        <a href="#/signaler">{t.anotherReport}</a>
        <a href="#/">{t.reportHome}</a>
      </div>
    </>
  );
}

export default function ReportForm({ params }) {
  const { t } = useI18n();
  const [sent, setSent] = useState(params?.get('envoye') === '1');
  const detail = params?.get('detail') || '';
  const [kind, setKind] = useState(params?.get('type') === 'evolution' ? 'evolution' : 'probleme');
  const [photoError, setPhotoError] = useState('');
  const [sending, setSending] = useState(false);
  const [sendError, setSendError] = useState('');

  if (sent) {
    return (
      <article className="info-page">
        <a className="back-link" href="#/">
          {t.reportBack}
        </a>
        <h2>{t.reportTitle}</h2>
        <ReportSent />
      </article>
    );
  }

  const onPhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (file && file.size > MAX_PHOTO_BYTES) {
      setPhotoError('photoError');
      event.target.value = '';
    } else {
      setPhotoError('');
    }
  };

  const onSubmit = async (event) => {
    event.preventDefault();
    if (sending) return;

    const form = event.currentTarget;
    if (!form.reportValidity()) return;

    // Piège à robots : un humain ne remplit jamais ce champ.
    const honey = form.elements.namedItem('_honey');
    if (honey && honey.value) {
      setSent(true);
      return;
    }

    const data = new FormData(form);
    // Forminit range les champs par type : fi-{type}-{nom}.
    data.set('fi-select-type', kind === 'evolution' ? 'Évolution' : 'Problème');

    setSending(true);
    setSendError('');
    try {
      const response = await fetch(FORM_ENDPOINT, {
        method: 'POST',
        headers: { Accept: 'application/json' },
        body: data,
      });
      let payload = null;
      try {
        payload = await response.json();
      } catch {
        payload = null;
      }
      if (!response.ok || !payload?.success) {
        throw new Error(payload?.error?.message || `HTTP ${response.status}`);
      }
      setSent(true);
    } catch {
      setSendError(
        'sendError'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="info-page">
      <a className="back-link" href="#/">
        {t.reportBack}
      </a>

      <h2>{t.reportTitle}</h2>
      <p className="lead">
        {t.reportLead}
      </p>

      <form
        className="report-form"
        action={FORM_ENDPOINT}
        method="POST"
        encType="multipart/form-data"
        onSubmit={onSubmit}
      >
        <input
          type="text"
          name="_honey"
          className="report-honey"
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
        />
        <input
          type="hidden"
          name="fi-text-navigateur"
          value={typeof navigator !== 'undefined' ? navigator.userAgent : ''}
        />
        {detail ? <input type="hidden" name="fi-text-detail" value={detail} /> : null}

        <div className="report-field">
          <label htmlFor="report-kind">{t.reportKind}</label>
          <select
            id="report-kind"
            name="fi-select-type"
            value={kind === 'evolution' ? 'Évolution' : 'Problème'}
            onChange={(event) =>
              setKind(event.target.value === 'Évolution' ? 'evolution' : 'probleme')
            }
          >
            <option value="Problème">{t.reportProblemOption}</option>
            <option value="Évolution">{t.reportIdeaOption}</option>
          </select>
        </div>

        <div className="report-field">
          <label htmlFor="report-message">
            {kind === 'evolution' ? t.yourIdea : t.yourProblem}
          </label>
          <p className="report-help">
            {kind === 'evolution'
              ? t.ideaHelp
              : t.problemHelp}
          </p>
          <textarea
            id="report-message"
            name="fi-text-message"
            rows={6}
            required
            placeholder={
              kind === 'evolution'
                ? t.ideaPlaceholder
                : t.problemPlaceholder
            }
          />
        </div>

        <div className="report-field">
          <label htmlFor="report-photo">{t.reportPhoto}</label>
          <p className="report-help">
            {t.reportPhotoHelp}
          </p>
          <input
            id="report-photo"
            name="fi-file-photo"
            type="file"
            accept="image/*"
            onChange={onPhotoChange}
          />
          {photoError ? (
            <p className="report-error" role="alert">
              {t[photoError]}
            </p>
          ) : null}
        </div>

        {detail ? (
          <div className="report-field">
            <span className="report-label">{t.reportTechnical}</span>
            <p className="report-detail">{translateEngineError(detail, t)}</p>
          </div>
        ) : null}

        <p className="report-help">
          {t.reportPrivacy}
        </p>

        {sendError ? (
          <p className="report-error" role="alert">
            {t[sendError]}
          </p>
        ) : null}

        <button type="submit" className="send-btn report-submit" disabled={sending}>
          {sending ? t.sending : t.send}
        </button>
      </form>

      <div className="info-actions">
        <a href="#/credits">{t.reportCredits}</a>
        <a href="#/">{t.reportHome}</a>
      </div>
    </article>
  );
}
