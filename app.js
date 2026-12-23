(function () {
  "use strict";
  var C = window.Calculs;
  var CATS = {
    courses: ["Courses", "#2f7d4f"], restos: ["Restos", "#c2571a"], logement: ["Logement", "#24589c"], voiture: ["Voiture", "#4a5568"], gasoil: ["Gasoil", "#8c5a00"],
    transport: ["Transport", "#0f7a8a"], abos: ["Abos", "#7a3fa8"], loisirs: ["Loisirs", "#b8336a"], sport: ["Sport", "#8a6a00"],
    shopping: ["Shopping", "#a0439a"], sante: ["Santé", "#c0392b"], cadeaux: ["Cadeaux", "#93451f"], autre: ["Autre", "#64707f"]
  };
  var COLS = ["ops", "recs", "objs", "reglages"];
  var app = document.getElementById("app"), feuille = document.getElementById("feuille"), toast = document.getElementById("toast");
  var data = vide(), page = "mois", decalage = 0, user = null, local = false, arret = null, recu = {}, serveur = {}, enImport = false, annuler = null, minuteur = 0, form = null, derniereErreur = "";

  function vide() { return { ops: {}, recs: {}, objs: {}, reglages: {} }; }
  function h(t) { return String(t == null ? "" : t).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function ic(n) { return '<svg class="i" viewBox="0 0 24 24" aria-hidden="true">' + window.ICONES[n] + "</svg>"; }
  var F0 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR", maximumFractionDigits: 0 }), F2 = new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" });
  function eur(c) { return (c % 100 ? F2 : F0).format(c / 100); }
  function rond(c) { return F0.format(Math.trunc(c / 100)); }
  function saisie(c) { return (c / 100).toFixed(c % 100 ? 2 : 0).replace(".", ","); }
  function dateFr(d, o) { return new Intl.DateTimeFormat("fr-FR", Object.assign({ timeZone: "UTC" }, o)).format(new Date(d + "T00:00:00Z")).replace(/(^| )1 (?=[a-zé])/, "$11er "); }
  function court(d) { return dateFr(d, { day: "numeric", month: "short" }); }
  function maj1(s) { return s.charAt(0).toUpperCase() + s.slice(1); }
  function nomJour(d) {
    var e = C.ecart(C.aujourdhui(), d);
    return e === 0 ? "Aujourd'hui" : e === -1 ? "Hier" : e === 1 ? "Demain" : maj1(dateFr(d, { weekday: "long", day: "numeric", month: "long" }));
  }
  function id() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 8); }
  function regl() { return Object.assign({ s: 1, b: {}, res: {} }, data.reglages.g); }
  function reserves() { var r = regl(), o = {}; Object.keys(r.res).forEach(function (k) { if (r.res[k] && r.b[k]) o[k] = r.b[k]; }); return o; }
  function derniere() { var p = C.paies(data); return p[p.length - 1] || null; }
  function per(n) { return C.periodePaie(data, C.aujourdhui(), n) || C.periode(C.aujourdhui(), regl().s, n); }
  function nomPeriode(p, bref) {
    if (derniere()) return maj1(dateFr(C.plus(p.debut, Math.floor(C.ecart(p.debut, p.fin) / 2)), bref ? { month: "short" } : { month: "long", year: "numeric" }));
    if (regl().s === 1) return maj1(dateFr(p.debut, bref ? { month: "short" } : { month: "long", year: "numeric" }));
    return bref ? court(p.debut) : court(p.debut) + " – " + court(p.fin);
  }

  /* ---------- Sauvegarde ---------- */
  function lireLocal() { try { return Object.assign(vide(), JSON.parse(localStorage.getItem("fdm-donnees") || "{}")); } catch (e) { return vide(); } }
  function garder() {
    try { localStorage.setItem("fdm-donnees", JSON.stringify(data)); } catch (e) { dire("Le téléphone refuse d'enregistrer. Quitte la navigation privée."); }
  }
  function memo(k, v) { try { if (v === undefined) return localStorage.getItem(k); if (v === null) localStorage.removeItem(k); else localStorage.setItem(k, v); } catch (e) { return null; } }
  function ecrire(col, i, v) {
    data[col][i] = v;
    if (local) garder(); else window.Nuage.ecrire(user.uid, col, i, v).catch(erreurNuage);
  }
  function effacer(col, i) {
    delete data[col][i];
    if (local) garder(); else window.Nuage.effacer(user.uid, col, i).catch(erreurNuage);
  }
  function erreurNuage(e) {
    var m = e && e.code === "permission-denied"
      ? "Accès refusé par Firebase. Vérifie que ton adresse (" + (user ? user.email : "") + ") est bien celle écrite dans les règles Firestore."
      : "La sauvegarde en ligne a échoué (" + ((e && e.code) || "erreur inconnue") + ").";
    if (m !== derniereErreur) { derniereErreur = m; dessiner(); }
  }
  function brancher(u) {
    user = u; local = false; data = vide(); recu = {}; serveur = {}; derniereErreur = "";
    arret = window.Nuage.ecouter(u.uid, COLS, function (col, v, duServeur) {
      data[col] = v; recu[col] = true; if (duServeur) serveur[col] = true;
      if (COLS.every(function (c) { return serveur[c]; })) importer();
      if (COLS.every(function (c) { return recu[c]; })) dessiner();
    }, erreurNuage);
    dessiner();
  }
  /* Première connexion : ce qui a été saisi sur le téléphone part en ligne. */
  function importer() {
    if (enImport || !memo("fdm-donnees")) return;
    var l = lireLocal(), liste = [];
    COLS.forEach(function (c) { Object.keys(l[c]).forEach(function (i) { if (!data[c][i]) liste.push([c, i, l[c][i]]); }); });
    enImport = true;
    window.Nuage.envoyer(user.uid, liste).then(function () { memo("fdm-donnees", null); if (liste.length) dire("Tes données du téléphone sont en ligne."); }, erreurNuage).then(function () { enImport = false; });
  }

  function dire(t, action, fn) {
    clearTimeout(minuteur); annuler = fn || null;
    toast.innerHTML = "<span>" + h(t) + "</span>" + (action ? '<button data-a="toast">' + h(action) + "</button>" : "");
    toast.className = "on"; if (action !== "Recharger") minuteur = setTimeout(function () { toast.className = ""; }, action ? 6000 : 3500);
  }

  /* ---------- Écrans ---------- */
  function dessiner() {
    if (!user && !local) return accueil();
    var pret = local || COLS.every(function (c) { return recu[c]; });
    if (!pret) {
      app.innerHTML = '<div class="accueil" data-etat="vide"><h1>Fin<br>de mois</h1><p role="status">' + h(derniereErreur || "Je récupère tes données…") + "</p>" + (derniereErreur ? '<button class="btn" data-a="sortir">Se déconnecter</button>' : "") + "</div>";
      return;
    }
    var p = per(decalage), b = C.bilan(data, p, C.aujourdhui(), reserves());
    var etat = !b.revenus ? "vide" : b.reste < 0 ? "rouge" : b.enCours && b.parJour < 1000 ? "serre" : "bien";
    var hautEl = document.querySelector(".haut"), y = window.scrollY;
    app.dataset.etat = etat;
    app.innerHTML = '<div class="haut"><div>' + barre(p) + (page === "mois" ? hero(p, b) : titre(p, b)) + "</div></div><main>" +
      (derniereErreur ? '<p class="info trop" role="alert">' + h(derniereErreur) + "</p>" : "") +
      { mois: vMois, cats: vCats, abos: vAbos, epargne: vEpargne }[page](p, b) + "</main>" + nav();
    var coul = getComputedStyle(app).getPropertyValue("--etat").trim();
    document.querySelector('meta[name="theme-color"]').content = coul;
    if (hautEl) window.scrollTo(0, y);
  }
  function barre(p) {
    var fleches = page === "mois" || page === "cats";
    return '<div class="barre">' + (fleches
      ? '<button data-a="recule" aria-label="Mois précédent">' + ic("gauche") + '</button><span class="mois">' + h(nomPeriode(p)) + '</span><button data-a="avance" aria-label="Mois suivant">' + ic("droite") + "</button>"
      : '<span style="height:44px"></span>') + '<button data-a="reglages" aria-label="Réglages">' + ic("reglages") + "</button></div>";
  }
  function hero(p, b) {
    var t, montant, suite;
    if (!b.revenus) {
      t = "Dépenses du mois"; montant = b.depenses;
      suite = "Ajoute ta paie pour voir ce qu'il te reste.";
    } else {
      t = b.enCours ? "Il te reste" : decalage < 0 ? (b.reste < 0 ? "Fini à découvert de" : "Il t'est resté") : "Il te restera"; montant = b.reste;
      if (b.enCours && b.reste < 0) { t = "Tu dépasses de"; montant = -b.reste; suite = "Tout compris, jusqu'au " + dateFr(p.fin, { day: "numeric", month: "long" }) + "."; }
      else if (b.enCours && derniere()) suite = b.joursRestants === 1 ? "Ta paie doit arriver." : "Soit " + rond(b.parJour) + " par jour, paie dans " + b.joursRestants + " jours.";
      else if (b.enCours) suite = b.joursRestants === 1 ? "Dernier jour avant le mois suivant." : "Soit " + rond(b.parJour) + " par jour pendant " + b.joursRestants + " jours.";
      else { suite = decalage < 0 ? "Mois terminé le " + dateFr(p.fin, { day: "numeric", month: "long" }) + "." : "D'après ce qui est déjà prévu."; if (b.reste < 0) montant = -b.reste; if (decalage > 0 && b.reste < 0) t = "Il te manquera"; }
    }
    var n = C.ecart(p.debut, p.fin) + 1, max = 1, jours = [], i;
    for (i = 0; i < n; i++) { var d = C.plus(p.debut, i), k = b.jours[d] || { fait: 0, prevu: 0 }; jours.push([d, k]); max = Math.max(max, k.fait + k.prevu); }
    var barres = jours.map(function (x) {
      var k = x[1], tot = k.fait + k.prevu, hh = tot > 0 ? Math.max(9, Math.sqrt(tot / max) * 100) : 0;
      return "<i" + (x[0] === C.aujourdhui() ? ' class="auj"' : "") + ">" + (tot > 0 ? '<b class="' + (k.prevu ? "prevu" : "") + '" style="height:' + hh.toFixed(0) + '%"></b>' : '<b class="rien"></b>') + "</i>";
    }).join("");
    var s = rond(montant);
    return '<div class="reste"><h1>' + t + '</h1><p class="gros' + (s.length > 7 ? " long" : "") + '">' + s + '</p><p class="suite">' + suite + "</p></div>" +
      '<div class="regle" role="img" aria-label="Dépenses jour par jour. Barres pleines : dépensé. Barres vides : prévu.">' + barres + '</div><div class="reperes"><span>' + h(court(p.debut)) + "</span><span>" + h(court(p.fin)) + "</span></div>";
  }
  function titre(p, b) {
    var auj = C.aujourdhui(), t, s;
    if (page === "cats") { t = eur(b.depenses); s = b.depAVenir ? "de dépenses, dont " + eur(b.depAVenir) + " à venir" : "de dépenses sur le mois"; }
    if (page === "abos") { var m = C.coutMensuel(data.recs, "d", auj); t = eur(m) + " par mois"; s = "Tes prélèvements coûtent " + rond(m * 12) + " par an."; if (!m) { t = "Abonnements"; s = "Tout ce qui revient chaque mois ou chaque année."; } }
    if (page === "epargne") { var tot = Object.keys(data.objs).reduce(function (x, i) { return x + C.objectif(data, i, auj).total; }, 0); t = eur(tot); s = "de côté en tout"; }
    return '<div class="titre-page"><h1>' + t + "</h1><p>" + s + "</p></div>";
  }
  function nomLigne(l) { return l.n || (l.t === "r" ? "Revenu" : l.t === "e" ? (l.m < 0 ? "Repris sur " : "Mis de côté : ") + (data.objs[l.c] ? data.objs[l.c].n : "épargne") : (CATS[l.c] || CATS.autre)[0]); }
  function pastille(t, c) {
    var k = CATS[c] ? c : "autre";
    return '<span class="past" style="--c:' + (t === "r" ? "#0a5c48" : t === "e" ? "#1f6f8b" : CATS[k][1]) + '">' + ic(t === "r" ? "revenu" : t === "e" ? "epargne" : k) + "</span>";
  }
  function ligne(l, sous) {
    var futur = l.d > C.aujourdhui(), s = sous || [l.t === "d" && l.n ? (CATS[l.c] || CATS.autre)[0] : "", l.rec ? (data.recs[l.rec].f === "a" ? "chaque année" : "chaque mois") : l.p ? "nouveau mois" : ""].filter(Boolean).join(", ");
    var m = l.t === "r" ? "+ " + eur(l.m) : l.t === "e" && l.m < 0 ? "+ " + eur(-l.m) : eur(l.m);
    return '<button class="ligne' + (futur ? " futur" : "") + '" data-a="modif" data-col="' + (l.rec ? "recs" : "ops") + '" data-id="' + h(l.rec || l.id) + '">' + pastille(l.t, l.c) +
      '<span class="txt"><strong>' + h(nomLigne(l)) + "</strong>" + (s ? '<span class="doux">' + h(maj1(s)) + "</span>" : "") + '</span><span class="mt' + (m[0] === "+" ? " plus" : "") + '">' + m + "</span></button>";
  }
  function parJour(lignes) {
    var out = "", der = "";
    lignes.forEach(function (l) { if (l.d !== der) { der = l.d; out += '<p class="jour">' + h(nomJour(l.d)) + "</p>"; } out += ligne(l); });
    return out;
  }
  function vMois(p, b) {
    var auj = C.aujourdhui(), av = b.lignes.filter(function (l) { return l.d > auj; }).reverse(), fait = b.lignes.filter(function (l) { return l.d <= auj; });
    var o = "";
    if (local) o += '<div class="info">Tes données sont gardées sur ce téléphone seulement.<br><button class="lien" data-a="reglages">Les sauvegarder avec Google</button></div>';
    o += '<div class="trois"><div><span>Revenus</span><strong>' + eur(b.revenus) + "</strong></div><div><span>Dépenses</span><strong>" + eur(b.depenses) + "</strong></div><div><span>De côté</span><strong>" + eur(b.epargne) + "</strong></div></div>";
    var der = derniere();
    if (der && !decalage && C.ecart(auj, der.p) <= 5) o += '<div class="info">Paie prévue vers le ' + h(court(der.p)) + '.<br><button class="lien" data-a="paie">J\'ai reçu ma paie</button></div>';
    if (!b.lignes.length) return o + '<div class="vide"><h2>Rien sur ce mois</h2><p>Commence par ta dernière paie : ton mois ira d\'une paie à l\'autre. Ajoute ensuite ce que tu paies tous les mois, puis tes dépenses au fil des jours.</p><button class="btn" data-a="paie">Ajouter ma paie</button><button class="btn second" data-a="ajout">Ajouter une dépense</button></div>';
    var rs = Object.keys(b.reserves);
    if (rs.length) o += "<section><h2>Gardé pour</h2>" + rs.map(function (k) {
      return '<button class="ligne futur" data-a="cat" data-id="' + k + '">' + pastille("d", k) + '<span class="txt"><strong>' + CATS[k][0] + '</strong><span class="doux">Déjà retiré du reste</span></span><span class="mt">' + eur(b.reserves[k]) + "</span></button>";
    }).join("") + "</section>";
    if (av.length) {
      var dt = [b.depAVenir ? eur(b.depAVenir) + " à payer" : "", b.revAVenir ? eur(b.revAVenir) + " à recevoir" : ""].filter(Boolean).join(", ");
      o += '<section><div class="tete"><h2>À venir</h2><span class="doux">' + dt + "</span></div>" + parJour(av) + '<p class="doux" style="padding-top:8px">Déjà compté dans le reste.</p></section>';
    }
    if (fait.length) o += "<section><h2>Passé</h2>" + parJour(fait) + "</section>";
    return o;
  }
  function vCats(p, b) {
    var bud = regl().b, prec = C.bilan(data, per(decalage - 1), C.aujourdhui()).cats, o = "";
    var ks = Object.keys(CATS).filter(function (k) { return b.cats[k] || bud[k]; }).sort(function (x, y) { return (b.cats[y] || 0) - (b.cats[x] || 0); });
    var max = Math.max.apply(null, ks.map(function (k) { return b.cats[k] || 0; }).concat(1)), autres = Object.keys(CATS).filter(function (k) { return ks.indexOf(k) < 0; });
    if (!ks.length) o += '<div class="vide"><h2>Pas encore de dépense</h2><p>Dès que tu en ajoutes une, tu vois ici où part ton argent.</p><button class="btn" data-a="ajout">Ajouter une dépense</button></div>';
    else o += "<section><h2>Par catégorie</h2>" + ks.map(function (k) {
      var v = b.cats[k] || 0, lim = bud[k], part = lim ? Math.min(1, v / lim) : v / max, av = prec[k] || 0, s;
      if (lim) s = v > lim ? '<span class="doux trop">Budget dépassé de ' + eur(v - lim) + "</span>" : '<span class="doux">Reste ' + eur(lim - v) + " sur " + eur(lim) + "</span>";
      else s = '<span class="doux">' + (b.depenses ? Math.round(v / b.depenses * 100) : 0) + " % du mois" + (av ? ", " + eur(av) + " le mois d'avant" : "") + "</span>";
      return '<button class="ligne cat" data-a="cat" data-id="' + k + '">' + pastille("d", k) + '<span class="txt"><div><strong>' + CATS[k][0] + '</strong><span class="mt">' + eur(v) + '</span></div><span class="jauge"><i style="width:' + (part * 100).toFixed(1) + "%;--c:" + (lim && v > lim ? "var(--rouge)" : CATS[k][1]) + '"></i></span>' + s + "</span></button>";
    }).join("") + "</section>";
    var six = [-5, -4, -3, -2, -1, 0].map(function (n) { return { n: decalage + n, p: per(decalage + n) }; });
    six.forEach(function (x) { x.v = C.bilan(data, x.p, C.aujourdhui()).depenses; });
    var mx = Math.max.apply(null, six.map(function (x) { return x.v; }).concat(1));
    o += '<section><h2>Sur six mois</h2><div class="histo">' + six.map(function (x) {
      return '<button data-a="aller" data-n="' + x.n + '"' + (x.n === decalage ? ' class="ici"' : "") + "><span>" + rond(x.v) + '</span><i style="height:' + (x.v / mx * 90).toFixed(0) + 'px"></i><span>' + h(nomPeriode(x.p, true)) + "</span></button>";
    }).join("") + "</div></section>";
    o += '<section><h2>Relevé bancaire</h2><p class="doux" style="margin-bottom:10px">Ajoute tes opérations depuis le fichier CSV de ta banque.</p><button class="btn second" data-a="import">Importer un relevé</button></section>';
    if (autres.length) o += '<section><h2>Fixer un budget</h2><p class="doux">Une limite par mois. Touche aussi une catégorie au-dessus pour en ajouter une.</p><div class="grille" style="margin-top:8px">' + autres.map(function (k) {
      return '<button data-a="cat" data-id="' + k + '" style="display:grid;justify-items:center;gap:4px;padding:8px 0;font-size:13px">' + pastille("d", k) + CATS[k][0] + "</button>";
    }).join("") + "</div></section>";
    return o;
  }
  function vAbos() {
    var auj = C.aujourdhui(), l = Object.keys(data.recs).map(function (i) { return { i: i, r: data.recs[i], d: C.prochaine(data.recs[i], auj) }; }).filter(function (x) { return x.d; }).sort(function (a, b) { return a.d < b.d ? -1 : 1; });
    function bloc(t, nom) {
      var x = l.filter(function (y) { return y.r.t === t; });
      return x.length ? "<section><h2>" + nom + "</h2>" + x.map(function (y) {
        return ligne({ rec: y.i, t: t, m: y.r.m, c: y.r.c, n: y.r.n, d: auj }, (y.r.f === "a" ? "Chaque année, le " + dateFr(y.d, { day: "numeric", month: "long" }) : derniere() ? "Une fois par paie, vers le " + y.r.j : "Chaque mois, prochain le " + court(y.d)));
      }).join("") + "</section>" : "";
    }
    var o = bloc("d", "Prélèvements") + bloc("r", "Revenus réguliers") + bloc("e", "Épargne automatique");
    return (o || '<div class="vide"><h2>Rien de régulier pour l\'instant</h2><p>Loyer, assurance, Netflix, salaire : ajoute-les une fois, ils se notent tout seuls à la bonne date.</p></div>') + '<div style="margin-top:20px"><button class="btn' + (o ? " second" : "") + '" data-a="ajout" data-f="m">Ajouter un abonnement</button></div>';
  }
  function vEpargne() {
    var auj = C.aujourdhui(), ks = Object.keys(data.objs), o = ks.map(function (i) {
      var x = data.objs[i], c = C.objectif(data, i, auj), s = !c.manque ? "Objectif atteint." : "Il manque " + eur(c.manque) + (c.parMois ? ", soit " + rond(c.parMois + 99) + " par mois jusqu'en " + dateFr(x.date, { month: "long", year: "numeric" }) : "") + ".";
      return '<button class="objectif" data-a="objectif" data-id="' + h(i) + '"><span class="l"><strong>' + h(x.n) + "</strong><span>" + Math.floor(c.part * 100) + ' %</span></span><span class="jauge"><i style="width:' + (c.part * 100).toFixed(1) + '%"></i></span><span class="l"><span><b>' + eur(c.total) + "</b> sur " + eur(x.cible) + '</span></span><span class="doux">' + s + "</span></button>";
    }).join("");
    return (o || '<div class="vide"><h2>Donne-toi un objectif</h2><p>Des vacances, un apport, une réserve : fixe un montant et une date, l\'appli calcule combien mettre par mois.</p></div>') +
      '<div style="margin-top:20px">' + (o ? '<button class="btn" data-a="ajout" data-t="e">Mettre de côté</button>' : "") + '<button class="btn' + (o ? " second" : "") + '" data-a="objectif">Créer un objectif</button></div>';
  }
  function nav() {
    function b(p, i, t) { return '<button data-a="page" data-p="' + p + '"' + (page === p ? ' aria-current="page"' : "") + ">" + ic(i) + t + "</button>"; }
    return "<nav><div>" + b("mois", "mois", "Mois") + b("cats", "cats", "Dépenses") + '<button class="ajout" data-a="ajout" aria-label="Ajouter">' + ic("plus") + "</button>" + b("abos", "abos", "Abonnements") + b("epargne", "epargne", "Épargne") + "</div></nav>";
  }
  function accueil(err) {
    document.querySelector('meta[name="theme-color"]').content = "#0a5c48"; delete app.dataset.etat;
    app.innerHTML = '<div class="accueil"><h1>Fin<br>de mois</h1><p>Tes dépenses, tes abonnements, et ce qu\'il te reste jusqu\'au prochain salaire.</p><button class="btn" data-a="google">Se connecter avec Google</button><button class="btn second" data-a="local">Essayer sans compte</button><p class="erreur" role="alert">' + h(err || "") + "</p></div>";
  }

  /* ---------- Feuilles ---------- */
  function ouvrir(t, corps) {
    feuille.innerHTML = '<form class="feuille" novalidate><header><h2 id="titre-feuille">' + h(t) + '</h2><button type="button" data-a="fermer" aria-label="Fermer">' + ic("fermer") + "</button></header>" + corps + "</form>";
    if (!feuille.open) feuille.showModal();
    feuille.scrollTop = 0;
  }
  function fermer() { form = null; if (feuille.open) feuille.close(); }
  function choix(nom, opts, v) { return '<div class="choix">' + opts.map(function (o) { return '<label><input type="radio" name="' + nom + '" value="' + o[0] + '"' + (o[0] === v ? " checked" : "") + ">" + o[1] + "</label>"; }).join("") + "</div>"; }
  function champ(l, attr) { return '<label class="champ"><span>' + l + "</span><input " + attr + "></label>"; }

  function feuilleLigne(col, i, def) {
    var x = i ? data[col][i] : Object.assign({ t: "d", m: 0, c: "", n: "", f: "" }, def), auj = C.aujourdhui();
    var rep = col === "recs", d = i ? (rep ? C.prochaine(x, auj) || x.debut : x.d) : auj, objs = Object.keys(data.objs);
    var passe = rep && i && C.occurrences(x, x.debut, C.plus(auj, -1)).length > 0;
    form = { type: "ligne", col: i ? col : null, id: i };
    ouvrir(i ? "Modifier" : "Ajouter",
      choix("t", [["d", "Dépense"], ["r", "Revenu"], ["e", "Épargne"]], x.t) +
      '<label class="montant"><input name="m" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Montant en euros" value="' + (x.m ? saisie(Math.abs(x.m)) : "") + '"><span>€</span></label>' +
      '<fieldset data-si="d"><legend class="legende">Catégorie</legend><div class="grille">' + Object.keys(CATS).map(function (k) {
        return '<label style="--c:' + CATS[k][1] + '"><input type="radio" name="c" value="' + k + '"' + (x.t === "d" && x.c === k ? " checked" : "") + ">" + pastille("d", k) + CATS[k][0] + "</label>";
      }).join("") + "</div></fieldset>" +
      '<div data-si="e">' + (objs.length ? '<label class="champ"><span>Objectif</span><select name="o">' + objs.map(function (k) { return '<option value="' + h(k) + '"' + (x.c === k ? " selected" : "") + ">" + h(data.objs[k].n) + "</option>"; }).join("") + '</select></label><div class="champ">' + choix("sens", [["1", "Mettre de côté"], ["-1", "Reprendre"]], x.m < 0 ? "-1" : "1") + "</div>"
        : '<p class="info">Il te faut d\'abord un objectif.<br><button type="button" class="lien" data-a="objectif">Créer un objectif</button></p>') + "</div>" +
      (i ? "" : '<div data-si="r"><p class="info">Ta paie démarre un nouveau mois.<br><button type="button" class="lien" data-a="paie">C\'est ma paie</button></p></div>') +
      champ("Nom (facultatif)", 'name="n" maxlength="60" autocomplete="off" enterkeyhint="done" value="' + h(x.n) + '"') +
      (i ? "" : '<fieldset><legend class="legende">Ça revient ?</legend>' + choix("f", [["", "Une seule fois"], ["m", "Chaque mois"], ["a", "Chaque année"]], x.f || "") + "</fieldset>") +
      champ('<span id="nom-date">' + (rep && i ? "Prochaine date" : "Date") + "</span>", 'type="date" name="d" required value="' + d + '"') +
      (passe ? '<fieldset><legend class="legende">Appliquer le changement</legend>' + choix("p", [["", "À partir de maintenant"], ["1", "Au passé aussi"]], "") + "</fieldset>" : "") +
      '<p class="erreur" role="alert"></p><button class="btn">' + (i ? "Enregistrer" : "Ajouter") + "</button>" +
      (i ? '<button type="button" class="btn danger" data-a="' + (passe ? "arreter" : "supprimer") + '">' + (passe ? "Arrêter à partir de maintenant" : "Supprimer") + "</button>" + (passe ? '<button type="button" class="btn danger" data-a="supprimer">Supprimer, passé compris</button>' : "") : ""));
    montrer(); if (!i) feuille.querySelector("[name=m]").focus();
  }
  function feuillePaie(i) {
    var x = i ? data.ops[i] : { m: 0, d: C.aujourdhui(), p: "" };
    form = { type: "paie", id: i };
    ouvrir(i ? "Modifier ma paie" : "Ma paie",
      '<label class="montant"><input name="m" inputmode="decimal" autocomplete="off" placeholder="0" aria-label="Montant net en euros" value="' + (x.m ? saisie(x.m) : "") + '"><span>€</span></label>' +
      '<p class="doux" style="text-align:center">Le net versé sur ton compte</p>' +
      champ("Reçue le", 'type="date" name="d" required value="' + x.d + '"') + champ("Prochaine paie vers le", 'type="date" name="p" required value="' + (x.p || C.plusMois(x.d, 1)) + '"') +
      '<p class="doux" style="margin-top:6px">Ton mois dure jusqu\'à la prochaine paie. Si elle arrive plus tôt ou plus tard, il s\'ajuste quand tu l\'ajoutes.</p>' +
      '<p class="erreur" role="alert"></p><button class="btn">' + (i ? "Enregistrer" : "Démarrer le mois") + "</button>" + (i ? '<button type="button" class="btn danger" data-a="supprimer">Supprimer</button>' : ""));
    if (i) form.col = "ops";
    if (!i) feuille.querySelector("[name=m]").focus();
  }
  function validerPaie() {
    var m = C.lireMontant(val("m")), d = val("d"), p = val("p"), re = /^20\d\d-\d\d-\d\d$/, i = form.id;
    if (!m) return rate("Écris le montant, par exemple 1500.");
    if (!re.test(d) || !re.test(p)) return rate("Choisis les deux dates.");
    if (d > C.aujourdhui()) return rate("Ajoute ta paie une fois qu'elle est arrivée.");
    if (p <= d || C.ecart(d, p) > 70) return rate("La prochaine paie doit tomber dans les deux mois qui suivent.");
    if (Object.keys(data.ops).some(function (k) { return k !== i && data.ops[k].p && data.ops[k].d === d; })) return rate("Tu as déjà une paie à cette date.");
    ecrire("ops", i || id(), { t: "r", m: m, c: "", n: "Paie", d: d, p: p }); decalage = 0; page = "mois"; fermer(); dessiner(); dire(i ? "Enregistré." : "Nouveau mois démarré.");
  }
  function montrer() {
    var t = val("t"); feuille.querySelectorAll("[data-si]").forEach(function (e) { e.hidden = e.dataset.si !== t; });
    var nd = document.getElementById("nom-date"); if (nd && form && !form.id) nd.textContent = val("f") ? "Première date" : "Date";
  }
  function val(n) { var e = feuille.querySelector('[name="' + n + '"]:checked') || feuille.querySelector('select[name="' + n + '"],input[name="' + n + '"]:not([type=radio])'); return e ? e.value.trim() : ""; }
  function rate(t) { feuille.querySelector(".erreur").textContent = t; }

  function validerLigne() {
    var t = val("t"), m = C.lireMontant(val("m")), d = val("d"), f = form.col ? (form.col === "recs" ? data.recs[form.id].f : "") : val("f");
    if (!m) return rate("Écris un montant, par exemple 12,50.");
    var c = t === "d" ? val("c") : t === "e" ? val("o") : "";
    if (t === "d" && !c) return rate("Choisis une catégorie.");
    if (t === "e" && !c) return rate("Crée d'abord un objectif.");
    if (!/^\d{4}-\d\d-\d\d$/.test(d) || d < "2000-01-01" || d > "2100-01-01") return rate("Choisis une date.");
    if (t === "e" && val("sens") === "-1") m = -m;
    var x = { t: t, m: m, c: c, n: val("n") };
    if (!f) { x.d = d; ecrire("ops", form.id || id(), x); }
    else {
      x.f = f; x.fin = null;
      if (form.id) {
        var r = C.modifier(data.recs[form.id], x, d, C.aujourdhui(), val("p") === "1", form.id);
        ecrire("recs", form.id, r.garde); if (r.ajoute) ecrire("recs", id(), r.ajoute);
      } else { var j = d.split("-").map(Number); x.j = j[2]; x.mo = j[1]; x.debut = d; ecrire("recs", id(), x); }
    }
    var ajout = !form.id; fermer(); dessiner(); dire(ajout ? "Ajouté." : "Enregistré.");
  }
  function supprimer(col, i) {
    var v = data[col][i], suite = [];
    effacer(col, i);
    if (col === "objs") Object.keys(data.recs).forEach(function (k) {
      var r = data.recs[k]; if (r.t === "e" && r.c === i && C.prochaine(r, C.aujourdhui())) { suite.push([k, r]); ecrire("recs", k, Object.assign({}, r, { fin: C.plus(C.aujourdhui(), -1) })); }
    });
    fermer(); dessiner();
    dire("Supprimé.", "Annuler", function () { ecrire(col, i, v); suite.forEach(function (s) { ecrire("recs", s[0], s[1]); }); dessiner(); });
  }
  function feuilleObjectif(i) {
    var x = i ? data.objs[i] : { n: "", cible: 0, date: "", depart: 0 };
    form = { type: "objectif", id: i };
    ouvrir(i ? "Modifier l'objectif" : "Nouvel objectif",
      champ("Nom", 'name="n" maxlength="40" autocomplete="off" placeholder="Vacances" value="' + h(x.n) + '"') +
      '<div class="deux">' + champ("Montant à atteindre", 'name="m" inputmode="decimal" autocomplete="off" placeholder="1 200" value="' + (x.cible ? saisie(x.cible) : "") + '"') + champ("Déjà de côté", 'name="dep" inputmode="decimal" autocomplete="off" placeholder="0" value="' + (x.depart ? saisie(x.depart) : "") + '"') + "</div>" +
      champ("Pour quand (facultatif)", 'type="date" name="d" value="' + h(x.date) + '"') +
      '<p class="erreur" role="alert"></p><button class="btn">' + (i ? "Enregistrer" : "Créer l'objectif") + "</button>" + (i ? '<button type="button" class="btn danger" data-a="supprimer">Supprimer</button>' : ""));
  }
  function validerObjectif() {
    var n = val("n"), m = C.lireMontant(val("m")), dep = val("dep") ? C.lireMontant(val("dep")) : 0;
    if (!n) return rate("Donne un nom à ton objectif.");
    if (!m) return rate("Écris le montant à atteindre, par exemple 1200.");
    if (dep === null) return rate("Le montant déjà de côté n'est pas lisible.");
    ecrire("objs", form.id || id(), { n: n, cible: m, depart: dep, date: val("d") }); fermer(); page = "epargne"; dessiner(); dire("Enregistré.");
  }
  function feuilleCat(k) {
    var l = C.bilan(data, per(decalage), C.aujourdhui()).lignes.filter(function (x) { return x.t === "d" && x.c === k; }), lim = regl().b[k];
    form = { type: "cat", id: k };
    ouvrir(CATS[k][0], champ("Budget par mois (vide = pas de limite)", 'name="m" inputmode="decimal" autocomplete="off" placeholder="200" value="' + (lim ? saisie(lim) : "") + '"') + '<label class="coche"><input type="checkbox" name="res"' + (regl().res[k] ? " checked" : "") + '><span>Garder cet argent dès le début du mois<span class="doux">Il est retiré du reste, même pas encore dépensé.</span></span></label><p class="erreur" role="alert"></p><button class="btn">Enregistrer le budget</button>' + (l.length ? "<section>" + "<h2>" + h(nomPeriode(per(decalage))) + "</h2>" + parJour(l).replace(/<button /g, '<button type="button" ') + "</section>" : ""));
  }
  function validerCat() {
    var t = val("m"), m = t ? C.lireMontant(t) : 0; if (m === null) return rate("Écris un montant, par exemple 200.");
    var r = regl(), b = Object.assign({}, r.b); if (m) b[form.id] = m; else delete b[form.id];
    var res = Object.assign({}, r.res); if (m && feuille.querySelector("[name=res]").checked) res[form.id] = true; else delete res[form.id];
    ecrire("reglages", "g", Object.assign({}, r, { b: b, res: res })); fermer(); dessiner(); dire(m ? "Budget enregistré." : "Budget retiré.");
  }
  function configOk() { var c = window.FIREBASE_CONFIG; return !!(c && c.apiKey && Object.keys(c).every(function (k) { return c[k] !== "COLLE-ICI"; })); }
  function feuilleReglages() {
    var o = ""; form = { type: "reglages" };
    for (var i = 1; i <= 28; i++) o += "<option" + (i === regl().s ? " selected" : "") + ">" + i + "</option>";
    var compte = !local ? '<p class="info">Connecté avec ' + h(user.email) + '</p><button type="button" class="btn second" data-a="sortir" style="margin-top:10px">Se déconnecter</button>'
      : configOk() ? '<p class="info">Connecte-toi pour retrouver tes données sur un autre téléphone. Ce que tu as déjà saisi sera envoyé.</p><button type="button" class="btn" data-a="google" style="margin-top:10px">Se connecter avec Google</button>'
        : '<p class="info">La connexion Google n\'est pas encore branchée. Il reste à remplir <b>firebase-config.js</b>, comme expliqué dans LISEZ-MOI.</p>';
    ouvrir("Réglages", (derniere() ? '<p class="info">Ton mois va d\'une paie à l\'autre. Prochaine prévue vers le ' + h(court(derniere().p)) + '.<br><button type="button" class="lien" data-a="paie">J\'ai reçu ma paie</button></p>' : '<label class="champ"><span>Mon mois commence le</span><select name="s">' + o + '</select></label><p class="doux" style="margin-top:6px">Ou ajoute ta paie : ton mois ira alors d\'une paie à l\'autre.</p>') + '<fieldset><legend class="legende">Sauvegarde</legend>' + compte + '<p class="erreur" role="alert"></p></fieldset><button type="button" class="btn second" data-a="import">Importer un relevé bancaire</button><button type="button" class="btn second" data-a="export">Exporter vers Excel (CSV)</button>');
  }
  /* ---------- Relevé bancaire ---------- */
  var releve = null;
  function choisirReleve() {
    var f = document.createElement("input"); f.type = "file"; f.id = "fichier-releve"; f.hidden = true; document.body.appendChild(f);
    f.addEventListener("change", function () {
      var x = f.files[0]; f.remove(); if (!x) return;
      x.arrayBuffer().then(function (b) {
        var o = new Uint8Array(b), r = o[0] === 0x50 || o[0] === 0xd0 || o[0] === 0x25 ? null : window.Releve.lire(window.Releve.texte(o));
        if (!r) return feuilleErreur("Je ne reconnais pas ce fichier. Sur le site de ta banque, choisis bien le format CSV, pas PDF ni Excel.");
        if (!r.ops.length) return feuilleErreur("Ce relevé ne contient aucune opération lisible.");
        releve = { l: window.Releve.preparer(r.ops, data, C.aujourdhui()), ratees: r.ratees, tout: false };
        if (!vues().length) releve.tout = true;
        feuilleReleve();
      }).catch(function () { feuilleErreur("Impossible de lire ce fichier."); });
    });
    f.click();
  }
  function feuilleErreur(t) { form = { type: "reglages" }; ouvrir("Importer un relevé", '<p class="info" role="alert">' + h(t) + '</p><button type="button" class="btn" data-a="import" style="margin-top:16px">Choisir un autre fichier</button>'); }
  function vues() { var d = per(0).debut; return releve.l.filter(function (x) { return !x.deja && (releve.tout || x.d >= d); }).sort(function (a, b) { return a.d < b.d ? 1 : a.d > b.d ? -1 : 0; }); }
  function feuilleReleve() {
    form = { type: "releve" };
    var v = vues(), deja = releve.l.filter(function (x) { return x.deja; }).length;
    var infos = [deja ? deja + " déjà importée" + (deja > 1 ? "s" : "") : "", releve.ratees ? releve.ratees + " ligne" + (releve.ratees > 1 ? "s" : "") + " illisible" + (releve.ratees > 1 ? "s" : "") + " à noter à la main" : ""].filter(Boolean).join(", ");
    ouvrir("Importer un relevé", choix("tout", [["", "Ce mois-ci"], ["1", "Tout le fichier"]], releve.tout ? "1" : "") +
      '<p class="doux" style="margin-top:10px">Décoche ce que tu ne veux pas ajouter.' + (infos ? " " + infos + "." : "") + "</p>" +
      (v.length ? v.map(function (x) {
        var o = x.t === "r" ? [["r", "Revenu"], ["paie", "Ma paie"]] : Object.keys(CATS).map(function (k) { return [k, CATS[k][0]]; });
        return '<div class="op"><input type="checkbox" aria-label="Ajouter ' + h(x.n) + '" data-op="' + x.id + '"' + (x.ok ? " checked" : "") + '><div class="txt"><strong>' + h(x.n) + '</strong><span class="doux">' + h(court(x.d)) + (x.note ? ", " + h(x.note.charAt(0).toLowerCase() + x.note.slice(1)) : "") + '</span></div><div class="fin"><b' + (x.t === "r" ? ' class="plus"' : "") + ">" + (x.t === "r" ? "+ " : "") + eur(x.m) + '</b><select aria-label="Catégorie de ' + h(x.n) + '" data-cat="' + x.id + '">' + o.map(function (y) { return '<option value="' + y[0] + '"' + (y[0] === x.c ? " selected" : "") + ">" + y[1] + "</option>"; }).join("") + "</select></div></div>";
      }).join("") : '<p class="info">Rien de nouveau ici.</p>') +
      '<p class="erreur" role="alert"></p><button class="btn" id="btn-releve"></button>');
    compter();
  }
  function compter() { var n = vues().filter(function (x) { return x.ok; }).length, b = document.getElementById("btn-releve"); b.disabled = !n; b.textContent = n ? "Ajouter " + n + " opération" + (n > 1 ? "s" : "") : "Rien à ajouter"; }
  function validerReleve() {
    var v = vues(), r = regl(), mots = Object.assign({}, r.mots), appris = false, ign = ((data.reglages.ign || {}).l || []).slice(), n = 0;
    v.forEach(function (x) {
      var k = ign.indexOf(x.id);
      if (!x.ok) { if (k < 0 && !x.note) ign.push(x.id); return; }
      if (k >= 0) ign.splice(k, 1);
      var o = { t: x.t, m: x.m, c: x.t === "d" ? x.c : "", n: x.n, d: x.d };
      if (x.c === "paie") { o.p = C.plusMois(x.d, 1); o.n = "Paie"; }
      if (x.t === "d" && x.c !== x.devine) { var c = window.Releve.cle(x.n); if (c) { mots[c] = x.c; appris = true; } }
      ecrire("ops", x.id, o); n++;
    });
    if (appris) ecrire("reglages", "g", Object.assign({}, r, { mots: mots }));
    ecrire("reglages", "ign", { l: ign.slice(-500) });
    releve = null; fermer(); decalage = 0; dessiner(); dire(n + (n > 1 ? " opérations ajoutées." : " opération ajoutée."));
  }
  function exporter() {
    var l = C.lignes(data, "2000-01-01", C.aujourdhui()), T = { d: "Dépense", r: "Revenu", e: "Épargne" };
    var q = function (s) { s = String(s); if (/^[=+\-@\t]/.test(s)) s = "'" + s; return '"' + s.replace(/"/g, '""') + '"'; };
    var csv = "\ufeffDate;Type;Catégorie;Nom;Montant\r\n" + l.map(function (x) { return [x.d.split("-").reverse().join("/"), T[x.t], q(x.t === "d" ? (CATS[x.c] || CATS.autre)[0] : x.t === "e" && data.objs[x.c] ? data.objs[x.c].n : ""), q(x.n || ""), (x.m / 100).toFixed(2).replace(".", ",")].join(";"); }).join("\r\n");
    var f = new File([csv], "fin-de-mois-" + C.aujourdhui() + ".csv", { type: "text/csv" });
    if (navigator.canShare && navigator.canShare({ files: [f] }) && /iPhone|iPad|Android/.test(navigator.userAgent)) return navigator.share({ files: [f] }).catch(function () {});
    var a = document.createElement("a"); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(function () { URL.revokeObjectURL(a.href); }, 5000);
  }
  function google() {
    function msg(t) { if (feuille.open) rate(t); else accueil(t); }
    if (!configOk()) return msg("La connexion Google n'est pas encore branchée : remplis firebase-config.js.");
    window.Nuage.connecter().then(fermer, function (e) {
      var c = e && e.code;
      if (c === "auth/popup-closed-by-user" || c === "auth/cancelled-popup-request") return;
      msg(c === "auth/unauthorized-domain" ? "Ajoute " + location.hostname + " aux domaines autorisés dans Firebase." : c === "auth/popup-blocked" ? "Le navigateur a bloqué la fenêtre Google. Autorise-la et réessaie." : c === "auth/network-request-failed" ? "Pas de réseau. Réessaie une fois connecté." : c === "auth/operation-not-allowed" || c === "auth/configuration-not-found" ? "Active la connexion Google dans Firebase, onglet Authentication." : "Connexion impossible (" + (c || "erreur inconnue") + ").");
    });
  }
  function sortir() {
    if (!navigator.onLine) return dire("Reconnecte-toi à internet avant de te déconnecter, pour ne rien perdre.");
    if (arret) arret(); arret = null;
    window.Nuage.deconnecter().then(function () { location.reload(); }, function () { fermer(); brancher(user); dire("Tout n'est pas encore envoyé. Réessaie dans un instant."); });
  }

  /* ---------- Actions ---------- */
  var A = {
    page: function (e) { page = e.dataset.p; if (page !== "cats" && page !== "mois") decalage = 0; dessiner(); window.scrollTo(0, 0); },
    recule: function () { decalage--; dessiner(); }, avance: function () { decalage++; dessiner(); }, aller: function (e) { decalage = +e.dataset.n; dessiner(); },
    ajout: function (e) { feuilleLigne("ops", null, { t: e.dataset.t || (page === "epargne" ? "e" : "d"), f: e.dataset.f || "" }); },
    paie: function () { feuillePaie(); },
    modif: function (e) { var o = data[e.dataset.col][e.dataset.id]; if (o && o.p) return feuillePaie(e.dataset.id); feuilleLigne(e.dataset.col, e.dataset.id); },
    objectif: function (e) { feuilleObjectif(e.dataset.id); }, cat: function (e) { feuilleCat(e.dataset.id); }, reglages: feuilleReglages, fermer: fermer, import: choisirReleve, export: exporter, google: google, sortir: sortir,
    supprimer: function () { supprimer(form.type === "objectif" ? "objs" : form.col, form.id); },
    arreter: function () { var i = form.id, r = data.recs[i]; ecrire("recs", i, Object.assign({}, r, { fin: C.plus(C.aujourdhui(), -1) })); fermer(); dessiner(); dire("Arrêté. Le passé est gardé.", "Annuler", function () { ecrire("recs", i, r); dessiner(); }); },
    local: function () { memo("fdm-local", "1"); local = true; data = lireLocal(); dessiner(); },
    toast: function () { var f = annuler; toast.className = ""; if (f) f(); }
  };
  document.addEventListener("click", function (e) {
    if (e.target === feuille) return fermer();
    var b = e.target.closest("[data-a]"); if (b && A[b.dataset.a]) A[b.dataset.a](b);
  });
  feuille.addEventListener("submit", function (e) { e.preventDefault(); ({ releve: validerReleve, ligne: validerLigne, paie: validerPaie, objectif: validerObjectif, cat: validerCat, reglages: function () {} })[form.type](); });
  feuille.addEventListener("change", function (e) {
    if (form && form.type === "ligne") montrer();
    if (form && form.type === "releve") {
      var z = e.target, q = releve.l.find(function (x) { return x.id === (z.dataset.op || z.dataset.cat); });
      if (z.name === "tout") { releve.tout = z.value === "1"; return feuilleReleve(); }
      if (q && z.dataset.op) q.ok = z.checked;
      if (q && z.dataset.cat) q.c = z.value;
      compter();
    }
    if (e.target.name === "s") { ecrire("reglages", "g", Object.assign(regl(), { s: +e.target.value })); decalage = 0; dessiner(); }
  });
  /* Retour dans l'appli un autre jour : on recalcule. */
  var vu = C.aujourdhui();
  document.addEventListener("visibilitychange", function () { if (!document.hidden && vu !== C.aujourdhui()) { vu = C.aujourdhui(); if (user || local) dessiner(); } });

  /* ---------- Démarrage ---------- */
  function sansCompte() { user = null; if (memo("fdm-local")) A.local(); else accueil(); }
  if (configOk()) {
    try { window.Nuage.demarrer(window.FIREBASE_CONFIG, function (u) { if (arret) { arret(); arret = null; } if (u) { memo("fdm-local", null); brancher(u); } else sansCompte(); }); }
    catch (e) { sansCompte(); }
  } else sansCompte();
  if ("serviceWorker" in navigator) {
    navigator.serviceWorker.addEventListener("message", function (e) { if (e.data === "nouvelle") dire("Nouvelle version prête.", "Recharger", function () { location.reload(); }); });
    var avait = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.register("sw.js").then(function () { if (avait) navigator.serviceWorker.controller.postMessage("maj"); }, function () {});
  }
})();
