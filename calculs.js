/* Tous les calculs de l'appli. Montants en centimes, dates en texte AAAA-MM-JJ. */
(function (racine) {
  "use strict";
  function deux(n) { return (n < 10 ? "0" : "") + n; }
  function iso(a, m, j) { var d = new Date(Date.UTC(a, m - 1, j)); return d.getUTCFullYear() + "-" + deux(d.getUTCMonth() + 1) + "-" + deux(d.getUTCDate()); }
  function morceaux(d) { return d.split("-").map(Number); }
  function plus(d, n) { var p = morceaux(d); return iso(p[0], p[1], p[2] + n); }
  function ecart(a, b) { var x = morceaux(a), y = morceaux(b); return Math.round((Date.UTC(y[0], y[1] - 1, y[2]) - Date.UTC(x[0], x[1] - 1, x[2])) / 864e5); }
  function dernierJour(a, m) { return new Date(Date.UTC(a, m, 0)).getUTCDate(); }
  function aujourdhui() { var d = new Date(); return d.getFullYear() + "-" + deux(d.getMonth() + 1) + "-" + deux(d.getDate()); }

  /* Le mois qui contient la date, décalé de n mois. s = jour où le mois commence (1 à 28). */
  function periode(date, s, n) {
    var p = morceaux(date), m = p[1] + (p[2] < s ? -1 : 0) + (n || 0);
    return { debut: iso(p[0], m, s), fin: plus(iso(p[0], m + 1, s), -1) };
  }

  /* Dates auxquelles une ligne répétée tombe entre de et a (inclus). Le 31 devient le 30 ou le 28 si besoin. */
  function occurrences(r, de, a) {
    var min = r.debut > de ? r.debut : de, max = r.fin && r.fin < a ? r.fin : a, out = [];
    if (min > max) return out;
    var p = morceaux(min), an = p[0], mo = p[1];
    while (iso(an, mo, 1) <= max) {
      if (r.f !== "a" || mo === r.mo) {
        var d = iso(an, mo, Math.min(r.j, dernierJour(an, mo)));
        if (d >= min && d <= max) out.push(d);
      }
      if (++mo > 12) { mo = 1; an++; }
    }
    return out;
  }
  function prochaine(r, jour) { return occurrences(r, jour, plus(jour, 800))[0] || null; }

  function lignes(data, de, a) {
    var out = [];
    Object.keys(data.ops).forEach(function (id) {
      var o = data.ops[id];
      if (o.d >= de && o.d <= a) out.push({ id: id, t: o.t, m: o.m, c: o.c, n: o.n, d: o.d });
    });
    Object.keys(data.recs).forEach(function (id) {
      var r = data.recs[id];
      occurrences(r, de, a).forEach(function (d) { out.push({ rec: id, t: r.t, m: r.m, c: r.c, n: r.n, d: d }); });
    });
    return out.sort(function (x, y) { return x.d < y.d ? 1 : x.d > y.d ? -1 : 0; });
  }

  function bilan(data, per, jour) {
    var l = lignes(data, per.debut, per.fin);
    var b = { lignes: l, revenus: 0, depenses: 0, epargne: 0, depAVenir: 0, revAVenir: 0, cats: {}, jours: {} };
    l.forEach(function (x) {
      var futur = x.d > jour;
      if (x.t === "r") { b.revenus += x.m; if (futur) b.revAVenir += x.m; }
      else if (x.t === "e") b.epargne += x.m;
      else {
        b.depenses += x.m; if (futur) b.depAVenir += x.m;
        b.cats[x.c] = (b.cats[x.c] || 0) + x.m;
        var k = b.jours[x.d] = b.jours[x.d] || { fait: 0, prevu: 0 };
        k[futur ? "prevu" : "fait"] += x.m;
      }
    });
    b.reste = b.revenus - b.depenses - b.epargne;
    b.enCours = jour >= per.debut && jour <= per.fin;
    b.joursRestants = b.enCours ? ecart(jour, per.fin) + 1 : 0;
    b.parJour = b.enCours ? Math.floor(b.reste / b.joursRestants) : 0;
    return b;
  }

  /* Coût moyen par mois des lignes répétées d'un type, encore actives. */
  function coutMensuel(recs, t, jour) {
    return Math.round(Object.keys(recs).reduce(function (s, id) {
      var r = recs[id];
      return r.t !== t || !prochaine(r, jour) ? s : s + (r.f === "a" ? r.m / 12 : r.m);
    }, 0));
  }

  function objectif(data, id, jour) {
    var o = data.objs[id], total = o.depart || 0;
    lignes(data, "2000-01-01", jour).forEach(function (l) { if (l.t === "e" && l.c === id) total += l.m; });
    var manque = Math.max(0, o.cible - total), mois = 0;
    if (o.date && o.date > jour) {
      var a = morceaux(jour), b = morceaux(o.date);
      mois = Math.max(1, (b[0] - a[0]) * 12 + b[1] - a[1]);
    }
    return { total: total, manque: manque, part: o.cible ? Math.max(0, Math.min(1, total / o.cible)) : 0, parMois: mois ? Math.ceil(manque / mois) : 0 };
  }

  /* Modifier une ligne répétée sans réécrire le passé : l'ancienne s'arrête, une nouvelle prend la suite. */
  function modifier(ancien, nouveau, date, jour, passe) {
    var p = morceaux(date);
    nouveau.j = p[2]; nouveau.mo = p[1];
    var dejaPasse = occurrences(ancien, ancien.debut, plus(jour, -1)).length > 0;
    if (!dejaPasse) { nouveau.debut = date; return { garde: nouveau }; }
    if (passe) { nouveau.debut = ancien.debut; return { garde: nouveau }; }
    var clos = Object.assign({}, ancien, { fin: plus(jour, -1) });
    nouveau.debut = date < jour ? jour : date;
    return { garde: clos, ajoute: nouveau };
  }

  function lireMontant(t) {
    var s = String(t).replace(/[\s\u00a0\u202f€]/g, "").replace(",", ".");
    if (!/^\d{1,7}(\.\d{0,2})?$/.test(s)) return null;
    return Math.round(parseFloat(s) * 100);
  }

  var api = { iso: iso, plus: plus, ecart: ecart, aujourdhui: aujourdhui, periode: periode, occurrences: occurrences, prochaine: prochaine, lignes: lignes, bilan: bilan, coutMensuel: coutMensuel, objectif: objectif, modifier: modifier, lireMontant: lireMontant };
  if (typeof module !== "undefined") module.exports = api; else racine.Calculs = api;
})(this);
