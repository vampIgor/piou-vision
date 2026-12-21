const MODELS = [
  {
    name: 'YOLOS-tiny',
    href: 'https://huggingface.co/Xenova/yolos-tiny',
    role: 'Repère les oiseaux sur la photo',
    description:
      'Détecteur d’objets. La version utilisée est une conversion quantifiée (q8) de hustvl/yolos-tiny, pour aller plus vite dans le navigateur.',
    author: 'HUST Vision Lab (conversion Xenova)',
    license: 'Apache 2.0',
  },
  {
    name: 'EfficientNet oiseaux',
    href: 'https://huggingface.co/chriamue/bird-species-classifier',
    role: 'Classe l’oiseau parmi 525 espèces',
    description:
      'Le « petit classifieur ». Il regarde le carré de l’oiseau et donne ses 5 espèces les plus probables. Il pèse 30 % dans le score final.',
    author: 'chriamue',
    license: 'MIT',
  },
  {
    name: 'BioCLIP',
    href: 'https://huggingface.co/imageomics/bioclip',
    role: 'Compare la photo à 995 espèces',
    description:
      'Modèle zéro-shot : il transforme l’image en empreinte et la compare aux empreintes de texte des espèces. Le site utilise son encodeur d’image au format ONNX (TomHarteveld/bioclip-vision-onnx) et un fichier d’empreintes par espèce, public/models/bioclip-species.bin (995 × 512 nombres). Il pèse 70 % dans le score final.',
    author: 'Imageomics',
    license: 'MIT',
  },
  {
    name: 'Transformers.js',
    href: 'https://github.com/huggingface/transformers.js',
    role: 'Fait tourner les modèles dans le navigateur',
    description:
      'Bibliothèque qui télécharge les modèles, les garde en cache et lance les calculs. C’est elle qui relie l’interface aux modèles d’IA.',
    author: 'Hugging Face',
    license: 'Apache 2.0',
  },
  {
    name: 'ONNX Runtime Web',
    href: 'https://github.com/microsoft/onnxruntime',
    role: 'Moteur de calcul des modèles',
    description:
      'Exécute les modèles au format ONNX avec WebAssembly. Le fichier .wasm (environ 26 Mo) est chargé depuis jsDelivr, dans une version figée.',
    author: 'Microsoft',
    license: 'MIT',
  },
];

export default function Credits() {
  return (
    <article className="info-page">
      <a className="back-link" href="#/">
        ← Retour à Piou
      </a>

      <h2>Crédits&nbsp;: API, modèles et licences</h2>
      <p className="lead">
        Piou s’appuie sur des modèles d’intelligence artificielle libres et sur quelques services
        en ligne. Voici lesquels, à quoi ils servent, qui les a faits et sous quelle licence.
      </p>

      <h3>Modèles et outils d’IA</h3>
      <div className="info-grid">
        {MODELS.map((model) => (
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
      <p>
        Outils de l’interface&nbsp;: <a href="https://react.dev" target="_blank" rel="noreferrer">React 19</a>{' '}
        (MIT) et <a href="https://vite.dev" target="_blank" rel="noreferrer">Vite 8</a> (MIT).
      </p>

      <h3>Noms et familles d’oiseaux</h3>
      <p>
        Les noms français et anglais des espèces viennent des jeux de données des modèles
        (EfficientNet oiseaux et BioCLIP). La famille de chaque oiseau (Corvidés, Paridés…) est
        déduite de son espèce avec la taxonomie de référence{' '}
        <a href="https://www.gbif.org" target="_blank" rel="noreferrer">
          GBIF
        </a>{' '}
        (GBIF Backbone Taxonomy,{' '}
        <a href="https://www.gbif.org/terms" target="_blank" rel="noreferrer">
          CC BY 4.0
        </a>
        ). La table espèce → famille est embarquée dans le site&nbsp;: aucune donnée n’est demandée
        à GBIF pendant l’analyse. Les noms français des familles reprennent les noms d’usage ou
        leur forme française en «&nbsp;-idés&nbsp;».
      </p>

      <h3>API et services en ligne</h3>
      <p>Piou contacte seulement ces services&nbsp;:</p>
      <ul>
        <li>
          <strong>
            <a href="https://huggingface.co" target="_blank" rel="noreferrer">
              Hugging Face Hub
            </a>
          </strong>
          &nbsp;: le site y télécharge les modèles d’IA et le processeur d’images au premier
          lancement (environ 135 Mo). Aucune photo n’est envoyée à ce service.
        </li>
        <li>
          <strong>
            <a href="https://www.jsdelivr.com" target="_blank" rel="noreferrer">
              jsDelivr
            </a>
          </strong>
          &nbsp;: réseau de diffusion (CDN) qui fournit le moteur WebAssembly d’ONNX Runtime
          (environ 26 Mo), dans une version figée.
        </li>
        <li>
          <strong>
            <a href="https://forminit.com" target="_blank" rel="noreferrer">
              Forminit
            </a>
          </strong>
          &nbsp;: utilisé seulement si tu envoies un message avec le{' '}
          <a href="#/signaler">formulaire de signalement</a>. Ton message, la photo que tu ajoutes
          éventuellement, ton navigateur et le détail technique sont alors transmis à Forminit, qui
          les envoie par e-mail à l’auteur du site. Les messages sont hébergés dans l’Union
          européenne.
        </li>
        <li>
          <strong>Wikimedia Commons</strong>&nbsp;: source des trois photos d’exemple. Crédits&nbsp;:
          Saffron Blaze (CC BY-SA 3.0), Rhododendrites (CC BY-SA 4.0) et Acarpentier (CC BY 3.0).
        </li>
      </ul>
      <div className="info-callout">
        <p>
          <strong>Aucune photo d’identification n’est envoyée.</strong> Piou n’envoie ni ta photo,
          ni un extrait, ni le résultat à un serveur pendant l’analyse. Seul le formulaire de
          signalement, si tu l’utilises, envoie ton message et la photo que tu y ajoutes. Il n’y a
          ni compte, ni cookie de suivi, ni publicité. Une fois les modèles téléchargés, l’analyse
          fonctionne sans réseau.
        </p>
      </div>

      <h3>Licences</h3>
      <p>
        Le code de Piou est sous <strong>licence MIT</strong>. Les modèles d’IA, eux, gardent leur
        propre licence (indiquée dans la liste ci-dessus). La table des familles vient de GBIF
        Backbone Taxonomy (CC BY 4.0), voir «&nbsp;Noms et familles d’oiseaux&nbsp;». Le texte de la
        licence MIT du projet est dans le fichier{' '}
        <a
          href="https://github.com/vampIgor/piou-vision/blob/main/LICENSE"
          target="_blank"
          rel="noreferrer"
        >
          LICENSE
        </a>
        .
      </p>
      <p>
        Le code source complet est sur{' '}
        <a href="https://github.com/vampIgor/piou-vision" target="_blank" rel="noreferrer">
          github.com/vampIgor/piou-vision
        </a>
        .
      </p>

      <h3>Remerciements</h3>
      <p>
        Piou a été créé avec{' '}
        <a
          href="https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link"
          target="_blank"
          rel="noreferrer"
        >
          Freebuff
        </a>
        . Merci aussi aux auteurs des modèles, des bibliothèques et des photos libres utilisés.
      </p>

      <div className="info-actions">
        <a href="#/reconnaissance">Comment Piou reconnaît un oiseau</a>
        <a href="#/signaler">Signaler un problème</a>
        <a href="#/signaler?type=evolution">Proposer une évolution</a>
        <a href="#/">Retour à Piou</a>
      </div>
    </article>
  );
}
