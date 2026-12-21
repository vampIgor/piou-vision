# AGENTS.md

Notes for AI coding agents working on Piou.

## Language

- New contributions to source files must be in English: code, comments,
  identifiers and documentation.
- Existing comments are mostly in French. Leave them as they are, unless you
  change the code they describe; then write the new comment in English.
- Visible UI text must not be hardcoded. Add it to every dictionary in
  `src/i18n/` (`fr`, `en`, `es`, `pt`, `zh`, `hi`, `ar`) with the same keys, and
  read it through `useI18n()`.

## Project

- Static React 19 + Vite 8 app (Piou) that identifies birds in photos in the
  browser. No backend, account, tracking or analytics.
- Photos and results never leave the device. The only outgoing data is the
  report form (Forminit), when the user submits it.
- Models (YOLOS-tiny, EfficientNet birds, BioCLIP) run locally with
  Transformers.js / ONNX Runtime Web. First load downloads about 135 MB, then
  the browser caches them. Keep the COOP/COEP service worker and offline
  behaviour intact.
- Species and family data live in `src/data/`; keep existing field names
  (`sci`, `fr`, `en`, `family`…). The family table comes from GBIF (CC BY 4.0).
- Demo: <https://vampigor.github.io/piou-vision/>, deployed by GitHub Actions
  on every push to `main`.

## Workflow

- `npm install`, `npm run dev` (port 3000) and `npm run build`; the build must
  pass before you finish.
- Keep changes small and focused. Avoid new dependencies unless they are
  really needed.
- Open a pull request; do not push directly to `main`.
