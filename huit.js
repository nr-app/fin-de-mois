/* Règles de Mot de passe, sans aucun affichage.
   En duo : l'un fait deviner, l'autre cherche. 8 mots par tour, dans un temps limité. */
var Huit = (function () {
  var MOTS = 8;

  /* duos : [[prénom, prénom], ...] ; tours : nombre de tours par duo */
  function creer(duos, tours, duree) {
    return { phase: "passe", duos: duos.map(function (d) { return { noms: d, pts: 0 }; }), tours: tours, duree: duree, tour: 0, mots: [], reste: 0, temps: false };
  }
  function total(g) { return g.duos.length * g.tours; }
  function duo(g) { return g.duos[g.tour % g.duos.length]; }
  /* On échange les rôles à chaque nouveau tour du même duo. */
  function meneur(g) { return duo(g).noms[Math.floor(g.tour / g.duos.length) % 2]; }
  function chercheur(g) { return duo(g).noms[1 - Math.floor(g.tour / g.duos.length) % 2]; }

  /* Chaque mot : vu (affiché), puis ok (trouvé) ou passe. Le dernier affiché attend une réponse. */
  function demarrer(g, mots) {
    if (g.phase !== "passe") return false;
    g.mots = mots.slice(0, MOTS).map(function (m) { return { m: m, ok: false, passe: false, vu: false }; });
    g.mots[0].vu = true; g.retour = null; g.reste = g.duree * 1000; g.temps = false; g.phase = "jeu";
    return true;
  }
  function trouves(g) { return g.mots.filter(function (m) { return m.ok; }).length; }
  /* Le mot à faire deviner maintenant, ou -1 s'il ne reste que des mots passés. */
  function actuel(g) { for (var i = 0; i < g.mots.length; i++) if (g.mots[i].vu && !g.mots[i].ok && !g.mots[i].passe) return i; return -1; }
  /* On peut répondre pour n'importe quel mot déjà affiché, et changer d'avis. */
  function marquer(g, i, ok) {
    var m = g.mots[i]; if (g.phase !== "jeu" || !m || !m.vu) return;
    m.ok = !!ok; m.passe = !ok;
    if (actuel(g) < 0) {
      var r = g.retour; g.retour = null;
      if (r != null && r !== i && g.mots[r].passe) { g.mots[r].passe = false; return; }
      var k = g.mots.map(function (x) { return x.vu; }).indexOf(false);
      if (k >= 0) g.mots[k].vu = true; else if (trouves(g) === g.mots.length) g.phase = "bilan";
    }
  }
  /* Reprendre un mot passé : il redevient le mot en cours. Celui qu'on laisse de côté revient juste après. */
  function reprendre(g, i) {
    var m = g.mots[i], a = actuel(g); if (g.phase !== "jeu" || !m || !m.passe) return;
    if (a >= 0) { g.mots[a].passe = true; if (g.retour == null) g.retour = a; }
    if (g.retour === i) g.retour = null;
    m.passe = false;
  }
  function terminer(g) { if (g.phase === "jeu" && actuel(g) < 0) g.phase = "bilan"; }
  function finTemps(g) { if (g.phase !== "jeu") return; g.reste = 0; g.temps = true; g.phase = "bilan"; }
  function corriger(g, i) { if (g.phase === "bilan" && g.mots[i] && g.mots[i].vu) g.mots[i].ok = !g.mots[i].ok; }
  function valider(g) {
    if (g.phase !== "bilan") return;
    duo(g).pts += trouves(g); g.tour++; g.mots = [];
    g.phase = g.tour >= total(g) ? "fin" : "passe";
  }
  function classement(g) { return g.duos.slice().sort(function (a, b) { return b.pts - a.pts; }); }

  return { MOTS: MOTS, creer: creer, total: total, duo: duo, meneur: meneur, chercheur: chercheur, demarrer: demarrer, actuel: actuel,
    trouves: trouves, marquer: marquer, reprendre: reprendre, terminer: terminer, finTemps: finTemps, corriger: corriger, valider: valider, classement: classement };
})();
if (typeof module !== "undefined") module.exports = Huit;
