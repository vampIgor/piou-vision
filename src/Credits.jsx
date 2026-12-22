import { useI18n } from './i18n/index.jsx';

const CONTRIBUTORS = [
  { name: 'Pedro Joaquim', handle: 'pedro-joaquim244' },
];

function getModels(t) {
  return [
    {
      name: 'YOLOS-tiny',
      href: 'https://huggingface.co/Xenova/yolos-tiny',
      role: t.creditModel1,
      description:
        t.creditModel2,
      author: 'HUST Vision Lab (conversion Xenova)',
      license: 'Apache 2.0',
    },
    {
      name: t.creditModel0,
      href: 'https://huggingface.co/chriamue/bird-species-classifier',
      role: t.creditModel3,
      description:
        t.creditModel4,
      author: 'chriamue',
      license: 'MIT',
    },
    {
      name: 'BioCLIP',
      href: 'https://huggingface.co/imageomics/bioclip',
      role: t.creditModel5,
      description:
        t.creditModel6,
      author: 'Imageomics',
      license: 'MIT',
    },
    {
      name: 'Transformers.js',
      href: 'https://github.com/huggingface/transformers.js',
      role: t.creditModel7,
      description:
        t.creditModel8,
      author: 'Hugging Face',
      license: 'Apache 2.0',
    },
    {
      name: 'ONNX Runtime Web',
      href: 'https://github.com/microsoft/onnxruntime',
      role: t.creditModel9,
      description:
        t.creditModel10,
      author: 'Microsoft',
      license: 'MIT',
    },
  ];
}

export default function Credits() {
  const { t } = useI18n();
  const p = t.creditsPage;
  return (
    <article className="info-page">
      <a className="back-link" href="#/">{p.text0}</a>

      <h2>{p.text1}</h2>
      <p className="lead">{p.text2}</p>

      <h3>{p.text3}</h3>
      <div className="info-grid">
        {getModels(t).map((model) => (
          <div className="credit-card" key={model.name}>
            <h4>
              <a href={model.href} target="_blank" rel="noreferrer">
                {model.name}
              </a>
            </h4>
            <p className="credit-role">{model.role}</p>
            <p>{model.description}</p>
            <p className="credit-meta">
              <span>{model.author}</span>
              <span className="license-tag">{model.license}</span>
            </p>
          </div>
        ))}
      </div>
      <p>{p.text5}<a href="https://react.dev" target="_blank" rel="noreferrer">React 19</a>{' '}{p.text7}<a href="https://vite.dev" target="_blank" rel="noreferrer">Vite 8</a> (MIT).
      </p>

      <h3>{p.text10}</h3>
      <p>{p.text11}{' '}
        <a href="https://www.gbif.org" target="_blank" rel="noreferrer">
          GBIF
        </a>{' '}
        (GBIF Backbone Taxonomy,{' '}
        <a href="https://www.gbif.org/terms" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{p.text15}</p>
      <p>{p.geoText1}{' '}
        <a href="https://www.worldbirdnames.org/" target="_blank" rel="noreferrer">
          IOC World Bird List
        </a>{p.geoText2}
        <a href="https://doi.org/10.15468/adtfvf" target="_blank" rel="noreferrer">
          EBCC Atlas of European Breeding Birds
        </a>{p.geoText3}
        <a href="https://www.gbif.org/terms" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>{p.geoText4}</p>

      <h3>{p.text16}</h3>
      <p>{p.text17}</p>
      <ul>
        <li>
          <strong>
            <a href="https://huggingface.co" target="_blank" rel="noreferrer">
              Hugging Face Hub
            </a>
          </strong>{p.text19}</li>
        <li>
          <strong>
            <a href="https://www.jsdelivr.com" target="_blank" rel="noreferrer">
              jsDelivr
            </a>
          </strong>{p.text21}</li>
        <li>
          <strong>
            <a href="https://forminit.com" target="_blank" rel="noreferrer">
              Forminit
            </a>
          </strong>{p.text23}{' '}
          <a href="#/signaler">{p.text24}</a>{p.text25}</li>
        <li>
          <strong>Wikimedia Commons</strong>{p.text27}</li>
      </ul>
      <div className="info-callout">
        <p>
          <strong>{p.text28}</strong>{p.text29}</p>
      </div>

      <h3>{p.text30}</h3>
      <p>{p.text31}<strong>{p.text32}</strong>{p.text33}{' '}
        <a
          href="https://github.com/vampIgor/piou-vision/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
        >
          LICENSE
        </a>
        .
      </p>
      <p>{p.text36}{' '}
        <a href="https://github.com/vampIgor/piou-vision" target="_blank" rel="noreferrer">
          github.com/vampIgor/piou-vision
        </a>
        .
      </p>

      <h3>{p.text39}</h3>
      <p>{p.text40}{' '}
        <a
          href="https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link"
          target="_blank"
          rel="noreferrer"
        >
          Freebuff
        </a>{p.text42}</p>
      <p>
        {t.contributorsThanks}{' '}
        {CONTRIBUTORS.map((person, index) => (
          <span key={person.handle}>
            {index > 0 ? ', ' : ''}
            <a
              href={`https://github.com/${person.handle}`}
              target="_blank"
              rel="noreferrer"
            >
              {person.name} (@{person.handle})
            </a>
          </span>
        ))}
        .
      </p>

      <div className="info-actions">
        <a href="#/reconnaissance">{p.text43}</a>
        <a href="#/signaler">{p.text44}</a>
        <a href="#/signaler?type=evolution">{p.text45}</a>
        <a href="#/">{p.text46}</a>
      </div>
    </article>
  );
}
