# Piou — piou-vision

**Piou identifies birds in a photo, directly in your browser.**

You send a photo (or pick an example), Piou finds the bird, then gives you its
species in French or English, with other possibilities and a confidence level.
Photos never leave your device: everything runs in the browser, with no server
and no account.

## At a glance

- **Detection**: Piou finds up to 3 birds in the photo.
- **Identification**: it combines two AI models and suggests the 3 most likely
  species, out of nearly 1,000 species (including birds found in France).
- **Confidence**: when both models agree on the top species, Piou says so
  (“Both models agree”). It also shows a confidence label (Very likely, Likely,
  Uncertain).
- **Family**: Piou shows the bird’s family (Corvidae, Paridae, Sittidae… or
  their French names) when known, inferred from the species using the GBIF
  taxonomy.
- **Site quality**: a badge at the top of the page shows how many of the 3 AI
  components are ready (“Full quality”, “Good quality”, “Limited quality”).
  Click it to see what this means.
- **Privacy**: no photo is sent anywhere. No account, no tracking.

### The 3 AI components

| Component | Role | Model |
| --- | --- | --- |
| Detection | Finds the bird in the photo | YOLOS-tiny |
| First opinion | Classifies the bird among 525 species | EfficientNet (chriamue) |
| Comparison | Compares the photo with 995 species | BioCLIP (image encoder + embeddings file) |

The vote is weighted: BioCLIP counts for 70%, EfficientNet for 30%. Each
component loads separately. If one fails, analysis continues with the others
(for example, without detection, Piou analyses the entire photo).

## Online

Demo: <https://vampigor.github.io/piou-vision/>

On the first visit, the browser downloads the models (about 135 MB) from
Hugging Face. The wasm engine (about 26 MB) comes from jsDelivr. They then stay
in the browser cache on the device. An analysis takes about 3 seconds.

## Languages

The interface is available in French, English, Spanish, Portuguese, Simplified
Chinese, Hindi and Arabic. On the first visit, the browser language is used (its
base code: `es-MX` gives `es`); unsupported languages fall back to French. The
language selector in the header changes this choice, saved in `localStorage`
(under `piou-language`). Translations live in `src/i18n/` (`fr.js`, `en.js`,
`es.js`, `pt.js`, `zh.js`, `hi.js`, `ar.js`), with no extra dependency. Arabic
switches the page to right-to-left.

Species names come in French and English only. French results use the French
name when available; other languages use the English name when available,
otherwise the scientific name. Family names are shown in Latin except in
French. Any new visible text must be added to every dictionary.

## Run the project on your computer

Node.js 20.19 or newer is required (or 22.12 or newer).

```bash
npm install
npm run dev
```

Then open <http://localhost:3000>.

Other commands:

```bash
npm run build     # builds the site into dist/
npm run preview   # previews the built site
```

## Deploy to GitHub Pages

The project is ready for GitHub Pages:

- `vite.config.js` uses relative paths (`base: './'`), so the site works in the
  `/piou-vision/` subfolder.
- `.github/workflows/deploy.yml` builds the site and publishes it on every push
  to `main`.
- `public/coi-serviceworker.js` adds the isolation headers (COOP/COEP) that
  GitHub Pages cannot configure. Without them, computation would be slower
  (single thread); with the service worker, it keeps full speed. If the service
  worker is blocked, the site still works.

One-time setup:

1. In the repository: **Settings → Pages → Build and deployment → Source**:
   choose **GitHub Actions**.
2. Merge the working branch into `main` (or push a commit to `main`).
3. Wait for the “Déployer sur GitHub Pages” workflow to finish in the
   **Actions** tab, then open <https://vampigor.github.io/piou-vision/>.

## Deploy to another host

The build is a static site: `npm run build` produces the `dist/` folder, to be
published as is. If the host lets you set HTTP headers, add as `site/worker.js`:

