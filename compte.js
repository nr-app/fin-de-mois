/* Statistiques anonymes et connexion Google.
   Rien ici n'est nécessaire pour jouer : sans réseau, tout attend sur le téléphone. */
var Compte = (function () {
  "use strict";
  var CLE = "demi-mot-stats", CFG = window.FIREBASE_CONFIG;
  if (CFG && (!CFG.apiKey || /COLLE/.test(CFG.apiKey + CFG.projectId))) CFG = null;
  var BASE = CFG && "https://firestore.googleapis.com/v1/projects/" + CFG.projectId + "/databases/(default)/documents";
  var T = { id: null, partage: true, info: false, jours: {}, envoye: {}, total: { l: 0, f: 0, s: 0 }, compte: null };
  try { var lu = JSON.parse(localStorage.getItem(CLE)); if (lu) Object.keys(T).forEach(function (k) { if (k in lu) T[k] = lu[k]; }); } catch (e) {}
  if (!T.id) {
    var o = crypto.getRandomValues(new Uint8Array(20));
    T.id = Array.prototype.map.call(o, function (x) { return "abcdefghijklmnopqrstuvwxyz234567"[x % 32]; }).join("");
  }
  function garder() { try { localStorage.setItem(CLE, JSON.stringify(T)); } catch (e) {} }

  function date(d) { d = d || new Date(); return d.getFullYear() + "-" + ("0" + (d.getMonth() + 1)).slice(-2) + "-" + ("0" + d.getDate()).slice(-2); }
  function os() { var u = navigator.userAgent; return /iP(hone|ad|od)/.test(u) || (/Mac/.test(u) && navigator.maxTouchPoints > 1) ? "iPhone" : /Android/.test(u) ? "Android" : "Autre"; }
  function jour() {
    var j = date();
    if (!T.jours[j]) {
      T.jours[j] = { s: 0, l: 0, f: 0, n: 0, gc: 0, gi: 0, gw: 0, l8: 0, f8: 0, t: {} };
      Object.keys(T.jours).sort().slice(0, -60).forEach(function (v) { delete T.jours[v]; delete T.envoye[v]; });
    }
    return T.jours[j];
  }

  /* ---------- Firestore, sans charger de bibliothèque ---------- */
  function coder(v) {
    if (typeof v === "string") return { stringValue: v };
    if (typeof v === "number") return { integerValue: String(Math.round(v)) };
    if (Array.isArray(v)) return { arrayValue: { values: v.map(coder) } };
    var f = {}; Object.keys(v).forEach(function (k) { f[k] = coder(v[k]); }); return { mapValue: { fields: f } };
  }
  function lire(v) {
    if ("integerValue" in v) return +v.integerValue;
    if ("doubleValue" in v) return v.doubleValue;
    if ("stringValue" in v) return v.stringValue;
    if ("arrayValue" in v) return (v.arrayValue.values || []).map(lire);
    if ("mapValue" in v) { var o = {}, f = v.mapValue.fields || {}; Object.keys(f).forEach(function (k) { o[k] = lire(f[k]); }); return o; }
    return null;
  }
  function doc(d) { return lire({ mapValue: d }); }
  function appel(methode, chemin, corps, jeton, garde) {
    var h = {}; if (corps) h["Content-Type"] = "application/json"; if (jeton) h.Authorization = "Bearer " + jeton;
    return fetch(BASE + chemin + (chemin.indexOf("?") < 0 ? "?" : "&") + "key=" + CFG.apiKey, { method: methode, headers: h, body: corps ? JSON.stringify(corps) : undefined, keepalive: !!garde })
      .then(function (r) { if (!r.ok) { var e = new Error("HTTP " + r.status); e.statut = r.status; throw e; } return r.json(); });
  }

  /* Un document par téléphone et par jour, avec le total du jour :
     le renvoyer deux fois ne compte jamais double. */
  var occupe = false, dernier = 0;
  function envoyer(vite) {
    if (!T.partage || !BASE || occupe || navigator.onLine === false || (!vite && Date.now() - dernier < 60000)) return;
    var l = Object.keys(T.jours).filter(function (j) { var d = T.jours[j]; return (d.l || d.l8 || d.s >= 10) && T.envoye[j] !== JSON.stringify(d); });
    if (!l.length) return;
    occupe = true; dernier = Date.now();
    Promise.all(l.map(function (j) {
      var d = T.jours[j], copie = JSON.stringify(d), c = JSON.parse(copie);
      c.l8 = c.l8 || 0; c.f8 = c.f8 || 0; c.a = T.id; c.j = j; c.os = os();
      return appel("PATCH", "/demimot_jours/" + T.id + "_" + j, { fields: coder(c).mapValue.fields }, null, true).then(function () {
        T.envoye[j] = copie;
        if (j < date()) { delete T.jours[j]; delete T.envoye[j]; }
      });
    })).catch(function () {}).then(function () { occupe = false; garder(); });
  }

  /* Temps passé : seulement quand le jeu est à l'écran, et pas si le téléphone est oublié. */
  var geste = Date.now(), avant = Date.now(), JEU = !!document.getElementById("app");
  function battre() {
    var t = Date.now(), d = (t - avant) / 1000; avant = t;
    if (!JEU || !T.partage || document.hidden || t - geste > 600000 || d <= 0) return;
    d = Math.min(d, 10); jour().s += d; T.total.s += d; garder();
  }
  setInterval(battre, 5000);
  ["pointerdown", "keydown"].forEach(function (e) { document.addEventListener(e, function () { geste = Date.now(); }, true); });
  document.addEventListener("visibilitychange", function () { if (document.hidden) { battreFin(); } else { avant = geste = Date.now(); } });
  function battreFin() { var d = Math.min((Date.now() - avant) / 1000, 10); avant = Date.now(); if (JEU && T.partage && d > 0 && Date.now() - geste < 600000) { jour().s += d; T.total.s += d; garder(); } envoyer(true); }
  addEventListener("online", function () { envoyer(true); });
  setTimeout(function () { envoyer(true); }, 3000);

  /* ---------- Connexion Google ---------- */
  var chargement;
  function sdk() {
    if (!CFG) return Promise.reject(new Error("config"));
    return chargement = chargement || ["app", "auth"].reduce(function (p, n) {
      return p.then(function () {
        return new Promise(function (ok, ko) {
          var s = document.createElement("script"); s.src = "https://www.gstatic.com/firebasejs/10.12.2/firebase-" + n + "-compat.js";
          s.onload = ok; s.onerror = ko; document.head.appendChild(s);
        });
      });
    }, Promise.resolve()).then(function () {
      if (!firebase.apps.length) firebase.initializeApp(CFG);
      return new Promise(function (ok) { var fin = firebase.auth().onAuthStateChanged(function () { fin(); ok(firebase.auth()); }); });
    }).catch(function (e) { chargement = null; throw e; });
  }
  function utilisateur() { var u = window.firebase && firebase.apps && firebase.apps.length && firebase.auth().currentUser; return u && !u.isAnonymous ? u : null; }
  function google() {   // à appeler directement dans un clic, une fois sdk() terminé
    return utilisateur() ? Promise.resolve(utilisateur()) : firebase.auth().signInWithPopup(new firebase.auth.GoogleAuthProvider()).then(function (r) { return r.user; });
  }
  function message(e) {
    var c = (e && e.code) || "";
    if (/popup-closed|cancelled-popup/.test(c)) return "Connexion annulée.";
    if (/popup-blocked|not-supported|web-storage/.test(c)) return "Le téléphone a bloqué la fenêtre Google. Ouvre le jeu dans Safari ou Chrome pour te connecter.";
    if (/unauthorized-domain/.test(c)) return "Adresse non autorisée : ajoute " + location.hostname + " dans Firebase > Authentication > Paramètres > Domaines autorisés.";
    if (/network/.test(c)) return "Pas de connexion internet.";
    if (e && e.statut === 403) return "Accès refusé par la base : les règles Firestore de Demi-Mot ne sont pas encore publiées.";
    return "La connexion n'a pas abouti. Réessaie dans un instant.";
  }
  function fiche(u, jeton) { return appel("GET", "/demimot_comptes/" + u.uid, null, jeton).then(doc, function (e) { if (e.statut === 404) return {}; throw e; }); }
  function relier() {
    return google().then(function (u) {
      return u.getIdToken().then(function (jeton) {
        return fiche(u, jeton).then(function (f) {
          var a = (f.appareils || []).filter(function (x) { return x !== T.id; }).slice(-9).concat(T.id), nom = (u.displayName || "Joueur").slice(0, 40);
          return appel("PATCH", "/demimot_comptes/" + u.uid, { fields: coder({ nom: nom, appareils: a }).mapValue.fields }, jeton).then(function () {
            return appel("GET", "/demimot_jours?pageSize=1", null, jeton).then(function () { return true; }, function () { return false; });
          }).then(function (orga) { T.compte = { nom: nom, orga: orga }; garder(); });
        });
      });
    });
  }
  function delier() {
    var u = utilisateur();
    var p = !u ? Promise.resolve() : u.getIdToken().then(function (jeton) {
      return fiche(u, jeton).then(function (f) {
        var a = (f.appareils || []).filter(function (x) { return x !== T.id; });
        return a.length ? appel("PATCH", "/demimot_comptes/" + u.uid, { fields: coder({ nom: f.nom, appareils: a }).mapValue.fields }, jeton) : appel("DELETE", "/demimot_comptes/" + u.uid, null, jeton);
      });
    }).then(function () { return firebase.auth().signOut(); });
    return p.then(function () { T.compte = null; garder(); });
  }

  garder();
  return {
    etat: T, actif: !!CFG, sdk: sdk, google: google, utilisateur: utilisateur, relier: relier, delier: delier, message: message, appel: appel, doc: doc, date: date,
    vuInfo: function () { if (!T.info) { T.info = true; garder(); } },
    partager: function (oui) { T.partage = oui; if (!oui) { T.jours = {}; T.envoye = {}; } avant = Date.now(); garder(); },
    lancer: function (g) {
      if (!T.partage) return;
      var d = jour(); d.l++; d.n += g.joueurs.length; d.t[g.theme] = (d.t[g.theme] || 0) + 1; T.total.l++; garder(); envoyer();
    },
    lancerHuit: function (n) { if (!T.partage) return; var d = jour(); d.l8 = (d.l8 || 0) + 1; d.n += n; T.total.l++; garder(); envoyer(); },
    finirHuit: function () { if (!T.partage) return; var d = jour(); d.f8 = (d.f8 || 0) + 1; T.total.f++; garder(); envoyer(true); },
    finir: function (g) {
      if (!T.partage) return;
      var d = jour(); d.f++; d[g.gagnant === "civils" ? "gc" : g.gagnant === "white" ? "gw" : "gi"]++; T.total.f++; garder(); envoyer(true);
    },
    duree: function (s) { var m = Math.round(s / 60); return m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + ("0" + m % 60).slice(-2) : ""); }
  };
})();
