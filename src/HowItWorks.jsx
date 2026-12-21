export default function HowItWorks() {
  return (
    <article className="info-page">
      <a className="back-link" href="#/">
        ← Retour à Piou
      </a>

      <h2>Comment Piou reconnaît un oiseau</h2>
      <p className="lead">
        Piou ne répond qu’à une question&nbsp;: quel oiseau est sur cette photo&nbsp;? Tout se passe
        dans ton navigateur, sans serveur. Voici, étape par étape, ce qui se passe entre le moment
        où tu envoies ta photo et celui où le nom s’affiche.
      </p>

      <h3>Les étapes, en résumé</h3>
      <ol className="steps">
        <li>
          <strong>Repérer.</strong> Un premier modèle trouve les oiseaux sur la photo.
        </li>
        <li>
          <strong>Recadrer.</strong> Chaque oiseau est découpé dans un carré centré sur lui.
        </li>
        <li>
          <strong>Demander deux avis.</strong> Deux modèles regardent le recadrage&nbsp;: EfficientNet
          (525 espèces) et BioCLIP (995 espèces).
        </li>
        <li>
          <strong>Voter.</strong> Les deux avis sont mélangés&nbsp;: 70&nbsp;% pour BioCLIP, 30&nbsp;%
          pour EfficientNet. Les 3 meilleures espèces sont proposées.
        </li>
        <li>
          <strong>Nuancer.</strong> Un pourcentage et une mention (Très probable, Probable,
          Incertain) indiquent la confiance.
        </li>
      </ol>

      <h3>1. Repérer l’oiseau sur la photo</h3>
      <p>
        Piou commence par chercher les oiseaux. C’est le travail de <strong>YOLOS-tiny</strong>, un
        modèle de détection d’objets. Le principe&nbsp;:
      </p>
      <ul>
        <li>la photo est d’abord réduite à 1&nbsp;280 pixels au maximum sur son grand côté&nbsp;;</li>
        <li>
          le modèle regarde l’image et dessine des cadres autour des objets qu’il prend pour des
          oiseaux, avec un score de 0 à 1&nbsp;;
        </li>
        <li>seuls les cadres « oiseau » avec un score d’au moins 0,30 sont gardés&nbsp;;</li>
        <li>
          les cadres qui se chevauchent sont fusionnés&nbsp;: un même oiseau n’est pas compté deux
          fois&nbsp;;
        </li>
        <li>Piou garde au maximum 3 oiseaux, numérotés de gauche à droite.</li>
      </ul>
      <p>
        Si aucun oiseau n’est trouvé, Piou le dit. Tu peux alors choisir «&nbsp;Identifier quand
        même&nbsp;»&nbsp;: il analyse toute la photo, mais le résultat est moins fiable. Si le
        modèle de repérage n’a pas pu se charger, Piou analyse aussi toute la photo, tout seul.
      </p>
      <p>
        Autour de chaque oiseau, Piou découpe un carré avec 18&nbsp;% de marge, puis le
        redimensionne en 320 × 320 pixels. C’est ce petit carré net et centré que les modèles
        d’identification vont regarder.
      </p>

      <h3>2. Demander l’avis de deux modèles</h3>
      <p>
        Sur chaque carré, deux modèles différents donnent leur avis. Ils n’ont ni la même méthode
        ni la même liste d’espèces&nbsp;: c’est ce qui fait leur force.
      </p>
      <div className="info-grid">
        <div className="credit-card">
          <h4>EfficientNet oiseaux</h4>
          <p className="credit-role">Le petit classifieur</p>
          <p>
            Un modèle entraîné pour classer des photos d’oiseaux parmi <strong>525 espèces</strong>
            . Il sort directement un classement&nbsp;: ses 5 espèces les plus probables, avec une
            probabilité pour chacune.
          </p>
          <p className="credit-meta">chriamue/bird-species-classifier</p>
        </div>
        <div className="credit-card">
          <h4>BioCLIP</h4>
          <p className="credit-role">Le grand comparateur</p>
          <p>
            Un modèle capable de reconnaître <strong>995 espèces</strong> sans avoir été entraîné
            spécifiquement sur elles. Il transforme le carré en une «&nbsp;empreinte&nbsp;» de 512
            nombres, puis la compare aux empreintes de texte des 995 espèces (par exemple «&nbsp;a
            photo of a mallard&nbsp;»). Les espèces dont le texte est le plus proche de l’image
            remontent.
          </p>
          <p className="credit-meta">imageomics/bioclip</p>
        </div>
      </div>
      <p>
        Pour BioCLIP, la proximité entre l’image et chaque espèce est mesurée par une similarité
        (de −1 à 1). Elle est multipliée par 100, l’échelle officielle du modèle, puis transformée
        en probabilités qui totalisent 100&nbsp;%. Piou garde les 20 meilleures espèces pour la
        suite.
      </p>
      <p>
        Pour EfficientNet, le modèle est utilisé tel quel&nbsp;: il donne directement ses 5
        meilleures espèces. Les libellés du modèle sont ensuite rapprochés de la liste commune des
        espèces, pour pouvoir comparer les deux avis.
      </p>

      <h3>3. Croiser les deux avis</h3>
      <p>Piou ne choisit pas un modèle au hasard&nbsp;: il combine les deux.</p>
      <p className="formula">score final = 0,7 × avis BioCLIP + 0,3 × avis EfficientNet</p>
      <ul>
        <li>
          BioCLIP pèse plus lourd (70&nbsp;%), car il couvre beaucoup plus d’espèces (995 contre
          525).
        </li>
        <li>
          EfficientNet complète (30&nbsp;%) et peut rattraper une espèce que BioCLIP ne connaît
          pas&nbsp;: 87 espèces de sa liste ne sont pas dans celle de BioCLIP.
        </li>
        <li>
          Si les deux modèles placent la même espèce en tête, Piou l’indique&nbsp;: «&nbsp;Les deux
          modèles sont d’accord&nbsp;». Sinon, l’espèce au meilleur score combiné reste en tête.
        </li>
        <li>
          Piou affiche les 3 meilleures espèces. Les deux suivantes sont visibles sous «&nbsp;Autres
          possibilités&nbsp;».
        </li>
      </ul>
      <p>
        Si l’une des deux briques n’a pas pu se charger, Piou utilise seulement l’autre, sans
        afficher la mention d’accord. S’il n’en reste aucune, il affiche une erreur.
      </p>

      <h3>4. Afficher le résultat avec prudence</h3>
      <p>Le pourcentage affiché est le score final, arrondi. La mention dépend du score&nbsp;:</p>
      <ul>
        <li>«&nbsp;Très probable&nbsp;» à partir de 70&nbsp;%&nbsp;;</li>
        <li>«&nbsp;Probable&nbsp;» à partir de 45&nbsp;%&nbsp;;</li>
        <li>«&nbsp;Incertain&nbsp;» en dessous de 45&nbsp;%.</li>
      </ul>
      <p>
        Quand le meilleur score est inférieur à 35&nbsp;% pour tous les oiseaux de la photo, Piou
        ajoute un message&nbsp;: il n’est pas convaincu. L’oiseau est peut-être trop petit, flou,
        ou tout simplement absent de la photo. Dans tous les cas, le résultat reste indicatif&nbsp;:
        l’IA peut se tromper.
      </p>

      <h3>5. Préparer les modèles et afficher la qualité</h3>
      <p>
        Les modèles ne sont pas dans le site&nbsp;: ils sont téléchargés au premier lancement
        (environ 135 Mo) depuis Hugging Face, puis restent en cache dans ton navigateur. Le moteur
        qui les fait tourner (environ 26 Mo) vient de jsDelivr. Le téléchargement démarre tout
        seul à l’ouverture du site.
      </p>
      <p>
        Les trois briques se chargent séparément et peuvent échouer l’une sans l’autre. Le badge en
        haut de page résume leur état&nbsp;:
      </p>
      <ul>
        <li>
          <strong>Qualité complète</strong>&nbsp;: les 3 briques sont prêtes&nbsp;;
        </li>
        <li>
          <strong>Bonne qualité</strong>&nbsp;: 2 briques sur 3 (par exemple, sans le repérage, qui
          analyse alors toute la photo)&nbsp;;
        </li>
        <li>
          <strong>Qualité limitée</strong>&nbsp;: 1 brique sur 3&nbsp;;
        </li>
        <li>
          <strong>Qualité indisponible</strong>&nbsp;: aucune brique, l’analyse ne peut pas se
          faire.
        </li>
      </ul>
      <p>
        Un clic sur le badge montre l’état de chaque brique. Pour être rapide, le calcul utilise
        plusieurs cœurs du processeur (jusqu’à 4). C’est possible seulement sur une page dite
        «&nbsp;isolée&nbsp;»&nbsp;: GitHub Pages ne permet pas de régler les en-têtes nécessaires,
        alors un petit service worker les ajoute dans le navigateur. S’il est bloqué, le calcul se
        fait sur un seul cœur&nbsp;: plus lent, mais l’analyse fonctionne quand même.
      </p>

      <h3>Et la famille de l’oiseau&nbsp;?</h3>
      <div className="info-callout">
        <p>
          <strong>Piou affiche la famille de l’oiseau quand elle est connue.</strong> Elle est
          déduite de l’espèce reconnue&nbsp;: une fois l’espèce trouvée (par exemple Geai des
          chênes), Piou lit sa famille dans une table de correspondance (ici Corvidés). Les
          modèles d’IA ne prédisent pas la famille.
        </p>
      </div>
      <p>
        En biologie, une <strong>famille</strong> regroupe plusieurs espèces proches. Par exemple,
        le Canard colvert est une espèce de la famille des Anatidés, qui compte aussi les oies et
        les cygnes. Le Faucon pèlerin, lui, appartient à la famille des Falconidés.
      </p>
      <p>
        La table espèce → famille est construite à partir de la taxonomie de référence{' '}
        <a href="https://www.gbif.org" target="_blank" rel="noreferrer">
          GBIF
        </a>{' '}
        (GBIF Backbone Taxonomy, licence CC BY 4.0). Elle couvre toutes les espèces de la liste
        BioCLIP. Pour une espèce absente de la table (par exemple une espèce reconnue par le seul
        petit classifieur), aucune famille n’est affichée. Les noms français des familles sont les
        noms d’usage (Corvidés, Paridés, Sittidés…) ou leur forme française en «&nbsp;-idés&nbsp;».
        La famille s’affiche sous le nom de l’oiseau et à côté des autres possibilités.
      </p>

      <div className="info-actions">
        <a href="#/credits">Crédits&nbsp;: API et modèles</a>
        <a href="#/">Retour à Piou</a>
      </div>
    </article>
  );
}
