/* Mode hors ligne : tout est servi depuis le téléphone, la nouvelle version se prépare en arrière-plan. */
var CACHE = "fin-de-mois";
var FICHIERS = ["index.html", "style.css", "calculs.js", "releve.js", "icones.js", "firebase-config.js", "nuage.js", "app.js", "manifest.json", "police.woff2", "icone-180.png", "icone-192.png", "icone-512.png"];

/* Tout ou rien, pour ne jamais mélanger deux versions. Répond true si quelque chose a changé. */
async function telecharger() {
  var tout = await Promise.all(FICHIERS.map(async function (f) {
    var r = await fetch(f, { cache: "no-cache" });
    if (!r.ok) throw new Error(f + " : " + r.status);
    return [f, r];
  }));
  var c = await caches.open(CACHE), change = false;
  for (var x of tout) {
    var vieux = await c.match(x[0]);
    if (vieux && /\.(js|css|html)$/.test(x[0]) && (await vieux.text()) !== (await x[1].clone().text())) change = true;
  }
  await Promise.all(tout.map(function (x) { return c.put(x[0], x[1]); }));
  return change;
}
self.addEventListener("install", function (e) { e.waitUntil(telecharger().then(function () { return self.skipWaiting(); })); });
self.addEventListener("activate", function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener("message", function (e) {
  if (e.data !== "maj") return;
  e.waitUntil(telecharger().then(function (change) { if (change) e.source.postMessage("nouvelle"); }).catch(function () {}));
});
self.addEventListener("fetch", function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(function (c) {
    return c.match(e.request.mode === "navigate" ? "index.html" : e.request, { ignoreSearch: true });
  }).then(function (r) { return r || fetch(e.request); }));
});
