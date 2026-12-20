// Service worker qui ajoute les en-têtes d'isolation (COOP/COEP) aux réponses.
// GitHub Pages ne permet pas de régler ces en-têtes. Ils sont pourtant nécessaires
// au wasm multi-thread (SharedArrayBuffer) d'ONNX Runtime.
// Sur un hébergeur qui les ajoute déjà (site/worker.js, vite.config.js), ce fichier
// n'est pas enregistré : voir le script dans index.html.

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Requête de cache uniquement : la laisser passer telle quelle.
  if (request.cache === 'only-if-cached' && request.mode !== 'same-origin') return;

  event.respondWith(
    fetch(request).then((response) => {
      // Réponse opaque (no-cors) : ses en-têtes ne sont pas lisibles, on la laisse telle quelle.
      if (response.status === 0) return response;

      const headers = new Headers(response.headers);
      headers.set('Cross-Origin-Opener-Policy', 'same-origin');
      headers.set('Cross-Origin-Embedder-Policy', 'credentialless');

      return new Response(response.body, {
        status: response.status,
        statusText: response.statusText,
        headers,
      });
    })
  );
});
