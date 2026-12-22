import { useI18n } from './i18n/index.jsx';

export default function HowItWorks() {
  const { t } = useI18n();
  const p = t.howItWorksPage;
  return (
    <article className="info-page">
      <a className="back-link" href="#/">{p.text0}</a>

      <h2>{p.text1}</h2>
      <p className="lead">{p.text2}</p>

      <h3>{p.text3}</h3>
      <ol className="steps">
        <li>
          <strong>{p.text4}</strong>{p.text5}</li>
        <li>
          <strong>{p.text6}</strong>{p.text7}</li>
        <li>
          <strong>{p.text8}</strong>{p.text9}</li>
      </ol>

      <details className="info-details">
        <summary>{p.detailsToggle}</summary>

        <h3>{p.text14}</h3>
        <p>{p.text15}<strong>YOLOS-tiny</strong>{p.text17}</p>
        <ul>
          <li>{p.text18}</li>
          <li>{p.text19}</li>
          <li>{p.text20}</li>
          <li>{p.text21}</li>
          <li>{p.text22}</li>
        </ul>
        <p>{p.text23}</p>
        <p>{p.text24}</p>

        <h3>{p.text25}</h3>
        <p>{p.text26}</p>
        <div className="info-grid">
          <div className="credit-card">
            <h4>{p.text27}</h4>
            <p className="credit-role">{p.text28}</p>
            <p>{p.text29}<strong>{p.text30}</strong>{p.text31}</p>
            <p className="credit-meta">chriamue/bird-species-classifier</p>
          </div>
          <div className="credit-card">
            <h4>BioCLIP</h4>
            <p className="credit-role">{p.text34}</p>
            <p>{p.text35}<strong>{p.text36}</strong>{p.text37}</p>
            <p className="credit-meta">imageomics/bioclip</p>
          </div>
        </div>
        <p>{p.text39}</p>
        <p>{p.text40}</p>

        <h3>{p.text41}</h3>
        <p>{p.text42}</p>
        <p className="formula">{p.text43}</p>
        <ul>
          <li>{p.text44}</li>
          <li>{p.text45}</li>
          <li>{p.text46}</li>
          <li>{p.text47}</li>
        </ul>
        <p>{p.text48}</p>
        <p>{p.geoNote}</p>

        <h3>{p.text49}</h3>
        <p>{p.text50}</p>
        <ul>
          <li>{p.text51}</li>
          <li>{p.text52}</li>
          <li>{p.text53}</li>
        </ul>
        <p>{p.text54}</p>

        <h3>{p.text55}</h3>
        <p>{p.text56}</p>
        <p>{p.text57}</p>
        <ul>
          <li>
            <strong>{p.text58}</strong>{p.text59}</li>
          <li>
            <strong>{p.text60}</strong>{p.text61}</li>
          <li>
            <strong>{p.text62}</strong>{p.text63}</li>
          <li>
            <strong>{p.text64}</strong>{p.text65}</li>
        </ul>
        <p>{p.text66}</p>

        <h3>{p.text67}</h3>
        <div className="info-callout">
          <p>
            <strong>{p.text68}</strong>{p.text69}</p>
        </div>
        <p>{p.text70}<strong>{p.text71}</strong>{p.text72}</p>
        <p>{p.text73}{' '}
          <a href="https://www.gbif.org" target="_blank" rel="noreferrer">
            GBIF
          </a>{' '}{p.text75}</p>
      </details>

      <div className="info-actions">
        <a href="#/credits">{p.text76}</a>
        <a href="#/">{p.text77}</a>
      </div>
    </article>
  );
}
