(function () {
  "use strict";
  var el = document.getElementById("stats"), jeton, comptes = {}, periode = 30, lignes = [], choisi = null, erreur = "";
  function h(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function n(v) { return typeof v === "number" && isFinite(v) && v > 0 ? v : 0; }
  function pl(x, m) { return x.toLocaleString("fr-FR") + " " + m + (x > 1 ? "s" : ""); }
  function jourFr(j, o) { return new Date(j + "T12:00").toLocaleDateString("fr-FR", o || { weekday: "short", day: "numeric", month: "short" }); }
  function ilYa(k) { var d = new Date(); d.setDate(d.getDate() - k); return Compte.date(d); }
  function somme(l, k) { return l.reduce(function (t, x) { return t + n(x[k]); }, 0); }

  function connexion(pret) {
    el.innerHTML = '<p class="aide">Cette page est réservée à l\'organisateur.</p><p class="erreur" role="alert">' + h(erreur) + '</p><button class="btn fort" id="go"' + (pret ? "" : " disabled") + ">" + (pret ? "Continuer avec Google" : "Chargement") + "</button>";
    document.getElementById("go").onclick = function () { erreur = ""; Compte.google().then(charger).catch(function (e) { erreur = Compte.message(e); connexion(true); }); };
  }

  function charger() {
    el.innerHTML = '<p class="aide">Chargement des stats.</p>';
    return Compte.utilisateur().getIdToken().then(function (t) {
      jeton = t;
      return Promise.all([lireJours(), Compte.appel("GET", "/demimot_comptes?pageSize=300", null, jeton)]);
    }).then(function (r) {
      lignes = r[0]; comptes = {};
      (r[1].documents || []).forEach(function (d) { d = Compte.doc(d); (d.appareils || []).forEach(function (a) { comptes[a] = d.nom; }); });
      peindre();
    }).catch(function (e) {
      if (e.statut !== 403) { erreur = Compte.message(e); connexion(true); return; }
      el.innerHTML = "<p>Accès refusé pour " + h(Compte.utilisateur().email) + '.</p><p class="aide" style="margin:12px 0 20px">Connecte-toi avec le compte organisateur. Si c\'est déjà le bon, les règles Firestore de Demi-Mot ne sont pas encore publiées.</p><button class="btn fort" id="autre">Changer de compte</button>';
      document.getElementById("autre").onclick = function () { firebase.auth().signOut().then(function () { erreur = ""; connexion(true); }); };
    });
  }
  function lireJours() {
    var q = { from: [{ collectionId: "demimot_jours" }], orderBy: [{ field: { fieldPath: "j" }, direction: "DESCENDING" }], limit: 5000 };
    if (periode) q.where = { fieldFilter: { field: { fieldPath: "j" }, op: "GREATER_THAN_OR_EQUAL", value: { stringValue: ilYa(periode - 1) } } };
    return Compte.appel("POST", ":runQuery", { structuredQuery: q }, jeton).then(function (r) {
      return r.filter(function (x) { return x.document; }).map(function (x) { return Compte.doc(x.document); });
    });
  }

  function barres(titre, l, vide) {
    var max = Math.max.apply(null, l.map(function (x) { return x[1]; }).concat(1));
    l = l.filter(function (x) { return x[1]; });
    return '<section class="bloc"><h2>' + titre + "</h2>" + (l.length ? '<ul class="hbar">' + l.map(function (x) { return "<li><span>" + h(x[0]) + "</span><b>" + x[1].toLocaleString("fr-FR") + '</b><i style="width:' + (100 * x[1] / max) + '%"></i></li>'; }).join("") + "</ul>" : '<p class="aide">' + vide + "</p>") + "</section>";
  }

  function peindre() {
    var appareils = {}, themes = {}, parJour = {};
    lignes.forEach(function (d) {
      var a = appareils[d.a] = appareils[d.a] || { a: d.a, l: 0, s: 0, vu: "", os: d.os };
      a.l += n(d.l) + n(d.l8); a.s += n(d.s); if (d.j > a.vu) a.vu = d.j;
      Object.keys(d.t || {}).forEach(function (t) { if (THEMES[t] || t === "perso") themes[t] = (themes[t] || 0) + n(d.t[t]); });
      parJour[d.j] = (parJour[d.j] || 0) + n(d.l) + n(d.l8);
    });
    var l1 = somme(lignes, "l"), l8 = somme(lignes, "l8"), l = l1 + l8, f = somme(lignes, "f") + somme(lignes, "f8"), s = somme(lignes, "s"), nb = Object.keys(appareils).length;
    var debut = lignes.length ? lignes[lignes.length - 1].j : ilYa(0), cols = [], k, mois = !periode && debut < ilYa(45);
    if (mois) {
      var m = {}; Object.keys(parJour).forEach(function (j) { var c = j.slice(0, 7); m[c] = (m[c] || 0) + parJour[j]; });
      var d = new Date(debut.slice(0, 7) + "-01T12:00"), fin = Compte.date().slice(0, 7);
      for (; Compte.date(d).slice(0, 7) <= fin; d.setMonth(d.getMonth() + 1)) { k = Compte.date(d).slice(0, 7); cols.push([jourFr(k + "-01", { month: "long", year: "numeric" }), m[k] || 0]); }
    } else {
      var nbj = periode; if (!nbj) { nbj = 1; while (ilYa(nbj - 1) > debut && nbj < 46) nbj++; nbj = Math.max(nbj, 7); }
      for (k = nbj - 1; k >= 0; k--) cols.push([jourFr(ilYa(k)), parJour[ilYa(k)] || 0]);
    }
    var max = Math.max.apply(null, cols.map(function (c) { return c[1]; }).concat(1)), haut = cols.map(function (c) { return c[1]; }).lastIndexOf(max);
    var vu = choisi != null && cols[choisi] ? choisi : haut < 0 ? cols.length - 1 : haut;
    el.innerHTML = '<div class="puces">' + [[7, "7 jours"], [30, "30 jours"], [0, "Tout"]].map(function (p) { return '<button class="puce" data-p="' + p[0] + '" aria-pressed="' + (p[0] === periode) + '">' + p[1] + "</button>"; }).join("") + "</div>" +
      (l || s ? '<dl class="chiffres"><div><dd>' + l.toLocaleString("fr-FR") + "</dd><dt>" + (l > 1 ? "parties lancées" : "partie lancée") + "</dt></div><div><dd>" + Compte.duree(s) + "</dd><dt>de jeu</dt></div><div><dd>" + nb + "</dd><dt>" + (nb > 1 ? "téléphones" : "téléphone") + "</dt></div><div><dd>" + (l ? (somme(lignes, "n") / l).toLocaleString("fr-FR", { maximumFractionDigits: 1 }) : "0") + "</dd><dt>joueurs par partie</dt></div></dl>" +
        '<p class="aide">' + (f > 1 ? f + " parties jouées" : f + " partie jouée") + " jusqu'au bout" + (l ? ", soit " + Math.min(100, Math.round(100 * f / l)) + " %" : "") + ".</p>" +
        '<section class="bloc"><h2>Parties par ' + (mois ? "mois" : "jour") + '</h2><p class="lecture" aria-live="polite">' + cols[vu][0] + " : <b>" + pl(cols[vu][1], "partie") + '</b></p><div class="vbar">' + cols.map(function (c, i) { return '<button data-c="' + i + '" aria-pressed="' + (i === vu) + '" aria-label="' + c[0] + " : " + pl(c[1], "partie") + '"><i style="height:' + (100 * c[1] / max) + '%"></i></button>'; }).join("") + '</div><div class="barre axe"><span>' + cols[0][0] + "</span><span>" + cols[cols.length - 1][0] + "</span></div></section>" +
        barres("Par jeu", [["Undercover, en manches", l1], ["Mot de passe, en parties", l8]], "Aucune partie sur cette période.") +
        barres("Thèmes d'Undercover", Object.keys(themes).map(function (t) { return [t === "perso" ? "Mes mots" : THEMES[t].nom, themes[t]]; }).sort(function (a, b) { return b[1] - a[1]; }), "Aucune manche sur cette période.") +
        barres("Qui gagne à Undercover", [["Civils", somme(lignes, "gc")], ["Infiltrés", somme(lignes, "gi")], ["Mister White, en devinant", somme(lignes, "gw")]], "Aucune manche terminée sur cette période.") +
        '<section class="bloc"><h2>Téléphones</h2><table><thead><tr><th>Qui</th><th class="n">Parties</th><th class="n">Temps</th></tr></thead><tbody>' + Object.keys(appareils).map(function (a) { return appareils[a]; }).sort(function (a, b) { return b.l - a.l || b.s - a.s; }).map(function (a) {
          return "<tr><td>" + h(comptes[a.a] || "Anonyme " + String(a.a).slice(0, 4)) + "<small>" + h(a.os) + ", vu " + (a.vu === ilYa(0) ? "aujourd'hui" : "le " + jourFr(a.vu, { day: "numeric", month: "short" })) + '</small></td><td class="n">' + a.l + '</td><td class="n">' + Compte.duree(a.s) + "</td></tr>"; }).join("") + "</tbody></table></section>"
        : '<p style="margin-top:20px">Aucune partie sur cette période.</p><p class="aide">Les stats arrivent quand un téléphone joue avec internet, ou dès qu\'il en retrouve.</p>') +
      '<button class="btn" id="maj" style="margin-bottom:30px">Actualiser</button>';
  }
  el.addEventListener("click", function (e) {
    var b = e.target.closest("button"); if (!b) return;
    if (b.dataset.c) { choisi = +b.dataset.c; var y = scrollY; peindre(); scrollTo(0, y); el.querySelector('[data-c="' + choisi + '"]').focus({ preventScroll: true }); }
    else if (b.dataset.p || b.id === "maj") { if (b.dataset.p) periode = +b.dataset.p; choisi = null; charger(); }
  });

  if (!Compte.actif) { el.innerHTML = "<p>Les stats ne sont pas encore branchées : remplis firebase-config.js.</p>"; return; }
  connexion(false);
  Compte.sdk().then(function () { if (Compte.utilisateur()) charger(); else connexion(true); }).catch(function () { el.innerHTML = '<p>Impossible de joindre Google. Vérifie ta connexion internet, puis recharge la page.</p>'; });
})();
