import { useState } from 'react';

// Forminit (https://forminit.com) reçoit le formulaire et prévient l'auteur par e-mail.
// Le formulaire est en mode public : aucun compte n'est demandé à l'utilisateur.
const FORM_ID = 'bh1z7p5v6mi';
const FORM_ENDPOINT = `https://forminit.com/f/${FORM_ID}`;
// Forminit accepte 25 Mo au total par envoi : on garde une marge pour le texte.
const MAX_PHOTO_BYTES = 20 * 1024 * 1024;

function ReportSent() {
  return (
    <>
      <div className="report-done" role="status">
        <h3>Merci pour ton message</h3>
        <p>
          Ton message est parti. Il sera lu dès que possible. Si une réponse est nécessaire, elle
          arrivera par e-mail.
        </p>
      </div>
      <div className="info-actions">
        <a href="#/signaler">Envoyer un autre message</a>
        <a href="#/">Retour à Piou</a>
      </div>
    </>
  );
}

export default function ReportForm({ params }) {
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
          ← Retour à Piou
        </a>
        <h2>Signaler un problème ou proposer une évolution</h2>
        <ReportSent />
      </article>
    );
  }

  const onPhotoChange = (event) => {
    const file = event.target.files?.[0];
    if (file && file.size > MAX_PHOTO_BYTES) {
      setPhotoError('Cette photo est trop lourde (20 Mo maximum). Choisis une image plus légère.');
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
        'Ton message n’a pas pu être envoyé. Vérifie ta connexion Internet, puis réessaie dans un instant.'
      );
    } finally {
      setSending(false);
    }
  };

  return (
    <article className="info-page">
      <a className="back-link" href="#/">
        ← Retour à Piou
      </a>

      <h2>Signaler un problème ou proposer une évolution</h2>
      <p className="lead">
        Tu n’as pas besoin de compte. Écris ton message ci-dessous&nbsp;: il est envoyé par e-mail à
        l’auteur de Piou.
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
          <label htmlFor="report-kind">Type de message</label>
          <select
            id="report-kind"
            name="fi-select-type"
            value={kind === 'evolution' ? 'Évolution' : 'Problème'}
            onChange={(event) =>
              setKind(event.target.value === 'Évolution' ? 'evolution' : 'probleme')
            }
          >
            <option value="Problème">Un problème</option>
            <option value="Évolution">Une idée d’évolution</option>
          </select>
        </div>

        <div className="report-field">
          <label htmlFor="report-message">
            {kind === 'evolution' ? 'Ton idée' : 'Le problème'}
          </label>
          <p className="report-help">
            {kind === 'evolution'
              ? 'Que voudrais-tu ajouter ou changer sur Piou ? Et pourquoi ce serait utile ?'
              : 'Qu’est-ce qui s’est passé ? Ce que tu attendais, ce que tu as vu à la place.'}
          </p>
          <textarea
            id="report-message"
            name="fi-text-message"
            rows={6}
            required
            placeholder={
              kind === 'evolution'
                ? 'ex. je voudrais pouvoir trier les oiseaux par famille.'
                : 'ex. après avoir envoyé ma photo, le site a affiché une erreur.'
            }
          />
        </div>

        <div className="report-field">
          <label htmlFor="report-photo">Photo (facultatif)</label>
          <p className="report-help">
            Une capture d’écran ou la photo concernée aide à comprendre (20 Mo maximum).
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
              {photoError}
            </p>
          ) : null}
        </div>

        {detail ? (
          <div className="report-field">
            <span className="report-label">Détail technique joint au message</span>
            <p className="report-detail">{detail}</p>
          </div>
        ) : null}

        <p className="report-help">
          Ton navigateur est indiqué automatiquement. N’écris pas d’information personnelle&nbsp;:
          ton message et la photo éventuelle passent par Forminit, un service externe qui les envoie
          par e-mail à l’auteur du site.
        </p>

        {sendError ? (
          <p className="report-error" role="alert">
            {sendError}
          </p>
        ) : null}

        <button type="submit" className="send-btn report-submit" disabled={sending}>
          {sending ? 'Envoi en cours…' : 'Envoyer le message'}
        </button>
      </form>

      <div className="info-actions">
        <a href="#/credits">Crédits et services</a>
        <a href="#/">Retour à Piou</a>
      </div>
    </article>
  );
}
