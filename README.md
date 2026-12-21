# Piou — piou-vision

**Piou identifie les oiseaux sur une photo, directement dans ton navigateur.**

Tu envoies une photo (ou tu choisis un exemple), Piou repère l'oiseau, puis te
donne son espèce en français, avec d'autres possibilités et un indice de
confiance. Les photos ne quittent jamais ton appareil : tout le calcul se fait
dans le navigateur, sans serveur ni compte.

## En bref

- **Détection** : Piou trouve jusqu'à 3 oiseaux sur la photo.
- **Identification** : il croise deux modèles d'IA et propose les 3 espèces les
  plus probables, parmi près de 1 000 espèces (dont les oiseaux de France).
- **Confiance** : quand les deux modèles sont d'accord sur la première espèce,
  Piou l'indique (« Les deux modèles sont d'accord »).
- **Famille** : Piou affiche la famille de l'oiseau (Corvidés, Paridés, Sittidés…)
  quand elle est connue, déduite de l'espèce grâce à la taxonomie GBIF.
- **Qualité du site** : un badge en haut de page montre combien des 3 briques
  d'IA sont prêtes (« Qualité complète », « Bonne qualité », « Qualité
  limitée »). Un clic explique ce que cela veut dire.
- **Vie privée** : aucune photo n'est envoyée. Pas de compte, pas de suivi.

### Les 3 briques d'IA

| Brique | Rôle | Modèle |
| --- | --- | --- |
| Repérage | Trouve l'oiseau sur la photo | YOLOS-tiny |
| Premier avis | Classe l'oiseau parmi 525 espèces | EfficientNet (chriamue) |
| Comparaison | Compare la photo à 995 espèces | BioCLIP (encodeur d'image + fichier d'empreintes) |

Le vote est pondéré : BioCLIP compte pour 70 %, EfficientNet pour 30 %. Chaque
brique se charge séparément. Si l'une échoue, l'analyse continue avec les
autres (par exemple, sans la brique de repérage, Piou analyse toute la photo).

## En ligne

Démo : <https://vampigor.github.io/piou-vision/>

Au premier lancement, le navigateur télécharge les modèles (environ 135 Mo)
depuis Hugging Face. Le moteur wasm (environ 26 Mo) vient de jsDelivr. Ils
restent ensuite en cache sur l'appareil. Une analyse prend environ 3 secondes.

## Lancer le projet sur son ordinateur

Il faut Node.js 20.19 ou plus récent (ou 22.12 ou plus récent).

```bash
npm install
npm run dev
```

Ouvre ensuite <http://localhost:3000>.

Autres commandes :

```bash
npm run build     # construit le site dans dist/
npm run preview   # prévisualise le site construit
```

## Déployer sur GitHub Pages

Le projet est prêt pour GitHub Pages :

- `vite.config.js` utilise des chemins relatifs (`base: './'`), donc le site
  fonctionne dans le sous-dossier `/piou-vision/`.
- `.github/workflows/deploy.yml` construit le site et le publie à chaque push
  sur `main`.
- `public/coi-serviceworker.js` ajoute les en-têtes d'isolation (COOP/COEP) que
  GitHub Pages ne permet pas de configurer. Sans eux, le calcul serait plus
  lent (un seul thread) ; avec le service worker, il garde toute sa vitesse.
  Si le service worker est bloqué, le site fonctionne quand même.

Mise en place (une seule fois) :

1. Dans le dépôt : **Settings → Pages → Build and deployment → Source** :
   choisir **GitHub Actions**.
2. Fusionner la branche de travail dans `main` (ou pousser un commit sur `main`).
3. Attendre la fin du workflow « Déployer sur GitHub Pages » dans l'onglet
   **Actions**, puis ouvrir <https://vampigor.github.io/piou-vision/>.

## Déployer sur un autre hébergeur

Le build est un site statique : `npm run build` produit le dossier `dist/`, à
publier tel quel. Si l'hébergeur permet de régler des en-têtes HTTP, ajoute
comme `site/worker.js` :

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

