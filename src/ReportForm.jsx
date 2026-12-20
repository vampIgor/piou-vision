import { useState } from 'react';

// FormSubmit transmet le formulaire par e-mail, sans compte à créer pour l'utilisateur.
// Le premier envoi déclenche un e-mail d'activation à cette adresse.
const FORM_ENDPOINT = 'https://formsubmit.co/boly38+piouForm@gmail.com';
// FormSubmit accepte 10 Mo au total par envoi : on garde une marge pour le texte.
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

function returnUrl() {
  return `${window.location.origin}${window.location.pathname}#/signaler?envoye=1`;
}

function ReportSent() {
  return (
    <>
      <div className="report-done" role="status">
        <h3>Merci pour ton message</h3>
        <p>
          Ton message est parti par e-mail. Il sera lu dès que possible. Si une réponse est
          nécessaire, elle arrivera par e-mail.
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
  const sent = params?.get('envoye') === '1';
  const detail = params?.get('detail') || '';
  const [kind, setKind] = useState(params?.get('type') === 'evolution' ? 'evolution' : 'probleme');
  const [photoError, setPhotoError] = useState('');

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
      setPhotoError('Cette photo est trop lourde (8 Mo maximum). Choisis une image plus légère.');
      event.target.value = '';
    } else {
      setPhotoError('');
    }
  };

  return (
    <article className="info-page">
      <a className="back-link" href="#/">
        ← Retour à Piou
      </a>

      <h2>Signaler un problème ou proposer une évolution</h2>
      <p className="lead">
        Tu n’as pas besoin de compte GitHub. Écris ton message ci-dessous&nbsp;: il part par e-mail
        vers l’auteur de Piou.
      </p>

      <form
        className="report-form"
        action={FORM_ENDPOINT}
        method="POST"
        encType="multipart/form-data"
      >
        <input type="hidden" name="_subject" value="Piou : message depuis le site" />
        <input type="hidden" name="_template" value="table" />
        <input type="hidden" name="_captcha" value="false" />
        <input type="hidden" name="_next" value={returnUrl()} />
        {/* Piège à robots : un humain ne remplit jamais ce champ. */}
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
          name="navigateur"
          value={typeof navigator !== 'undefined' ? navigator.userAgent : ''}
        />
        {detail ? <input type="hidden" name="detail_technique" value={detail} /> : null}

        <div className="report-field">
          <label htmlFor="report-kind">Type de message</label>
          <select
            id="report-kind"
            name="type"
            value={kind}
            onChange={(event) => setKind(event.target.value)}
          >
            <option value="probleme">Un problème</option>
            <option value="evolution">Une idée d’évolution</option>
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
            name="message"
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
            Une capture d’écran ou la photo concernée aide à comprendre (8 Mo maximum).
          </p>
          <input
            id="report-photo"
            name="photo"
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
          ce message est envoyé par e-mail via FormSubmit, un service externe.
        </p>

        <button type="submit" className="send-btn report-submit">
          Envoyer le message
        </button>
      </form>

      <div className="info-actions">
        <a href="#/credits">Crédits et services</a>
        <a href="#/">Retour à Piou</a>
      </div>
    </article>
  );
}
