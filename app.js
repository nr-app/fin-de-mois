(function () {
  "use strict";
  var CLE = "demi-mot-v1", app = document.getElementById("app"), boite = document.getElementById("boite"), bulle = document.getElementById("bulle");
  var ROLES = { civil: "Civil", under: "Undercover", white: "Mister White" };
  var calme = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- État, enregistré sur le téléphone à chaque changement ---------- */
  var S = { joueurs: [], v: 2, score: {}, manches: 0, auto: true, under: 1, white: 0, themes: GENERAUX.slice(), chrono: 0, son: true, perso: [], vues: [], partie: null,
    huit: { partie: null, themes: GENERAUX.slice(), duree: 60, tours: 4, vus: [], records: {} } };
  try {
    var lu = JSON.parse(localStorage.getItem(CLE));
    if (lu) Object.keys(S).forEach(function (k) { if (k in lu) S[k] = lu[k]; });
    if (lu && !lu.v) {   // ancienne version : nouveaux thèmes par défaut, ancien format de partie écarté
      S.v = 2; S.huit.partie = null;
      [S, S.huit].forEach(function (x) { x.themes = GENERAUX.concat(S.perso.length ? ["perso"] : []); });
    }
    S.themes = S.themes.filter(function (t) { return THEMES[t] || t === "perso"; });
  } catch (e) {}
  function garder() { try { localStorage.setItem(CLE, JSON.stringify(S)); } catch (e) {} }

  var ecran = "accueil";      // accueil, prep, jeu (Undercover), prep8, huit (Mot de passe), mots, regles, compte
  var vu = false;             // le mot est-il affiché ?
  var pret = false;           // le joueur a-t-il pris le téléphone ?
  var revoir = null;          // joueur qui relit son mot
  var choix = null;           // joueur désigné au vote
  var erreur = "", brouillon = "", joue = null, invite = null;

  function h(s) { return String(s).replace(/[&<>"']/g, function (c) { return "&#" + c.charCodeAt(0) + ";"; }); }
  function pl(n, mot, pluriel) { return n + " " + (n > 1 ? pluriel || mot + "s" : mot); }
  function btn(a, txt, cls, arg) { return '<button class="btn ' + (cls || "") + '" data-a="' + a + '"' + (arg != null ? ' data-v="' + h(arg) + '"' : "") + ">" + txt + "</button>"; }
  function taille(txt, max, large) {
    var long = Math.max.apply(null, txt.split(/[\s-]+/).map(function (m) { return m.length; }));
    var t = Math.min(max, Math.floor((large || 530) / Math.max(long, 1)));
    if (txt.length > 18) t = Math.min(t, 50);
    return 'style="--t:min(' + t + "px,calc((100vw - 88px) * " + (t / 310).toFixed(3) + '))"';
  }

  /* ---------- Son et vibration ---------- */
  var audio;
  function reveilSon() {
    if (!S.son) return;
    try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state !== "running") audio.resume(); } catch (e) {}
  }
  function note(f1, f2, duree, vol, type, delai) {
    if (!S.son || !audio) return;
    var t = audio.currentTime + (delai || 0), o = audio.createOscillator(), g = audio.createGain();
    o.type = type || "sine"; o.frequency.setValueAtTime(f1, t); o.frequency.exponentialRampToValueAtTime(f2, t + duree);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + duree);
    o.connect(g); g.connect(audio.destination); o.start(t); o.stop(t + duree);
  }
  /* Tic, tac : un coup par seconde, deux fois plus vite et plus fort à la fin. */
  function tictac(tic, presse, delai) {
    note(tic ? 2100 : 1450, tic ? 1500 : 1000, .04, presse ? .5 : .3, "square", delai);
    note(tic ? 900 : 600, tic ? 500 : 320, .05, presse ? .5 : .3, "triangle", delai);
  }
  function coeur() { note(95, 42, .16, .8); note(80, 38, .18, .55, "sine", .17); vibre([25, 90, 25]); }
  function coup() { note(170, 32, .5, 1, "triangle"); note(60, 30, .7, .8); vibre(180); }
  function fanfare() { [262, 330, 392, 523].forEach(function (f, i) { note(f, f, .35, .22, "triangle", i * .11); }); }
  function vibre(x) { if (navigator.vibrate) try { navigator.vibrate(x); } catch (e) {} }

  var veille;
  function ecranAllume() {
    if ((ecran === "jeu" || ecran === "huit") && navigator.wakeLock && !veille && !document.hidden)
      navigator.wakeLock.request("screen").then(function (v) { veille = v; v.addEventListener("release", function () { veille = null; }); }).catch(function () {});
  }

  /* ---------- Paires de mots ---------- */
  function toutes() { return PAIRES.concat(S.perso.map(function (p) { return { id: p.a + "|" + p.b, a: p.a, b: p.b, theme: "perso" }; })); }
  function dispo() { return toutes().filter(function (p) { return S.themes.indexOf(p.theme) >= 0; }); }
  function inedites() { return dispo().filter(function (p) { return S.vues.indexOf(p.id) < 0; }); }
  function piocher() {
    var l = inedites();
    if (!l.length) {
      var ids = dispo().map(function (p) { return p.id; });
      S.vues = S.vues.filter(function (v) { return ids.indexOf(v) < 0; });
      l = dispo();
      dire("Toutes les paires de ces thèmes sont passées : on remélange.");
    }
    var p = l[Math.floor(Math.random() * l.length)];
    S.vues.push(p.id);
    return p;
  }

  /* ---------- Écrans ---------- */
  function choixJeu(a, cls, nom, txt) { return '<button class="jeu ' + cls + '" data-a="' + a + '"><span class="nom">' + nom + "</span><span>" + txt + "</span></button>"; }
  function accueil() {
    var g = S.partie, enCours = g && g.phase !== "fin", inst = matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches || navigator.standalone;
    return '<div class="ecran accueil"><div class="corps"><img class="logo" src="logo.svg" alt="" width="512" height="512">' +
      '<h1 class="marque" aria-label="Demi-Mot"><span aria-hidden="true">Demi-Mot</span><span aria-hidden="true">Demi-Mot</span></h1>' +
      '<p class="aide">Deux jeux de soirée, un seul téléphone.</p>' +
      (Compte.etat.info || !Compte.actif ? "" : '<p class="note">Le jeu compte les parties et le temps passé, sans vos prénoms. <button data-a="compte">En savoir plus</button></p>') + '</div><div class="pied">' +
      choixJeu("prep", "u", "Undercover", enCours ? "Manche en cours" : "3 à 12 joueurs. Quelqu'un n'a pas le même mot que les autres.") +
      choixJeu("prep8", "h", "Mot de passe", S.huit.partie && S.huit.partie.phase !== "fin" ? "Partie en cours" : "2 à 8 joueurs, en duo. Fais deviner 8 mots avant la fin du temps.") +
      '<div class="duo">' + btn("regles", "Règles") + btn("mots", "Mes mots") + "</div>" +
      '<div class="barre"><button class="lien" data-a="son" aria-pressed="' + S.son + '">' + (S.son ? "Couper le son" : "Activer le son") + "</button>" + (Compte.actif ? '<button class="lien" data-a="compte">Compte</button>' : "") +
      (inst ? "" : '<button class="lien" data-a="installer">Installer</button>') + "</div></div></div>";
  }

  function regler() {
    var n = S.joueurs.length, max = Moteur.maxInfiltres(Math.max(3, n));
    if (S.auto) { var c = Moteur.conseil(n); S.under = c.under; S.white = c.white; }
    while (S.under + S.white > max) { if (S.white && S.under) S.white--; else if (S.under) S.under--; else S.white--; }
    if (S.under + S.white < 1) S.under = 1;
    return max;
  }
  function pas(cle, nom, aide, max) {
    var autre = cle === "under" ? S.white : S.under, v = S[cle];
    return '<div class="pas"><span>' + nom + "<small>" + aide + "</small></span><div>" +
      '<button class="rond" data-a="moins" data-v="' + cle + '" aria-label="Moins de ' + nom + '"' + (v < 1 || v + autre <= 1 ? " disabled" : "") + ">−</button><output>" + v +
      '</output><button class="rond" data-a="plus" data-v="' + cle + '" aria-label="Plus de ' + nom + '"' + (v + autre >= max ? " disabled" : "") + ">+</button></div></div>";
  }
  function sectionJoueurs(max, duo) {
    var n = S.joueurs.length;
    function ligne(j) { return "<li><span>" + h(j.nom) + '</span><button class="croix" data-a="retirer" data-v="' + j.id + '" aria-label="Retirer ' + h(j.nom) + '">×</button></li>'; }
    var liste = "", i;
    if (duo) for (i = 0; i < n; i += 2) liste += '<li class="duo-titre">Duo ' + (i / 2 + 1) + (i + 1 < n ? "" : ", il manque quelqu'un") + "</li>" + S.joueurs.slice(i, i + 2).map(ligne).join("");
    else liste = S.joueurs.map(ligne).join("");
    return '<section class="bloc"><div class="titre-bloc"><h2>Joueurs</h2><span class="aide">' + n + " sur " + max + "</span></div>" +
      (n < max ? '<form class="saisie" data-f="joueur"><input class="champ" id="prenom" maxlength="14" autocomplete="off" autocapitalize="words" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Prénom" aria-label="Prénom" value="' + h(brouillon) + '"><button class="btn">Ajouter</button></form>' : "") +
      '<p class="erreur" role="alert">' + h(erreur) + "</p>" +
      (n ? '<ul class="gens">' + liste + "</ul>" : '<p class="aide">' + (duo ? "Ajoute les prénoms duo par duo : les deux premiers jouent ensemble, puis les deux suivants." : "Ajoute les prénoms dans l'ordre où vous êtes assis : le téléphone passera de voisin en voisin.") + "</p>") +
      (duo && n > 2 ? '<button class="lien" data-a="melanger">Mélanger les duos</button>' : "") +
      (!duo && S.manches ? '<button class="lien" data-a="raz">Remettre les scores à zéro</button>' : "") + "</section>";
  }
  function choixThemes(a, tout, sel, aide) {
    function nom(t) { return [t, t === "perso" ? "Mes mots" : THEMES[t].nom]; }
    var plus = Object.keys(THEMES).filter(function (t) { return GENERAUX.indexOf(t) < 0; }).concat(S.perso.length ? ["perso"] : []);
    function actif(t) { return sel.indexOf(t) >= 0; }
    return '<section class="bloc"><div class="titre-bloc"><h2>Thèmes généraux</h2><button class="lien" data-a="' + tout + '">' + (sel.length >= GENERAUX.length + plus.length ? "Tout enlever" : "Tout choisir") + "</button></div>" + puces(a, GENERAUX.map(nom), actif) +
      '<h2 style="margin-top:20px">À ajouter si vous voulez</h2>' + puces(a, plus.map(nom), actif) + '<p class="aide">' + aide + "</p></section>";
  }
  function puces(a, liste, actif) { return '<div class="puces">' + liste.map(function (p) { return '<button class="puce" data-a="' + a + '" data-v="' + p[0] + '" aria-pressed="' + actif(p[0]) + '">' + p[1] + "</button>"; }).join("") + "</div>"; }

  function prep() {
    var n = S.joueurs.length, max = regler(), civ = Math.max(3, n) - S.under - S.white, reste = inedites().length, total = dispo().length;
    return '<div class="ecran"><button class="retour" data-a="accueil">Retour</button><h1>Undercover</h1><div class="corps">' +
      sectionJoueurs(12, false) +
      '<section class="bloc"><div class="titre-bloc"><h2>Infiltrés</h2>' + (S.auto ? '<span class="aide">Réglage conseillé</span>' : '<button class="lien" data-a="conseil">Réglage conseillé</button>') + "</div>" +
      pas("under", "Undercover", "Il a un mot proche", max) + pas("white", "Mister White", "Il n'a pas de mot", max) +
      '<p class="aide">Et ' + pl(civ, "civil") + ". " + pl(max, "infiltré") + " maximum à " + Math.max(3, n) + " joueurs.</p></section>" +
      choixThemes("theme", "tousThemes", S.themes, total ? pl(reste, "paire") + (reste > 1 ? " encore jamais jouées" : " encore jamais jouée") + " sur " + total + "." : "Choisis au moins un thème.") +
      '<section class="bloc"><h2>Temps de débat</h2><div class="puces">' + [0, 1, 2, 3, 5].map(function (m) { return '<button class="puce" data-a="chrono" data-v="' + m + '" aria-pressed="' + (S.chrono === m) + '">' + (m ? m + " min" : "Libre") + "</button>"; }).join("") + "</div></section></div>" +
      '<div class="pied">' + btn("lancer", "Distribuer les mots", "fort") + "</div></div>";
  }

  function carte(j, aide, suivant) {
    var mot = j.mot;
    var dedans = !vu ? "" : mot ? '<span class="geant" ' + taille(mot, 84) + ">" + h(mot) + "</span>" : '<span class="geant" ' + taille("Mister White", 84) + ">Mister White</span>";
    return '<div class="corps centre"><h2>' + h(j.nom) + ', voici ton mot</h2><button class="fiche' + (vu ? " vu" : "") + '" data-a="voir"><span class="secret">' + dedans + '<span class="cache">' + (vu ? "" : "Appuie pour voir ton mot") + '</span></span><span class="aide">' +
      (!vu ? "Vérifie que personne ne regarde." : mot ? "Retiens-le. Tu ne sais pas si les autres ont le même." : "Tu n'as pas de mot. Écoute les indices, invente les tiens et devine le mot des civils.") + "</span></button></div>" +
      '<div class="pied">' + (vu ? btn("cacher", suivant, "fort") : '<p class="aide">' + aide + "</p>") + "</div>";
  }
  function passe(j, info) {
    return '<div class="corps centre passe"><p class="aide">' + info + "</p><h2>Passe le téléphone à</h2><p class=\"geant\" " + taille(j.nom, 104) + ">" + h(j.nom) + '</p><p class="aide">Les autres regardent ailleurs.</p></div><div class="pied">' + btn("pret", "C'est moi, " + h(j.nom), "fort") + "</div>";
  }

  function resteCaches(g) {
    var u = Moteur.vivants(g, "under").length, w = Moteur.vivants(g, "white").length, l = [];
    if (u) l.push(pl(u, "undercover")); if (w) l.push(w + " Mister White");
    return l.join(" et ") + (u + w > 1 ? " se cachent encore" : " se cache encore") + " parmi vous.";
  }

  function jeu() {
    var g = S.partie, e = '<div class="ecran">' , quitter = '<div class="barre"><span class="aide">Manche ' + (S.manches + 1) + ", tour " + g.tour + '</span><button class="lien" data-a="quitter">Quitter</button></div>', j;
    if (revoir) {
      j = Moteur.joueur(g, revoir);
      return e + '<button class="retour" data-a="finRevoir">Annuler</button>' + (pret ? carte(j, "Appuie sur la fiche.", "Cacher mon mot") : passe(j, "Revoir un mot")) + "</div>";
    }
    if (g.phase === "distribution") {
      j = g.joueurs[g.donne]; var s = g.joueurs[g.donne + 1];
      return e + quitter + (pret ? carte(j, "Tu cacheras ton mot avant de passer le téléphone.", s ? "Cacher et passer à " + h(s.nom) : "Cacher et commencer") : passe(j, "Joueur " + (g.donne + 1) + " sur " + g.joueurs.length)) + "</div>";
    }
    if (g.phase === "indices") {
      var parle = g.parle || [];
      return e + quitter + '<h1>Donnez vos indices</h1><div class="corps"><p class="aide">Un mot ou une courte phrase chacun, dans cet ordre. ' + resteCaches(g) + '</p><ol class="ordre">' + g.ordre.map(function (id) {
        var x = Moteur.joueur(g, id); return '<li><button data-a="parle" data-v="' + id + '" class="' + (parle.indexOf(id) >= 0 ? "fait" : "") + '" aria-pressed="' + (parle.indexOf(id) >= 0) + '">' + h(x.nom) + "</button></li>"; }).join("") +
        '</ol><p class="aide">Touche un prénom quand son indice est donné.</p><button class="lien" data-a="oubli">J\'ai oublié mon mot</button></div><div class="pied">' + (S.chrono ? btn("debat", "Lancer le débat, " + S.chrono + " min", "fort") : btn("vote", "Débattre puis voter", "fort")) + "</div></div>";
    }
    if (g.phase === "debat") return e + quitter + '<h1>Débattez</h1><div class="corps centre"><p class="chrono" id="chrono" role="timer"></p><p class="aide">' + resteCaches(g) + ' Qui avait un indice bizarre ?</p></div><div class="pied">' + btn("vote", "Passer au vote", "fort") + "</div></div>";
    if (g.phase === "vote") return e + quitter + '<h1>Votez</h1><div class="corps"><p class="aide">À trois, pointez tous quelqu\'un du doigt. Touche ensuite le prénom du joueur le plus désigné.</p><div class="grille">' + Moteur.vivants(g).map(function (x) {
      return '<button class="suspect" data-a="designer" data-v="' + x.id + '" aria-pressed="' + (choix === x.id) + '">' + h(x.nom) + "</button>"; }).join("") + "</div></div>" +
      '<div class="pied">' + (choix ? btn("eliminer", "Éliminer " + h(Moteur.joueur(g, choix).nom), "fort") : '<button class="btn fort" disabled>Choisis un joueur</button>') + btn("egalite", "Égalité, refaire un tour d'indices", "net") + "</div></div>";
    if (g.phase === "revelation") {
      j = Moteur.joueur(g, g.elimine);
      var txt = j.role === "white" ? "Démasqué. Il lui reste une chance : deviner le mot des civils." : j.role === "under" ? "Bien joué, vous avez démasqué un infiltré." : "Erreur. Vous venez d'éliminer un innocent.";
      return revelation(j.role, "Vous avez éliminé", j.nom, ROLES[j.role], txt, j.role === "white" ? "Tenter de deviner" : "Continuer");
    }
    if (g.phase === "devine") {
      j = Moteur.joueur(g, g.elimine);
      if (g.essai) return revelation(g.essai.ok ? "white" : "under", h(j.nom) + " a répondu", g.essai.texte, g.essai.ok ? "Exact" : "Raté", g.essai.ok ? "C'était bien le mot des civils. Mister White gagne la manche." : "Ce n'est pas le mot des civils. Mister White quitte la partie.", "Continuer");
      return e + quitter + '<h1>Dernière chance</h1><div class="corps"><p>' + h(j.nom) + ', quel est le mot des civils ? Si tu trouves, tu gagnes la manche.</p><form data-f="devine" style="margin-top:20px"><input class="champ" id="essai" maxlength="40" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" placeholder="Ta réponse" aria-label="Ta réponse"><p class="erreur" role="alert">' + h(erreur) + '</p><button class="btn fort">Valider ma réponse</button></form><p class="aide" style="margin-top:16px">Un seul essai. Les accents et les petites fautes ne comptent pas.</p></div></div>';
    }
    return fin(g, e);
  }

  function revelation(ton, avant, nom, role, txt, suite) {
    return '<div class="ecran rev ' + ton + '" id="rev"><div class="flot"></div><div class="corps centre"><h2>' + avant + '</h2><p class="geant" ' + taille(nom, 78) + ">" + h(nom) + '</p><div class="bande"><p class="geant" style="--t:min(' + (role.length > 9 ? "66px,15.2vw" : "120px,30vw") + ')">' + role + '</p><i></i></div><p class="apres" aria-live="polite">' + txt + '</p></div><div class="pied">' + btn("suite", suite, "fort") + "</div></div>";
  }

  function fin(g, e) {
    var inf = g.joueurs.filter(function (j) { return j.role !== "civil" && j.vivant; });
    var titre = g.gagnant === "civils" ? "Les civils gagnent" : g.gagnant === "white" ? "Mister White gagne" : inf.length > 1 ? "Les infiltrés gagnent" : inf[0].role === "white" ? "Mister White gagne" : "L'undercover gagne";
    var expl = g.gagnant === "civils" ? "Tous les infiltrés ont été démasqués." : g.gagnant === "white" ? h(Moteur.joueur(g, g.elimine).nom) + " a deviné le mot des civils." : inf.map(function (j) { return h(j.nom); }).join(" et ") + (inf.length > 1 ? " ont" : " a") + " tenu jusqu'au dernier civil.";
    var l = g.joueurs.slice().sort(function (a, b) { return (S.score[b.id] || 0) - (S.score[a.id] || 0); });
    return e + '<div class="barre"><span class="aide">Fin de la manche ' + S.manches + '</span></div><h1>' + titre + '</h1><div class="corps"><p>' + expl + '</p><dl class="mots"><div class="civil"><dt>Mot des civils</dt><dd>' + h(g.motCivil) + "</dd></div>" +
      (g.joueurs.some(function (j) { return j.role === "under"; }) ? '<div class="under"><dt>Mot de l\'undercover</dt><dd>' + h(g.motUnder) + "</dd></div>" : "") + "</dl>" +
      '<table><thead><tr><th>Joueur</th><th class="n">Manche</th><th class="n">Total</th></tr></thead><tbody>' + l.map(function (j) {
        return '<tr class="' + j.role + '"><td>' + h(j.nom) + "<small>" + ROLES[j.role] + '</small></td><td class="n' + (g.points[j.id] ? " plus" : "") + '">+' + g.points[j.id] + '</td><td class="n">' + (S.score[j.id] || 0) + "</td></tr>"; }).join("") +
      '</tbody></table></div><div class="pied">' + btn("lancer", "Manche suivante", "fort") + '<div class="duo">' + btn("prep", "Réglages") + btn("accueil", "Accueil") + "</div></div></div>";
  }

  /* ---------- Mot de passe ---------- */
  var fin8 = 0, tic8 = null, depart = 0, clic8 = 0, nouveau = false;
  function mots8() {
    var l = [], vu = {}, H = S.huit;
    function mettre(m) { var k = Moteur.normalise(m); if (m.length <= 24 && !vu[k]) { vu[k] = 1; l.push(m); } }
    toutes().forEach(function (p) {
      if (H.themes.indexOf(p.theme) < 0) return;
      [p.a, p.b].forEach(function (m) { if (p.theme === "perso" || (!/[\s-]/.test(m) && TROP_DURS.indexOf(m) < 0)) mettre(m); });
    });
    H.themes.forEach(function (t) { if (SIMPLES[t]) SIMPLES[t].split(",").forEach(function (m) { mettre(m.trim()); }); });
    return l;
  }
  function neufs8() { var v = S.huit.vus; return mots8().filter(function (m) { return v.indexOf(m) < 0; }); }
  function piocher8() {
    var l = Moteur.melange(neufs8());
    if (l.length < Huit.MOTS) {   // plus assez de mots inédits : on remélange, en finissant d'abord les derniers
      var tous = mots8(); S.huit.vus = S.huit.vus.filter(function (m) { return tous.indexOf(m) < 0; });
      l = l.concat(Moteur.melange(tous.filter(function (m) { return l.indexOf(m) < 0; })));
      dire("Tous les mots de ces thèmes sont passés : on remélange.");
    }
    return l.slice(0, Huit.MOTS);
  }
  function prep8() {
    var H = S.huit, total = mots8().length;
    return '<div class="ecran huit"><button class="retour" data-a="accueil">Retour</button><h1>Mot de passe</h1><div class="corps">' + sectionJoueurs(8, true) +
      '<section class="bloc"><h2>Temps par tour</h2>' + puces("duree8", [[30, "30 s"], [45, "45 s"], [60, "1 min"], [90, "1 min 30"]], function (v) { return H.duree === v; }) + "</section>" +
      '<section class="bloc"><h2>Tours par duo</h2>' + puces("tours8", [[2, "2"], [4, "4"], [6, "6"], [8, "8"]], function (v) { return H.tours === v; }) + '<p class="aide">Vous échangez les rôles à chaque tour.</p></section>' +
      choixThemes("theme8", "tousThemes8", H.themes, total < Huit.MOTS ? "Il faut au moins " + Huit.MOTS + " mots : ajoute un thème." : pl(neufs8().length, "mot") + " encore jamais " + (neufs8().length > 1 ? "joués" : "joué") + " sur " + total + ".") + "</div>" +
      '<div class="pied">' + btn("lancer8", "Commencer", "fort") + "</div></div>";
  }
  function secondes(ms) { return Math.max(0, Math.ceil(ms / 1000)); }
  function croix(ok) { return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="' + (ok ? "M4 13l5.5 5.5L20 7" : "M6 6l12 12M18 6L6 18") + '"/></svg>'; }
  /* Tous les mots du tour, un par ligne. On peut revenir sur n'importe lequel. */
  function liste8(g) {
    var ici = Huit.actuel(g);
    return '<ol class="liste8">' + g.mots.map(function (m, i) {
      if (!m.vu) return "<li></li>";
      var long = Math.max.apply(null, m.m.split(/[\s-]+/).map(function (x) { return x.length; }));
      return '<li class="' + (m.ok ? "ok" : m.passe ? "passe" : "ici") + (nouveau && i === ici ? " entre" : "") + '"><' + (m.passe ? 'button data-a="reprise8" data-v="' + i + '" aria-label="Reprendre ' + h(m.m) + '"' : "span") + ' class="mot" style="font-size:min(32px,' + Math.min(8.2, 92 / long, m.m.length > 20 ? 6.2 : 9).toFixed(1) + 'vw' + (long < m.m.length ? ',3.6vh' : '') + ')">' + h(m.m) + (m.passe ? "</button>" : "</span>") +
        '<button class="non" data-a="non8" data-v="' + i + '" aria-pressed="' + m.passe + '" aria-label="Passer ' + h(m.m) + '">' + croix(false) + '</button><button class="oui" data-a="oui8" data-v="' + i + '" aria-pressed="' + m.ok + '" aria-label="' + h(m.m) + ' trouvé">' + croix(true) + "</button></li>";
    }).join("") + "</ol>";
  }
  function vueHuit() {
    var g = S.huit.partie, e = '<div class="ecran huit">', quitter = '<div class="barre"><span class="aide">Tour ' + Math.min(g.tour + 1, Huit.total(g)) + " sur " + Huit.total(g) + '</span><button class="lien" data-a="quitter">Quitter</button></div>';
    if (g.phase === "passe") {
      var m = Huit.meneur(g), c = Huit.chercheur(g);
      return e + quitter + '<div class="corps centre passe"><h2>Passe le téléphone à</h2><p class="geant" ' + taille(m, 104) + ">" + h(m) + "</p><p>Fais deviner tes mots à <b>" + h(c) + '</b>, sans jamais les dire.</p>' +
        (g.duos.length > 1 && g.tour ? '<ul class="hbar mini">' + Huit.classement(g).map(function (d) { return "<li><span>" + h(d.noms.join(" et ")) + "</span><b>" + d.pts + "</b></li>"; }).join("") + "</ul>" : g.tour ? '<p class="aide">Score : ' + pl(g.duos[0].pts, "mot") + ".</p>" : "") +
        '</div><div class="pied">' + btn("partir8", "C'est parti, " + (g.duree % 60 ? (g.duree > 60 ? "1 min 30" : g.duree + " s") : "1 min"), "fort") + "</div></div>";
    }
    if (g.phase === "jeu") {
      if (depart) return e + quitter + '<div class="corps centre"><p class="chrono milieu" id="depart" aria-live="assertive">' + depart + "</p></div></div>";
      if (!fin8) return e + quitter + '<div class="corps centre"><h1>En pause</h1><p>Il reste ' + pl(secondes(g.reste), "seconde") + ". " + h(Huit.meneur(g)) + ' garde le téléphone.</p></div><div class="pied">' + btn("reprendre8", "Reprendre le tour", "fort") + "</div></div>";
      return '<div class="ecran huit plein"><div class="haut8"><p class="chrono tour8" id="chrono8" role="timer">' + secondes(fin8 - Date.now()) + '</p><button class="lien" data-a="pause8">Pause</button></div><div class="jauge"><i id="jauge8"></i></div>' + liste8(g) +
        '<div class="bas8">' + (Huit.actuel(g) < 0 ? btn("terminer8", "Finir le tour maintenant") : '<p class="aide">' + Huit.trouves(g) + " sur " + g.mots.length + (Huit.trouves(g) > 1 ? " trouvés" : " trouvé") + "</p>") + "</div></div>";
    }
    if (g.phase === "bilan") {
      var t = Huit.trouves(g);
      return e + quitter + "<h1>" + (g.temps ? "Temps écoulé" : t === g.mots.length ? "Les 8 mots !" : "Tour terminé") + '</h1><div class="corps"><p>' + pl(t, "point") + " pour " + h(Huit.duo(g).noms.join(" et ")) + '.</p><p class="aide">Une erreur, ou un mot dit par mégarde ? Touche le mot pour corriger.</p><ul class="bilan">' +
        g.mots.map(function (m, i) { return m.vu ? '<li><button data-a="corriger8" data-v="' + i + '" aria-pressed="' + m.ok + '"><span>' + h(m.m) + "</span><b>" + (m.ok ? "Trouvé" : "Raté") + "</b></button></li>" : ""; }).join("") + '</ul></div><div class="pied">' + btn("valider8", g.tour + 1 >= Huit.total(g) ? "Voir le résultat" : "Valider et passer à " + h(suivant8(g)), "fort") + "</div></div>";
    }
    var l = Huit.classement(g), seul = l.length === 1, exo = l.filter(function (d) { return d.pts === l[0].pts; }), cle = g.tours + "-" + g.duree;
    return e + '<div class="barre"><span class="aide">Partie terminée</span></div><h1>' + (seul ? pl(l[0].pts, "mot trouvé", "mots trouvés") : exo.length > 1 ? "Égalité" : h(l[0].noms.join(" et ")) + (" gagnent")) + '</h1><div class="corps">' +
      (seul ? "<p>Sur " + g.tours * Huit.MOTS + " possibles. " + (g.record ? "C'est votre nouveau record." : "Record sur ce téléphone, avec ces réglages : " + S.huit.records[cle] + ".") + "</p>" : exo.length > 1 ? "<p>" + exo.map(function (d) { return h(d.noms.join(" et ")); }).join(", ") + " finissent avec le même score.</p>" : "") +
      '<table><thead><tr><th>Duo</th><th class="n">Mots</th></tr></thead><tbody>' + l.map(function (d) { return "<tr><td>" + h(d.noms.join(" et ")) + '</td><td class="n plus">' + d.pts + "</td></tr>"; }).join("") + '</tbody></table></div><div class="pied">' +
      btn("lancer8", "Rejouer", "fort") + '<div class="duo">' + btn("prep8", "Réglages") + btn("accueil", "Accueil") + "</div></div></div>";
  }
  function suivant8(g) { return Huit.meneur({ duos: g.duos, tour: g.tour + 1 }); }

  /* Le temps s'arrête dès que le jeu n'est plus à l'écran. */
  function pause8() {
    clearInterval(tic8); var g = S.huit.partie;
    if (fin8 && g) g.reste = Math.max(0, fin8 - Date.now());
    fin8 = 0; depart = 0;
  }
  function compter8() {   // 3, 2, 1, puis le chrono
    clearInterval(tic8); depart = 3; note(440, 440, .12, .25); peindre(true);
    tic8 = setInterval(function () {
      depart--;
      if (depart) { note(440, 440, .12, .25); peindre(); return; }
      clearInterval(tic8); note(880, 880, .3, .3); vibre(60);
      fin8 = Date.now() + S.huit.partie.reste; clic8 = Date.now(); nouveau = true; peindre(true); nouveau = false;
      var avant = 0, coupT = -1;
      tic8 = setInterval(function () {
        var g = S.huit.partie, r = fin8 - Date.now(), s = secondes(r), el = document.getElementById("chrono8");
        g.reste = Math.max(0, r);
        if (r <= 0) { clearInterval(tic8); fin8 = 0; Huit.finTemps(g); coup(); vibre([250, 100, 400]); clic8 = Date.now(); peindre(true); return; }
        /* Coup prévu à l'avance, pile sur la seconde, pour un rythme régulier. */
        var presse = r <= 10050, pasT = presse ? 500 : 1000, cran = Math.floor(r / pasT) * pasT;
        if (cran > 0 && r - cran < 150 && cran !== coupT) { coupT = cran; tictac(cran / pasT % 2 === 0, presse, (r - cran) / 1000); }
        if (s === avant) return;
        avant = s; garder(); if (el) { el.textContent = s; el.classList.toggle("fini", s <= 10); }
      }, 100);
    }, 800);
  }
  function jauge() {
    var j = document.getElementById("jauge8"); if (!j || !fin8) return;
    var r = fin8 - Date.now(); j.animate([{ transform: "scaleX(" + r / (S.huit.partie.duree * 1000) + ")" }, { transform: "scaleX(0)" }], { duration: Math.max(1, r), fill: "forwards" });
    document.getElementById("chrono8").classList.toggle("fini", r <= 10000);
  }
  /* Évite qu'un double appui valide deux mots. */
  function rapide() { var t = Date.now(); if (t - clic8 < 350) return true; clic8 = t; return false; }

  function mots() {
    return '<div class="ecran"><button class="retour" data-a="accueil">Retour</button><h1>Mes mots</h1><div class="corps"><p class="aide">Ajoute deux mots proches, mais pas identiques. Ils forment le thème « Mes mots », à choisir avant de jouer. Dans Mot de passe, chaque mot de la paire est à faire deviner.</p>' +
      '<form data-f="paire" style="margin-top:16px;display:grid;gap:10px"><input class="champ" id="motA" maxlength="30" autocomplete="off" enterkeyhint="next" placeholder="Premier mot" aria-label="Premier mot"><input class="champ" id="motB" maxlength="30" autocomplete="off" enterkeyhint="done" placeholder="Mot proche" aria-label="Mot proche"><p class="erreur" role="alert"></p><button class="btn fort">Ajouter la paire</button></form>' +
      '<h2 style="margin-top:30px">' + (S.perso.length ? pl(S.perso.length, "paire ajoutée", "paires ajoutées") : "Aucune paire pour l'instant") + '</h2><ul class="gens" style="padding-bottom:30px">' +
      S.perso.map(function (p, i) { return "<li><span>" + h(p.a) + " / " + h(p.b) + '</span><button class="croix" data-a="oterPaire" data-v="' + i + '" aria-label="Supprimer la paire ' + h(p.a) + '">×</button></li>'; }).join("") + "</ul></div></div>";
  }

  var regle = "u";
  function regles() {
    var P = Moteur.POINTS, tete = '<div class="ecran"><button class="retour" data-a="accueil">Retour</button><h1>Règles</h1>' + puces("regleJeu", [["u", "Undercover"], ["h", "Mot de passe"]], function (v) { return v === regle; });
    if (regle === "h") return tete + '<div class="corps texte"><p>À 2, 4, 6 ou 8 joueurs, toujours en duo.</p>' +
      "<h2>Un tour</h2><ol><li>Un joueur du duo prend le téléphone et voit un mot. Il le fait deviner à son partenaire.</li><li>Mot trouvé : il touche ✓. Trop dur : il touche ✗. Le mot suivant s'affiche en dessous.</li><li>Les mots passés restent en jaune dans la liste. Il touche un mot jaune pour le reprendre : il repasse en blanc.</li><li>Le tour s'arrête quand le temps est écoulé, ou quand les 8 mots sont trouvés.</li></ol>" +
      "<p>Ensuite, le téléphone passe au duo suivant. Vous échangez les rôles à chaque tour.</p>" +
      "<h2>Interdit</h2><ul><li>Dire le mot, un morceau du mot ou un mot de la même famille.</li><li>Le traduire ou l'épeler.</li><li>Le mimer ou montrer l'objet.</li></ul><p>En cas de faute, le mot ne compte pas : corrige-le à la fin du tour.</p>" +
      "<h2>Qui gagne</h2><p>Chaque mot trouvé vaut 1 point. Le duo qui en a le plus gagne. À 2 joueurs, vous essayez de battre votre record.</p></div></div>";
    return tete + '<div class="corps texte"><p>De 3 à 12 joueurs, avec un seul téléphone qu\'on se passe.</p>' +
      "<h2>Qui est qui</h2><ul><li>Les civils ont tous le même mot.</li><li>L'undercover a un mot proche. Il ne sait pas qu'il est l'undercover.</li><li>Mister White n'a pas de mot, et il le sait.</li></ul>" +
      "<h2>Un tour de jeu</h2><ol><li>Chacun donne un indice sur son mot, dans l'ordre tiré au sort. Mister White ne commence jamais.</li><li>Vous débattez, puis vous votez en pointant du doigt.</li><li>Le joueur le plus désigné est éliminé et son rôle est révélé.</li></ol>" +
      "<p>Ne dis jamais ton mot, même une fois éliminé : la manche continue pour les autres.</p>" +
      "<h2>Qui gagne</h2><ul><li>Les civils, quand tous les infiltrés sont éliminés : " + P.civil + " points par civil, même éliminé.</li><li>Les infiltrés, quand il ne reste qu'un seul civil : " + P.infiltre + " points par infiltré encore en jeu.</li><li>Mister White, s'il est éliminé mais devine le mot des civils : " + P.devine + " points.</li></ul>" +
      "<h2>Un bon indice</h2><p>Assez précis pour rassurer les civils, assez vague pour ne rien donner à Mister White.</p></div></div>";
  }

  /* La connexion est facultative : elle met seulement un nom sur les stats de ce téléphone. */
  var google = "attente", msgCompte = "";
  function compte() {
    var t = Compte.etat, c = t.compte;
    return '<div class="ecran"><button class="retour" data-a="accueil">Retour</button><h1>Compte</h1><div class="corps"><section class="bloc">' +
      (c ? "<h2>" + h(c.nom) + '</h2><p class="aide">Tes parties sur ce téléphone apparaissent à ton nom dans les stats de l\'organisateur.</p>' : '<h2>Connexion facultative</h2><p class="aide">Elle met ton nom Google sur les parties lancées depuis ce téléphone. L\'organisateur du jeu le verra dans ses stats. Tu peux jouer sans.</p>') +
      '<p class="erreur" role="alert">' + h(msgCompte) + '</p><div class="pile">' +
      (c && c.orga ? '<a class="btn fort" href="stats.html">Voir les stats</a>' : "") +
      (google === "pret" ? btn(c ? "delier" : "relier", c ? "Se déconnecter" : "Continuer avec Google", c ? "" : "fort") : '<button class="btn" disabled>' + (google === "hors" ? "Connexion internet nécessaire" : "Un instant") + "</button>") + "</div></section>" +
      '<section class="bloc"><h2>Sur ce téléphone</h2><p>' + pl(t.total.l, "partie lancée", "parties lancées") + ", " + Compte.duree(t.total.s) + " de jeu.</p></section>" +
      '<section class="bloc"><div class="titre-bloc"><h2>Partager les stats</h2><button class="puce" data-a="partager" aria-pressed="' + t.partage + '">' + (t.partage ? "Oui" : "Non") + "</button></div>" +
      '<p class="aide">Envoyés à l\'organisateur : le nombre de parties et de joueurs, les thèmes, le camp gagnant, le temps de jeu, le type de téléphone et un numéro tiré au hasard pour cette installation. Jamais envoyés : les prénoms des joueurs et tes propres mots. Si tu choisis Non, plus rien n\'est compté ni envoyé.</p></section></div></div>';
  }
  function finCompte(p) {
    google = "attente"; msgCompte = ""; peindre();
    p.catch(function (e) { msgCompte = Compte.message(e); }).then(function () { google = "pret"; if (ecran === "compte") peindre(); });
  }

  /* ---------- Affichage ---------- */
  var VUES = { accueil: accueil, prep: prep, mots: mots, regles: regles, jeu: jeu, compte: compte, prep8: prep8, huit: vueHuit };
  function peindre(haut) {
    var a = document.activeElement, sel = a && a.dataset && a.dataset.a ? '[data-a="' + a.dataset.a + '"]' + (a.dataset.v ? '[data-v="' + a.dataset.v + '"]' : "") : null;
    app.innerHTML = VUES[ecran]();
    if (haut) scrollTo(0, 0); else if (sel) { var b = app.querySelector(sel); if (b) b.focus({ preventScroll: true }); }
    garder(); ecranAllume(); compter(); jauge();
    var r = document.getElementById("rev"); if (r) suspense(r);
  }
  function aller(e) { pause8(); ecran = e; erreur = ""; pret = vu = false; revoir = choix = null; peindre(true); }
  function phase(p) { S.partie.phase = p; choix = null; peindre(true); }

  var minuterieBulle;
  function dire(t) { bulle.textContent = t; bulle.classList.add("la"); clearTimeout(minuterieBulle); minuterieBulle = setTimeout(function () { bulle.classList.remove("la"); }, 3500); }

  /* La barre s'entrouvre, se referme, puis lâche d'un coup. */
  function suspense(r) {
    var g = S.partie, cle = g.tour + g.phase + g.elimine;
    var barre = r.querySelector("i"), flot = r.querySelector(".flot"), duree = calme ? 1200 : 4400;
    function ouvrir(anime) {
      if (!r.isConnected || r.classList.contains("ouvert")) return;
      r.classList.add("ouvert"); joue = cle;
      if (anime) {
        coup(); if (g.essai && g.essai.ok) setTimeout(fanfare, 250);
        if (!calme) flot.animate([{ clipPath: "circle(0% at 50% 48%)" }, { clipPath: "circle(120% at 50% 48%)" }], { duration: 420, easing: "ease-out" });
      }
      flot.style.clipPath = "none";
    }
    if (joue === cle) { ouvrir(false); return; }
    if (!calme) {
      barre.animate([
        { transform: "none", offset: 0 }, { transform: "none", offset: .2 },
        { transform: "translateX(3%)", offset: .27, easing: "ease-in" }, { transform: "none", offset: .34 }, { transform: "none", offset: .5 },
        { transform: "translateX(8%)", offset: .6 }, { transform: "translateX(5%)", offset: .68 }, { transform: "translateX(13%)", offset: .8, easing: "ease-out" },
        { transform: "none", offset: .85 }, { transform: "none", offset: .95, easing: "ease-in" }, { transform: "translateX(100%)", offset: 1 }
      ], { duration: duree });
      [0, .19, .36, .5, .62, .72, .8, .87, .93].forEach(function (t) { setTimeout(function () { if (r.isConnected) coeur(); }, t * duree); });
    }
    setTimeout(function () { ouvrir(true); }, duree - 20);
  }

  var tic;
  function compter() {
    clearInterval(tic);
    var el = document.getElementById("chrono"); if (!el) return;
    var g = S.partie;
    function maj() {
      var s = Math.max(0, Math.ceil((g.finDebat - Date.now()) / 1000));
      el.textContent = Math.floor(s / 60) + ":" + ("0" + s % 60).slice(-2);
      if (s <= 10 && s > 0 && maj.avant !== s) note(900, 880, .06, .25, "square");
      maj.avant = s;
      if (!s) { clearInterval(tic); el.classList.add("fini"); if (!g.sonne) { g.sonne = true; garder(); coup(); vibre([200, 100, 200, 100, 400]); } }
    }
    maj(); if (g.finDebat > Date.now()) tic = setInterval(maj, 250);
  }

  function demander(titre, txt, boutons) {
    boite.innerHTML = "<h2>" + titre + "</h2><p>" + txt + '</p><div class="pile">' + boutons + "</div>";
    if (!boite.open) boite.showModal();
  }
  function fermer() { if (boite.open) boite.close(); }

  function ajouterJoueur(nom) {
    nom = nom.trim().replace(/\s+/g, " "); erreur = "";
    if (!nom) return true;
    if (S.joueurs.some(function (j) { return j.nom.toLowerCase() === nom.toLowerCase(); })) { erreur = nom + " est déjà dans la liste. Ajoute une initiale."; brouillon = nom; return false; }
    var max = ecran === "prep8" ? 8 : 12;
    if (S.joueurs.length >= max) { erreur = max + " joueurs maximum."; return false; }
    S.joueurs.push({ id: "j" + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), nom: nom }); brouillon = "";
    return true;
  }

  function etape8(action) {
    var g = S.huit.partie; if (g.phase !== "jeu" || !fin8) return;
    action(g);
    if (g.phase === "bilan") { pause8(); fanfare(); clic8 = Date.now(); }
    nouveau = true; peindre(true); nouveau = false;
  }

  /* ---------- Actions ---------- */
  var A = {
    accueil: function () { aller("accueil"); },
    regles: function () { aller("regles"); },
    mots: function () { aller("mots"); },
    compte: function () {
      Compte.vuInfo(); msgCompte = ""; google = "attente"; aller("compte");
      Compte.sdk().then(function () { google = "pret"; }, function () { google = "hors"; }).then(function () { if (ecran === "compte") peindre(); });
    },
    relier: function () { finCompte(Compte.relier()); },
    delier: function () { finCompte(Compte.delier()); },
    partager: function () { Compte.partager(!Compte.etat.partage); peindre(); },
    prep: function () {
      if (Compte.actif) Compte.vuInfo();
      if (S.partie && S.partie.phase !== "fin" && ecran === "accueil") return demander("Une manche est en cours", "Si tu en commences une autre, celle-ci est perdue. Les scores déjà gagnés sont gardés.", btn("reprendre", "Reprendre la manche", "fort") + btn("abandon", "Nouvelle partie") + btn("fermer", "Annuler"));
      aller("prep");
    },
    abandon: function () { S.partie = null; aller("prep"); },
    fermer: function () {},
    reprendre: function () { aller("jeu"); },
    quitter: function () { if (ecran === "huit") { pause8(); peindre(); } demander("Faire une pause ?", "La partie reste enregistrée. Tu pourras la reprendre depuis l'accueil.", btn("accueil", "Aller à l'accueil", "fort") + btn("fermer", "Continuer à jouer")); },
    son: function () { S.son = !S.son; reveilSon(); if (S.son) coup(); peindre(); },
    installer: function () {
      if (invite) { invite.prompt(); invite = null; return; }
      var ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1);
      demander("Installer Demi-Mot", ios ? "Ouvre cette page dans Safari, touche le bouton Partager, puis « Sur l'écran d'accueil »." : "Ouvre le menu ⋮ de Chrome, puis touche « Installer l'application » ou « Ajouter à l'écran d'accueil ».", btn("fermer", "Compris", "fort"));
    },
    prep8: function () {
      if (Compte.actif) Compte.vuInfo();
      var g = S.huit.partie;
      if (g && g.phase !== "fin" && ecran === "accueil") return demander("Une partie est en cours", "Si tu en commences une autre, celle-ci est perdue.", btn("continuer8", "Reprendre la partie", "fort") + btn("abandon8", "Nouvelle partie") + btn("fermer", "Annuler"));
      aller("prep8");
    },
    continuer8: function () { aller("huit"); },
    abandon8: function () { S.huit.partie = null; aller("prep8"); },
    melanger: function () { S.joueurs = Moteur.melange(S.joueurs); erreur = ""; peindre(); },
    duree8: function (v) { S.huit.duree = +v; peindre(); },
    tours8: function (v) { S.huit.tours = +v; peindre(); },
    theme8: function (v) { var t = S.huit.themes, i = t.indexOf(v); if (i < 0) t.push(v); else t.splice(i, 1); peindre(); },
    tousThemes8: function () { var t = Object.keys(THEMES).concat(S.perso.length ? ["perso"] : []); S.huit.themes = S.huit.themes.length >= t.length ? [] : t; peindre(); },
    lancer8: function () {
      var c = document.getElementById("prenom"), n;
      if (c && !ajouterJoueur(c.value)) { peindre(true); return; }
      n = S.joueurs.length;
      erreur = n < 2 ? "Il faut au moins 2 joueurs." : n > 8 ? "8 joueurs maximum à ce jeu : retires-en " + (n - 8) + "." : n % 2 ? "Il faut un nombre pair de joueurs, pour former des duos." : "";
      if (erreur) { if (ecran !== "prep8") { var x = erreur; aller("prep8"); erreur = x; } peindre(true); return; }
      if (mots8().length < Huit.MOTS) { if (ecran !== "prep8") aller("prep8"); dire("Il faut au moins 8 mots : ajoute un thème."); return; }
      var duos = []; for (var i = 0; i < n; i += 2) duos.push([S.joueurs[i].nom, S.joueurs[i + 1].nom]);
      S.huit.partie = Huit.creer(duos, S.huit.tours, S.huit.duree);
      Compte.lancerHuit(n); aller("huit");
    },
    partir8: function () { Huit.demarrer(S.huit.partie, piocher8()); compter8(); },
    reprendre8: function () { compter8(); },
    pause8: function () { pause8(); peindre(true); },
    oui8: function (v) { if (S.huit.partie.mots[v].ok) return; note(660, 990, .16, .3, "triangle"); vibre(30); etape8(function (g) { Huit.marquer(g, +v, true); }); },
    non8: function (v) { if (S.huit.partie.mots[v].passe) return; note(300, 200, .12, .2, "triangle"); etape8(function (g) { Huit.marquer(g, +v, false); }); },
    reprise8: function (v) { note(300, 420, .12, .2, "triangle"); etape8(function (g) { Huit.reprendre(g, +v); }); },
    terminer8: function () { etape8(Huit.terminer); },
    corriger8: function (v) { if (rapide()) return; Huit.corriger(S.huit.partie, +v); peindre(); },
    valider8: function () {
      if (rapide()) return;
      var g = S.huit.partie;
      g.mots.forEach(function (m) { if (m.vu && S.huit.vus.indexOf(m.m) < 0) S.huit.vus.push(m.m); });
      Huit.valider(g);
      if (g.phase === "fin") {
        if (g.duos.length === 1) { var k = g.tours + "-" + g.duree, p = g.duos[0].pts; g.record = p > (S.huit.records[k] || 0); if (g.record || !(k in S.huit.records)) S.huit.records[k] = p; }
        Compte.finirHuit(); fanfare();
      }
      peindre(true);
    },
    regleJeu: function (v) { regle = v; peindre(true); },
    retirer: function (v) { S.joueurs = S.joueurs.filter(function (j) { return j.id !== v; }); delete S.score[v]; erreur = ""; peindre(); },
    raz: function () { demander("Remettre les scores à zéro ?", "Tous les points des manches précédentes seront effacés.", btn("razOui", "Effacer les scores", "fort") + btn("fermer", "Annuler")); },
    razOui: function () { S.score = {}; S.manches = 0; peindre(); },
    conseil: function () { S.auto = true; peindre(); },
    plus: function (v) { S.auto = false; S[v]++; peindre(); },
    moins: function (v) { S.auto = false; S[v]--; peindre(); },
    theme: function (v) { var i = S.themes.indexOf(v); if (i < 0) S.themes.push(v); else S.themes.splice(i, 1); peindre(); },
    tousThemes: function () { var t = Object.keys(THEMES).concat(S.perso.length ? ["perso"] : []); S.themes = S.themes.length >= t.length ? [] : t; peindre(); },
    chrono: function (v) { S.chrono = +v; peindre(); },
    lancer: function () {
      var c = document.getElementById("prenom");
      if (c && !ajouterJoueur(c.value)) { peindre(true); return; }
      if (S.joueurs.length < 3) { erreur = "Il faut au moins 3 joueurs."; peindre(true); return; }
      if (!dispo().length) { aller("prep"); dire("Choisis au moins un thème."); return; }
      regler();
      joue = null; S.partie = Moteur.creer({ joueurs: S.joueurs, under: S.under, white: S.white, paire: piocher() });
      Compte.lancer(S.partie);
      aller("jeu");
    },
    pret: function () { pret = true; vu = false; peindre(true); },
    voir: function () { vu = !vu; note(320, 180, .09, .2, "triangle"); peindre(); },
    cacher: function () {
      vu = pret = false;
      if (revoir) { revoir = null; peindre(true); return; }
      var g = S.partie; g.donne++;
      if (g.donne >= g.joueurs.length) g.phase = "indices";
      peindre(true);
    },
    parle: function (v) { var g = S.partie, p = g.parle = g.parle || [], i = p.indexOf(v); if (i < 0) p.push(v); else p.splice(i, 1); peindre(); },
    oubli: function () { demander("Qui a oublié son mot ?", "Le téléphone lui sera passé avant d'afficher le mot.", Moteur.vivants(S.partie).map(function (j) { return btn("revoir", h(j.nom), "", j.id); }).join("") + btn("fermer", "Annuler", "fort")); },
    revoir: function (v) { revoir = v; pret = vu = false; peindre(true); },
    finRevoir: function () { revoir = null; pret = vu = false; peindre(true); },
    debat: function () { S.partie.finDebat = Date.now() + S.chrono * 60000; S.partie.sonne = false; phase("debat"); },
    vote: function () { phase("vote"); },
    designer: function (v) { choix = choix === v ? null : v; peindre(); },
    egalite: function () { var g = S.partie; Moteur.tourSuivant(g); g.parle = []; choix = null; peindre(true); dire("Personne n'est éliminé. Nouveau tour d'indices."); },
    eliminer: function () { if (!choix) return; Moteur.eliminer(S.partie, choix); choix = null; peindre(true); },
    suite: function () {
      var g = S.partie; Moteur.suite(g); g.parle = []; erreur = "";
      if (g.phase === "fin") {
        S.manches++; Compte.finir(g); Object.keys(g.points).forEach(function (id) { S.score[id] = (S.score[id] || 0) + g.points[id]; });
        fanfare();
      }
      peindre(true);
    },
    oterPaire: function (v) { S.perso.splice(+v, 1); if (!S.perso.length) S.huit.themes = S.huit.themes.filter(function (t) { return t !== "perso"; }); if (!S.perso.length) S.themes = S.themes.filter(function (t) { return t !== "perso"; }); peindre(); }
  };

  document.addEventListener("click", function (e) {
    var b = e.target.closest("[data-a]"); if (!b || b.disabled) return;
    reveilSon(); if (boite.contains(b)) fermer();
    var champ = document.getElementById("prenom"); if (champ) brouillon = champ.value;
    var avant = ecran;
    A[b.dataset.a](b.dataset.v);
    if (avant === "accueil" && ecran !== "accueil") retenir();
  });

  var F = {
    joueur: function () { ajouterJoueur(document.getElementById("prenom").value); peindre(); var c = document.getElementById("prenom"); if (c) c.focus(); },
    devine: function () {
      var t = document.getElementById("essai").value.trim();
      if (!t) { erreur = "Écris ta réponse avant de valider."; peindre(); document.getElementById("essai").focus(); return; }
      document.activeElement.blur(); Moteur.deviner(S.partie, t); erreur = ""; peindre(true);
    },
    paire: function (f) {
      var a = document.getElementById("motA"), b = document.getElementById("motB"), x = a.value.trim(), y = b.value.trim(), err = f.querySelector(".erreur");
      var nx = Moteur.normalise(x), ny = Moteur.normalise(y);
      if (!nx || !ny) { err.textContent = "Remplis les deux mots."; (nx ? b : a).focus(); return; }
      if (nx === ny) { err.textContent = "Les deux mots doivent être différents."; b.focus(); return; }
      if (toutes().some(function (p) { var q = [Moteur.normalise(p.a), Moteur.normalise(p.b)]; return q.indexOf(nx) >= 0 && q.indexOf(ny) >= 0; })) { err.textContent = "Cette paire existe déjà dans le jeu."; return; }
      S.perso.unshift({ a: x, b: y }); [S.themes, S.huit.themes].forEach(function (t) { if (t.indexOf("perso") < 0) t.push("perso"); });
      peindre(); document.getElementById("motA").focus();
    }
  };
  document.addEventListener("submit", function (e) { e.preventDefault(); reveilSon(); F[e.target.dataset.f](e.target); });

  /* Le bouton retour d'Android ne ferme pas la partie. */
  function retenir() { if (!history.state) history.pushState({ jeu: 1 }, ""); }
  addEventListener("popstate", function () {
    if (boite.open) { fermer(); if (ecran !== "accueil") retenir(); return; }
    if (ecran === "accueil") return;
    if ((ecran === "jeu" && S.partie && S.partie.phase !== "fin") || (ecran === "huit" && S.huit.partie && S.huit.partie.phase !== "fin")) { retenir(); A.quitter(); } else aller("accueil");
  });

  /* Si l'appli passe en arrière-plan, le mot est caché. */
  document.addEventListener("visibilitychange", function () {
    if (document.hidden && (fin8 || depart)) { pause8(); peindre(); }
    if (document.hidden && vu) { vu = false; peindre(); } else if (!document.hidden) ecranAllume();
  });
  document.addEventListener("contextmenu", function (e) { if (!e.target.closest("input")) e.preventDefault(); });
  addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); invite = e; });
  if ("serviceWorker" in navigator) {
    var sw = navigator.serviceWorker;
    sw.register("sw.js").catch(function () {});
    addEventListener("load", function () { if (sw.controller) sw.controller.postMessage("maj"); });
  }
  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
  peindre(true);
})();
