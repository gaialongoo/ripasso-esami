/* service worker del sito di ripasso: funziona anche offline.
   La pagina arriva prima dalla rete (così gli aggiornamenti si vedono subito) e, senza rete, dalla cache;
   le librerie dai CDN vengono dalla cache e si aggiornano in sottofondo. VERSIONE la scrive genera_quiz.py. */
const VERSIONE = "eb7f85d66d";
const CACHE = "ripasso-" + VERSIONE;
const PAGINE = ["./", "index.html", "manifest.webmanifest", "icona-192.png", "icona-512.png"];
const LIBRERIE = [
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.css",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/katex.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/KaTeX/0.16.9/contrib/auto-render.min.js",
  "https://cdnjs.cloudflare.com/ajax/libs/highlight.js/11.9.0/highlight.min.js",
  "https://cdn.jsdelivr.net/npm/mermaid@10.9.1/dist/mermaid.min.js",
];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(async c => {
    await c.addAll(PAGINE);
    await Promise.all(LIBRERIE.map(u => c.add(new Request(u, {mode: "no-cors"})).catch(() => {})));
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith("ripasso-") && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.hostname === "api.github.com" || url.hostname.endsWith("githubusercontent.com")) return;
  if (url.hostname.includes("pyodide") || url.pathname.includes("/pyodide/")) return;   // Python: troppo pesante da tenere offline
  if (url.origin === self.location.origin) {
    // rete prima, cache se offline
    e.respondWith(fetch(req).then(r => {
      if (r.ok) { const copia = r.clone(); caches.open(CACHE).then(c => c.put(req.mode === "navigate" ? "index.html" : req, copia)); }
      return r;
    }).catch(() => caches.match(req.mode === "navigate" ? "index.html" : req, {ignoreSearch: true})));
    return;
  }
  // CDN e font: cache prima, aggiornamento in sottofondo
  e.respondWith(caches.open(CACHE).then(async c => {
    const inCache = await c.match(req);
    const rete = fetch(req).then(r => { if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; }).catch(() => inCache);
    return inCache || rete;
  }));
});