```http
Cross-Origin-Opener-Policy: same-origin
Cross-Origin-Embedder-Policy: credentialless
```

The files `site/worker.js`, `site/site-id.txt` and `sites-manifest.json` are
used for the current deployment on [Freebuff](https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link)
Sites. They are not useful anywhere else.

## Project structure

```text
.
├─ index.html                    entry page + service worker registration
├─ src/
│  ├─ main.jsx                   React app bootstrap
│  ├─ App.jsx                    UI: chat, photo upload, quality badge
│  ├─ birdEngine.js              engine: model loading, detection, voting
│  ├─ species.js                 French and English species names
│  ├─ HowItWorks.jsx             “How Piou identifies a bird” page
│  ├─ Credits.jsx                credits and licenses page
│  ├─ ReportForm.jsx             report form (Forminit)
│  ├─ i18n/                      translations and language provider
│  │  ├─ fr.js, en.js, es.js, pt.js, zh.js, hi.js, ar.js
│  │  └─ index.jsx               language detection, provider and selector list
│  ├─ icons.jsx                  SVG icons
│  ├─ styles.css                 styles (mobile and desktop)
│  └─ data/
│     ├─ birds.json              species list (names)
│     ├─ bioclipSpecies.json     BioCLIP species, small model labels and family
│     └─ samples.js              example photos
├─ public/
│  ├─ models/bioclip-species.bin embeddings of the 995 species for BioCLIP
│  ├─ samples/                   example photos
│  └─ coi-serviceworker.js       COOP/COEP headers for GitHub Pages
├─ site/                         Freebuff Sites configuration (worker + id)
├─ sites-manifest.json           Freebuff Sites configuration
├─ .github/workflows/deploy.yml  automatic deployment to GitHub Pages
├─ vite.config.js                Vite configuration (build + dev headers)
├─ LICENSE                       MIT license
├─ AGENTS.md                     notes for AI contributors
└─ README.md
```

## Technologies

- [React 19](https://react.dev) and [Vite 8](https://vite.dev) for the UI and
  build.
- [Transformers.js](https://github.com/huggingface/transformers.js) to run the
  models in the browser with ONNX Runtime Web (wasm).
- Models: [BioCLIP](https://huggingface.co/imageomics/bioclip),
  [EfficientNet birds](https://huggingface.co/chriamue/bird-species-classifier),
  [YOLOS-tiny](https://huggingface.co/hustvl/yolos-tiny),
  [BioCLIP vision ONNX](https://huggingface.co/TomHarteveld/bioclip-vision-onnx).

## Limitations

The result is indicative: AI can make mistakes, especially if the photo is
blurred, the bird is small or rare. Some species do not have a French name in
the list yet. The family is shown for species present in the table (all BioCLIP
species); it is not shown for species identified only by the small classifier.

## License and credits

The code of this project is under the [MIT license](LICENSE). Downloaded models
keep their own licenses:

- BioCLIP: MIT (Imageomics)
- EfficientNet birds: MIT (chriamue)
- YOLOS-tiny: Apache 2.0 (HUST Vision Lab)
- Transformers.js: Apache 2.0 (Hugging Face)
- Bird families: GBIF Backbone Taxonomy, CC BY 4.0 (GBIF)

Example photos: Saffron Blaze (CC BY-SA 3.0), Rhododendrites (CC BY-SA 4.0),
Acarpentier (CC BY 3.0) — via Wikimedia Commons.

## Acknowledgements

Thanks to [Freebuff](https://freebuff.com/?ref=ref-ed76c375-d191-4998-b6d6-519d7406b506&via=rewards_link),
which started this application: the idea, the code and the improvements were
made with Freebuff.

## Contributors

Thanks to everyone who contributes to Piou:

- [Pedro Joaquim (@pedro-joaquim244)](https://github.com/pedro-joaquim244) —
  mobile-friendly upload hint (#13) and English interface (#15).
