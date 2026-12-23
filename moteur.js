/* Règles du jeu, sans aucun affichage. */
var Moteur = (function () {
  var POINTS = { civil: 2, infiltre: 5, devine: 6 };

  function maxInfiltres(n) { return Math.floor((n - 1) / 2); }

  function conseil(n) {
    var t = { 3: [1, 0], 4: [1, 0], 5: [1, 1], 6: [1, 1], 7: [2, 1], 8: [2, 1], 9: [2, 1], 10: [3, 1], 11: [3, 1], 12: [3, 2] };
    var r = t[Math.max(3, Math.min(12, n))];
    return { under: r[0], white: r[1] };
  }

  function melange(liste, rnd) {
    var a = liste.slice(); rnd = rnd || Math.random;
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(rnd() * (i + 1)), x = a[i]; a[i] = a[j]; a[j] = x;
    }
    return a;
  }

  function normalise(s) {
    return String(s).toLowerCase().replace(/œ/g, "oe").replace(/æ/g, "ae")
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .replace(/[^a-z0-9]+/g, " ").trim()
      .replace(/^(le|la|les|l|un|une|des|du|de la|de l|d) (?=.)/, "")
      .split(" ").map(function (m) { return m.length > 3 ? m.replace(/[sx]$/, "") : m; }).join("");
  }

  function distance(a, b) {
    var p = [], i, j;
    for (j = 0; j <= b.length; j++) p[j] = j;
    for (i = 1; i <= a.length; i++) {
      var d = p[0]; p[0] = i;
      for (j = 1; j <= b.length; j++) {
        var t = p[j];
        p[j] = Math.min(p[j] + 1, p[j - 1] + 1, d + (a[i - 1] === b[j - 1] ? 0 : 1));
        d = t;
      }
    }
    return p[b.length];
  }

  /* Accepte accents oubliés, article, pluriel et petite faute de frappe. */
  function bonMot(essai, civil, autre) {
    var e = normalise(essai), c = normalise(civil), u = normalise(autre || "");
    if (!e) return false;
    if (e === c) return true;
    if (e === u) return false;
    var tol = c.length >= 9 ? 2 : c.length >= 5 ? 1 : 0, d = distance(e, c);
    return d <= tol && (!u || d < distance(e, u));
  }

  function creer(o) {
    var rnd = o.rnd || Math.random, n = o.joueurs.length;
    var roles = [];
    for (var i = 0; i < n; i++) roles.push(i < o.under ? "under" : i < o.under + o.white ? "white" : "civil");
    roles = melange(roles, rnd);
    var inverse = rnd() < 0.5;
    var civil = inverse ? o.paire.b : o.paire.a, under = inverse ? o.paire.a : o.paire.b;
    var g = {
      phase: "distribution", tour: 1, donne: 0, motCivil: civil, motUnder: under, theme: o.paire.theme,
      joueurs: o.joueurs.map(function (j, k) {
        return { id: j.id, nom: j.nom, role: roles[k], vivant: true,
          mot: roles[k] === "civil" ? civil : roles[k] === "under" ? under : null };
      }), ordre: [], elimine: null, essai: null, gagnant: null, points: {}
    };
    g.ordre = tirerOrdre(g, rnd);
    return g;
  }

  function vivants(g, role) {
    return g.joueurs.filter(function (j) { return j.vivant && (!role || j.role === role); });
  }
  function joueur(g, id) { return g.joueurs.filter(function (j) { return j.id === id; })[0]; }

  /* Mister White ne parle jamais en premier. */
  function tirerOrdre(g, rnd) {
    rnd = rnd || Math.random;
    var o = melange(vivants(g), rnd);
    if (o[0].role === "white") {
      var autres = [];
      o.forEach(function (j, i) { if (j.role !== "white") autres.push(i); });
      var k = autres[Math.floor(rnd() * autres.length)], x = o[0]; o[0] = o[k]; o[k] = x;
    }
    return o.map(function (j) { return j.id; });
  }

  function eliminer(g, id) {
    var j = joueur(g, id);
    if (!j || !j.vivant || g.phase !== "vote") return false;
    j.vivant = false; g.elimine = id; g.essai = null; g.phase = "revelation";
    return true;
  }

  function camp(g) {
    var inf = vivants(g).length - vivants(g, "civil").length;
    if (inf === 0) return "civils";
    if (vivants(g, "civil").length <= 1) return "infiltres";
    return null;
  }

  function finir(g, gagnant) {
    g.gagnant = gagnant; g.phase = "fin"; g.points = {};
    g.joueurs.forEach(function (j) {
      var p = 0;
      if (gagnant === "civils" && j.role === "civil") p = POINTS.civil;
      if (gagnant === "infiltres" && j.role !== "civil" && j.vivant) p = POINTS.infiltre;
      if (gagnant === "white" && j.id === g.elimine) p = POINTS.devine;
      g.points[j.id] = p;
    });
  }

  function tourSuivant(g, rnd) { g.tour++; g.ordre = tirerOrdre(g, rnd); g.elimine = null; g.phase = "indices"; }

  /* Appelé après la révélation, ou après la tentative de Mister White. */
  function suite(g, rnd) {
    if (g.phase === "revelation" && joueur(g, g.elimine).role === "white") { g.phase = "devine"; return; }
    if (g.phase === "devine" && g.essai && g.essai.ok) { finir(g, "white"); return; }
    var c = camp(g);
    if (c) finir(g, c); else tourSuivant(g, rnd);
  }

  function deviner(g, texte) {
    if (g.phase !== "devine" || g.essai) return false;
    g.essai = { texte: texte, ok: bonMot(texte, g.motCivil, g.motUnder) };
    return g.essai.ok;
  }

  return { POINTS: POINTS, maxInfiltres: maxInfiltres, conseil: conseil, melange: melange, normalise: normalise,
    bonMot: bonMot, creer: creer, vivants: vivants, joueur: joueur, eliminer: eliminer, camp: camp,
    suite: suite, deviner: deviner, tourSuivant: tourSuivant, tirerOrdre: tirerOrdre };
})();
if (typeof module !== "undefined") module.exports = Moteur;
