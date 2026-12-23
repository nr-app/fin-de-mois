/* Mode hors ligne. Tout est servi depuis le téléphone ; quand il y a du réseau,
   une nouvelle version est préparée en arrière-plan pour l'ouverture suivante. */
var CACHE = "demi-mot";
var FICHIERS = ["index.html", "style.css", "mots.js", "moteur.js", "huit.js", "app.js", "compte.js", "firebase-config.js", "stats.html", "stats.js", "manifest.json", "logo.svg",
  "police-logo.woff2", "police-titre.woff2", "police-texte.woff2", "icone-180.png", "icone-192.png", "icone-512.png", "icone-masque-512.png"];

/* Tout ou rien : on ne mélange jamais deux versions. */
function telecharger() {
  return Promise.all(FICHIERS.map(function (f) {
    return fetch(f, { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error(f + " : " + r.status);
      return [f, r];
    });
  })).then(function (tout) {
    return caches.open(CACHE).then(function (c) {
      return Promise.all(tout.map(function (x) { return c.put(x[0], x[1]); }));
    });
  });
}

self.addEventListener("install", function (e) {
  e.waitUntil(telecharger().then(function () { return self.skipWaiting(); }));
});
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
/* Demandé par la page une fois qu'elle est entièrement chargée. */
self.addEventListener("message", function (e) {
  if (e.data === "maj") e.waitUntil(telecharger().catch(function () {}));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  var page = e.request.mode === "navigate";
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(page ? (/stats\.html$/.test(u.pathname) ? "stats.html" : "index.html") : e.request, { ignoreSearch: true });
  }).then(function (r) { return r || fetch(e.request); }));
});
