import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// Ces en-têtes activent le multi-thread WebAssembly (SharedArrayBuffer),
// ce qui rend l'analyse des photos beaucoup plus rapide.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'credentialless',
};

export default defineConfig({
  // Chemins relatifs : le site fonctionne à la racine d'un domaine (Freebuff Sites)
  // comme dans un sous-dossier (GitHub Pages : /piou-vision/).
  base: './',
  plugins: [
    react(),
    {
      // Le wasm d'ONNX Runtime (26 Mo) est chargé depuis jsDelivr : inutile de
      // l'embarquer dans le build (il dépasse la limite de 25 Mo par fichier
      // des hébergeurs statiques).
      name: 'drop-ort-wasm',
      generateBundle(_, bundle) {
        for (const key of Object.keys(bundle)) {
          if (/^assets\/ort-wasm-.*\.wasm$/.test(key)) delete bundle[key];
        }
      },
    },
  ],
  server: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    headers: isolationHeaders,
  },
  preview: {
    host: '0.0.0.0',
    port: 3000,
    strictPort: true,
    headers: isolationHeaders,
  },
});
