/* Lecture d'un relevé bancaire CSV (Crédit Agricole et formats proches). Tout se passe dans le navigateur. */
(function (racine) {
  "use strict";
  var C = racine.Calculs || (typeof require !== "undefined" ? require("./calculs.js") : null);
  var REGLES = [
    ["gasoil", /TOTAL ?ENERG|\bTOTAL\b|\bESSO\b|\bSHELL\b|\bBP\b|\bAVIA\b|\bENI\b|STATION|CARBURANT|\bDAC\b|\bGAZOLE\b/],
    ["sport", /BASIC ?-?FIT|FITNESS|DECATHLON|INTERSPORT|GO SPORT|\bFIVE\b|URBAN SOCCER/],
    ["abos", /NETFLIX|SPOTIFY|DEEZER|DISNEY|PRIME VIDEO|AMAZON PRIME|APPLE\.COM|ITUNES|CANAL ?\+|\bFREE\b|\bORANGE\b|\bSFR\b|\bBOUYGUES\b|\bSOSH\b|ICLOUD|OPENAI|ANTHROPIC|CLAUDE/],
    ["restos", /MC ?DO|BURGER|\bKFC\b|KEBAB|TACOS|PIZZA|RESTAU|BRASSERIE|BOULANG|UBER ?\*? ?EATS|DELIVEROO|STARBUCKS|SUBWAY|SUSHI|\bCAFE\b/],
    ["courses", /CARREFOUR|LECLERC|AUCHAN|\bLIDL\b|\bALDI\b|INTERMARCHE|MONOPRIX|FRANPRIX|\bCASINO\b|SUPER ?U\b|HYPER ?U\b|\bCORA\b|PICARD|MARKET/],
    ["voiture", /ASSURANCE|PACIFICA|\bMAIF\b|\bMACIF\b|\bMAAF\b|\bGMF\b|DIRECT ASS|NORAUTO|FEU VERT|AUTOBACS|OSCARO|AUTODOC|MISTER ?AUTO|SANEF|APRR|\bVINCI\b|PARKING|PEAGE|INDIGO|LAVAGE/],
    ["transport", /\bSNCF\b|\bRATP\b|NAVIGO|\bUBER\b|\bBOLT\b|BLABLACAR|\bLIME\b|TRANSAVIA|EASYJET|RYANAIR/],
    ["shopping", /AMAZON|ZALANDO|\bZARA\b|H ?& ?M\b|\bNIKE\b|ADIDAS|\bFNAC\b|DARTY|VINTED|SHEIN|TEMU|SEPHORA|PRIMARK|JD SPORTS/],
    ["sante", /PHARMA|DOCTOLIB|DOCTEUR|\bDR\b|LABORATOIRE|OPTIC|DENTI|HOPITAL|MUTUELLE/],
    ["loisirs", /CINEMA|PATHE|\bUGC\b|GAUMONT|STEAM|PLAYSTATION|NINTENDO|XBOX|TICKET|BOWLING/],
    ["logement", /LOYER|\bEDF\b|ENGIE|VEOLIA|\bSUEZ\b|FONCIA|IKEA|LEROY MERLIN|CASTORAMA/]
  ];
  function texte(octets) {
    try { return new TextDecoder("utf-8", { fatal: true }).decode(octets); } catch (e) { return new TextDecoder("windows-1252").decode(octets); }
  }
  function cellules(t, sep) {
    var lignes = [], l = [], c = "", q = false;
    for (var i = 0; i < t.length; i++) {
      var x = t[i];
      if (q) { if (x === '"') { if (t[i + 1] === '"') { c += '"'; i++; } else q = false; } else c += x; }
      else if (x === '"' && !c.trim()) { q = true; c = ""; }
      else if (x === sep) { l.push(c); c = ""; }
      else if (x === "\n") { l.push(c); lignes.push(l); l = []; c = ""; }
      else if (x !== "\r") c += x;
    }
    if (c || l.length) { l.push(c); lignes.push(l); }
    return lignes;
  }
  function plat(s) { return String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\s+/g, " ").trim(); }
  function montant(s) {
    s = String(s || "").replace(/[\s\u00a0\u202f€+]/g, "").replace(/−/g, "-");
    if (!s) return 0;
    if (/,\d{1,2}$/.test(s)) s = s.replace(/\./g, "").replace(",", ".");
    return /^-?\d+(\.\d{1,2})?$/.test(s) ? Math.round(parseFloat(s) * 100) : NaN;
  }
  function date(s) {
    var m = /^\s*(\d\d)[\/.-](\d\d)[\/.-](\d{4}|\d\d)\s*$/.exec(s || "");
    if (m) { var d = (m[3].length === 2 ? "20" + m[3] : m[3]) + "-" + m[2] + "-" + m[1]; return C.plus(d, 0) === d ? d : null; }
    m = /^\s*(\d{4}-\d\d-\d\d)/.exec(s || ""); return m ? m[1] : null;
  }
  /* Le nom utile : sans « paiement par carte », numéro de carte, date ni référence. */
  function nom(lib) {
    var s = plat(lib).replace(/\b(PAIEMENT|ACHAT)( PAR)? (CARTE|CB)\b|\bPRELEVEMENT( SEPA)?\b|\bVIREMENT( SEPA| INSTANTANE)?( EN VOTRE FAVEUR| EMIS)?( WEB)?( DE)?\b|\bRETRAIT AU DISTRIBUTEUR\b/gi, function (m) { return /RETRAIT/i.test(m) ? "Retrait " : " "; })
      .replace(/\bX\d{3,4}\b|\b\d{1,2}\/\d{2}(\/\d{2,4})?\b|\b\d{2}H\d{2}\b|\b[A-Z0-9+]*\d{5,}[A-Z0-9+]*\b/gi, " ").replace(/\s+/g, " ").replace(/^[\s:*.,-]+|[\s:*.,-]+$/g, "");
    return (s || plat(lib) || "Opération").slice(0, 60);
  }
  function cle(n) { return n.toUpperCase().replace(/[^A-Z ]/g, " ").replace(/\s+/g, " ").trim().split(" ").slice(0, 2).join(" "); }
  function empreinte(s) { var a = 5381, b = 52711; for (var i = 0; i < s.length; i++) { var c = s.charCodeAt(i); a = (a * 33 ^ c) >>> 0; b = (b * 31 + c) >>> 0; } return "b" + a.toString(36) + b.toString(36); }

  function lire(t) {
    t = t.replace(/^\ufeff/, "");
    var seps = [";", "\t", ","];
    for (var s = 0; s < 3; s++) {
      var g = cellules(t, seps[s]), deb = -1, col;
      for (var i = 0; i < g.length && deb < 0; i++) {
        var e = g[i].map(function (x) { return plat(x).toLowerCase(); });
        var f = function (re) { return e.findIndex(function (x) { return re.test(x); }); };
        col = { d: f(/^date/), l: f(/^(libelle|description|operation)/), deb: f(/^debit/), cre: f(/^credit/), m: f(/^montant/) };
        if (col.d >= 0 && col.l >= 0 && (col.m >= 0 || (col.deb >= 0 && col.cre >= 0))) deb = i + 1;
      }
      if (deb < 0) continue;
      var out = [], ratees = 0, vus = {};
      g.slice(deb).forEach(function (r) {
        if (!r.join("").trim()) return;
        var d = date(r[col.d]), m = col.m >= 0 ? montant(r[col.m]) : Math.abs(montant(r[col.cre])) - Math.abs(montant(r[col.deb]));
        if (!d || !m) { ratees++; return; }
        var k = d + "|" + m + "|" + plat(r[col.l]).toUpperCase(); vus[k] = (vus[k] || 0) + 1;
        out.push({ id: empreinte(k + "|" + vus[k]), d: d, m: m, brut: plat(r[col.l]), n: nom(r[col.l]) });
      });
      return { ops: out, ratees: ratees };
    }
    return null;
  }

  /* Pour chaque opération : catégorie proposée, et faut-il l'ajouter ? */
  function preparer(ops, data, jour) {
    var regl = data.reglages.g || {}, mots = regl.mots || {}, ign = (data.reglages.ign || {}).l || [], pris = {};
    if (!ops.length) return [];
    var ds = ops.map(function (o) { return o.d; }).sort();
    var connues = C.lignes(data, C.plus(ds[0], -45), C.plus(ds[ds.length - 1], 45), jour);
    return ops.map(function (o) {
      var B = o.brut.toUpperCase(), abs = Math.abs(o.m), t = o.m > 0 ? "r" : "d", r = { id: o.id, d: o.d, m: abs, n: o.n, t: t, ok: true, note: "" };
      if (t === "r") r.c = /\bSALAIRES?\b|\bPAIE\b|\bPAYE\b/.test(B) ? "paie" : "r";
      else { var x = REGLES.find(function (z) { return z[1].test(B); }); r.c = mots[cle(o.n)] || (x ? x[0] : "autre"); }
      r.devine = r.c;
      if (data.ops[o.id]) { r.ok = false; r.deja = true; r.note = "Déjà importée"; return r; }
      var i = connues.findIndex(function (l, n) {
        if (pris[n] || l.t !== t || l.m !== abs || (l.id && /^b/.test(l.id) && ops.some(function (y) { return y.id === l.id; }))) return false;
        if (!l.rec) return Math.abs(C.ecart(l.d, o.d)) <= 4;
        return data.recs[l.rec].f === "a" ? Math.abs(C.ecart(l.d, o.d)) <= 20 : Math.abs(C.ecart(l.d, o.d)) <= 31;
      });
      if (i >= 0) { pris[i] = 1; r.ok = false; r.note = connues[i].rec ? "Déjà comptée dans tes abonnements" : "Déjà notée"; }
      else if (ign.indexOf(o.id) >= 0) { r.ok = false; r.note = "Ignorée la dernière fois"; }
      else if (/\bLIVRET|\bLDDS?\b|\bLEP\b|\bPEL\b|COMPTE A COMPTE/.test(B)) { r.ok = false; r.note = "Entre tes comptes ?"; }
      return r;
    });
  }
  var api = { texte: texte, lire: lire, preparer: preparer, cle: cle, nom: nom };
  if (typeof module !== "undefined") module.exports = api; else racine.Releve = api;
})(typeof window !== "undefined" ? window : this);