Les fichiers `site/worker.js`, `site/site-id.txt` et `sites-manifest.json`
servent au déploiement actuel sur [Freebuff](https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link)
Sites. Ils ne sont pas utiles ailleurs.

## Structure du projet

```text
.
├─ index.html                    page d'entrée + chargement du service worker
├─ src/
│  ├─ main.jsx                   démarrage de l'application React
│  ├─ App.jsx                    interface : chat, envoi de photo, badge qualité
│  ├─ birdEngine.js              moteur : chargement des modèles, détection, vote
│  ├─ species.js                 noms français et anglais des espèces
│  ├─ icons.jsx                  icônes SVG
│  ├─ styles.css                 styles (mobile et ordinateur)
│  └─ data/
│     ├─ birds.json              liste des espèces (noms)
│     ├─ bioclipSpecies.json     espèces BioCLIP, libellés du petit modèle et famille
│     └─ samples.js              photos d'exemple et leurs crédits
├─ public/
│  ├─ models/bioclip-species.bin empreintes des 995 espèces pour BioCLIP
│  ├─ samples/                   photos d'exemple
│  └─ coi-serviceworker.js       en-têtes COOP/COEP pour GitHub Pages
├─ site/                         configuration Freebuff Sites (worker + id)
├─ sites-manifest.json           configuration Freebuff Sites
├─ .github/workflows/deploy.yml  déploiement automatique sur GitHub Pages
├─ vite.config.js                configuration Vite (build + en-têtes de dev)
├─ LICENSE                       licence MIT
└─ README.md
```

## Technologies

- [React 19](https://react.dev) et [Vite 8](https://vite.dev) pour l'interface
  et le build.
- [Transformers.js](https://github.com/huggingface/transformers.js) pour faire
  tourner les modèles dans le navigateur avec ONNX Runtime Web (wasm).
- Modèles : [BioCLIP](https://huggingface.co/imageomics/bioclip),
  [EfficientNet oiseaux](https://huggingface.co/chriamue/bird-species-classifier),
  [YOLOS-tiny](https://huggingface.co/hustvl/yolos-tiny),
  [BioCLIP vision ONNX](https://huggingface.co/TomHarteveld/bioclip-vision-onnx).

## Limites

Le résultat est indicatif : l'IA peut se tromper, surtout si la photo est
floue, si l'oiseau est petit ou s'il est rare. Certaines espèces n'ont pas
encore de nom français dans la liste. La famille est affichée pour les espèces
présentes dans la table (toutes celles de BioCLIP) ; elle ne l'est pas pour les
espèces reconnues par le seul petit classifieur.

## Licence et crédits

Le code de ce projet est sous [licence MIT](LICENSE). Les modèles téléchargés
gardent leurs propres licences :

- BioCLIP : MIT (Imageomics)
- EfficientNet oiseaux : MIT (chriamue)
- YOLOS-tiny : Apache 2.0 (HUST Vision Lab)
- Transformers.js : Apache 2.0 (Hugging Face)
- Familles d'oiseaux : GBIF Backbone Taxonomy, CC BY 4.0 (GBIF)

Photos d'exemple : Saffron Blaze (CC BY-SA 3.0), Rhododendrites (CC BY-SA 4.0),
Acarpentier (CC BY 3.0) — via Wikimedia Commons.

## Remerciements

Merci à [Freebuff](https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link),
à l'origine de la création de cette application : l'idée, le code et les
améliorations ont été réalisés avec Freebuff.


## Langues / Languages

L’interface est disponible en français et en anglais. La langue du navigateur
est utilisée à la première visite : anglais si elle commence par `en`, français
sinon. Le sélecteur de langue dans l’en-tête permet de changer ce choix, enregistré
dans `localStorage`. Les traductions sont regroupées dans `src/i18n/fr.js` et
`src/i18n/en.js`, sans dépendance supplémentaire.

Piou is available in French and English. It uses the browser language on the
first visit: English if it starts with `en`, French otherwise. The header language
selector saves your preference locally. English identification results use the
English species name when available, otherwise the scientific name.

Pour vérifier / To verify: change languages, reload, test an example photo,
open the information and report pages, then run `npm run build`.
