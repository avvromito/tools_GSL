/* Strumenti forensi: calcolatori, tabelle di riferimento con correzione manuale, registro ed esportazioni.
 * Dati: servizi in <body data-api>, altrimenti dati-iniziali.json in modalità dimostrativa (modifiche nel solo browser). */
(function () {
'use strict';

/* ======================= utilità ======================= */
const $ = id => document.getElementById(id);
const DAY = 864e5;
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nf = (v, d) => Number(v).toLocaleString('it-IT', { minimumFractionDigits: d, maximumFractionDigits: d, useGrouping: 'always' });
const fmtE = v => (v < 0 ? '− ' : '') + '€ ' + nf(Math.abs(Math.round(v * 100) / 100), 2);
const fmtP = (v, d) => nf(v, d == null ? 2 : d) + '%';
const fmtI = v => nf(v, 0);
const num = s => { s = String(s == null ? '' : s).trim().replace(/\s|€|%/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); const v = parseFloat(s); return isFinite(v) ? v : NaN; };
const P = s => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = d => d.toISOString().slice(0, 10);
const add = (d, n) => new Date(d.getTime() + n * DAY);
const oggi = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const fS = d => d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fL = d => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fIso = s => { const d = P(s); return d ? fS(d) : (s || ''); };
const MESI = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const fMese = m => { const [y, mm] = String(m).split('-'); return MESI[+mm - 1] ? MESI[+mm - 1] + ' ' + y : m; };
const cap = s => s.charAt(0).toUpperCase() + s.slice(1);
const giorni = (a, b) => Math.round((b - a) / DAY);
function addMonths(d, n) { const y = d.getUTCFullYear(), m = d.getUTCMonth() + n, day = d.getUTCDate(); const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); return new Date(Date.UTC(y, m, Math.min(day, last))); }
const meseDi = d => iso(d).slice(0, 7);
const svg = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const adesso = () => { const n = new Date(); const p = x => String(x).padStart(2, '0'); return `${n.getFullYear()}-${p(n.getMonth() + 1)}-${p(n.getDate())}T${p(n.getHours())}:${p(n.getMinutes())}:${p(n.getSeconds())}`; };
const fQuando = s => { if (!s) return ''; const [d, t] = String(s).split('T'); return fIso(d) + (t ? ' ' + t.slice(0, 5) : ''); };

function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), err ? 5000 : 2600); }

/* ======================= stato e dati ======================= */
const S = { tab: null, modo: 'demo', utente: '', registro: [], cache: {}, valori: {}, ultimo: null, vista: null, tabVista: null };
const API = (document.body.dataset.api || 'api').replace(/\/$/, '');
const CHIAVE_DEMO = 'strumenti-forensi-demo-v1';

async function api(metodo, percorso, corpo) {
  const r = await fetch(API + '/' + percorso, { method: metodo, credentials: 'same-origin', headers: { 'Accept': 'application/json', 'Content-Type': 'application/json' }, body: corpo ? JSON.stringify(corpo) : undefined });
  let j = null; try { j = await r.json(); } catch (e) { /* risposta non JSON */ }
  if (!r.ok || !j) throw new Error((j && j.errore) || ('Errore del server (' + r.status + ')'));
  return j;
}

function caricaDemo() { try { return JSON.parse(localStorage.getItem(CHIAVE_DEMO)) || { modifiche: [], registro: [] }; } catch (e) { return { modifiche: [], registro: [] }; } }
function salvaDemo(d) { try { localStorage.setItem(CHIAVE_DEMO, JSON.stringify(d)); } catch (e) { /* archivio del browser non disponibile */ } }

async function avvia() {
  try {
    const r = await api('GET', 'tabelle');
    S.tab = r.tabelle; S.utente = r.utente || ''; S.modo = 'server';
    try { S.registro = (await api('GET', 'registro?limite=500')).voci || []; } catch (e) { S.registro = []; }
  } catch (e) {
    let r;
    try { r = await fetch(document.body.dataset.datiIniziali || 'dati-iniziali.json').then(x => { if (!x.ok) throw new Error('dati-iniziali.json non trovato'); return x.json(); }); }
    catch (err) { await carica('dati-iniziali.js'); r = window.DATI_INIZIALI; if (!r) throw err; } // pagina aperta dal disco (file://)
    S.tab = r.tabelle; S.modo = 'demo'; S.utente = 'utente dimostrativo';
    const d = caricaDemo();
    d.modifiche.forEach(m => { try { applica(S.tab[m.tab], m.req, m.utente, m.quando); } catch (err) { /* modifica non più applicabile */ } });
    S.registro = d.registro.slice().reverse();
  }
  S.cache = {};
  statoDati();
  costruisciTabs();
  const h = location.hash.slice(1);
  vai(h || 't-termini');
}

function statoDati() {
  $('stato-dati').innerHTML = S.modo === 'server'
    ? `<span class="badge bg-s">Dati del server</span><span>${esc(S.utente)}</span>`
    : `<span class="badge bg-w">Modalità dimostrativa</span><span>le correzioni restano solo in questo browser</span>`;
}

/* --- regole di modifica (identiche a quelle del servizio Java) --- */
const chiaveRiga = (tab, v) => tab.colonne.filter(c => c.chiave).map(c => String(v[c.k])).join('|');
function applica(tab, req, utente, quando) {
  if (!tab) throw new Error('Tabella inesistente');
  const nota = String(req.nota || '').trim();
  if (!nota) throw new Error('La nota è obbligatoria');
  const data = (quando || adesso()).slice(0, 10);
  const i = tab.righe.findIndex(r => r.id === String(req.id));
  const riga = i >= 0 ? tab.righe[i] : null;
  let prima = riga ? JSON.parse(JSON.stringify(riga.v)) : null, dopo = null;
  if (req.azione === 'nuova') {
    const id = chiaveRiga(tab, req.v);
    if (tab.righe.some(r => r.id === id)) throw new Error('Esiste già una riga con questi valori chiave');
    tab.righe.push({ id, v: req.v, origine: 'manuale', data, utente, nota }); dopo = req.v;
    return { id, prima: null, dopo };
  }
  if (!riga) throw new Error('Riga non trovata');
  if (req.azione === 'modifica') {
    const v = Object.assign({}, riga.v); tab.colonne.forEach(c => { if (!c.chiave && req.v && c.k in req.v) v[c.k] = req.v[c.k]; });
    Object.assign(riga, { v, origine: 'manuale', data, utente, nota }); delete riga.conflitto; dopo = v;
  } else if (req.azione === 'elimina') {
    tab.righe.splice(i, 1);
  } else if (req.azione === 'accetta') {
    if (!riga.conflitto) throw new Error('Nessun valore ufficiale da accettare');
    Object.assign(riga, { v: riga.conflitto.valore, origine: 'automatico', data, utente, nota }); delete riga.conflitto; dopo = riga.v;
  } else if (req.azione === 'mantieni') {
    delete riga.conflitto; Object.assign(riga, { data, utente, nota }); dopo = riga.v;
  } else throw new Error('Azione non valida');
  return { id: riga.id, prima, dopo };
}

async function salvaRiga(tabId, req) {
  if (S.modo === 'server') {
    const r = await api('POST', 'tabelle/' + encodeURIComponent(tabId) + '/righe', req);
    S.tab[tabId] = r.tabella; if (r.voce) S.registro.unshift(r.voce);
  } else {
    const quando = adesso();
    const esito = applica(S.tab[tabId], req, S.utente, quando);
    const voce = { quando, utente: S.utente, tabella: tabId, id: esito.id, azione: req.azione, prima: esito.prima, dopo: esito.dopo, nota: req.nota };
    S.registro.unshift(voce);
    const d = caricaDemo(); d.modifiche.push({ tab: tabId, req, utente: S.utente, quando }); d.registro.push(voce); salvaDemo(d);
  }
  S.cache = {};
}

async function aggiornaOra(tabId) {
  if (S.modo !== 'server') { toast('L’aggiornamento automatico funziona solo con il servizio installato sul server', true); return; }
  const r = await api('POST', 'aggiorna/' + encodeURIComponent(tabId));
  S.tab[tabId] = r.tabella; (r.voci || []).slice().reverse().forEach(v => S.registro.unshift(v)); S.cache = {};
  toast(r.esito || 'Aggiornamento completato');
}

/* ======================= dati derivati dalle tabelle ======================= */
const T = id => S.tab[id];
const righe = id => (T(id) ? T(id).righe : []);
function memo(k, f) { return k in S.cache ? S.cache[k] : (S.cache[k] = f()); }
const serie = (id, kd, kv) => memo('serie:' + id, () => righe(id).map(r => ({ s: P(r.v[kd]), r: Number(r.v[kv]), riga: r })).filter(x => x.s && isFinite(x.r)).sort((a, b) => a.s - b.s));
const aliq = k => memo('aliq', () => { const m = {}; righe('aliquote').forEach(r => m[r.id] = Number(r.v.valore)); return m; })[k];
const cu = k => memo('cu', () => { const m = {}; righe('contributo_unificato').forEach(r => m[r.id] = Number(r.v.importo)); return m; })[k];
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return new Date(Date.UTC(y, mo - 1, da)); }
function festivi(y) {
  return memo('fest:' + y, () => {
    const m = new Map();
    righe('festivita').forEach(r => {
      const v = r.v; if (Number(v.dal_anno) > y) return;
      if (v.giorno === 'pasqua') m.set(iso(easter(y)), v.nome);
      else if (v.giorno === 'pasquetta') m.set(iso(add(easter(y), 1)), v.nome);
      else if (/^\d{2}-\d{2}$/.test(v.giorno)) m.set(y + '-' + v.giorno, v.nome);
    });
    return m;
  });
}
const festivo = d => festivi(d.getUTCFullYear()).get(iso(d));
const sospensioni = () => memo('sosp', () => righe('sospensione_feriale').map(r => ({ dal: r.v.dal, al: r.v.al })).filter(x => /^\d{2}-\d{2}$/.test(x.dal) && /^\d{2}-\d{2}$/.test(x.al)));
const inSosp = d => { const md = iso(d).slice(5); return sospensioni().some(r => r.dal <= md && md <= r.al); };
function nonUtile(d, sab) { const h = festivo(d); if (h) return 'festivo (' + h + ')'; const w = d.getUTCDay(); if (w === 0) return 'domenica'; if (sab && w === 6) return 'sabato'; return null; }
const rateAt = (sr, d) => { let x = null; for (const r of sr) { if (d >= r.s) x = r; else break; } return x; };

/* motore dei termini: verso «avanti», «ritroso» o «liberi» (a ritroso, esclusi il giorno iniziale e quello finale) */
function termine(start, n, unit, verso, fer, sab) {
  const note = []; let sosp = 0, end; const indietro = verso !== 'avanti', step = indietro ? -1 : 1;
  if (unit === 'giorni') { const tot = verso === 'liberi' ? n + 1 : n; let d = start, c = 0; while (c < tot) { d = add(d, step); if (fer && inSosp(d)) { sosp++; continue; } c++; } end = d; }
  else {
    const mesi = unit === 'mesi' ? n : n * 12, rng = sospensioni(), len = r => giorni(P('2001-' + r.dal), P('2001-' + r.al)) + 1;
    if (!indietro) {
      let s = start;
      if (fer && inSosp(s)) { const md = iso(s).slice(5), r = rng.find(r => r.dal <= md && md <= r.al); s = P(s.getUTCFullYear() + '-' + r.al); note.push({ t: 'Il giorno di partenza cade nel periodo di sospensione: il termine decorre dal giorno successivo alla sua fine.' }); }
      end = addMonths(s, mesi);
      if (fer) { const fatti = new Set(); let ch = true; while (ch) { ch = false; for (let y = s.getUTCFullYear(); y <= end.getUTCFullYear(); y++) rng.forEach(r => { const k = y + r.dal; if (fatti.has(k)) return; const a1 = P(y + '-' + r.dal); if (a1 > s && a1 <= end) { fatti.add(k); end = add(end, len(r)); sosp += len(r); ch = true; } }); } }
    } else {
      end = addMonths(start, -mesi);
      if (fer) { const fatti = new Set(); let ch = true; while (ch) { ch = false; for (let y = end.getUTCFullYear(); y <= start.getUTCFullYear(); y++) rng.forEach(r => { const k = y + r.al; if (fatti.has(k)) return; const a2 = P(y + '-' + r.al); if (a2 < start && a2 >= end) { fatti.add(k); end = add(end, -len(r)); sosp += len(r); ch = true; } }); } }
    }
  }
  let fin = end, r; const spost = [];
  while ((r = nonUtile(fin, sab))) { spost.push(fS(fin) + ': ' + r); fin = add(fin, step); }
  return { fin, end, sosp, spost, note };
}
const termRows = g => righe('termini_legge').filter(r => r.v.gruppo === g).map(r => r.v);
const descrTermine = t => `${t.quantita} ${t.quantita === 1 ? (t.unita === 'mesi' ? 'mese' : 'giorno') : t.unita} ${t.verso === 'avanti' ? 'dopo' : 'prima'}${t.verso === 'liberi' ? ' (liberi)' : ''}`;
const par = (g, k) => memo('par', () => { const m = {}; righe('parametri').forEach(r => m[r.v.gruppo + '|' + r.v.voce_id] = Number(r.v.valore)); return m; })[g + '|' + k];

/* interessi semplici per periodi: tipo «legale», «moratorio» (BCE + maggiorazione) o «fisso» */
function periodiInteresse(C, a, b, tipo, fisso, magg) {
  const sr = tipo === 'legale' ? serie('tasso_legale', 'dal', 'tasso') : tipo === 'moratorio' ? serie('bce', 'dal', 'tasso') : [];
  const cuts = new Set([a.getTime(), b.getTime()]); for (let y = a.getUTCFullYear() + 1; y <= b.getUTCFullYear(); y++) cuts.add(Date.UTC(y, 0, 1));
  sr.forEach(r => { if (r.s > a && r.s < b) cuts.add(r.s.getTime()); });
  const pts = [...cuts].sort((x, y) => x - y).map(t => new Date(t)), out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const s = pts[i], e = pts[i + 1], g = giorni(s, e), ref = tipo === 'fisso' ? null : rateAt(sr, s);
    if (tipo !== 'fisso' && !ref) throw new Error('La tabella dei tassi non copre il ' + fS(s));
    const r = tipo === 'fisso' ? fisso : tipo === 'moratorio' ? ref.r + (magg == null ? 8 : magg) : ref.r;
    out.push({ s, e, g, r, o: tipo === 'fisso' ? 'Tasso fisso' : etichettaOrigine(ref.riga), it: C * r * g / 36500 });
  }
  return out;
}

/* indici FOI: mese disponibile più vicino e coefficiente tra due mesi */
function meseFoi(m) { const F = foi(); if (F.m.has(m)) return m; if (F.ultimo && m > F.ultimo) return F.ultimo; return null; }
const coeffFoi = (da, a) => { const F = foi(); return F.m.get(a).n / F.m.get(da).n; };
const mesePrima = d => meseDi(addMonths(new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1)), -1));

/* frazioni esatte per le quote ereditarie */
const gcd = (a, b) => b ? gcd(b, a % b) : Math.abs(a);
const Fr = (n, d) => { d = d || 1; const g = gcd(n, d) || 1; return { n: n / g, d: d / g }; };
const fAdd = (a, b) => Fr(a.n * b.d + b.n * a.d, a.d * b.d), fSub = (a, b) => Fr(a.n * b.d - b.n * a.d, a.d * b.d), fMul = (a, b) => Fr(a.n * b.n, a.d * b.d), fDiv = (a, k) => Fr(a.n, a.d * k);
const fVal = a => a.n / a.d, fTxt = a => a.n === 0 ? '0' : a.d === 1 ? String(a.n) : a.n + '/' + a.d;
const fLess = (a, b) => a.n * b.d < b.n * a.d;

/* pena in giorni (anno = 12 mesi, mese = 30 giorni) */
const penaGiorni = (a, m, g) => (a || 0) * 360 + (m || 0) * 30 + (g || 0);
const penaTxt = gg => { const a = Math.floor(gg / 360), m = Math.floor((gg % 360) / 30), d = gg % 30; const p = []; if (a) p.push(a + (a === 1 ? ' anno' : ' anni')); if (m) p.push(m + (m === 1 ? ' mese' : ' mesi')); if (d || !p.length) p.push(d + (d === 1 ? ' giorno' : ' giorni')); return p.join(', '); };
const frazione = s => { s = String(s || '').trim().replace(',', '.'); const m = s.match(/^(\d+)\s*\/\s*(\d+)$/); if (m) return +m[1] / +m[2]; const p = s.match(/^(\d+(?:\.\d+)?)\s*%$/); if (p) return +p[1] / 100; const x = parseFloat(s); return isFinite(x) ? x : NaN; };

/* FOI: valori riportati all’ultima base con i coefficienti di raccordo */
function foi() {
  return memo('foi', () => {
    const rac = {}; righe('foi_raccordi').forEach(r => { rac[String(r.v.base)] = { verso: String(r.v.verso), c: Number(r.v.coefficiente) }; });
    const fattore = b => { let f = 1, x = String(b), n = 0; while (rac[x] && n++ < 20) { f *= rac[x].c; x = rac[x].verso; } return f; };
    const m = new Map(); let ultimo = null;
    righe('foi').forEach(r => { const k = r.v.mese, ind = Number(r.v.indice); if (!/^\d{4}-\d{2}$/.test(k) || !isFinite(ind)) return; m.set(k, { n: ind / fattore(r.v.base), indice: ind, base: r.v.base, riga: r }); if (!ultimo || k > ultimo) ultimo = k; });
    return { m, ultimo, primo: [...m.keys()].sort()[0] };
  });
}

/* parametri forensi */
const civMap = () => memo('civ', () => { const m = {}; righe('parametri_civili').forEach(r => { const k = r.v.competenza + '|' + r.v.scaglione; (m[k] = m[k] || []).push([Number(r.v.fase), Number(r.v.medio), r]); }); Object.values(m).forEach(a => a.sort((x, y) => x[0] - y[0])); return m; });
const penMap = () => memo('pen', () => { const m = new Map(); righe('parametri_penali').forEach(r => { if (!m.has(r.v.procedimento)) m.set(r.v.procedimento, {}); m.get(r.v.procedimento)[r.v.fase] = [Number(r.v.medio), r]; }); return m; });
const strList = () => memo('str', () => righe('parametri_stragiudiziali').map(r => ({ a: Number(r.v.fino_a), m: Number(r.v.medio), riga: r })).sort((x, y) => x.a - y.a));
const colOpz = (tab, k) => { const c = (T(tab) || { colonne: [] }).colonne.find(x => x.k === k); return (c && c.opzioni) || {}; };

/* stato e ultimo aggiornamento di una tabella */
function ultimoAgg(id) { let u = null; righe(id).forEach(r => { if (!u || (r.data || '') > (u.data || '')) u = r; }); return u; }
function statoTab(id) {
  return memo('stato:' + id, () => {
    const t = T(id); if (!t) return { warn: true, testo: 'Tabella mancante' };
    const confl = t.righe.filter(r => r.conflitto).length, prov = t.righe.filter(r => r.origine === 'provvisorio').length;
    if (confl) return { warn: true, testo: confl === 1 ? '1 valore da verificare' : confl + ' valori da verificare' };
    if (prov) return { warn: true, testo: prov === 1 ? '1 valore provvisorio' : prov + ' valori provvisori' };
    const g = oggi(), y = g.getUTCFullYear();
    if (id === 'tasso_legale') {
      const sr = serie('tasso_legale', 'dal', 'tasso'), u = sr[sr.length - 1];
      if (!u || u.s.getUTCFullYear() < y) return { warn: true, testo: 'Manca il tasso del ' + y };
      const pm = t.promemoria; if (pm && g.getUTCMonth() + 1 === pm.mese && g.getUTCDate() >= pm.giorno && u.s.getUTCFullYear() < y + 1) return { warn: true, testo: 'Inserire il tasso del ' + (y + 1) };
    }
    if (id === 'bce') { const sem = new Date(Date.UTC(y, g.getUTCMonth() < 6 ? 0 : 6, 1)); const sr = serie('bce', 'dal', 'tasso'); if (!sr.length || sr[sr.length - 1].s < sem) return { warn: true, testo: 'Manca il semestre in corso' }; }
    if (id === 'foi') { const f = foi(); const lim = meseDi(addMonths(new Date(Date.UTC(y, g.getUTCMonth(), 1)), -2)); if (!f.ultimo || f.ultimo < lim) return { warn: true, testo: 'Ultimo indice: ' + (f.ultimo ? fMese(f.ultimo) : 'nessuno') }; }
    return { warn: false, testo: 'Aggiornata' };
  });
}

/* ======================= strumenti ======================= */
const OPZ_LIV = [['0.5', 'Minimo'], ['1', 'Medio'], ['1.5', 'Massimo']];
const OPZ_REG = [['ord', 'Ordinario'], ['forf', 'Forfettario']];
const SCAG_CIV = [[1100, '10'], [5200, '20'], [26000, '30'], [52000, '40'], [260000, '50'], [520000, '60'], [1e6, '70'], [2e6, '80'], [4e6, '90'], [8e6, '100'], [16e6, '110'], [32e6, '120'], [Infinity, '130']];
const SCAG_CU = [[1100, 'cog_1100'], [5200, 'cog_5200'], [26000, 'cog_26000'], [52000, 'cog_52000'], [260000, 'cog_260000'], [520000, 'cog_520000'], [Infinity, 'cog_oltre']];

function accessori(base, v, extra) {
  const forf = v.reg === 'forf', useR = !forf && v.rit;
  const sg = aliq('spese_generali') / 100, cp = aliq('cpa') / 100, iv = aliq('iva') / 100, rt = aliq('ritenuta') / 100;
  const S1 = base * sg, b2 = base + S1, cpa = b2 * cp, imp = b2 + cpa, iva = forf ? 0 : imp * iv;
  const bollo = forf && imp > aliq('soglia_bollo') ? aliq('bollo') : 0, tot = imp + iva + bollo, r = useR ? b2 * rt : 0;
  const rows = (extra || []).map(x => [x[0], fmtE(x[1]), x[2] || '']);
  rows.push(['Compenso', fmtE(base), 'tot'], [`Spese generali ${nf(sg * 100, 0)}%`, fmtE(S1)], [`CPA ${nf(cp * 100, 0)}%`, fmtE(cpa)]);
  if (!forf) rows.push([`IVA ${nf(iv * 100, 0)}%`, fmtE(iva)]);
  if (bollo) rows.push(['Imposta di bollo', fmtE(bollo)]);
  rows.push(['Totale parcella', fmtE(tot), 'tot']);
  if (useR) rows.push([`Ritenuta d’acconto ${nf(rt * 100, 0)}%`, fmtE(-r)]);
  rows.push(['Netto da incassare', fmtE(tot - r), 'hl']);
  return { tot, netto: tot - r, rit: r, dett: { titolo: 'Prospetto della parcella', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rows.map(x => [x[0], x[1]]), cls: rows.map(x => x[2]) } };
}
const partiAum = (n, a, b) => { n = Math.max(1, Math.min(20, Math.round(n) || 1)); return Math.min(n - 1, 9) * a + Math.max(0, n - 10) * b; };
const campiFiscali = [
  { id: 'reg', l: 'Regime fiscale', tipo: 'select', opz: OPZ_REG, val: 'ord' },
  { id: 'rit', l: 'Cliente sostituto d’imposta (ritenuta d’acconto)', tipo: 'check', val: false, disab: v => v.reg === 'forf' }
];

const TOOLS = [
  /* ---------- TERMINI ---------- */
  { id: 'termini', cat: 'termini', titolo: 'Termini processuali', norma: 'art. 155 c.p.c. · L. 742/1969', tabelle: ['festivita', 'sospensione_feriale'],
    campi: [
      { id: 'preset', l: 'Termini ricorrenti', tipo: 'select', larga: 1, val: '', opz: [['', 'Scegli per compilare…'], ['30|giorni|avanti', 'Appello, termine breve (30 giorni)'], ['60|giorni|avanti', 'Ricorso per cassazione, termine breve (60 giorni)'], ['6|mesi|avanti', 'Impugnazione, termine lungo (6 mesi)'], ['40|giorni|avanti', 'Opposizione a decreto ingiuntivo (40 giorni)'], ['40|giorni|ritroso', 'Memoria art. 171-ter n. 1 (40 giorni prima dell’udienza)'], ['20|giorni|ritroso', 'Memoria art. 171-ter n. 2 (20 giorni prima)'], ['10|giorni|ritroso', 'Memoria art. 171-ter n. 3 (10 giorni prima)'], ['70|giorni|ritroso', 'Comparsa di risposta (70 giorni prima dell’udienza)']] },
      { id: 'start', l: v => v.dir === 'ritroso' ? 'Data di riferimento (udienza)' : 'Data di decorrenza', tipo: 'data', val: '2026-07-14' },
      { id: 'n', l: 'Durata', tipo: 'int', val: '30' },
      { id: 'unit', l: 'Unità', tipo: 'select', opz: [['giorni', 'Giorni'], ['mesi', 'Mesi'], ['anni', 'Anni']], val: 'giorni' },
      { id: 'dir', l: 'Direzione', tipo: 'seg', opz: [['avanti', 'In avanti'], ['ritroso', 'A ritroso']], val: 'avanti' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true },
      { id: 'sat', l: 'Sabato equiparato al festivo (art. 155 c. 5 c.p.c.)', tipo: 'check', val: true }],
    cambio(id, v) { if (id === 'preset' && v.preset) { const [n, u, d] = v.preset.split('|'); Object.assign(v, { n, unit: u, dir: d }); } },
    calcola(v) {
      const start = P(v.start), n = Math.round(num(v.n));
      if (!start || !(n > 0)) return { errore: 'Inserisci una data e una durata maggiore di zero.' };
      const T0 = termine(start, n, v.unit, v.dir, v.fer, v.sat), note = T0.note.slice();
      const cal = [['Data di partenza', fS(start), ''], ['Scadenza calcolata', fS(T0.end), '']];
      if (T0.sosp) note.push({ t: `Esclusi ${T0.sosp} giorni di sospensione feriale.` });
      if (T0.spost.length) { note.push({ t: `Scadenza ${v.dir === 'avanti' ? 'prorogata' : 'anticipata'} perché ${T0.spost.join('; ')}.` }); cal.push([v.dir === 'avanti' ? 'Proroga al primo giorno utile' : 'Anticipo al giorno utile precedente', fS(T0.fin), 'hl']); }
      else { note.push({ t: 'La scadenza cade in un giorno utile.', ok: 1 }); cal[cal.length - 1][2] = 'hl'; }
      const unitL = n === 1 ? { giorni: 'giorno', mesi: 'mese', anni: 'anno' }[v.unit] : v.unit;
      return { k: v.dir === 'avanti' ? 'Scadenza' : 'Ultimo giorno utile', v: cap(fL(T0.fin)), sub: `${n} ${unitL} ${v.dir === 'avanti' ? 'dal' : 'prima del'} ${fS(start)}`,
        kv: [['Giorni di calendario', fmtI(Math.abs(giorni(start, T0.fin)))], ['Giorni di sospensione esclusi', fmtI(T0.sosp)], ['Sabato come festivo', v.sat ? 'Sì' : 'No']], note,
        dett: { titolo: 'Calcolo della scadenza', col: [{ l: 'Passaggio' }, { l: 'Data' }], righe: cal.map(x => [x[0], x[1]]), cls: cal.map(x => x[2]) } };
    } },
  { id: 'giorni', cat: 'termini', titolo: 'Giorni tra due date', norma: 'Contagiorni', tabelle: ['festivita', 'sospensione_feriale'],
    campi: [{ id: 'a', l: 'Dal', tipo: 'data', val: '2026-03-02' }, { id: 'b', l: 'Al', tipo: 'data', val: '2026-11-30' }],
    calcola(v) {
      let a = P(v.a), b = P(v.b); if (!a || !b) return { errore: 'Inserisci entrambe le date.' };
      let inv = false; if (b < a) { [a, b] = [b, a]; inv = true; }
      let tot = 0, lav = 0, fest = 0, sab = 0, dom = 0, noS = 0; const hs = [];
      for (let d = add(a, 1); d <= b; d = add(d, 1)) { tot++; const w = d.getUTCDay(), h = festivo(d); if (!inSosp(d)) noS++; if (h) { fest++; if (w !== 0 && w !== 6) hs.push(fS(d) + ' ' + h); } if (w === 0) dom++; else if (w === 6) sab++; else if (!h) lav++; }
      let y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), dd = b.getUTCDate() - a.getUTCDate();
      if (dd < 0) { m--; dd += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); } if (m < 0) { y--; m += 12; }
      const parts = []; if (y) parts.push(y + (y === 1 ? ' anno' : ' anni')); if (m) parts.push(m + (m === 1 ? ' mese' : ' mesi')); parts.push(dd + (dd === 1 ? ' giorno' : ' giorni'));
      const note = [{ t: 'Il primo giorno è escluso, l’ultimo è incluso.', ok: 1 }]; if (inv) note.push({ t: 'Le date erano invertite e sono state scambiate.' });
      if (hs.length) note.push({ t: 'Festività in giorni feriali: ' + hs.slice(0, 15).join(' · ') + (hs.length > 15 ? ' …' : '') });
      const rr = [['Giorni di calendario', fmtI(tot)], ['Lavorativi (lunedì–venerdì, esclusi festivi)', fmtI(lav)], ['Sabati', fmtI(sab)], ['Domeniche', fmtI(dom)], ['Festività nazionali', fmtI(fest)], ['Esclusa la sospensione feriale', fmtI(noS)]];
      return { k: 'Giorni di calendario', v: fmtI(tot), sub: parts.join(', ') + ` · ${fmtI(Math.floor(tot / 7))} settimane e ${tot % 7} giorni`, kv: rr.slice(1, 3).concat([rr[5]]), note,
        dett: { titolo: 'Conteggio', col: [{ l: 'Voce' }, { l: 'Giorni', n: 1 }], righe: rr, cls: rr.map((x, i) => i === 5 ? 'hl' : '') } };
    } },
  /* ---------- INTERESSI ---------- */
  { id: 'interessi', cat: 'interessi', titolo: 'Interessi legali', norma: 'art. 1284 c.c.', tabelle: ['tasso_legale'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '12.500,00' }, { id: 'modo', l: 'Tasso', tipo: 'select', opz: [['legale', 'Legale (tabella storica)'], ['fisso', 'Tasso fisso personalizzato']], val: 'legale' },
      { id: 'a', l: 'Dal', tipo: 'data', val: '2022-05-10' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) },
      { id: 'fisso', l: 'Tasso annuo (%)', tipo: 'euro', val: '8', mostra: v => v.modo === 'fisso' }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), b = P(v.b), fx = v.modo === 'fisso', fr = num(v.fisso), sr = serie('tasso_legale', 'dal', 'tasso');
      if (!(C > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva a quella iniziale.' };
      if (fx && !(fr >= 0)) return { errore: 'Inserisci un tasso valido.' };
      if (!fx && (!sr.length || a < sr[0].s)) return { errore: 'La tabella dei tassi legali non copre la data iniziale.' };
      const cuts = new Set([a.getTime(), b.getTime()]); for (let y = a.getUTCFullYear() + 1; y <= b.getUTCFullYear(); y++) cuts.add(Date.UTC(y, 0, 1));
      if (!fx) sr.forEach(r => { if (r.s > a && r.s < b) cuts.add(r.s.getTime()); });
      const pts = [...cuts].sort((x, y) => x - y).map(t => new Date(t)); const rows = []; let tot = 0;
      for (let i = 0; i < pts.length - 1; i++) { const s = pts[i], e = pts[i + 1], g = giorni(s, e), ref = fx ? null : rateAt(sr, s), r = fx ? fr : ref.r, it = C * r * g / 36500; tot += it; rows.push([`${fS(s)} – ${fS(add(e, -1))}`, fmtI(g), fmtP(r), fx ? 'Tasso fisso' : etichettaOrigine(ref.riga), fmtE(it)]); }
      const gg = giorni(a, b);
      rows.push(['Totale', fmtI(gg), '', '', fmtE(tot)]);
      return { k: 'Interessi legali maturati', v: fmtE(tot), sub: `Capitale ${fmtE(C)} · ${fmtI(gg)} giorni`, kv: [['Capitale', fmtE(C)], ['Giorni', fmtI(gg)], ['Totale dovuto', fmtE(C + tot)]],
        note: [{ t: 'Interesse semplice, giorni su base 365.', ok: 1 }],
        dett: { titolo: 'Dettaglio del calcolo', col: [{ l: 'Periodo' }, { l: 'Giorni', n: 1 }, { l: 'Tasso', n: 1 }, { l: 'Origine del tasso' }, { l: 'Interessi', n: 1 }], righe: rows, cls: rows.map((x, i) => i === rows.length - 1 ? 'tot' : '') } };
    } },
  { id: 'moratori', cat: 'interessi', titolo: 'Interessi moratori', norma: 'D.Lgs. 231/2002', tabelle: ['bce'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '18.300,00' }, { id: 'a', l: 'Dalla scadenza del', tipo: 'data', val: '2024-03-31' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) },
      { id: 'pre13', l: 'Contratto concluso prima del 1° gennaio 2013 (maggiorazione di 7 punti)', tipo: 'check', val: false },
      { id: 'f40', l: 'Aggiungi € 40 di risarcimento forfettario (art. 6)', tipo: 'check', val: true }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), b = P(v.b), sr = serie('bce', 'dal', 'tasso'), mg = v.pre13 ? 7 : 8;
      if (!(C > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva alla scadenza.' };
      if (!sr.length || a < sr[0].s) return { errore: 'Il D.Lgs. 231/2002 si applica ai ritardi dall’8 agosto 2002.' };
      const cuts = new Set([a.getTime(), b.getTime()]); sr.forEach(r => { if (r.s > a && r.s < b) cuts.add(r.s.getTime()); });
      const pts = [...cuts].sort((x, y) => x - y).map(t => new Date(t)); const rows = []; let tot = 0;
      for (let i = 0; i < pts.length - 1; i++) { const s = pts[i], e = pts[i + 1], ref = rateAt(sr, s), g = giorni(s, e), t = ref.r + mg, it = C * t * g / 36500; tot += it; rows.push([`${fS(s)} – ${fS(add(e, -1))}`, fmtI(g), fmtP(ref.r), fmtP(t), etichettaOrigine(ref.riga), fmtE(it)]); }
      const f40 = v.f40 ? 40 : 0, gg = giorni(a, b), ult = sr[sr.length - 1];
      rows.push(['Totale', fmtI(gg), '', '', '', fmtE(tot)]);
      const note = [{ t: `Tasso BCE del semestre più ${mg} punti; giorni su base 365.`, ok: 1 }];
      const semB = new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth() < 6 ? 0 : 6, 1)); if (ult.s < semB) note.push({ t: `Manca il tasso BCE del semestre che inizia il ${fS(semB)}: per quel periodo è usato l’ultimo disponibile (${fmtP(ult.r)}).` });
      return { k: 'Interessi moratori', v: fmtE(tot), sub: `Capitale ${fmtE(C)} · ${fmtI(gg)} giorni`, kv: [['Capitale', fmtE(C)], ['Risarcimento forfettario', fmtE(f40)], ['Totale dovuto', fmtE(C + tot + f40)]], note,
        dett: { titolo: 'Dettaglio per semestre', col: [{ l: 'Periodo' }, { l: 'Giorni', n: 1 }, { l: 'Tasso BCE', n: 1 }, { l: 'Tasso moratorio', n: 1 }, { l: 'Origine del tasso' }, { l: 'Interessi', n: 1 }], righe: rows, cls: rows.map((x, i) => i === rows.length - 1 ? 'tot' : '') } };
    } },
  { id: 'rivalutazione', cat: 'interessi', titolo: 'Rivalutazione ISTAT', norma: 'Indice FOI · Cass. SS.UU. 1712/1995', tabelle: ['foi', 'foi_raccordi', 'tasso_legale'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '25.000,00' }, { id: 'int', l: 'Interessi legali sul capitale rivalutato anno per anno', tipo: 'check', val: true, larga: 1 },
      { id: 'a', l: 'Dal', tipo: 'data', val: '2019-06-15' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), b = P(v.b), F = foi(), sr = serie('tasso_legale', 'dal', 'tasso');
      if (!(C > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva a quella iniziale.' };
      const ma = meseDi(a); if (!F.m.has(ma)) return { errore: `Manca l’indice FOI di ${fMese(ma)}: la tabella parte da ${F.primo ? fMese(F.primo) : '—'}.` };
      const note = []; const clamp = m => { if (F.m.has(m)) return m; if (m > F.ultimo) return F.ultimo; return null; };
      const mb = clamp(meseDi(b)); if (mb !== meseDi(b)) note.push({ t: `L’indice di ${fMese(meseDi(b))} non è ancora pubblicato: è usato l’ultimo disponibile (${fMese(F.ultimo)}).` });
      const coeff = m => Math.round(F.m.get(m).n / F.m.get(ma).n * 1000) / 1000;
      const K = coeff(mb), riv = C * K;
      let it = 0; const rows = [];
      for (let y = a.getUTCFullYear(); y <= b.getUTCFullYear(); y++) {
        const s = y === a.getUTCFullYear() ? a : new Date(Date.UTC(y, 0, 1)), e = y === b.getUTCFullYear() ? b : new Date(Date.UTC(y + 1, 0, 1)); if (e <= s) continue;
        const g = giorni(s, e), mm = clamp(meseDi(add(e, -1))) || ma, k = coeff(mm), cr = C * k, ref = rateAt(sr, s), r = ref ? ref.r : 0, i = v.int ? cr * r * g / 36500 : 0; it += i;
        rows.push([String(y), fmtI(g), fMese(mm), nf(k, 3), fmtE(cr)].concat(v.int ? [fmtP(r), fmtE(i)] : []));
      }
      note.push({ t: 'Coefficiente = indice FOI del mese finale / indice del mese iniziale, con i coefficienti di raccordo tra basi, arrotondato a 3 decimali.', ok: 1 });
      const ia = F.m.get(ma), ib = F.m.get(mb);
      return { k: v.int ? 'Capitale rivalutato con interessi' : 'Capitale rivalutato', v: fmtE(riv + it), sub: `Capitale ${fmtE(C)} · coefficiente ${nf(K, 3)}`,
        kv: [['Indice iniziale', `${fMese(ma)}: ${nf(ia.indice, 1)} (base ${ia.base})`], ['Indice finale', `${fMese(mb)}: ${nf(ib.indice, 1)} (base ${ib.base})`], ['Rivalutazione', fmtE(riv - C)], ['Capitale rivalutato', fmtE(riv)]].concat(v.int ? [['Interessi legali', fmtE(it)]] : []), note,
        dett: { titolo: 'Dettaglio per anno', col: [{ l: 'Anno' }, { l: 'Giorni', n: 1 }, { l: 'Indice di' }, { l: 'Coefficiente', n: 1 }, { l: 'Capitale rivalutato', n: 1 }].concat(v.int ? [{ l: 'Tasso legale', n: 1 }, { l: 'Interessi', n: 1 }] : []), righe: rows, cls: [] } };
    } },
  /* ---------- COMPENSI ---------- */
  { id: 'civile', cat: 'compensi', titolo: 'Compenso giudiziale civile', norma: 'D.M. 55/2014 · D.M. 147/2022', tabelle: ['parametri_civili', 'aliquote'],
    campi: [
      { id: 'comp', l: 'Competenza', tipo: 'select', larga: 1, opz: () => Object.entries(colOpz('parametri_civili', 'competenza')), val: '110' },
      { id: 'val', l: 'Valore della causa (€)', tipo: 'euro', val: '30.000,00', disab: v => !!v.ind },
      { id: 'ind', l: 'Oppure', tipo: 'select', opz: [['', 'Valore determinato'], ['901', 'Indeterminabile, bassa complessità'], ['902', 'Indeterminabile, media complessità'], ['903', 'Indeterminabile, alta complessità'], ['910', 'Non determinabile']], val: '' },
      { id: 'liv', l: 'Valore dei parametri', tipo: 'seg', opz: OPZ_LIV, val: '1' },
      { id: 'parti', l: 'Parti assistite', tipo: 'int', val: '1', hint: '+30% per parte oltre la prima fino a 10, poi +10% fino a 20 (art. 4 c. 2)' },
      { id: 'fasi', l: 'Fasi svolte', tipo: 'checks', opz: v => { const sc = scagCiv(v); return ((civMap()[v.comp + '|' + sc] || []).map(x => [String(x[0]), colOpz('parametri_civili', 'fase')[x[0]] || ('Fase ' + x[0])])); } },
      { id: 'conc', l: 'Conciliazione: +25% sulla fase decisionale (art. 4 c. 6)', tipo: 'check', val: false }].concat(campiFiscali),
    filtroRif: v => ({ parametri_civili: v.comp }),
    calcola(v) {
      const sc = scagCiv(v); if (!sc) return { errore: 'Inserisci il valore della causa o scegli un valore indeterminabile.' };
      const k = parseFloat(v.liv), ph = civMap()[v.comp + '|' + sc] || [], FA = colOpz('parametri_civili', 'fase');
      const lines = []; let base = 0;
      ph.forEach(([c, med]) => { if (!v.fasi.has(String(c))) return; let x = med * k; const dec = c === 40 || c === 80; if (v.conc && dec) x *= 1.25; lines.push([(FA[c] || 'Fase ' + c) + (v.conc && dec ? ' (+25%)' : ''), x]); base += x; });
      if (!lines.length) return { errore: 'Seleziona almeno una fase.' };
      const pa = partiAum(num(v.parti), .30, .10); if (pa > 0) { lines.push([`Aumento per più parti (+${Math.round(pa * 100)}%)`, base * pa]); base *= 1 + pa; }
      const acc = accessori(base, v, lines), SC = colOpz('parametri_civili', 'scaglione');
      return { k: 'Totale parcella', v: fmtE(acc.tot), sub: `${v.ind ? '' : 'Scaglione '}${SC[sc] || sc} · ${OPZ_LIV.find(x => x[0] === v.liv)[1].toLowerCase()}`, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]].concat(acc.rit ? [['Ritenuta versata dal cliente', fmtE(acc.rit)]] : []), note: [], dett: acc.dett };
    } },
  { id: 'stragiudiziale', cat: 'compensi', titolo: 'Compenso stragiudiziale', norma: 'D.M. 55/2014 tab. 25', tabelle: ['parametri_stragiudiziali', 'aliquote'],
    campi: [{ id: 'val', l: 'Valore dell’affare (€)', tipo: 'euro', val: '40.000,00' }, { id: 'liv', l: 'Valore dei parametri', tipo: 'seg', opz: OPZ_LIV, val: '1' }].concat(campiFiscali),
    calcola(v) {
      const x = num(v.val), L = strList(), k = parseFloat(v.liv); if (!(x > 0)) return { errore: 'Inserisci il valore dell’affare.' };
      const s = L.find(r => x <= r.a); if (!s) return { errore: `Oltre ${fmtE(L[L.length - 1].a)} il compenso segue criteri percentuali non coperti da questo strumento.` };
      const base = s.m * k, acc = accessori(base, v); const i = L.indexOf(s);
      return { k: 'Totale parcella', v: fmtE(acc.tot), sub: `Valore fino a ${fmtE(s.a)} · ${OPZ_LIV.find(o => o[0] === v.liv)[1].toLowerCase()}`, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]], note: [{ t: `Scaglione ${i + 1} di ${L.length}: minimo ${fmtE(s.m * .5)}, medio ${fmtE(s.m)}, massimo ${fmtE(s.m * 1.5)}.`, ok: 1 }], dett: acc.dett };
    } },
  { id: 'penale', cat: 'compensi', titolo: 'Compenso penale', norma: 'D.M. 55/2014 tab. 15', tabelle: ['parametri_penali', 'aliquote'],
    campi: [
      { id: 'proc', l: 'Procedimento', tipo: 'select', larga: 1, opz: () => [...penMap().keys()].map(k => [k, k]), val: 'Tribunale monocratico' },
      { id: 'liv', l: 'Valore dei parametri', tipo: 'seg', opz: OPZ_LIV, val: '1' },
      { id: 'parti', l: 'Assistiti', tipo: 'int', val: '1', hint: '+20% per assistito oltre il primo fino a 10, poi +5% (art. 12 c. 2)' },
      { id: 'fasi', l: 'Fasi svolte', tipo: 'checks', opz: v => { const m = penMap().get(v.proc) || {}, F = colOpz('parametri_penali', 'fase'); return Object.keys(F).filter(k => m[k]).map(k => [k, F[k]]); } },
      { id: 'gp', l: 'Gratuito patrocinio: riduzione di 1/3 (art. 106-bis D.P.R. 115/2002)', tipo: 'check', val: false }].concat(campiFiscali),
    filtroRif: v => ({ parametri_penali: v.proc }),
    calcola(v) {
      const m = penMap().get(v.proc) || {}, F = colOpz('parametri_penali', 'fase'), k = parseFloat(v.liv); const lines = []; let base = 0;
      Object.keys(F).forEach(f => { if (!m[f] || !v.fasi.has(f)) return; lines.push([F[f], m[f][0] * k]); base += m[f][0] * k; });
      if (!lines.length) return { errore: 'Seleziona almeno una fase.' };
      const pa = partiAum(num(v.parti), .20, .05); if (pa > 0) { lines.push([`Aumento per più assistiti (+${Math.round(pa * 100)}%)`, base * pa]); base *= 1 + pa; }
      if (v.gp) { lines.push(['Riduzione gratuito patrocinio (−1/3)', -base / 3]); base -= base / 3; }
      const acc = accessori(base, v, lines);
      return { k: 'Totale parcella', v: fmtE(acc.tot), sub: `${v.proc} · ${OPZ_LIV.find(o => o[0] === v.liv)[1].toLowerCase()}`, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]], note: [], dett: acc.dett };
    } },
  /* ---------- SPESE ---------- */
  { id: 'fattura', cat: 'spese', titolo: 'Fattura avvocato', norma: 'Spese generali · CPA · IVA · ritenuta', tabelle: ['aliquote'],
    campi: [{ id: 'dir', l: 'Calcolo', tipo: 'seg', opz: [['diretto', 'Dal compenso'], ['inverso', 'Dal netto']], val: 'diretto' },
      { id: 'amt', l: v => v.dir === 'inverso' ? 'Netto da incassare (€)' : 'Compenso (€)', tipo: 'euro', val: '2.000,00' },
      { id: 'sg', l: 'Spese generali (%)', tipo: 'euro', val: () => nf(aliq('spese_generali'), 0) },
      { id: 'es', l: 'Spese esenti art. 15 (€)', tipo: 'euro', val: '0', hint: 'Contributo unificato, marche, notifiche' }].concat(campiFiscali.map(c => c.id === 'rit' ? Object.assign({}, c, { val: true }) : c)),
    calcola(v) {
      const forf = v.reg === 'forf', useR = !forf && v.rit, amt = num(v.amt), sg = num(v.sg) / 100, es = num(v.es) || 0;
      const CP = aliq('cpa') / 100, IV = aliq('iva') / 100, RT = aliq('ritenuta') / 100, SB = aliq('soglia_bollo'), BO = aliq('bollo');
      if (!(amt > 0) || !(sg >= 0)) return { errore: 'Inserisci importi validi.' };
      const build = c => { const S1 = c * sg, b2 = c + S1, cpa = b2 * CP, imp = b2 + cpa, iva = forf ? 0 : imp * IV, bollo = forf && (imp + es) > SB ? BO : 0, tot = imp + iva + es + bollo, r = useR ? b2 * RT : 0; return { c, S1, cpa, imp, iva, bollo, tot, r, netto: tot - r }; };
      let x;
      if (v.dir === 'diretto') x = build(amt);
      else { const f = (1 + sg) * (1 + CP) * (forf ? 1 : 1 + IV) - (useR ? (1 + sg) * RT : 0); x = build((amt - es) / f); if (x.bollo) x = build((amt - es - BO) / f); if (x.c <= 0) return { errore: 'Il netto deve superare le spese esenti.' }; }
      const rows = [['Compenso', x.c, ''], [`Spese generali ${nf(sg * 100, 0)}%`, x.S1, ''], [`CPA ${nf(CP * 100, 0)}%`, x.cpa, ''], ['Imponibile', x.imp, 'tot']];
      if (!forf) rows.push([`IVA ${nf(IV * 100, 0)}%`, x.iva, '']); if (es) rows.push(['Spese esenti art. 15', es, '']); if (x.bollo) rows.push(['Imposta di bollo', x.bollo, '']);
      rows.push(['Totale fattura', x.tot, 'tot']); if (useR) rows.push([`Ritenuta d’acconto ${nf(RT * 100, 0)}%`, -x.r, '']); rows.push(['Netto da incassare', x.netto, 'hl']);
      return { k: v.dir === 'diretto' ? 'Netto da incassare' : 'Compenso da fatturare', v: fmtE(v.dir === 'diretto' ? x.netto : x.c), sub: `Totale fattura ${fmtE(x.tot)}`,
        kv: [['Totale fattura', fmtE(x.tot)]].concat(useR ? [['Ritenuta versata dal cliente', fmtE(x.r)]] : []), note: forf ? [{ t: 'Regime forfettario: operazione senza IVA e senza ritenuta.', ok: 1 }] : [],
        dett: { titolo: 'Prospetto della fattura', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rows.map(r => [r[0], fmtE(r[1])]), cls: rows.map(r => r[2]) } };
    } },
  { id: 'contributo', cat: 'spese', titolo: 'Contributo unificato', norma: 'art. 13 D.P.R. 115/2002', tabelle: ['contributo_unificato'],
    campi: [{ id: 'tipo', l: 'Procedimento', tipo: 'select', larga: 1, opz: [['cog', 'Cognizione ordinaria'], ['mon', 'Decreto ingiuntivo e opposizione (metà)'], ['mob', 'Esecuzione mobiliare'], ['imm', 'Esecuzione immobiliare'], ['opp', 'Opposizione agli atti esecutivi']], val: 'cog' },
      { id: 'val', l: 'Valore della causa (€)', tipo: 'euro', val: '35.000,00', disab: v => (v.ind && (v.tipo === 'cog' || v.tipo === 'mon')) || v.tipo === 'imm' || v.tipo === 'opp' },
      { id: 'grado', l: 'Grado', tipo: 'select', opz: [['1', 'Primo grado'], ['1.5', 'Appello (+50%)'], ['2', 'Cassazione (doppio)']], val: '1', disab: v => !(v.tipo === 'cog' || v.tipo === 'mon') },
      { id: 'ind', l: 'Valore indeterminabile', tipo: 'check', val: false, disab: v => !(v.tipo === 'cog' || v.tipo === 'mon') },
      { id: 'ant', l: 'Aggiungi anticipazione forfettaria (art. 30)', tipo: 'check', val: true }],
    calcola(v) {
      const isCog = v.tipo === 'cog' || v.tipo === 'mon', x = num(v.val); let base, lbl; const note = [];
      if (isCog) { if (v.ind) { base = cu('cog_ind'); lbl = 'Valore indeterminabile'; } else { if (!(x > 0)) return { errore: 'Inserisci il valore della causa.' }; const s = SCAG_CU.find(q => x <= q[0]); base = cu(s[1]); lbl = (righe('contributo_unificato').find(r => r.id === s[1]) || { v: { voce: '' } }).v.voce; } }
      else if (v.tipo === 'mob') { if (!(x > 0)) return { errore: 'Inserisci il valore del credito.' }; base = x <= 2500 ? cu('mob_2500') : cu('mob_oltre'); lbl = x <= 2500 ? 'Valore fino a € 2.500' : 'Valore oltre € 2.500'; }
      else if (v.tipo === 'imm') { base = cu('imm'); lbl = 'Importo fisso'; } else { base = cu('opp_atti'); lbl = 'Importo fisso'; }
      let amt = base; if (v.tipo === 'mon') { amt = base / 2; note.push({ t: 'Importo ridotto alla metà (art. 13 c. 3).' }); }
      const g = isCog ? parseFloat(v.grado) : 1; if (g === 1.5) note.push({ t: 'Appello: contributo aumentato della metà.' }); if (g === 2) note.push({ t: 'Cassazione: contributo raddoppiato.' }); amt *= g;
      const ant = v.ant ? cu('anticipazione') : 0; if (ant) note.push({ t: `Anticipazione forfettaria di ${fmtE(ant)} dovuta in aggiunta, salvo esenzioni.` });
      let dett;
      if (isCog) { const h = v.tipo === 'mon' ? .5 : 1; const rr = SCAG_CU.map(s => { const r = righe('contributo_unificato').find(q => q.id === s[1]); const b = cu(s[1]) * h; return [r ? r.v.voce.replace('Cognizione, ', '') : s[1], fmtE(b), fmtE(b * 1.5), fmtE(b * 2)]; }); const bi = cu('cog_ind') * h; rr.push(['Valore indeterminabile', fmtE(bi), fmtE(bi * 1.5), fmtE(bi * 2)]); const idx = v.ind ? rr.length - 1 : SCAG_CU.findIndex(q => x <= q[0]); dett = { titolo: 'Tabella degli importi', col: [{ l: 'Valore' }, { l: 'Primo grado', n: 1 }, { l: 'Appello', n: 1 }, { l: 'Cassazione', n: 1 }], righe: rr, cls: rr.map((q, i) => i === idx ? 'hl' : '') }; }
      return { k: 'Contributo unificato', v: fmtE(amt), sub: lbl, kv: [['Contributo', fmtE(amt)], ['Anticipazione forfettaria', fmtE(ant)], ['Totale da versare', fmtE(amt + ant)]], note, dett };
    } },
  /* ======================= AMPLIAMENTO ======================= */
  /* ---------- TERMINI ---------- */
  { id: 'impugnazioni', cat: 'termini', titolo: 'Impugnazioni', norma: 'c.p.c. · c.p.a. · D.Lgs. 546/1992', tabelle: ['termini_legge', 'festivita', 'sospensione_feriale'],
    campi: [
      { id: 'giur', l: 'Giurisdizione', tipo: 'seg', opz: [['imp_civ', 'Civile'], ['imp_amm', 'Amministrativa'], ['imp_trib', 'Tributaria']], val: 'imp_civ', larga: 1 },
      { id: 'atto', l: 'Impugnazione', tipo: 'select', larga: 1, opz: v => termRows(v.giur).map(t => [t.codice, `${t.atto} (${t.quantita} ${t.unita})`]), val: 'civ_appello_breve' },
      { id: 'data', l: v => { const t = termRows(v.giur).find(x => x.codice === v.atto); return 'Data di ' + (t ? t.da : 'decorrenza'); }, tipo: 'data', val: '2026-07-14' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true, disab: v => { const t = termRows(v.giur).find(x => x.codice === v.atto); return !t || t.feriale === 'no'; } },
      { id: 'adesione', l: 'Istanza di accertamento con adesione (+90 giorni)', tipo: 'check', val: false, mostra: v => v.atto === 'trib_ricorso' }],
    cambio(id, v) { if (id === 'giur') { const r = termRows(v.giur); if (!r.some(x => x.codice === v.atto) && r[0]) v.atto = r[0].codice; } },
    calcola(v) {
      const rows = termRows(v.giur), t = rows.find(x => x.codice === v.atto) || rows[0], d0 = P(v.data);
      if (!t || !d0) return { errore: 'Scegli l’impugnazione e inserisci la data.' };
      const fer = v.fer && t.feriale === 'si', extra = v.adesione && t.codice === 'trib_ricorso' ? 90 : 0;
      const T0 = termine(d0, t.quantita + (t.unita === 'giorni' ? extra : 0), t.unita, 'avanti', fer, true);
      const note = T0.note.slice(); if (t.unita === 'mesi' && extra) note.push({ t: 'Aggiunti 90 giorni per l’accertamento con adesione.' });
      let fin = T0.fin; if (t.unita === 'mesi' && extra) { const T1 = termine(T0.end, 90, 'giorni', 'avanti', fer, true); fin = T1.fin; }
      if (t.feriale === 'no') note.push({ t: 'Per questo termine la sospensione feriale non si applica.' }); else if (T0.sosp) note.push({ t: `Esclusi ${T0.sosp} giorni di sospensione feriale.` });
      if (extra && t.unita === 'giorni') note.push({ t: 'Aggiunti 90 giorni di sospensione per l’istanza di accertamento con adesione.' });
      if (T0.spost.length) note.push({ t: 'Scadenza prorogata perché ' + T0.spost.join('; ') + '.' });
      const tutte = rows.map(x => { const r = termine(d0, x.quantita, x.unita, 'avanti', v.fer && x.feriale === 'si', true); return [x.atto, `${x.quantita} ${x.unita}`, x.da, fS(r.fin), x.norma]; });
      return { k: 'Ultimo giorno per ' + t.atto.toLowerCase(), v: cap(fL(fin)), sub: `${t.quantita} ${t.unita} dalla ${t.da} (${fS(d0)}) · ${t.norma}`, kv: [['Giorni di calendario', fmtI(giorni(d0, fin))], ['Sospensione feriale', fer ? 'applicata' : 'non applicata']], note,
        dett: { titolo: 'Tutti i termini della giurisdizione dalla stessa data', col: [{ l: 'Impugnazione' }, { l: 'Durata' }, { l: 'Decorre dalla' }, { l: 'Scadenza' }, { l: 'Norma' }], righe: tutte, cls: rows.map(x => x.codice === t.codice ? 'hl' : '') } };
    } },
  { id: 'calendario', cat: 'termini', titolo: 'Memorie e udienze', norma: 'Calendario del processo civile', tabelle: ['termini_legge', 'festivita', 'sospensione_feriale'],
    campi: [
      { id: 'rito', l: 'Fase del processo', tipo: 'select', larga: 1, opz: () => Object.entries(colOpz('termini_legge', 'gruppo')).filter(([k]) => !k.startsWith('imp_') && k !== 'esecuzione'), val: 'ordinario' },
      { id: 'data', l: v => { const r = termRows(v.rito)[0]; return r ? cap(r.da) : 'Data'; }, tipo: 'data', val: '2026-12-15' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true },
      { id: 'sat', l: 'Sabato equiparato al festivo', tipo: 'check', val: true }],
    calcola(v) {
      const rows = termRows(v.rito), d0 = P(v.data); if (!rows.length || !d0) return { errore: 'Scegli la fase e inserisci la data.' };
      const g = oggi(); const res = rows.map(t => ({ t, r: termine(d0, t.quantita, t.unita, t.verso, v.fer && t.feriale === 'si', v.sat) }));
      const fut = res.filter(x => x.r.fin >= g).sort((a, b) => a.r.fin - b.r.fin)[0];
      const note = [{ t: 'Termini a ritroso: se l’ultimo giorno è festivo o sabato, si anticipa al giorno utile precedente.', ok: 1 }];
      if (rows.some(t => t.verso === 'liberi')) note.push({ t: 'Termini liberi: non si contano né il giorno della notifica né quello dell’udienza.' });
      if (v.rito === 'semplificato') note.push({ t: 'Memoria e replica sono indicate nella misura massima: valgono i termini effettivamente concessi dal giudice.' });
      return { k: fut ? 'Prossima scadenza: ' + fut.t.atto.toLowerCase() : 'Tutte le scadenze sono passate', v: fut ? cap(fL(fut.r.fin)) : fS(d0), sub: `${cap(rows[0].da)}: ${fS(d0)}`, kv: res.map(x => [x.t.atto, fS(x.r.fin)]), note,
        dett: { titolo: 'Calendario', col: [{ l: 'Atto' }, { l: 'Termine' }, { l: 'Scadenza' }, { l: 'Giorno' }, { l: 'Spostamenti' }, { l: 'Norma' }], righe: res.map(x => [x.t.atto, descrTermine(x.t), fS(x.r.fin), fL(x.r.fin).split(' ')[0], x.r.spost.join('; ') || '—', x.t.norma]), cls: res.map(x => fut && x === fut ? 'hl' : '') } };
    } },
  { id: 'esecuzioni', cat: 'termini', titolo: 'Termini delle esecuzioni', norma: 'Libro III c.p.c.', tabelle: ['termini_legge', 'festivita', 'sospensione_feriale'],
    campi: [
      { id: 'atto', l: 'Termine', tipo: 'select', larga: 1, opz: () => termRows('esecuzione').map(t => [t.codice, t.atto + ' ' + t.quantita + ' ' + t.unita]), val: 'es_precetto_efficacia' },
      { id: 'data', l: v => { const t = termRows('esecuzione').find(x => x.codice === v.atto); return 'Data di ' + (t ? t.da : 'decorrenza'); }, tipo: 'data', val: '2026-07-20' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true }],
    calcola(v) {
      const rows = termRows('esecuzione'), t = rows.find(x => x.codice === v.atto), d0 = P(v.data); if (!t || !d0) return { errore: 'Scegli il termine e inserisci la data.' };
      const stessi = rows.filter(x => x.da === t.da), res = stessi.map(x => ({ x, r: termine(d0, x.quantita, x.unita, 'avanti', v.fer && x.feriale === 'si', true) })), mio = res.find(z => z.x === t);
      const note = [{ t: 'La sospensione feriale non si applica alle opposizioni all’esecuzione (art. 3 L. 742/1969); verifica il singolo caso.' }];
      if (mio.r.spost.length) note.push({ t: 'Scadenza prorogata perché ' + mio.r.spost.join('; ') + '.' });
      return { k: t.atto, v: cap(fL(mio.r.fin)), sub: `${t.quantita} ${t.unita} dalla ${t.da} (${fS(d0)}) · ${t.norma}`, kv: [['Giorni di calendario', fmtI(giorni(d0, mio.r.fin))], ['Sospensione esclusa', fmtI(mio.r.sosp) + ' giorni']], note,
        dett: { titolo: 'Termini che decorrono dalla ' + t.da, col: [{ l: 'Termine' }, { l: 'Durata' }, { l: 'Data' }, { l: 'Norma' }], righe: res.map(z => [z.x.atto, `${z.x.quantita} ${z.x.unita}`, fS(z.r.fin), z.x.norma]), cls: res.map(z => z === mio ? 'hl' : '') } };
    } },
  { id: 'ctu_termini', cat: 'termini', titolo: 'Termini della CTU', norma: 'art. 195 c.p.c.', tabelle: ['festivita', 'sospensione_feriale'],
    campi: [{ id: 'data', l: 'Inizio delle operazioni peritali', tipo: 'data', val: '2026-06-10' }, { id: 'g1', l: 'Giorni per trasmettere la bozza alle parti', tipo: 'int', val: '60' },
      { id: 'g2', l: 'Giorni per le osservazioni delle parti', tipo: 'int', val: '15' }, { id: 'g3', l: 'Giorni per il deposito della relazione', tipo: 'int', val: '15' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true }, { id: 'sat', l: 'Sabato equiparato al festivo', tipo: 'check', val: true }],
    calcola(v) {
      const d0 = P(v.data), g = [v.g1, v.g2, v.g3].map(x => Math.round(num(x))); if (!d0 || g.some(x => !(x > 0))) return { errore: 'Inserisci la data e tre durate maggiori di zero.' };
      const r1 = termine(d0, g[0], 'giorni', 'avanti', v.fer, v.sat), r2 = termine(r1.fin, g[1], 'giorni', 'avanti', v.fer, v.sat), r3 = termine(r2.fin, g[2], 'giorni', 'avanti', v.fer, v.sat);
      const rr = [['Trasmissione della bozza alle parti', g[0], r1], ['Osservazioni delle parti al consulente', g[1], r2], ['Deposito della relazione, osservazioni e valutazione', g[2], r3]];
      return { k: 'Deposito della relazione', v: cap(fL(r3.fin)), sub: 'Termini a catena dal ' + fS(d0), kv: rr.map(x => [x[0], fS(x[2].fin)]), note: [{ t: 'I termini sono fissati dal giudice con l’ordinanza di nomina (art. 195 c. 3 c.p.c.): inserisci le durate indicate nel provvedimento.', ok: 1 }],
        dett: { titolo: 'Calendario della consulenza', col: [{ l: 'Adempimento' }, { l: 'Giorni', n: 1 }, { l: 'Scadenza' }, { l: 'Spostamenti' }], righe: rr.map(x => [x[0], fmtI(x[1]), fS(x[2].fin), x[2].spost.join('; ') || '—']), cls: ['', '', 'hl'] } };
    } },
  { id: 'prescrizione', cat: 'termini', titolo: 'Prescrizione dei diritti', norma: 'artt. 2934 ss. c.c.', tabelle: ['prescrizioni'],
    campi: [{ id: 'dir', l: 'Diritto', tipo: 'select', larga: 1, opz: () => righe('prescrizioni').map(r => [r.id, r.v.voce]), val: 'ordinaria' },
      { id: 'data', l: 'Giorno in cui il diritto può essere fatto valere', tipo: 'data', val: '2021-03-15' }, { id: 'interr', l: 'Ultimo atto interruttivo (facoltativo)', tipo: 'data', val: '' },
      { id: 'sosp', l: 'Giorni di sospensione (facoltativo)', tipo: 'int', val: '0' }],
    calcola(v) {
      const R = righe('prescrizioni').find(r => r.id === v.dir), d0 = P(v.data), di = P(v.interr), ss = Math.max(0, Math.round(num(v.sosp)) || 0);
      if (!R || !d0) return { errore: 'Scegli il diritto e inserisci la data di decorrenza.' };
      if (di && di < d0) return { errore: 'L’atto interruttivo non può precedere la decorrenza.' };
      const base = di || d0, fine = add(addMonths(base, R.v.mesi), ss), anni = R.v.mesi % 12 ? `${R.v.mesi} mesi` : `${R.v.mesi / 12} ${R.v.mesi === 12 ? 'anno' : 'anni'}`;
      const note = [{ t: `Durata: ${anni} (${R.v.norma}).`, ok: 1 }];
      if (di) note.push({ t: 'Dall’atto interruttivo inizia un nuovo periodo di prescrizione (art. 2945 c.c.).' });
      if (R.v.tipo === 'presuntiva') note.push({ t: 'Prescrizione presuntiva: si vince solo con il giuramento decisorio o l’ammissione del debitore (artt. 2959 e 2960 c.c.).' });
      if (fine < oggi()) note.push({ t: 'Il termine è già scaduto.' });
      return { k: 'Il diritto si prescrive il', v: cap(fL(fine)), sub: R.v.voce, kv: [['Decorrenza', fS(base) + (di ? ' (interruzione)' : '')], ['Durata', anni], ['Sospensione aggiunta', ss + ' giorni']], note,
        dett: { titolo: 'Termini di prescrizione', col: [{ l: 'Diritto' }, { l: 'Durata' }, { l: 'Norma' }, { l: 'Tipo' }], righe: righe('prescrizioni').map(r => [r.v.voce, r.v.mesi % 12 ? r.v.mesi + ' mesi' : r.v.mesi / 12 + ' anni', r.v.norma, r.v.tipo === 'presuntiva' ? 'presuntiva' : 'estintiva']), cls: righe('prescrizioni').map(r => r.id === v.dir ? 'hl' : '') } };
    } },
  /* ---------- INTERESSI E RIVALUTAZIONE ---------- */
  { id: 'acconti', cat: 'interessi', titolo: 'Interessi con acconti', norma: 'art. 1194 c.c.', tabelle: ['tasso_legale', 'bce'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '20.000,00' }, { id: 'tipo', l: 'Tasso', tipo: 'select', opz: [['legale', 'Legale'], ['moratorio', 'Moratorio commerciale (BCE + 8)'], ['fisso', 'Fisso']], val: 'legale' },
      { id: 'a', l: 'Dal', tipo: 'data', val: '2023-01-10' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) }, { id: 'fisso', l: 'Tasso annuo (%)', tipo: 'euro', val: '5', mostra: v => v.tipo === 'fisso' },
      { id: 'pag', l: 'Acconti versati', tipo: 'lista', larga: 1, col: [{ k: 'data', l: 'Data', tipo: 'data' }, { k: 'importo', l: 'Importo (€)', tipo: 'euro' }], val: () => [{ data: '2024-03-01', importo: '5.000,00' }, { data: '2025-06-30', importo: '4.000,00' }] }],
    calcola(v) {
      const C0 = num(v.cap), a = P(v.a), b = P(v.b), fx = num(v.fisso); if (!(C0 > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva a quella iniziale.' };
      const pag = (v.pag || []).map(p => ({ d: P(p.data), x: num(p.importo) })).filter(p => p.d && p.x > 0 && p.d > a && p.d <= b).sort((x, y) => x.d - y.d);
      let C = C0, I = 0, t0 = a; const rows = []; let totI = 0;
      const tratto = (t1, p) => { const seg = periodiInteresse(C, t0, t1, v.tipo, fx); const it = seg.reduce((s, z) => s + z.it, 0); I += it; totI += it; let ai = 0, ac = 0; if (p) { ai = Math.min(p, I); I -= ai; ac = Math.min(p - ai, C); C -= ac; } rows.push([`${fS(t0)} – ${fS(add(t1, -1))}`, fmtI(giorni(t0, t1)), fmtE(seg.length ? C + ac : C), fmtE(it), p ? fmtE(p) : '', p ? fmtE(ai) : '', p ? fmtE(ac) : '', fmtE(C), fmtE(I)]); t0 = t1; };
      try { pag.forEach(p => tratto(p.d, p.x)); if (t0 < b) tratto(b, 0); } catch (e) { return { errore: e.message }; }
      const versati = pag.reduce((s, p) => s + p.x, 0), resto = C + I;
      return { k: 'Residuo dovuto al ' + fS(b), v: fmtE(Math.max(0, resto)), sub: `Capitale ${fmtE(C)} + interessi ${fmtE(I)}`, kv: [['Capitale iniziale', fmtE(C0)], ['Interessi maturati', fmtE(totI)], ['Acconti versati', fmtE(versati)], ['Capitale residuo', fmtE(C)], ['Interessi residui', fmtE(I)]],
        note: [{ t: 'Ogni acconto copre prima gli interessi maturati e poi il capitale (art. 1194 c.c.). Interessi semplici, giorni su base 365.', ok: 1 }].concat(resto <= 0.004 ? [{ t: 'Il debito risulta estinto.' }] : []),
        dett: { titolo: 'Svolgimento', col: [{ l: 'Periodo' }, { l: 'Giorni', n: 1 }, { l: 'Capitale', n: 1 }, { l: 'Interessi', n: 1 }, { l: 'Acconto', n: 1 }, { l: 'A interessi', n: 1 }, { l: 'A capitale', n: 1 }, { l: 'Capitale residuo', n: 1 }, { l: 'Interessi residui', n: 1 }], righe: rows, cls: [] } };
    } },
  { id: 'corso_causa', cat: 'interessi', titolo: 'Interessi in corso di causa', norma: 'art. 1284 c. 4 c.c.', tabelle: ['tasso_legale', 'bce'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '15.000,00' }, { id: 'a', l: 'Interessi dal (scadenza o messa in mora)', tipo: 'data', val: '2023-02-01' },
      { id: 'dom', l: 'Data della domanda giudiziale', tipo: 'data', val: '2024-05-20' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), d = P(v.dom), b = P(v.b); if (!(C > 0) || !a || !d || !b || b <= a) return { errore: 'Controlla capitale e date.' };
      const soglia = P('2014-12-11'), conMora = d >= soglia, rows = []; let tL = 0, tM = 0;
      try {
        const fine1 = d < b ? (d > a ? d : a) : b; if (fine1 > a) periodiInteresse(C, a, fine1, 'legale').forEach(z => { tL += z.it; rows.push([`${fS(z.s)} – ${fS(add(z.e, -1))}`, 'legale', fmtI(z.g), fmtP(z.r), fmtE(z.it)]); });
        const ini2 = d > a ? d : a; if (ini2 < b) periodiInteresse(C, ini2, b, conMora ? 'moratorio' : 'legale').forEach(z => { tM += z.it; rows.push([`${fS(z.s)} – ${fS(add(z.e, -1))}`, conMora ? 'art. 1284 c. 4' : 'legale', fmtI(z.g), fmtP(z.r), fmtE(z.it)]); });
      } catch (e) { return { errore: e.message }; }
      return { k: 'Interessi totali', v: fmtE(tL + tM), sub: `Capitale ${fmtE(C)} · totale dovuto ${fmtE(C + tL + tM)}`, kv: [['Interessi legali fino alla domanda', fmtE(tL)], ['Interessi dalla domanda', fmtE(tM)], ['Totale dovuto', fmtE(C + tL + tM)]],
        note: [{ t: conMora ? 'Dalla domanda giudiziale si applica il tasso dei ritardi nelle transazioni commerciali (BCE + 8 punti), se le parti non hanno pattuito la misura degli interessi.' : 'Domanda anteriore all’11 dicembre 2014: si applica il solo tasso legale.', ok: 1 }],
        dett: { titolo: 'Dettaglio', col: [{ l: 'Periodo' }, { l: 'Regime' }, { l: 'Giorni', n: 1 }, { l: 'Tasso', n: 1 }, { l: 'Interessi', n: 1 }], righe: rows, cls: [] } };
    } },
  { id: 'devalutazione', cat: 'interessi', titolo: 'Devalutazione monetaria', norma: 'Indice FOI', tabelle: ['foi', 'foi_raccordi'],
    campi: [{ id: 'imp', l: 'Importo (€)', tipo: 'euro', val: '50.000,00' }, { id: 'da', l: 'Data a cui si riferisce l’importo', tipo: 'data', val: () => iso(oggi()) }, { id: 'a', l: 'Esprimi il valore alla data', tipo: 'data', val: '2015-01-15' }],
    calcola(v) {
      const x = num(v.imp), d1 = P(v.da), d2 = P(v.a); if (!(x > 0) || !d1 || !d2) return { errore: 'Inserisci importo e date.' };
      const m1 = meseFoi(meseDi(d1)), m2 = meseFoi(meseDi(d2)), F = foi(); if (!m1 || !m2) return { errore: 'La tabella FOI parte da ' + fMese(F.primo) + '.' };
      const k = Math.round(coeffFoi(m1, m2) * 1000) / 1000, y = x * k;
      return { k: 'Valore a ' + fMese(m2), v: fmtE(y), sub: `${fmtE(x)} di ${fMese(m1)} · coefficiente ${nf(k, 3)}`, kv: [['Indice di partenza', `${fMese(m1)}: ${nf(F.m.get(m1).indice, 1)} (base ${F.m.get(m1).base})`], ['Indice di arrivo', `${fMese(m2)}: ${nf(F.m.get(m2).indice, 1)} (base ${F.m.get(m2).base})`], ['Differenza', fmtE(y - x)]],
        note: [{ t: d2 < d1 ? 'Devalutazione: importo riportato al potere d’acquisto della data più vecchia.' : 'Rivalutazione: importo riportato al potere d’acquisto della data più recente.', ok: 1 }].concat(m1 !== meseDi(d1) || m2 !== meseDi(d2) ? [{ t: 'Per i mesi non ancora pubblicati è usato l’ultimo indice disponibile (' + fMese(F.ultimo) + ').' }] : []) };
    } },
  { id: 'canone', cat: 'interessi', titolo: 'Aggiornamento ISTAT del canone', norma: 'art. 32 L. 392/1978', tabelle: ['foi', 'foi_raccordi'],
    campi: [{ id: 'can', l: 'Canone mensile iniziale (€)', tipo: 'euro', val: '850,00' }, { id: 'perc', l: 'Percentuale della variazione', tipo: 'seg', opz: [['75', '75%'], ['100', '100%']], val: '75' },
      { id: 'dec', l: 'Decorrenza del contratto', tipo: 'data', val: '2020-10-01' }, { id: 'al', l: 'Calcola fino al', tipo: 'data', val: () => iso(oggi()) }],
    calcola(v) {
      let c = num(v.can); const p = num(v.perc) / 100, d0 = P(v.dec), d1 = P(v.al); if (!(c > 0) || !d0 || !d1 || d1 <= d0) return { errore: 'Inserisci canone e date.' };
      const F = foi(), rows = [[fS(d0), '—', '—', '—', fmtE(c), fmtE(c * 12)]], note = [];
      for (let k = 1; ; k++) {
        const ann = addMonths(d0, 12 * k); if (ann > d1) break;
        const mN = mesePrima(ann), mV = meseDi(addMonths(P(mN + '-01'), -12)), mN2 = meseFoi(mN);
        if (!F.m.has(mV) || !mN2) { note.push({ t: 'Indici non disponibili per l’adeguamento del ' + fS(ann) + '.' }); break; }
        if (mN2 !== mN) note.push({ t: `Per l’adeguamento del ${fS(ann)} è usato l’ultimo indice pubblicato (${fMese(mN2)}).` });
        const vr = coeffFoi(mV, mN2) - 1; c = c * (1 + vr * p);
        rows.push([fS(ann), `${fMese(mV)} → ${fMese(mN2)}`, fmtP(vr * 100, 1), fmtP(vr * p * 100, 2), fmtE(c), fmtE(c * 12)]);
      }
      note.unshift({ t: 'Variazione annua dell’indice FOI del mese precedente la scadenza annuale; l’aggiornamento spetta se previsto dal contratto e richiesto dal locatore, e non con la cedolare secca.', ok: 1 });
      return { k: 'Canone mensile aggiornato', v: fmtE(c), sub: `Canone annuo ${fmtE(c * 12)}`, kv: [['Canone iniziale', fmtE(num(v.can))], ['Aumento complessivo', fmtE(c - num(v.can))], ['Aggiornamenti applicati', String(rows.length - 1)]], note,
        dett: { titolo: 'Aggiornamenti annuali', col: [{ l: 'Dal' }, { l: 'Indici' }, { l: 'Variazione ISTAT', n: 1 }, { l: 'Applicata', n: 1 }, { l: 'Canone mensile', n: 1 }, { l: 'Canone annuo', n: 1 }], righe: rows, cls: rows.map((x, i) => i === rows.length - 1 ? 'hl' : '') } };
    } },
  { id: 'assegni', cat: 'interessi', titolo: 'Assegni periodici rivalutati', norma: 'Adeguamento annuale ISTAT', tabelle: ['foi', 'foi_raccordi'],
    campi: [{ id: 'imp', l: 'Assegno mensile iniziale (€)', tipo: 'euro', val: '600,00' }, { id: 'perc', l: 'Percentuale della variazione', tipo: 'seg', opz: [['100', '100%'], ['75', '75%']], val: '100' },
      { id: 'dec', l: 'Decorrenza', tipo: 'data', val: '2021-02-01' }, { id: 'al', l: 'Fino al', tipo: 'data', val: () => iso(oggi()) }],
    calcola(v) {
      let x = num(v.imp); const p = num(v.perc) / 100, d0 = P(v.dec), d1 = P(v.al); if (!(x > 0) || !d0 || !d1 || d1 <= d0) return { errore: 'Inserisci importo e date.' };
      const rows = [], note = []; let tot = 0, mesiTot = 0;
      for (let k = 0; ; k++) {
        const s = addMonths(d0, 12 * k); if (s > d1) break; const e = addMonths(d0, 12 * (k + 1));
        if (k > 0) { const mN = meseFoi(mesePrima(s)), mV = meseDi(addMonths(P(mesePrima(s) + '-01'), -12)); if (mN && foi().m.has(mV)) x = x * (1 + (coeffFoi(mV, mN) - 1) * p); else note.push({ t: 'Indice mancante per il ' + fS(s) + ': importo non adeguato.' }); }
        let m = 0; for (let q = 0; q < 12; q++) { if (addMonths(s, q) <= d1) m++; }
        tot += x * m; mesiTot += m; rows.push([`${fS(s)} – ${fS(add(e < d1 ? e : add(d1, 1), -1))}`, fmtI(m), fmtE(x), fmtE(x * m)]);
      }
      note.unshift({ t: 'Mensilità dovute dal giorno di decorrenza, una per mese; adeguamento ogni anno con la variazione FOI del mese precedente.', ok: 1 });
      return { k: 'Totale dovuto nel periodo', v: fmtE(tot), sub: `${mesiTot} mensilità · importo attuale ${fmtE(x)}`, kv: [['Importo iniziale', fmtE(num(v.imp))], ['Importo attuale', fmtE(x)], ['Mensilità', fmtI(mesiTot)]], note,
        dett: { titolo: 'Importi per anno', col: [{ l: 'Periodo' }, { l: 'Mesi', n: 1 }, { l: 'Assegno mensile', n: 1 }, { l: 'Totale', n: 1 }], righe: rows.concat([['Totale', fmtI(mesiTot), '', fmtE(tot)]]), cls: rows.map(() => '').concat(['tot']) } };
    } },
  /* ---------- SPESE E ATTI ---------- */
  { id: 'pignorabilita', cat: 'spese', titolo: 'Pignoramento di stipendi e pensioni', norma: 'art. 545 c.p.c.', tabelle: ['parametri'],
    campi: [{ id: 'tipo', l: 'Somma', tipo: 'seg', opz: [['stipendio', 'Stipendio'], ['pensione', 'Pensione']], val: 'stipendio' }, { id: 'netto', l: 'Importo netto mensile (€)', tipo: 'euro', val: '1.850,00' },
      { id: 'cred', l: 'Creditore', tipo: 'select', opz: [['ordinario', 'Ordinario'], ['alimentare', 'Crediti alimentari'], ['fisco', 'Agente della riscossione']], val: 'ordinario' },
      { id: 'quota', l: 'Quota stabilita dal giudice (%)', tipo: 'euro', val: '33', mostra: v => v.cred === 'alimentare' },
      { id: 'giac', l: 'Somme già accreditate sul conto prima del pignoramento (€)', tipo: 'euro', val: '0', larga: 1 }],
    filtroRif: () => ({ parametri: 'pignorabilita' }),
    calcola(v) {
      const n = num(v.netto); if (!(n > 0)) return { errore: 'Inserisci l’importo netto mensile.' };
      const AS = par('pignorabilita', 'assegno_sociale'), imp = v.tipo === 'pensione' ? Math.max(par('pignorabilita', 'molt_pensione') * AS, par('pignorabilita', 'minimo_pensione')) : 0, base = Math.max(0, n - imp);
      let q; if (v.cred === 'ordinario') q = par('pignorabilita', 'quota') / 100; else if (v.cred === 'alimentare') q = num(v.quota) / 100; else q = (n <= 2500 ? par('pignorabilita', 'fisco_2500') : n <= 5000 ? par('pignorabilita', 'fisco_5000') : par('pignorabilita', 'fisco_oltre')) / 100;
      if (!(q >= 0 && q <= 1)) return { errore: 'Indica una quota tra 0 e 100.' };
      const rata = base * q, g = num(v.giac) || 0, giac = Math.max(0, g - par('pignorabilita', 'molt_giacenza') * AS);
      const kv = [['Importo netto', fmtE(n)]].concat(v.tipo === 'pensione' ? [['Parte impignorabile (minimo vitale)', fmtE(imp)], ['Eccedenza pignorabile', fmtE(base)]] : []).concat([['Quota applicata', fmtP(q * 100)]]).concat(g ? [['Somme sul conto pignorabili subito', fmtE(giac)]] : []);
      const note = [{ t: v.tipo === 'pensione' ? `La pensione è impignorabile fino al doppio dell’assegno sociale (${fmtE(AS)}), con un minimo di ${fmtE(par('pignorabilita', 'minimo_pensione'))}.` : 'Sullo stipendio la quota si applica all’intero netto.', ok: 1 }];
      if (v.cred === 'fisco') note.push({ t: 'Agente della riscossione: 1/10 fino a € 2.500, 1/7 fino a € 5.000, 1/5 oltre (art. 72-ter D.P.R. 602/1973).' });
      if (g) note.push({ t: `Le somme già accreditate sul conto sono pignorabili per la parte che supera il triplo dell’assegno sociale (${fmtE(par('pignorabilita', 'molt_giacenza') * AS)}).` });
      note.push({ t: 'Se concorrono crediti di natura diversa, il pignoramento non può superare la metà del netto.' });
      return { k: 'Rata mensile pignorabile', v: fmtE(rata), sub: v.tipo === 'pensione' ? 'Calcolata sull’eccedenza rispetto al minimo vitale' : 'Calcolata sul netto mensile', kv, note };
    } },
  { id: 'patrocinio', cat: 'spese', titolo: 'Gratuito patrocinio: requisito di reddito', norma: 'artt. 76 e 92 D.P.R. 115/2002', tabelle: ['patrocinio'],
    campi: [{ id: 'proc', l: 'Procedimento', tipo: 'seg', opz: [['civile', 'Civile, amministrativo, tributario'], ['penale', 'Penale']], val: 'civile', larga: 1 },
      { id: 'red', l: 'Reddito del richiedente (€)', tipo: 'euro', val: '9.000,00' }, { id: 'fam', l: 'Redditi dei familiari conviventi (€)', tipo: 'euro', val: '4.000,00', disab: v => v.pers },
      { id: 'nfam', l: 'Numero di familiari conviventi', tipo: 'int', val: '1' },
      { id: 'pers', l: 'Diritti della personalità o conflitto d’interessi con i familiari: conta solo il reddito personale', tipo: 'check', val: false }],
    calcola(v) {
      const sr = righe('patrocinio').map(r => r.v).filter(r => P(r.dal) <= oggi()).sort((a, b) => a.dal < b.dal ? 1 : -1)[0] || righe('patrocinio')[0].v;
      const r = num(v.red) || 0, f = v.pers ? 0 : (num(v.fam) || 0), nf2 = Math.max(0, Math.round(num(v.nfam)) || 0);
      const soglia = sr.soglia + (v.proc === 'penale' ? nf2 * sr.aumento_penale : 0), tot = r + f, ok = tot <= soglia;
      return { k: ok ? 'Requisito di reddito rispettato' : 'Reddito oltre la soglia', v: ok ? 'Ammissibile' : 'Non ammissibile', sub: `Reddito considerato ${fmtE(tot)} · soglia ${fmtE(soglia)}`,
        kv: [['Soglia ordinaria (dal ' + fIso(sr.dal) + ')', fmtE(sr.soglia)]].concat(v.proc === 'penale' ? [['Aumento per familiari conviventi', fmtE(nf2 * sr.aumento_penale)]] : []).concat([['Reddito considerato', fmtE(tot)], [ok ? 'Margine' : 'Eccedenza', fmtE(Math.abs(soglia - tot))]]),
        note: [{ t: 'Si considera il reddito imponibile dell’ultima dichiarazione, compresi i redditi esenti o soggetti a ritenuta o imposta sostitutiva.', ok: 1 }, { t: 'Il calcolo verifica solo il reddito, non le altre cause di esclusione.' }] };
    } },
  /* ---------- COMPENSI ---------- */
  { id: 'preventivo', cat: 'compensi', titolo: 'Preventivo scritto', norma: 'art. 13 c. 5 L. 247/2012', tabelle: ['parametri_civili', 'parametri_stragiudiziali', 'aliquote'],
    campi: [{ id: 'cliente', l: 'Cliente', tipo: 'testo', val: 'Mario Rossi' }, { id: 'oggetto', l: 'Oggetto dell’incarico', tipo: 'testo', val: 'Recupero credito da fornitura' },
      { id: 'tipoP', l: 'Attività', tipo: 'seg', opz: [['civile', 'Giudiziale civile'], ['strag', 'Stragiudiziale']], val: 'civile', larga: 1 },
      { id: 'comp', l: 'Competenza', tipo: 'select', larga: 1, opz: () => Object.entries(colOpz('parametri_civili', 'competenza')), val: '110', mostra: v => v.tipoP === 'civile' },
      { id: 'val', l: 'Valore (€)', tipo: 'euro', val: '30.000,00' }, { id: 'ind', l: 'Oppure', tipo: 'select', opz: [['', 'Valore determinato'], ['901', 'Indeterminabile, bassa complessità'], ['902', 'Indeterminabile, media complessità'], ['903', 'Indeterminabile, alta complessità']], val: '', mostra: v => v.tipoP === 'civile' },
      { id: 'liv', l: 'Valore dei parametri', tipo: 'seg', opz: OPZ_LIV, val: '1' },
      { id: 'fasi', l: 'Fasi previste', tipo: 'checks', mostra: v => v.tipoP === 'civile', opz: v => { const sc = scagCiv(v); return ((civMap()[v.comp + '|' + sc] || []).map(x => [String(x[0]), colOpz('parametri_civili', 'fase')[x[0]] || ('Fase ' + x[0])])); } },
      { id: 'spese', l: 'Spese esenti stimate (€)', tipo: 'euro', val: '545,00', hint: 'Contributo unificato, notifiche, marche' }].concat(campiFiscali),
    calcola(v) {
      const w = Object.assign({}, v, { parti: '1', conc: false, fasi: v.fasi || new Set() });
      const R = v.tipoP === 'civile' ? TOOL('civile').calcola(w) : TOOL('stragiudiziale').calcola(w); if (R.errore) return R;
      const sp = num(v.spese) || 0, righeD = R.dett.righe.slice(), cls = R.dett.cls.slice(); let tot = 0; righeD.forEach(r => { if (r[0] === 'Totale parcella') tot = num(r[1].replace('€', '')); });
      if (sp) { righeD.push(['Spese esenti stimate', fmtE(sp)]); cls.push(''); righeD.push(['Totale preventivo', fmtE(tot + sp)]); cls.push('hl'); }
      return { k: 'Preventivo per ' + (v.cliente || 'il cliente'), v: fmtE(tot + sp), sub: (v.oggetto || '') + ' · ' + R.sub, kv: [['Compenso e accessori', fmtE(tot)], ['Spese esenti stimate', fmtE(sp)]],
        note: [{ t: 'Preventivo redatto ai sensi dell’art. 13 c. 5 L. 247/2012: indica il prevedibile costo della prestazione, distinto tra oneri, spese e compenso.', ok: 1 }, { t: 'Il compenso può variare in base alla complessità effettiva e alle fasi svolte; le spese vive sono indicate in via presuntiva.' }],
        dett: { titolo: 'Voci del preventivo', col: R.dett.col, righe: righeD, cls } };
    } },
  { id: 'trasferta', cat: 'compensi', titolo: 'Spese di trasferta', norma: 'art. 27 D.M. 55/2014', tabelle: ['parametri'],
    campi: [{ id: 'km', l: 'Chilometri (andata e ritorno)', tipo: 'euro', val: '240' }, { id: 'carb', l: 'Prezzo del carburante (€ al litro)', tipo: 'euro', val: '1,78' },
      { id: 'ped', l: 'Pedaggi e parcheggi (€)', tipo: 'euro', val: '32,40' }, { id: 'mezzi', l: 'Treno, aereo e altri mezzi (€)', tipo: 'euro', val: '0' },
      { id: 'hotel', l: 'Albergo, fino a quattro stelle (€)', tipo: 'euro', val: '120,00' }, { id: 'vitto', l: 'Vitto (€)', tipo: 'euro', val: '45,00' },
      { id: 'ind', l: 'Indennità di trasferta (€)', tipo: 'euro', val: '0', hint: 'Se riconosciuta o liquidata dal giudice' }],
    filtroRif: () => ({ parametri: 'trasferta' }),
    calcola(v) {
      const km = num(v.km) || 0, c = num(v.carb) || 0, fr = par('trasferta', 'carburante') / 100, acc = par('trasferta', 'accessorie') / 100;
      const voci = [['Indennità chilometrica', km * c * fr, `${fmtI(km)} km × ${fmtE(c)} × ${nf(fr * 100, 0)}%`], ['Pedaggi e parcheggi', num(v.ped) || 0, ''], ['Altri mezzi di trasporto', num(v.mezzi) || 0, ''], ['Albergo', num(v.hotel) || 0, ''], ['Spese accessorie albergo', (num(v.hotel) || 0) * acc, nf(acc * 100, 0) + '% dell’albergo'], ['Vitto', num(v.vitto) || 0, ''], ['Indennità di trasferta', num(v.ind) || 0, '']].filter(x => x[1]);
      const tot = voci.reduce((s, x) => s + x[1], 0);
      return { k: 'Rimborso della trasferta', v: fmtE(tot), sub: 'Somma delle voci documentate e forfettarie', kv: voci.map(x => [x[0], fmtE(x[1])]),
        note: [{ t: 'Il rimborso della trasferta non rientra nel 15% di spese generali (art. 2 D.M. 55/2014).', ok: 1 }],
        dett: { titolo: 'Voci', col: [{ l: 'Voce' }, { l: 'Calcolo' }, { l: 'Importo', n: 1 }], righe: voci.map(x => [x[0], x[2], fmtE(x[1])]).concat([['Totale', '', fmtE(tot)]]), cls: voci.map(() => '').concat(['tot']) } };
    } },
  { id: 'ctu', cat: 'compensi', titolo: 'Compenso del CTU', norma: 'L. 319/1980 · D.P.R. 115/2002', tabelle: ['parametri'],
    campi: [{ id: 'vac', l: 'Numero di vacazioni (2 ore ciascuna)', tipo: 'int', val: '24' }, { id: 'gg', l: 'Giorni di lavoro', tipo: 'int', val: '6', hint: 'Per controllare il massimo di vacazioni al giorno' },
      { id: 'urg', l: 'Termine fissato dal giudice', tipo: 'select', opz: [['', 'Ordinario'], ['15', 'Non superiore a 15 giorni (+50%)'], ['5', 'Non superiore a 5 giorni (+100%)']], val: '' },
      { id: 'tab', l: 'Onorario tabellare (€)', tipo: 'euro', val: '0', hint: 'Se liquidato a percentuale o a importo fisso' }, { id: 'aum', l: 'Aumento o riduzione (%)', tipo: 'euro', val: '0', hint: 'Fino a +100% per eccezionale importanza (art. 52); −33% per ritardo' },
      { id: 'spese', l: 'Spese documentate (€)', tipo: 'euro', val: '180,00' }, { id: 'cassa', l: 'Contributo previdenziale (%)', tipo: 'euro', val: '4' }, { id: 'iva', l: 'IVA (%)', tipo: 'euro', val: '22' }],
    filtroRif: () => ({ parametri: 'ctu' }),
    calcola(v) {
      const n = Math.round(num(v.vac)) || 0, gg = Math.round(num(v.gg)) || 0, va = par('ctu', 'vacazione'), mx = par('ctu', 'max_giorno');
      const u = v.urg === '5' ? par('ctu', 'urgenza5') : v.urg === '15' ? par('ctu', 'urgenza15') : 0;
      const ov = n * va * (1 + u / 100), tab = num(v.tab) || 0, a = (num(v.aum) || 0) / 100, onor = (ov + tab) * (1 + a), cs = onor * (num(v.cassa) || 0) / 100, iva = (onor + cs) * (num(v.iva) || 0) / 100, sp = num(v.spese) || 0, tot = onor + cs + iva + sp;
      const note = [{ t: `Vacazione di due ore a ${fmtE(va)}; dal 13/02/2025 anche le successive alla prima sono pagate per intero (Corte cost. 16/2025).`, ok: 1 }];
      if (gg && n > gg * mx) note.push({ t: `Attenzione: ${n} vacazioni in ${gg} giorni superano il massimo di ${mx} al giorno.` });
      const rr = [['Onorario a vacazioni', fmtE(n * va)]].concat(u ? [['Aumento per urgenza (+' + u + '%)', fmtE(n * va * u / 100)]] : []).concat(tab ? [['Onorario tabellare', fmtE(tab)]] : []).concat(a ? [['Variazione ' + fmtP(a * 100, 0), fmtE((ov + tab) * a)]] : []).concat([['Onorario', fmtE(onor)], ['Contributo previdenziale', fmtE(cs)], ['IVA', fmtE(iva)], ['Spese documentate', fmtE(sp)], ['Totale', fmtE(tot)]]);
      return { k: 'Totale da liquidare', v: fmtE(tot), sub: `${n} vacazioni`, kv: [['Onorario', fmtE(onor)], ['Spese', fmtE(sp)]], note, dett: { titolo: 'Liquidazione', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rr, cls: rr.map(x => x[0] === 'Onorario' ? 'tot' : x[0] === 'Totale' ? 'hl' : '') } };
    } },
  { id: 'curatore', cat: 'compensi', titolo: 'Compenso del curatore', norma: 'D.M. 30/2012', tabelle: ['curatore_scaglioni', 'parametri'],
    campi: [{ id: 'att', l: 'Attivo realizzato (€)', tipo: 'euro', val: '350.000,00' }, { id: 'pas', l: 'Passivo accertato (€)', tipo: 'euro', val: '900.000,00' }, { id: 'liv', l: 'Misura', tipo: 'seg', opz: [['0', 'Minimo'], ['0.5', 'Medio'], ['1', 'Massimo']], val: '0.5', larga: 1 }],
    filtroRif: () => ({ parametri: 'curatore' }),
    calcola(v) {
      const k = parseFloat(v.liv), rr = []; let totA = 0, totP = 0;
      const scala = (base, x) => { let prec = 0, t = 0; righe('curatore_scaglioni').map(r => r.v).filter(r => r.base === base).sort((a, b) => a.fino_a - b.fino_a).forEach(s => { if (x <= prec) return; const q = Math.min(x, s.fino_a) - prec, pc = s.min + (s.max - s.min) * k, c = q * pc / 100; t += c; rr.push([base === 'attivo' ? 'Attivo' : 'Passivo', s.fino_a > 1e11 ? 'oltre ' + fmtE(prec) : `${fmtE(prec)} – ${fmtE(s.fino_a)}`, fmtE(q), fmtP(pc, 3), fmtE(c)]); prec = s.fino_a; }); return t; };
      const A = num(v.att) || 0, Ps = num(v.pas) || 0; if (!(A >= 0) || !(Ps >= 0) || A + Ps === 0) return { errore: 'Inserisci attivo e passivo.' };
      totA = scala('attivo', A); totP = scala('passivo', Ps);
      const min = par('curatore', 'minimo'), comp = Math.max(min, totA + totP), forf = comp * par('curatore', 'forfettario') / 100;
      return { k: 'Compenso del curatore', v: fmtE(comp), sub: `più rimborso forfettario ${fmtE(forf)}`, kv: [['Sull’attivo', fmtE(totA)], ['Sul passivo', fmtE(totP)], ['Rimborso spese forfettario', fmtE(forf)], ['Totale', fmtE(comp + forf)]],
        note: [{ t: 'Percentuali applicate per scaglioni, nella misura scelta tra minimo e massimo. Restano esclusi esercizio provvisorio, spese vive, contributo previdenziale e IVA.', ok: 1 }].concat(comp === min ? [{ t: 'Applicato il compenso minimo.' }] : []),
        dett: { titolo: 'Calcolo per scaglioni', col: [{ l: 'Base' }, { l: 'Scaglione' }, { l: 'Importo', n: 1 }, { l: 'Percentuale', n: 1 }, { l: 'Compenso', n: 1 }], righe: rr, cls: [] } };
    } },
  { id: 'delegati', cat: 'compensi', titolo: 'Compenso del delegato alle vendite', norma: 'D.M. 227/2015', tabelle: ['delegati_compensi', 'parametri'],
    campi: [{ id: 'beni', l: 'Beni', tipo: 'seg', opz: [['immobili', 'Immobili'], ['mobili', 'Mobili registrati']], val: 'immobili' }, { id: 'val', l: 'Prezzo di aggiudicazione o valore (€)', tipo: 'euro', val: '180.000,00' },
      { id: 'fasi', l: 'Fasi svolte', tipo: 'checks', opz: v => righe('delegati_compensi').filter(r => r.v.beni === v.beni).map(r => [r.v.fase, colOpz('delegati_compensi', 'fase')[r.v.fase]]) },
      { id: 'deb', l: 'Numero di debitori (fase di distribuzione)', tipo: 'int', val: '1' }, { id: 'var', l: 'Aumento o riduzione (%)', tipo: 'euro', val: '0', hint: 'Da −25% a +60%' },
      { id: 'reg', l: 'Spese di registrazione, trascrizione e voltura (€)', tipo: 'euro', val: '0' }],
    filtroRif: () => ({ parametri: 'delegati' }),
    calcola(v) {
      const x = num(v.val); if (!(x > 0)) return { errore: 'Inserisci il valore.' };
      const fasce = v.beni === 'immobili' ? [100000, 500000] : [25000, 40000], f = x <= fasce[0] ? 'f1' : x <= fasce[1] ? 'f2' : 'f3';
      const vr = Math.max(-par('delegati', 'riduzione_max'), Math.min(par('delegati', 'aumento_max'), num(v.var) || 0)) / 100, deb = Math.max(1, Math.round(num(v.deb)) || 1), FA = colOpz('delegati_compensi', 'fase');
      const rr = []; let base = 0, trasf = 0;
      righe('delegati_compensi').filter(r => r.v.beni === v.beni && v.fasi.has(r.v.fase)).forEach(r => { const m = r.v.fase === 'distribuzione' ? deb : 1, c = r.v[f] * m; base += c; if (r.v.fase === 'trasferimento') trasf = c; rr.push([FA[r.v.fase] + (m > 1 ? ` (× ${m} debitori)` : ''), fmtE(c)]); });
      if (!rr.length) return { errore: 'Seleziona almeno una fase.' };
      let comp = base * (1 + vr); if (vr) rr.push(['Variazione ' + fmtP(vr * 100, 0), fmtE(base * vr)]);
      const lim = x * par('delegati', v.beni === 'immobili' ? 'limite_immobili' : 'limite_mobili') / 100, limitato = comp > lim; if (limitato) comp = lim;
      const sg = comp * par('delegati', 'spese_generali') / 100, regs = num(v.reg) || 0, aggiud = (trasf * (1 + vr)) * 0.5 * (1 + par('delegati', 'spese_generali') / 100) + regs;
      rr.push(['Compenso', fmtE(comp)], ['Spese generali', fmtE(sg)], ['Spese di registrazione', fmtE(regs)], ['Totale', fmtE(comp + sg + regs)]);
      return { k: 'Totale del delegato', v: fmtE(comp + sg + regs), sub: `Fascia ${f === 'f1' ? '1' : f === 'f2' ? '2' : '3'} · valore ${fmtE(x)}`, kv: [['Compenso', fmtE(comp)], ['Spese generali', fmtE(sg)], ['A carico dell’aggiudicatario', fmtE(aggiud)]],
        note: [{ t: 'A carico dell’aggiudicatario: metà del compenso per il trasferimento con le spese generali, più le spese di registrazione, trascrizione e voltura.', ok: 1 }].concat(limitato ? [{ t: 'Il compenso è stato ridotto al limite massimo sul valore di vendita.' }] : []),
        dett: { titolo: 'Liquidazione', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rr, cls: rr.map(r => r[0] === 'Compenso' ? 'tot' : r[0] === 'Totale' ? 'hl' : '') } };
    } },
  /* ---------- SUCCESSIONI ---------- */
  { id: 'quote_ereditarie', cat: 'successioni', titolo: 'Quote ereditarie', norma: 'artt. 536 ss. e 565 ss. c.c.', tabelle: [],
    campi: [{ id: 'modo', l: 'Calcolo', tipo: 'seg', opz: [['legittima', 'Successione senza testamento'], ['riserva', 'Quote riservate ai legittimari']], val: 'legittima', larga: 1 },
      { id: 'con', l: 'Coniuge o unito civilmente superstite', tipo: 'check', val: true }, { id: 'figli', l: 'Figli', tipo: 'int', val: '2' },
      { id: 'asc', l: 'Genitori o altri ascendenti', tipo: 'int', val: '0' }, { id: 'frg', l: 'Fratelli e sorelle germani', tipo: 'int', val: '0', mostra: v => v.modo === 'legittima' },
      { id: 'fru', l: 'Fratelli e sorelle unilaterali', tipo: 'int', val: '0', mostra: v => v.modo === 'legittima' }, { id: 'asse', l: 'Valore dell’asse (€, facoltativo)', tipo: 'euro', val: '300.000,00' }],
    calcola(v) {
      const c = !!v.con, F = Math.max(0, Math.round(num(v.figli)) || 0), A = Math.max(0, Math.round(num(v.asc)) || 0), G = v.modo === 'legittima' ? Math.max(0, Math.round(num(v.frg)) || 0) : 0, U = v.modo === 'legittima' ? Math.max(0, Math.round(num(v.fru)) || 0) : 0, X = num(v.asse);
      const q = []; const put = (chi, n, tot, nota) => { if (n > 0) q.push({ chi, n, tot, each: fDiv(tot, n), nota }); };
      const note = [];
      if (v.modo === 'legittima') {
        if (F) { if (c) { const fc = F === 1 ? Fr(1, 2) : Fr(1, 3); put('Coniuge', 1, fc, 'art. 581'); put('Figli', F, fSub(Fr(1), fc), 'art. 581'); } else put('Figli', F, Fr(1), 'art. 566'); }
        else {
          const resto = c ? (A + G + U ? Fr(1, 3) : Fr(0)) : Fr(1); if (c) put('Coniuge', 1, fSub(Fr(1), resto), A + G + U ? 'art. 582' : 'art. 583');
          if (resto.n) {
            if (A && !(G + U)) put('Ascendenti', A, resto, c ? 'art. 582' : 'art. 568-569');
            else if (!A && (G + U)) { const w = 2 * G + U; put('Fratelli germani', G, fMul(resto, Fr(2 * G, w)), c ? 'art. 582' : 'art. 570'); put('Fratelli unilaterali', U, fMul(resto, Fr(U, w)), 'art. 570'); }
            else if (A) {
              const w = 2 * A + 2 * G + U; let qa = fMul(resto, Fr(2 * A, w)); const min = c ? Fr(1, 4) : Fr(1, 2);
              if (fLess(qa, min)) { qa = min; note.push({ t: c ? 'Agli ascendenti spetta comunque un quarto dell’eredità (art. 582 c.c.).' : 'Ai genitori spetta comunque la metà dell’eredità (art. 571 c.c.).' }); }
              const rf = fSub(resto, qa), wf = 2 * G + U; put('Ascendenti', A, qa, c ? 'art. 582' : 'art. 571'); put('Fratelli germani', G, fMul(rf, Fr(2 * G, wf)), 'art. 571'); put('Fratelli unilaterali', U, fMul(rf, Fr(U, wf)), 'art. 571');
            }
          }
          if (!c && !A && !(G + U)) return { errore: 'Senza coniuge, figli, ascendenti o fratelli succedono gli altri parenti fino al sesto grado e, in mancanza, lo Stato (artt. 572 e 586 c.c.).' };
        }
        note.unshift({ t: 'I fratelli unilaterali ricevono metà della quota dei germani (art. 570 c.c.). Non è considerata la rappresentazione dei discendenti premorti.', ok: 1 });
      } else {
        if (!c && !F && !A) return { errore: 'Senza coniuge, figli o ascendenti non ci sono legittimari: il testatore può disporre di tutto.' };
        if (F) { if (c) { if (F === 1) { put('Coniuge', 1, Fr(1, 3), 'art. 542'); put('Figli', 1, Fr(1, 3), 'art. 542'); } else { put('Coniuge', 1, Fr(1, 4), 'art. 542'); put('Figli', F, Fr(1, 2), 'art. 542'); } } else put('Figli', F, F === 1 ? Fr(1, 2) : Fr(2, 3), 'art. 537'); }
        else if (c && A) { put('Coniuge', 1, Fr(1, 2), 'art. 544'); put('Ascendenti', A, Fr(1, 4), 'art. 544'); }
        else if (c) put('Coniuge', 1, Fr(1, 2), 'art. 540');
        else put('Ascendenti', A, Fr(1, 3), 'art. 538');
        const ris = q.reduce((s, x) => fAdd(s, x.tot), Fr(0)); q.push({ chi: 'Quota disponibile', n: 1, tot: fSub(Fr(1), ris), each: fSub(Fr(1), ris), nota: 'libera' });
        if (c) note.push({ t: 'Al coniuge spettano anche i diritti di abitazione sulla casa familiare e di uso dei mobili (art. 540 c.c.).' });
        note.unshift({ t: 'Fratelli e sorelle non sono legittimari.', ok: 1 });
      }
      const rr = q.map(x => [x.chi, String(x.n), fTxt(x.tot), fTxt(x.each), nf(fVal(x.each) * 100, 2) + '%', X > 0 ? fmtE(fVal(x.each) * X) : '—', x.nota]);
      return { k: v.modo === 'legittima' ? 'Quote di eredità' : 'Quote di riserva', v: q.map(x => `${x.chi === 'Quota disponibile' ? 'Disponibile' : x.chi.split(' ')[0]} ${fTxt(x.each)}`).join(' · '), sub: X > 0 ? 'Asse ereditario ' + fmtE(X) : '', kv: q.map(x => [x.chi + (x.n > 1 ? ` (${x.n}, ciascuno)` : ''), fTxt(x.each) + (X > 0 ? ' = ' + fmtE(fVal(x.each) * X) : '')]), note,
        dett: { titolo: 'Ripartizione', col: [{ l: 'Chi' }, { l: 'Numero', n: 1 }, { l: 'Quota complessiva', n: 1 }, { l: 'Quota ciascuno', n: 1 }, { l: '%', n: 1 }, { l: 'Valore ciascuno', n: 1 }, { l: 'Norma' }], righe: rr, cls: [] } };
    } },
  { id: 'usufrutto', cat: 'successioni', titolo: 'Usufrutto e nuda proprietà', norma: 'artt. 46 e 48 D.P.R. 131/1986', tabelle: ['usufrutto_eta', 'parametri'],
    campi: [{ id: 'pp', l: 'Valore della piena proprietà (€)', tipo: 'euro', val: '250.000,00' }, { id: 'tipo', l: 'Usufrutto', tipo: 'seg', opz: [['vita', 'Vitalizio'], ['termine', 'A termine']], val: 'vita' },
      { id: 'eta', l: 'Età dell’usufruttuario', tipo: 'int', val: '68', mostra: v => v.tipo === 'vita' }, { id: 'anni', l: 'Durata in anni', tipo: 'int', val: '10', mostra: v => v.tipo === 'termine' }],
    filtroRif: () => ({ parametri: 'usufrutto' }),
    calcola(v) {
      const pp = num(v.pp); if (!(pp > 0)) return { errore: 'Inserisci il valore della piena proprietà.' };
      const tab = righe('usufrutto_eta').map(r => r.v).sort((a, b) => a.eta_da - b.eta_da), i = par('usufrutto', 'saggio') / 100; let perc, note = [];
      if (v.tipo === 'vita') { const e = Math.round(num(v.eta)); const r = tab.find(x => e >= x.eta_da && e <= x.eta_a); if (!r) return { errore: 'Età fuori tabella (0–99).' }; perc = r.percentuale / 100; note.push({ t: `Età ${e}: usufrutto pari al ${nf(r.percentuale, 0)}% della piena proprietà (coefficiente ${nf(r.percentuale / 100 / i, 2)} al saggio del ${fmtP(i * 100)}).`, ok: 1 }); }
      else { const n = Math.round(num(v.anni)); if (!(n > 0)) return { errore: 'Inserisci la durata.' }; perc = 1 - Math.pow(1 + i, -n); note.push({ t: `Valore attuale di una rendita pari al ${fmtP(i * 100)} della piena proprietà per ${n} anni.`, ok: 1 }); note.push({ t: 'L’usufrutto a termine non può valere più di quello vitalizio dell’usufruttuario.' }); }
      return { k: 'Valore dell’usufrutto', v: fmtE(pp * perc), sub: `Nuda proprietà ${fmtE(pp * (1 - perc))}`, kv: [['Usufrutto', fmtP(perc * 100) + ' = ' + fmtE(pp * perc)], ['Nuda proprietà', fmtP((1 - perc) * 100) + ' = ' + fmtE(pp * (1 - perc))]], note,
        dett: v.tipo === 'vita' ? { titolo: 'Percentuali per età', col: [{ l: 'Età' }, { l: 'Usufrutto', n: 1 }, { l: 'Nuda proprietà', n: 1 }], righe: tab.map(x => [`${x.eta_da}–${x.eta_a}`, fmtP(x.percentuale, 0), fmtP(100 - x.percentuale, 0)]), cls: tab.map(x => x.percentuale / 100 === perc ? 'hl' : '') } : null };
    } },
  { id: 'imposte_successione', cat: 'successioni', titolo: 'Imposte di successione', norma: 'D.Lgs. 346/1990', tabelle: ['successione_aliquote', 'parametri'],
    campi: [{ id: 'quota', l: 'Valore netto ricevuto dal beneficiario (€)', tipo: 'euro', val: '1.400.000,00' }, { id: 'cat', l: 'Beneficiario', tipo: 'select', larga: 1, opz: () => righe('successione_aliquote').map(r => [r.id, r.v.descrizione]), val: 'linea_retta' },
      { id: 'dis', l: 'Beneficiario con disabilità grave (L. 104/1992)', tipo: 'check', val: false },
      { id: 'imm', l: 'Valore catastale degli immobili ricevuti (€)', tipo: 'euro', val: '180.000,00' }, { id: 'pc', l: 'Agevolazione prima casa', tipo: 'check', val: false }],
    filtroRif: () => ({ parametri: 'successione' }),
    calcola(v) {
      const x = num(v.quota) || 0, r = righe('successione_aliquote').find(q => q.id === v.cat); if (!r) return { errore: 'Scegli il beneficiario.' };
      const fr = v.dis ? par('successione', 'franchigia_disabili') : r.v.franchigia, imp = Math.max(0, x - fr) * r.v.aliquota / 100, im = num(v.imm) || 0;
      let ipo = 0, cat = 0; if (im > 0) { if (v.pc) { ipo = cat = par('successione', 'fisso_prima_casa'); } else { const mn = par('successione', 'minimo_ipocat'); ipo = Math.max(mn, im * par('successione', 'ipotecaria') / 100); cat = Math.max(mn, im * par('successione', 'catastale') / 100); } }
      return { k: 'Imposte dovute', v: fmtE(imp + ipo + cat), sub: r.v.descrizione, kv: [['Franchigia', fr ? fmtE(fr) : 'nessuna'], ['Base imponibile', fmtE(Math.max(0, x - fr))], ['Imposta di successione ' + fmtP(r.v.aliquota, 0), fmtE(imp)], ['Imposta ipotecaria', fmtE(ipo)], ['Imposta catastale', fmtE(cat)]],
        note: [{ t: 'Calcolo per un singolo beneficiario. Le imposte ipotecaria e catastale si pagano una volta sugli immobili caduti in successione: indica il valore di quelli trasferiti.', ok: 1 }] };
    } },
  { id: 'parentela', cat: 'successioni', titolo: 'Grado di parentela', norma: 'artt. 74–78 c.c.', tabelle: [],
    campi: [{ id: 'linea', l: 'Linea', tipo: 'seg', opz: [['retta', 'Retta'], ['coll', 'Collaterale']], val: 'coll', larga: 1 },
      { id: 'a', l: v => v.linea === 'retta' ? 'Generazioni tra le due persone' : 'Generazioni dalla prima persona all’antenato comune', tipo: 'int', val: '2' },
      { id: 'b', l: 'Generazioni dalla seconda persona all’antenato comune', tipo: 'int', val: '2', mostra: v => v.linea === 'coll' },
      { id: 'aff', l: 'Affinità: il rapporto è con il coniuge del parente', tipo: 'check', val: false }],
    calcola(v) {
      const a = Math.max(0, Math.round(num(v.a)) || 0), b = v.linea === 'coll' ? Math.max(0, Math.round(num(v.b)) || 0) : 0; if (!a || (v.linea === 'coll' && !b)) return { errore: 'Inserisci il numero di generazioni.' };
      const g = a + b, es = [['Genitore e figlio', 'retta', 1], ['Nonno e nipote (figlio del figlio)', 'retta', 2], ['Bisnonno e pronipote', 'retta', 3], ['Fratelli e sorelle', 'collaterale', 2], ['Zio e nipote (figlio del fratello)', 'collaterale', 3], ['Cugini primi', 'collaterale', 4], ['Prozio e pronipote', 'collaterale', 4], ['Figli di cugini primi', 'collaterale', 5], ['Cugini di secondo grado', 'collaterale', 6]];
      const note = [{ t: v.linea === 'retta' ? 'In linea retta si contano le generazioni, escluso il capostipite (art. 76 c.c.).' : 'In linea collaterale si contano le generazioni risalendo all’antenato comune e discendendo all’altro parente, escluso l’antenato (art. 76 c.c.).', ok: 1 }];
      if (v.aff) note.push({ t: 'Nell’affinità il grado è quello che lega il coniuge al proprio parente (art. 78 c.c.).' });
      if (g > 6) note.push({ t: 'La legge non riconosce la parentela oltre il sesto grado (art. 77 c.c.).' });
      return { k: v.aff ? 'Grado di affinità' : 'Grado di parentela', v: g + '° grado', sub: (v.aff ? 'Affini in linea ' : 'Parenti in linea ') + (v.linea === 'retta' ? 'retta' : 'collaterale'), kv: [['Linea', v.linea === 'retta' ? 'retta' : 'collaterale'], ['Grado', String(g)]], note,
        dett: { titolo: 'Esempi', col: [{ l: 'Rapporto' }, { l: 'Linea' }, { l: 'Grado', n: 1 }], righe: es.map(x => [x[0], x[1], String(x[2])]), cls: es.map(x => x[2] === g && (x[1] === 'retta') === (v.linea === 'retta') ? 'hl' : '') } };
    } },
  /* ---------- PENALE ---------- */
  { id: 'prescrizione_reati', cat: 'penale', titolo: 'Prescrizione del reato', norma: 'artt. 157–161 c.p.', tabelle: [],
    campi: [{ id: 'tipo', l: 'Reato', tipo: 'seg', opz: [['delitto', 'Delitto'], ['contr', 'Contravvenzione']], val: 'delitto' }, { id: 'pena', l: 'Pena massima edittale (anni)', tipo: 'euro', val: '5', hint: 'Con le aggravanti a effetto speciale' },
      { id: 'data', l: 'Data del fatto', tipo: 'data', val: '2019-04-12' }, { id: 'aum', l: 'Aumento per interruzioni', tipo: 'select', opz: [['0.25', 'Un quarto (ordinario)'], ['0.5', 'Metà (recidiva aggravata, art. 99 c. 2)'], ['0.6667', 'Due terzi (recidiva reiterata, art. 99 c. 4)'], ['1', 'Il doppio (abituali e professionali)']], val: '0.25', larga: 1 },
      { id: 'dop', l: 'Termine raddoppiato (art. 157 c. 6)', tipo: 'check', val: false }, { id: 'sosp', l: 'Giorni di sospensione (artt. 159)', tipo: 'int', val: '0' }],
    calcola(v) {
      const p = num(v.pena), d = P(v.data), s = Math.max(0, Math.round(num(v.sosp)) || 0), au = parseFloat(v.aum); if (!(p > 0) || !d) return { errore: 'Inserisci la pena massima e la data del fatto.' };
      let base = Math.max(p, v.tipo === 'delitto' ? 6 : 4); if (v.dop) base *= 2;
      const mesi = Math.round(base * 12), mesiMax = Math.round(base * (1 + au) * 12), ord = add(addMonths(d, mesi), s), max = add(addMonths(d, mesiMax), s);
      return { k: 'Prescrizione massima (con interruzioni)', v: cap(fL(max)), sub: `Termine ordinario: ${fL(ord)}`, kv: [['Termine base', `${nf(base, base % 1 ? 1 : 0)} anni`], ['Con interruzioni', `${nf(base * (1 + au), 2)} anni`], ['Sospensioni aggiunte', s + ' giorni']],
        note: [{ t: `Il termine non può essere inferiore a ${v.tipo === 'delitto' ? 'sei anni per i delitti' : 'quattro anni per le contravvenzioni'} (art. 157 c. 1).`, ok: 1 }, { t: 'Verifica le cause di sospensione e le regole intertemporali (riforme 2017, 2019 e 2021) applicabili alla data del fatto; i reati puniti con l’ergastolo sono imprescrittibili.' }] };
    } },
  { id: 'aumenti_pena', cat: 'penale', titolo: 'Aumenti e riduzioni di pena', norma: 'artt. 63–69 e 132–134 c.p.', tabelle: [],
    campi: [{ id: 'anni', l: 'Pena base: anni', tipo: 'int', val: '3' }, { id: 'mesi', l: 'Mesi', tipo: 'int', val: '0' }, { id: 'giorni', l: 'Giorni', tipo: 'int', val: '0' }, { id: 'multa', l: 'Multa o ammenda (€)', tipo: 'euro', val: '600' },
      { id: 'ops', l: 'Operazioni, nell’ordine', tipo: 'lista', larga: 1, col: [{ k: 'op', l: 'Operazione', tipo: 'select', opz: [['riduzione', 'Riduzione'], ['aumento', 'Aumento']] }, { k: 'fr', l: 'Frazione (es. 1/3)', tipo: 'testo' }, { k: 'descr', l: 'Motivo', tipo: 'testo' }],
        val: () => [{ op: 'aumento', fr: '1/3', descr: 'Aggravante comune' }, { op: 'riduzione', fr: '1/3', descr: 'Attenuanti generiche' }, { op: 'riduzione', fr: '1/3', descr: 'Rito abbreviato' }] }],
    calcola(v) {
      let gg = penaGiorni(Math.round(num(v.anni)) || 0, Math.round(num(v.mesi)) || 0, Math.round(num(v.giorni)) || 0), mu = Math.floor(num(v.multa) || 0);
      if (!(gg > 0) && !(mu > 0)) return { errore: 'Inserisci la pena base.' };
      const rr = [['Pena base', '', penaTxt(gg), mu ? fmtE(mu) : '']];
      for (const o of (v.ops || [])) { const f = frazione(o.fr); if (!(f > 0)) continue; const s = o.op === 'aumento' ? 1 : -1; gg = Math.max(0, Math.floor(gg + s * gg * f)); mu = Math.max(0, Math.floor(mu + s * mu * f)); rr.push([(o.descr || (o.op === 'aumento' ? 'Aumento' : 'Riduzione')), (s > 0 ? '+ ' : '− ') + o.fr, penaTxt(gg), mu ? fmtE(mu) : '']); }
      return { k: 'Pena finale', v: penaTxt(gg) + (mu ? ' e ' + fmtE(mu) : ''), sub: `${fmtI(gg)} giorni di pena detentiva`, kv: [['Detentiva', penaTxt(gg)], ['Pecuniaria', fmtE(mu)]],
        note: [{ t: 'Calcolo con anno di 12 mesi e mese di 30 giorni; a ogni passaggio si eliminano le frazioni di giorno e di euro (art. 134 c.p.).', ok: 1 }],
        dett: { titolo: 'Passaggi', col: [{ l: 'Operazione' }, { l: 'Frazione' }, { l: 'Pena detentiva' }, { l: 'Pena pecuniaria', n: 1 }], righe: rr, cls: rr.map((x, i) => i === rr.length - 1 ? 'hl' : '') } };
    } },
  { id: 'ragguaglio', cat: 'penale', titolo: 'Ragguaglio tra pene', norma: 'art. 135 c.p. · art. 56-quater L. 689/1981', tabelle: ['parametri'],
    campi: [{ id: 'dir', l: 'Converti', tipo: 'seg', opz: [['det', 'Da detentiva a pecuniaria'], ['pec', 'Da pecuniaria a detentiva']], val: 'det', larga: 1 },
      { id: 'gg', l: 'Giorni di pena detentiva', tipo: 'int', val: '90', mostra: v => v.dir === 'det' }, { id: 'euro', l: 'Pena pecuniaria (€)', tipo: 'euro', val: '5.000', mostra: v => v.dir === 'pec' },
      { id: 'quota', l: 'Quota giornaliera per la pena pecuniaria sostitutiva (€)', tipo: 'euro', val: '50', mostra: v => v.dir === 'det' }],
    filtroRif: () => ({ parametri: 'penale' }),
    calcola(v) {
      const R = par('penale', 'ragguaglio'), qm = par('penale', 'quota_min'), qM = par('penale', 'quota_max');
      if (v.dir === 'det') { const g = Math.round(num(v.gg)); if (!(g > 0)) return { errore: 'Inserisci i giorni.' }; const q = Math.min(qM, Math.max(qm, num(v.quota) || qm));
        return { k: 'Pena pecuniaria corrispondente', v: fmtE(g * R), sub: `${fmtI(g)} giorni × ${fmtE(R)}`, kv: [['Ragguaglio art. 135 c.p.', fmtE(g * R)], [`Sostitutiva a ${fmtE(q)} al giorno`, fmtE(g * q)]], note: [{ t: `Pena pecuniaria sostitutiva: quota giornaliera tra ${fmtE(qm)} e ${fmtE(qM)}, fissata dal giudice secondo le condizioni economiche del condannato.`, ok: 1 }] }; }
      const e = num(v.euro); if (!(e > 0)) return { errore: 'Inserisci l’importo.' }; const g = Math.floor(e / R);
      return { k: 'Pena detentiva corrispondente', v: penaTxt(g), sub: `${fmtE(e)} ÷ ${fmtE(R)} = ${fmtI(g)} giorni`, kv: [['Giorni', fmtI(g)]], note: [{ t: `Un giorno di pena detentiva equivale a ${fmtE(R)} (art. 135 c.p.); le frazioni inferiori a un giorno si trascurano.`, ok: 1 }] };
    } }
];
function scagCiv(v) { if (v.ind) return v.ind; const x = num(v.val); if (!(x > 0)) return null; return SCAG_CIV.find(s => x <= s[0])[1]; }
const TOOL = id => TOOLS.find(t => t.id === id);
const CATS = [['termini', 'Termini'], ['interessi', 'Interessi e rivalutazione'], ['compensi', 'Compensi'], ['spese', 'Spese e atti'], ['successioni', 'Successioni'], ['penale', 'Penale'], ['tabelle', 'Tabelle di riferimento']];
const ORIG = { automatico: 'Automatico', manuale: 'Corretto a mano', provvisorio: 'Provvisorio', iniziale: 'Caricamento iniziale' };
const etichettaOrigine = r => r ? (ORIG[r.origine] || r.origine) : '';
const badgeOrigine = r => `<span class="src src-${esc(r.origine)}">${esc(etichettaOrigine(r))}</span>`;

/* ======================= navigazione ======================= */
function costruisciTabs() {
  $('tabs').innerHTML = CATS.map(([k, l]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="false">${l}${k === 'tabelle' ? '<span class="cnt" id="cnt-avvisi"></span>' : ''}</button>`).join('');
  $('tabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; const c = b.dataset.cat; vai(c === 'tabelle' ? 'riepilogo' : 't-' + TOOLS.find(t => t.cat === c).id); };
}
function aggiornaAvvisi() { const n = Object.keys(S.tab).filter(id => statoTab(id).warn).length; const el = $('cnt-avvisi'); if (el) el.innerHTML = n ? `<span class="badge bg-w">${n}</span>` : ''; }
function vai(h) {
  if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);
  let cat, pills;
  if (h.startsWith('t-') && TOOL(h.slice(2))) { const t = TOOL(h.slice(2)); cat = t.cat; pills = TOOLS.filter(x => x.cat === cat).map(x => ['t-' + x.id, x.titolo, false]); S.vista = { tipo: 'tool', id: t.id }; }
  else { cat = 'tabelle'; if (h !== 'riepilogo' && h !== 'registro' && !(h.startsWith('tab-') && T(h.slice(4)))) h = 'riepilogo';
    pills = [['riepilogo', 'Riepilogo', false]].concat(Object.keys(S.tab).map(id => ['tab-' + id, T(id).titolo, statoTab(id).warn])).concat([['registro', 'Registro modifiche', false]]);
    S.vista = h === 'riepilogo' ? { tipo: 'riepilogo' } : h === 'registro' ? { tipo: 'registro' } : { tipo: 'tabella', id: h.slice(4) }; }
  document.querySelectorAll('#tabs [data-cat]').forEach(b => b.setAttribute('aria-selected', b.dataset.cat === cat ? 'true' : 'false'));
  $('pills').innerHTML = pills.map(([k, l, w]) => `<button type="button" data-h="${k}" aria-pressed="${k === h}">${esc(l)}${w ? '<span class="warn" title="Da verificare"></span>' : ''}</button>`).join('');
  $('pills').onclick = e => { const b = e.target.closest('[data-h]'); if (b) vai(b.dataset.h); };
  aggiornaAvvisi();
  mostra();
}
window.addEventListener('hashchange', () => { if (S.tab) vai(location.hash.slice(1)); });
function mostra() {
  const v = S.vista; S.ultimo = null;
  if (v.tipo === 'tool') vistaTool(TOOL(v.id));
  else if (v.tipo === 'riepilogo') vistaRiepilogo();
  else if (v.tipo === 'registro') vistaRegistro();
  else vistaTabella(v.id);
}
function ridisegna() { aggiornaAvvisi(); document.querySelectorAll('#pills [data-h^="tab-"]').forEach(b => { const w = statoTab(b.dataset.h.slice(4)).warn; const has = b.querySelector('.warn'); if (w && !has) b.insertAdjacentHTML('beforeend', '<span class="warn" title="Da verificare"></span>'); if (!w && has) has.remove(); }); }

/* ======================= vista strumento ======================= */
function valoriIniziali(t) { const v = {}; t.campi.forEach(c => { v[c.id] = c.tipo === 'checks' ? null : (typeof c.val === 'function' ? c.val() : c.val); }); return v; }
function lab(c, v) { return typeof c.l === 'function' ? c.l(v) : c.l; }
function opzioni(c, v) { return typeof c.opz === 'function' ? c.opz(v) : c.opz; }
function campoHTML(c, v) {
  if (c.mostra && !c.mostra(v)) return '';
  const id = 'c-' + c.id, dis = c.disab && c.disab(v) ? ' disabled' : '', L = esc(lab(c, v)), hint = c.hint ? `<span class="hint">${esc(c.hint)}</span>` : '';
  if (c.tipo === 'check') return `<label class="check"${dis ? ' style="opacity:.55"' : ''}><input type="checkbox" id="${id}"${v[c.id] ? ' checked' : ''}${dis}> ${L}</label>`;
  if (c.tipo === 'checks') { const o = opzioni(c, v); return `<div class="f larga" data-campo="${c.id}"><span class="lbl">${L}</span><div class="checks">${o.map(([k, l]) => `<label class="check"><input type="checkbox" data-fase="${esc(k)}"${!v[c.id] || v[c.id].has(k) ? ' checked' : ''}> ${esc(l)}</label>`).join('') || '<span class="hint">Nessuna fase prevista per questa scelta.</span>'}</div></div>`; }
  const wrap = x => `<div class="f${c.larga ? ' larga' : ''}">${c.tipo === 'seg' ? `<span class="lbl" id="${id}-l">${L}</span>` : `<label for="${id}">${L}</label>`}${x}${hint}</div>`;
  if (c.tipo === 'lista') {
    const rows = v[c.id] || [];
    const cella = (k, x, i) => k.tipo === 'select' ? `<select class="cell-in" data-k="${k.k}" aria-label="${esc(k.l)}" style="width:auto">${k.opz.map(([o, l]) => `<option value="${esc(o)}"${String(x) === o ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : k.tipo === 'data' ? `<input class="cell-in" type="date" data-k="${k.k}" aria-label="${esc(k.l)}" value="${esc(x || '')}" style="width:150px">`
      : `<input class="cell-in${k.tipo === 'euro' ? ' n' : ''}" type="text" data-k="${k.k}" aria-label="${esc(k.l)}" value="${esc(x || '')}"${k.tipo === 'euro' ? ' inputmode="decimal"' : ' style="width:200px"'}>`;
    return `<div class="f larga" data-lista="${c.id}"><span class="lbl">${L}</span><div class="tbl"><table><thead><tr>${c.col.map(k => `<th>${esc(k.l)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r, i) => `<tr>${c.col.map(k => `<td>${cella(k, r[k.k], i)}</td>`).join('')}<td class="n"><button type="button" class="ic" data-lista-del="${c.id}" data-i="${i}" aria-label="Rimuovi la riga">${svg('i-del')}</button></td></tr>`).join('') || `<tr><td colspan="${c.col.length + 1}" class="vuoto">Nessuna riga.</td></tr>`}</tbody></table></div><div><button type="button" class="btn b-light b-sm" data-lista-add="${c.id}">+ Aggiungi riga</button></div></div>`;
  }
  if (c.tipo === 'testo') return wrap(`<input type="text" id="${id}" value="${esc(v[c.id])}"${dis}>`);
  if (c.tipo === 'data') return wrap(`<input type="date" id="${id}" value="${esc(v[c.id])}"${dis}>`);
  if (c.tipo === 'select') return wrap(`<select id="${id}"${dis}>${opzioni(c, v).map(([k, l]) => `<option value="${esc(k)}"${String(v[c.id]) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
  if (c.tipo === 'seg') return wrap(`<div class="seg" role="group" aria-labelledby="${id}-l" id="${id}">${opzioni(c, v).map(([k, l]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(v[c.id]) === String(k)}">${esc(l)}</button>`).join('')}</div>`);
  return wrap(`<input type="text" id="${id}" inputmode="${c.tipo === 'int' ? 'numeric' : 'decimal'}" value="${esc(v[c.id])}"${dis}>`);
}
function leggi(t, v) {
  t.campi.forEach(c => {
    const el = $('c-' + c.id);
    if (c.tipo === 'lista') { const box = document.querySelector(`[data-lista="${c.id}"]`); if (box) v[c.id] = [...box.querySelectorAll('tbody tr')].filter(tr => tr.querySelector('[data-k]')).map(tr => { const o = {}; tr.querySelectorAll('[data-k]').forEach(i => o[i.dataset.k] = i.value); return o; }); return; }
    if (c.tipo === 'checks') { const box = document.querySelector(`[data-campo="${c.id}"]`); if (box) { const s = new Set(); box.querySelectorAll('input[data-fase]').forEach(i => { if (i.checked) s.add(i.dataset.fase); }); v[c.id] = s; } }
    else if (!el) return;
    else if (c.tipo === 'check') v[c.id] = el.checked;
    else if (c.tipo === 'seg') { const b = el.querySelector('[aria-pressed="true"]'); if (b) v[c.id] = b.dataset.v; }
    else v[c.id] = el.value;
  });
}
function disegnaCampi(t, v) {
  t.campi.forEach(c => { if (c.tipo === 'checks' && !v[c.id]) v[c.id] = new Set(opzioni(c, v).map(o => o[0])); });
  const normali = t.campi.filter(c => c.tipo !== 'check'), checks = t.campi.filter(c => c.tipo === 'check');
  $('campi').innerHTML = normali.map(c => campoHTML(c, v)).join('') + (checks.length ? `<div class="checks">${checks.map(c => campoHTML(c, v)).join('')}</div>` : '');
}
function vistaTool(t) {
  const v = S.valori[t.id] || (S.valori[t.id] = valoriIniziali(t));
  $('vista').innerHTML = `
  <div class="grid2">
    <section class="card" id="card-dati"><div class="card-h"><h2>${svg('i-calc')}Dati</h2><span class="badge bg-i">${esc(t.norma)}</span>
      <span class="r"><button class="btn b-info b-sm" type="button" id="apri-rif">${svg('i-db')}Riferimenti</button>${chev()}</span><span class="refline" id="refline"></span></div>
      <div class="card-b"><div class="fields" id="campi"></div></div></section>
    <section class="card"><div class="card-h"><h2>${svg('i-res')}Risultato</h2><span class="r">${chev()}</span></div>
      <div class="card-b" id="risultato" aria-live="polite"></div></section>
  </div>
  <section class="card" id="card-dett"><div class="card-h"><h2>${svg('i-tbl')}<span id="dett-tit">Dettaglio del calcolo</span> <span class="badge bg-i" id="dett-n"></span></h2><span class="r">${chev()}</span></div><div class="tbl" id="dettaglio"></div></section>`;
  disegnaCampi(t, v);
  const campi = $('campi');
  const ricalcola = (campoId) => {
    leggi(t, v);
    if (t.cambio && campoId) t.cambio(campoId, v);
    // ridisegna se cambiano campi dipendenti (etichette, visibilità, fasi, disabilitazioni)
    const firma = JSON.stringify(t.campi.map(c => [lab(c, v), c.mostra ? c.mostra(v) : 1, c.disab ? c.disab(v) : 0, c.tipo === 'checks' ? opzioni(c, v).map(o => o[0]) : 0]));
    if (firma !== campi.dataset.firma || (t.cambio && campoId === 'preset')) {
      t.campi.forEach(c => { if (c.tipo === 'checks') { const o = opzioni(c, v).map(x => x[0]); const prev = JSON.parse(campi.dataset['o' + c.id] || 'null'); if (JSON.stringify(o) !== JSON.stringify(prev)) v[c.id] = new Set(o); campi.dataset['o' + c.id] = JSON.stringify(o); } });
      const att = document.activeElement && document.activeElement.id; disegnaCampi(t, v); campi.dataset.firma = firma; if (att && $(att)) $(att).focus();
    }
    calcolaTool(t, v);
  };
  t.campi.forEach(c => { if (c.tipo === 'checks') campi.dataset['o' + c.id] = JSON.stringify(opzioni(c, v).map(x => x[0])); });
  campi.dataset.firma = '';
  campi.addEventListener('input', e => { const id = (e.target.id || '').replace(/^c-/, ''); if (e.target.type === 'text') { leggi(t, v); calcolaTool(t, v); } else ricalcola(id || null); });
  campi.addEventListener('change', e => { if (e.target.type !== 'text') return; ricalcola((e.target.id || '').replace(/^c-/, '')); });
  campi.addEventListener('click', e => {
    const ad = e.target.closest('[data-lista-add]'), de = e.target.closest('[data-lista-del]');
    if (ad || de) { leggi(t, v); const k = (ad || de).dataset[ad ? 'listaAdd' : 'listaDel']; if (ad) v[k].push({}); else v[k].splice(+de.dataset.i, 1); disegnaCampi(t, v); calcolaTool(t, v); if (ad) { const r = campi.querySelectorAll(`[data-lista="${k}"] tbody tr`); const x = r[r.length - 1] && r[r.length - 1].querySelector('[data-k]'); if (x) x.focus(); } return; }
    const b = e.target.closest('.seg button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); ricalcola(b.parentElement.id.replace(/^c-/, '')); });
  $('apri-rif').onclick = () => apriRiferimenti(t, v);
  if (!t.tabelle.length) $('apri-rif').hidden = true;
  ricalcola(null);
}
const chev = () => `<button class="chev" type="button" aria-label="Chiudi o apri il pannello" data-chev>${svg('i-chev')}</button>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-chev]'); if (b) b.closest('.card').classList.toggle('chiuso'); });

function calcolaTool(t, v) {
  if (!t.tabelle.length) { $('refline').textContent = 'Calcolo basato sulle norme di legge, senza tabelle di riferimento.'; }
  const refs = t.tabelle.map(id => { const u = ultimoAgg(id), st = statoTab(id); return `${esc(T(id).titolo)}: agg. ${u ? fIso(u.data) : '—'}${st.warn ? ` <span class="badge bg-w">${esc(st.testo)}</span>` : ''}`; });
  if (t.tabelle.length) $('refline').innerHTML = 'Riferimenti: ' + refs.join(' · ');
  let R; try { R = t.calcola(v); } catch (err) { R = { errore: 'Calcolo non riuscito: ' + err.message }; }
  if (R.errore) { $('risultato').innerHTML = `<p class="errore">${esc(R.errore)}</p>`; $('dettaglio').innerHTML = ''; $('dett-n').textContent = ''; S.ultimo = null; return; }
  $('risultato').innerHTML = `<div class="big-k">${esc(R.k)}</div><div class="big">${esc(R.v)}</div>${R.sub ? `<div class="hint" style="color:var(--gray);margin-top:4px">${esc(R.sub)}</div>` : ''}
    <div class="kv">${(R.kv || []).map(([k, x]) => `<div><span>${esc(k)}</span><b>${esc(x)}</b></div>`).join('')}</div>
    ${R.note && R.note.length ? `<ul class="note">${R.note.map(n => `<li class="${n.ok ? 'ok' : ''}">${esc(n.t)}</li>`).join('')}</ul>` : ''}`;
  const D = R.dett;
  $('card-dett').hidden = !D;
  if (D) { $('dett-tit').textContent = D.titolo; $('dett-n').textContent = D.righe.length; $('dettaglio').innerHTML = `<table><thead><tr>${D.col.map(c => `<th${c.n ? ' class="n"' : ''}>${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${D.righe.map((r, i) => `<tr class="${(D.cls && D.cls[i]) || ''}">${r.map((x, j) => `<td${D.col[j] && D.col[j].n ? ' class="n"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
  S.ultimo = { t, v, R };
}

/* ======================= tabelle di riferimento ======================= */
function fmtCella(c, x) {
  if (x === null || x === undefined || x === '') return '';
  switch (c.tipo) {
    case 'data': return fIso(x); case 'mese': return fMese(x); case 'perc': return fmtP(Number(x)); case 'euro': return fmtE(Number(x));
    case 'num1': return nf(Number(x), 1); case 'num2': return nf(Number(x), 2); case 'num3': return nf(Number(x), 3); case 'int': return String(x);
    case 'scelta': return (c.opzioni && c.opzioni[x]) || String(x); default: return String(x);
  }
}
const numerica = c => ['perc', 'euro', 'num1', 'num2', 'num3', 'int'].includes(c.tipo);
function inputCella(c, x, nuovo) {
  const id = 'e-' + c.k;
  if (c.tipo === 'scelta') return `<select class="cell-in" id="${id}" style="width:auto">${Object.entries(c.opzioni || {}).map(([k, l]) => `<option value="${esc(k)}"${String(x) === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  if (c.tipo === 'data') return `<input class="cell-in" type="date" id="${id}" value="${esc(x || '')}" style="width:150px">`;
  if (c.tipo === 'mese') return `<input class="cell-in" id="${id}" value="${esc(x || '')}" placeholder="AAAA-MM" style="width:100px">`;
  const v = x === undefined || x === null ? '' : (numerica(c) ? String(x).replace('.', ',') : String(x));
  return `<input class="cell-in${numerica(c) ? ' n' : ''}" id="${id}" value="${esc(v)}"${c.tipo === 'testo' ? ' style="width:200px"' : ''}>`;
}
function leggiCella(c, el) {
  const s = el.value.trim();
  if (c.tipo === 'data') return P(s) ? s : undefined;
  if (c.tipo === 'mese') return /^\d{4}-(0[1-9]|1[0-2])$/.test(s) ? s : undefined;
  if (c.tipo === 'int') { const n = parseInt(s, 10); return isFinite(n) ? n : undefined; }
  if (numerica(c)) { const n = num(s); return isFinite(n) ? n : undefined; }
  return s ? s : undefined;
}

/* componente tabella: usato nella scheda e nella finestra Riferimenti */
function tabellaRif(cont, id, opt) {
  opt = opt || {};
  const st = { filtro: opt.filtro || '', cerca: '', limite: 100, edit: null, del: null, nuovo: false };
  const ordina = rows => { const c0 = T(id).colonne[0]; return (c0.chiave && (c0.tipo === 'data' || c0.tipo === 'mese')) ? rows.slice().sort((a, b) => String(b.v[c0.k]).localeCompare(String(a.v[c0.k]))) : rows; };
  function filtrate() {
    const t = T(id); let rows = ordina(t.righe);
    if (t.filtro && st.filtro) rows = rows.filter(r => String(r.v[t.filtro]) === st.filtro);
    if (st.cerca) { const q = st.cerca.toLowerCase(); rows = rows.filter(r => t.colonne.some(c => fmtCella(c, r.v[c.k]).toLowerCase().includes(q)) || (r.nota || '').toLowerCase().includes(q)); }
    return rows;
  }
  cont._esporta = () => docTabella(id, filtrate());
  function render() {
    const t = T(id), s = statoTab(id), rows = filtrate(), vis = rows.slice(0, st.limite), auto = t.aggiornamento === 'automatico';
    const fc = t.filtro ? t.colonne.find(c => c.k === t.filtro) : null;
    const fopts = fc ? (fc.opzioni ? Object.entries(fc.opzioni).filter(([k]) => t.righe.some(r => String(r.v[fc.k]) === k)) : [...new Set(t.righe.map(r => r.v[fc.k]))].map(x => [x, x])) : [];
    const conflitti = t.righe.filter(r => r.conflitto);
    cont.innerHTML = `
      <div class="info"><span><b>Fonte:</b> ${esc(t.fonte)}</span><span class="src src-${auto ? 'automatico' : 'manuale'}">Aggiornamento ${auto ? 'automatico' : 'manuale'}</span>${auto ? '<span class="src src-iniziale">correggibile a mano</span>' : ''}<span><b>Frequenza:</b> ${esc(t.frequenza)}</span>
        <span class="r">${auto ? `<button class="btn b-ok b-sm" type="button" data-a="sync">${svg('i-sync')}Aggiorna ora</button>` : ''}<button class="btn b-ok b-sm" type="button" data-a="nuovo">+ Nuovo valore</button></span></div>
      ${s.warn ? `<div class="avviso"><span><b>${esc(s.testo)}.</b> ${conflitti.length ? 'Il valore ufficiale è diverso da una correzione manuale: scegli quale tenere.' : (t.promemoria && id === 'tasso_legale' ? esc(t.promemoria.testo) : (auto ? 'Premi «Aggiorna ora» o correggi a mano il valore.' : 'Inserisci il valore con «+ Nuovo valore».'))}</span></div>` : ''}
      ${(fc || t.righe.length > 30) ? `<div class="filtri">${fc ? `<label>${esc(fc.l)} <select data-a="filtro"><option value="">Tutte</option>${fopts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === st.filtro ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}<label>Cerca <input type="search" data-a="cerca" value="${esc(st.cerca)}" placeholder="valore, nota…"></label><span class="hint" style="color:var(--gray)">${fmtI(rows.length)} righe</span></div>` : ''}
      <div class="tbl"><table><thead><tr>${t.colonne.map(c => `<th${numerica(c) ? ' class="n"' : ''}>${esc(c.l)}</th>`).join('')}<th>Origine</th><th>Aggiornato il</th><th>Nota</th><th class="n">Azioni</th></tr></thead>
      <tbody>${st.nuovo ? rigaEdit(t, null) : ''}${vis.map(r => st.edit === r.id ? rigaEdit(t, r) : st.del === r.id ? rigaDel(t, r) : rigaView(t, r)).join('') || (st.nuovo ? '' : `<tr><td colspan="${t.colonne.length + 4}" class="vuoto">Nessuna riga.</td></tr>`)}</tbody></table></div>
      ${rows.length > st.limite ? `<div class="altri">Mostrate ${fmtI(st.limite)} di ${fmtI(rows.length)} righe <button class="btn b-light b-sm" type="button" data-a="altri">Mostra altre</button></div>` : ''}`;
    const fo = cont.querySelector('[data-a="cerca"]'); if (fo && opt._focusCerca) { fo.focus(); fo.setSelectionRange(fo.value.length, fo.value.length); opt._focusCerca = false; }
    const first = cont.querySelector('tr.editing input, tr.editing select'); if (first && opt._focusEdit) { first.focus(); opt._focusEdit = false; }
  }
  function rigaView(t, r) {
    const c = r.conflitto;
    return `<tr class="${c || r.origine === 'provvisorio' ? 'flag' : ''}">${t.colonne.map(col => `<td${numerica(col) ? ' class="n"' : ''}>${esc(fmtCella(col, r.v[col.k]))}</td>`).join('')}
      <td>${badgeOrigine(r)}${c ? `<span class="who">Valore ufficiale del ${esc(fIso(c.data))}: <b>${esc(t.colonne.filter(x => !x.chiave).map(x => fmtCella(x, c.valore[x.k])).join(' · '))}</b></span>` : ''}</td>
      <td>${esc(fIso(r.data))}<span class="who">${esc(r.utente || '')}</span></td><td class="w">${r.nota ? esc(r.nota) : '<span class="who">—</span>'}</td>
      <td class="n">${c ? `<button class="btn b-ok b-sm" type="button" data-a="accetta" data-id="${esc(r.id)}">Usa ufficiale</button> <button class="btn b-light b-sm" type="button" data-a="mantieni" data-id="${esc(r.id)}">Mantieni</button> ` : ''}<button class="ic" type="button" data-a="edit" data-id="${esc(r.id)}" aria-label="Correggi" title="Correggi">${svg('i-pen')}</button><button class="ic" type="button" data-a="del" data-id="${esc(r.id)}" aria-label="Elimina" title="Elimina">${svg('i-del')}</button></td></tr>`;
  }
  function rigaEdit(t, r) {
    const nuovo = !r;
    return `<tr class="editing">${t.colonne.map(c => `<td${numerica(c) ? ' class="n"' : ''}>${(nuovo || !c.chiave) ? inputCella(c, r ? r.v[c.k] : (c.chiave && st.filtro && t.filtro === c.k ? st.filtro : ''), nuovo) : `<b>${esc(fmtCella(c, r.v[c.k]))}</b>`}</td>`).join('')}
      <td colspan="2">${nuovo ? '<span class="src src-manuale">Nuovo valore</span>' : badgeOrigine(r)}</td>
      <td><input class="note-in" id="e-nota" placeholder="Motivo o fonte (obbligatorio)" aria-label="Nota"></td>
      <td class="n"><button class="btn b-ok b-sm" type="button" data-a="salva" data-id="${r ? esc(r.id) : ''}">Salva</button> <button class="btn b-light b-sm" type="button" data-a="annulla">Annulla</button></td></tr>`;
  }
  function rigaDel(t, r) {
    return `<tr class="flag">${t.colonne.map(c => `<td${numerica(c) ? ' class="n"' : ''}>${esc(fmtCella(c, r.v[c.k]))}</td>`).join('')}<td colspan="2"><b>Eliminare questa riga?</b></td>
      <td><input class="note-in" id="e-nota" placeholder="Motivo dell’eliminazione (obbligatorio)" aria-label="Motivo"></td>
      <td class="n"><button class="btn b-pdf b-sm" type="button" data-a="conferma-del" data-id="${esc(r.id)}">Elimina</button> <button class="btn b-light b-sm" type="button" data-a="annulla">Annulla</button></td></tr>`;
  }
  async function esegui(req) {
    try { await salvaRiga(id, req); st.edit = st.del = null; st.nuovo = false; render(); ridisegna(); if (opt.dopo) opt.dopo(); toast('Salvato: ' + ({ modifica: 'correzione registrata', nuova: 'nuovo valore aggiunto', elimina: 'riga eliminata', accetta: 'valore ufficiale applicato', mantieni: 'correzione mantenuta' })[req.azione]); }
    catch (err) { toast(err.message, true); }
  }
  const notaOk = () => { const n = cont.querySelector('#e-nota'); const x = n ? n.value.trim() : ''; if (!x && n) { n.classList.add('err'); n.focus(); n.placeholder = 'La nota è obbligatoria'; } return x; };
  cont.addEventListener('click', async e => {
    const b = e.target.closest('[data-a]'); if (!b || b.tagName === 'SELECT' || b.tagName === 'INPUT') return; const a = b.dataset.a, rid = b.dataset.id;
    if (a === 'edit') { st.edit = rid; st.del = null; st.nuovo = false; opt._focusEdit = true; render(); }
    else if (a === 'del') { st.del = rid; st.edit = null; st.nuovo = false; render(); }
    else if (a === 'nuovo') { st.nuovo = true; st.edit = st.del = null; opt._focusEdit = true; render(); }
    else if (a === 'annulla') { st.edit = st.del = null; st.nuovo = false; render(); }
    else if (a === 'altri') { st.limite += 200; render(); }
    else if (a === 'sync') { b.disabled = true; try { await aggiornaOra(id); render(); ridisegna(); if (opt.dopo) opt.dopo(); } catch (err) { toast(err.message, true); b.disabled = false; } }
    else if (a === 'accetta' || a === 'mantieni') { await esegui({ azione: a, id: rid, nota: a === 'accetta' ? 'Accettato il valore ufficiale' : 'Mantenuta la correzione manuale' }); }
    else if (a === 'conferma-del') { const n = notaOk(); if (n) await esegui({ azione: 'elimina', id: rid, nota: n }); }
    else if (a === 'salva') {
      const t = T(id), nuovo = !rid, v = {}; let ok = true;
      t.colonne.forEach(c => { if (!nuovo && c.chiave) return; const el = cont.querySelector('#e-' + c.k); const x = el ? leggiCella(c, el) : undefined; if (x === undefined) { ok = false; if (el) el.classList.add('err'); } else v[c.k] = x; });
      if (!ok) { toast('Controlla i valori evidenziati', true); return; }
      const n = notaOk(); if (!n) return;
      await esegui(nuovo ? { azione: 'nuova', v, nota: n } : { azione: 'modifica', id: rid, v, nota: n });
    }
  });
  cont.addEventListener('change', e => { if (e.target.dataset.a === 'filtro') { st.filtro = e.target.value; st.limite = 100; render(); } });
  cont.addEventListener('input', e => { if (e.target.dataset.a === 'cerca') { st.cerca = e.target.value; st.limite = 100; opt._focusCerca = true; render(); } });
  render();
  return { render };
}

function vistaTabella(id) {
  const t = T(id);
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-tbl')}${esc(t.titolo)} <span class="badge bg-i">${fmtI(t.righe.length)}</span></h2><span class="r">${chev()}</span></div><div class="extra" id="tab-corpo"></div></section>
    <section class="card"><div class="card-h"><h2>${svg('i-log')}Registro modifiche di questa tabella</h2><span class="r">${chev()}</span></div><div class="extra" id="tab-log"></div></section>`;
  const disegnaLog = () => { $('tab-log').innerHTML = registroHTML(S.registro.filter(x => x.tabella === id).slice(0, 100)); };
  const comp = tabellaRif($('tab-corpo'), id, { dopo: disegnaLog });
  disegnaLog();
  S.esportaVista = () => $('tab-corpo')._esporta();
  void comp;
}
function vistaRiepilogo() {
  const ids = Object.keys(S.tab);
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-db')}Riepilogo tabelle <span class="badge bg-i">${ids.length}</span></h2>${ids.some(i => statoTab(i).warn) ? `<span class="badge bg-w">${ids.filter(i => statoTab(i).warn).length} da verificare</span>` : ''}<span class="r">${chev()}</span></div>
    <div class="tbl"><table><thead><tr><th>Tabella</th><th>Come si aggiorna</th><th>Fonte e frequenza</th><th>Ultimo aggiornamento</th><th>Stato</th><th>Usata da</th></tr></thead><tbody>
    ${ids.map(id => { const t = T(id), u = ultimoAgg(id), s = statoTab(id); return `<tr><td><button class="btn b-link" type="button" data-h="tab-${id}" style="font-size:15px;padding:0">${esc(t.titolo)}</button><span class="who">${fmtI(t.righe.length)} righe</span></td>
      <td><span class="src src-${t.aggiornamento === 'automatico' ? 'automatico' : 'manuale'}">${t.aggiornamento === 'automatico' ? 'Automatico' : 'Manuale'}</span>${t.aggiornamento === 'automatico' ? ' <span class="src src-iniziale">correggibile</span>' : ''}</td>
      <td class="w">${esc(t.fonte)}<span class="who">${esc(t.frequenza)}</span></td><td>${u ? esc(fIso(u.data)) : '—'}<span class="who">${u ? esc(u.utente || '') : ''}</span></td>
      <td><span class="badge ${s.warn ? 'bg-w' : 'bg-s'}">${esc(s.testo)}</span></td><td class="w">${esc((t.strumenti || []).map(x => TOOL(x) ? TOOL(x).titolo : x).join(', '))}</td></tr>`; }).join('')}
    </tbody></table></div></section>`;
  $('vista').querySelectorAll('[data-h]').forEach(b => b.onclick = () => vai(b.dataset.h));
  S.esportaVista = docRiepilogo;
}
const AZ = { modifica: 'ha corretto', nuova: 'ha aggiunto', elimina: 'ha eliminato', accetta: 'ha accettato il valore ufficiale di', mantieni: 'ha mantenuto la correzione di', automatico: 'ha aggiornato automaticamente', provvisorio: 'ha inserito un valore provvisorio in', conflitto: 'ha trovato un valore ufficiale diverso per' };
function descrVoce(x) {
  const t = T(x.tabella), cols = t ? t.colonne.filter(c => !c.chiave) : [];
  const val = o => o ? cols.map(c => fmtCella(c, o[c.k])).filter(Boolean).join(' · ') : '';
  const riga = t ? t.righe.find(r => r.id === x.id) : null;
  const chi = t && riga ? t.colonne.filter(c => c.chiave).map(c => fmtCella(c, riga.v[c.k])).join(' · ') : x.id;
  let s = `${AZ[x.azione] || x.azione} «${t ? t.titolo : x.tabella}», ${chi || x.id}`;
  if (x.prima && x.dopo) s += `: da ${val(x.prima)} a ${val(x.dopo)}`; else if (x.dopo) s += `: ${val(x.dopo)}`;
  return s;
}
function registroHTML(voci) {
  if (!voci.length) return '<div class="vuoto">Nessuna modifica registrata.</div>';
  return `<ul class="log">${voci.map(x => `<li><time>${esc(fQuando(x.quando))}</time><span><b>${esc(x.utente)}</b> ${esc(descrVoce(x))}${x.nota ? `. Nota: ${esc(x.nota)}` : ''}</span></li>`).join('')}</ul>`;
}
function vistaRegistro() {
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-log')}Registro modifiche <span class="badge bg-i">${fmtI(S.registro.length)}</span></h2><span class="r">${chev()}</span></div><div class="extra">${registroHTML(S.registro.slice(0, 500))}</div></section>`;
  S.esportaVista = docRegistro;
}

/* ======================= finestra Riferimenti ======================= */
let rifCtx = null;
function apriRiferimenti(t, v) {
  const filtri = t.filtroRif ? t.filtroRif(v) : {};
  rifCtx = { t, v, filtri, attiva: t.tabelle[0] };
  $('m-titolo').textContent = 'Riferimenti: ' + t.titolo;
  disegnaRif();
  $('ov').hidden = false; $('m-chiudi').focus();
}
function disegnaRif() {
  const { t, filtri } = rifCtx;
  $('m-tabs').innerHTML = t.tabelle.length > 1 ? t.tabelle.map(id => `<button type="button" data-tab="${id}" aria-pressed="${id === rifCtx.attiva}">${esc(T(id).titolo)}${statoTab(id).warn ? '<span class="warn"></span>' : ''}</button>`).join('') : '';
  $('m-tabs').hidden = t.tabelle.length < 2;
  tabellaRif($('m-corpo'), rifCtx.attiva, { filtro: filtri[rifCtx.attiva] || '', dopo: () => { calcolaTool(t, rifCtx.v); disegnaRifTabs(); } });
}
function disegnaRifTabs() { const { t } = rifCtx; $('m-tabs').querySelectorAll('[data-tab]').forEach(b => { const w = statoTab(b.dataset.tab).warn, has = b.querySelector('.warn'); if (w && !has) b.insertAdjacentHTML('beforeend', '<span class="warn"></span>'); if (!w && has) has.remove(); }); void t; }
$('m-tabs').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (!b) return; rifCtx.attiva = b.dataset.tab; disegnaRif(); });
function chiudiRif() { $('ov').hidden = true; const b = $('apri-rif'); if (b) b.focus(); if (S.vista && S.vista.tipo === 'tool') { const t = TOOL(S.vista.id); calcolaTool(t, S.valori[t.id]); } }
$('m-chiudi').onclick = chiudiRif; $('m-fine').onclick = chiudiRif;
$('ov').addEventListener('click', e => { if (e.target === $('ov')) chiudiRif(); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('ov').hidden) chiudiRif(); });
$('m-tutte').onclick = () => { const id = rifCtx.attiva; chiudiRif(); vai('tab-' + id); };

/* ======================= esportazione ======================= */
/* documento generico: { titolo, sottotitolo, info:[[k,v]], sezioni:[{titolo, col:[{l,n}], righe:[[testo]], grezzi:[[valore]]}], note:[] } */
function docTool() {
  const u = S.ultimo; if (!u) return null; const { t, v, R } = u;
  const info = t.campi.filter(c => !(c.mostra && !c.mostra(v))).map(c => {
    let x = v[c.id];
    if (c.tipo === 'check') x = x ? 'Sì' : 'No';
    else if (c.tipo === 'lista') x = (x || []).map(r => c.col.map(k => k.tipo === 'data' ? fIso(r[k.k]) : k.opz ? ((k.opz.find(o => o[0] === r[k.k]) || [0, r[k.k]])[1]) : (r[k.k] || '')).filter(Boolean).join(' ')).join('; ');
    else if (c.tipo === 'checks') x = opzioni(c, v).filter(o => x && x.has(o[0])).map(o => o[1]).join(', ');
    else if (c.tipo === 'select' && x === '') return null;
    else if (c.tipo === 'select' || c.tipo === 'seg') { const o = opzioni(c, v).find(o => String(o[0]) === String(x)); x = o ? o[1] : x; }
    else if (c.tipo === 'data') x = fIso(x);
    return [lab(c, v), String(x == null ? '' : x)];
  }).filter(r => r && r[1] !== '' && r[0] !== 'Termini ricorrenti');
  const sez = [{ titolo: 'Risultato', col: [{ l: 'Voce' }, { l: 'Valore', n: 1 }], righe: [[R.k, R.v]].concat(R.sub ? [['', R.sub]] : []).concat(R.kv || []) }];
  if (R.dett) sez.push({ titolo: R.dett.titolo, col: R.dett.col, righe: R.dett.righe });
  if (t.tabelle.length) sez.push({ titolo: 'Tabelle di riferimento usate', col: [{ l: 'Tabella' }, { l: 'Fonte' }, { l: 'Ultimo aggiornamento' }, { l: 'Stato' }], righe: t.tabelle.map(id => { const u2 = ultimoAgg(id); return [T(id).titolo, T(id).fonte, u2 ? fIso(u2.data) + ' (' + (u2.utente || '') + ')' : '', statoTab(id).testo]; }) });
  return { titolo: t.titolo, sottotitolo: t.norma, info, sezioni: sez, note: (R.note || []).map(n => n.t) };
}
function docTabella(id, rows) {
  const t = T(id);
  const col = t.colonne.map(c => ({ l: c.l, n: numerica(c) })).concat([{ l: 'Origine' }, { l: 'Aggiornato il' }, { l: 'Da' }, { l: 'Nota' }]);
  return { titolo: t.titolo, sottotitolo: 'Tabella di riferimento', info: [['Fonte', t.fonte], ['Aggiornamento', t.aggiornamento === 'automatico' ? 'Automatico, correggibile a mano' : 'Manuale'], ['Frequenza', t.frequenza], ['Stato', statoTab(id).testo], ['Righe esportate', fmtI(rows.length)]],
    sezioni: [{ titolo: t.titolo, col, righe: rows.map(r => t.colonne.map(c => fmtCella(c, r.v[c.k])).concat([etichettaOrigine(r), fIso(r.data), r.utente || '', r.nota || ''])), grezzi: rows.map(r => t.colonne.map(c => numerica(c) ? Number(r.v[c.k]) : fmtCella(c, r.v[c.k])).concat([etichettaOrigine(r), fIso(r.data), r.utente || '', r.nota || ''])) }], note: [] };
}
function docRiepilogo() {
  return { titolo: 'Riepilogo tabelle di riferimento', sottotitolo: '', info: [], note: [], sezioni: [{ titolo: 'Tabelle', col: [{ l: 'Tabella' }, { l: 'Aggiornamento' }, { l: 'Fonte' }, { l: 'Frequenza' }, { l: 'Ultimo aggiornamento' }, { l: 'Stato' }],
    righe: Object.keys(S.tab).map(id => { const t = T(id), u = ultimoAgg(id); return [t.titolo, t.aggiornamento === 'automatico' ? 'Automatico' : 'Manuale', t.fonte, t.frequenza, u ? fIso(u.data) + ' (' + (u.utente || '') + ')' : '', statoTab(id).testo]; }) }] };
}
function docRegistro() { return { titolo: 'Registro modifiche', sottotitolo: '', info: [], note: [], sezioni: [{ titolo: 'Modifiche', col: [{ l: 'Data e ora' }, { l: 'Utente' }, { l: 'Modifica' }, { l: 'Nota' }], righe: S.registro.map(x => [fQuando(x.quando), x.utente, descrVoce(x), x.nota || '']) }] }; }

const LIB = {};
function carica(src) { return LIB[src] || (LIB[src] = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete LIB[src]; ko(new Error('Libreria non trovata: ' + src)); }; document.head.appendChild(s); })); }
const nomeFile = (d, ext) => d.titolo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '_' + iso(oggi()) + '.' + ext;
function scarica(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
const piede = () => `Generato il ${fQuando(adesso())} da ${S.utente || 'utente'} · Strumenti forensi`;

async function esportaPDF(d) {
  await carica('lib/jspdf.umd.min.js'); await carica('lib/jspdf.plugin.autotable.min.js');
  const larga = d.sezioni.some(s => s.col.length > 6);
  const pdf = new window.jspdf.jsPDF({ orientation: larga ? 'landscape' : 'portrait', unit: 'pt', format: 'a4' });
  const W = pdf.internal.pageSize.getWidth(), M = 40; let y = 50;
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.setTextColor(58, 59, 69); pdf.text(d.titolo, M, y); y += 16;
  if (d.sottotitolo) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(133, 135, 150); pdf.text(d.sottotitolo, M, y); y += 14; }
  if (d.info.length) { pdf.autoTable({ startY: y + 4, body: d.info, theme: 'plain', styles: { fontSize: 9, cellPadding: 2 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 170 } }, margin: { left: M, right: M } }); y = pdf.lastAutoTable.finalY + 8; }
  d.sezioni.forEach(s => {
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(78, 115, 223);
    if (y > pdf.internal.pageSize.getHeight() - 80) { pdf.addPage(); y = 50; }
    pdf.text(s.titolo, M, y + 12);
    const cs = {}; s.col.forEach((c, i) => { if (c.n) cs[i] = { halign: 'right' }; });
    pdf.autoTable({ startY: y + 18, head: [s.col.map(c => c.l)], body: s.righe, styles: { fontSize: 8.5, cellPadding: 4, textColor: [58, 59, 69] }, headStyles: { fillColor: [78, 115, 223], textColor: 255 }, alternateRowStyles: { fillColor: [248, 249, 252] }, columnStyles: cs, margin: { left: M, right: M } });
    y = pdf.lastAutoTable.finalY + 14;
  });
  if (d.note.length) { pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(90, 92, 105); d.note.forEach(n => { const l = pdf.splitTextToSize('• ' + n, W - 2 * M); if (y + l.length * 11 > pdf.internal.pageSize.getHeight() - 40) { pdf.addPage(); y = 50; } pdf.text(l, M, y); y += l.length * 11 + 2; }); }
  const np = pdf.getNumberOfPages(); for (let i = 1; i <= np; i++) { pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(133, 135, 150); pdf.text(piede(), M, pdf.internal.pageSize.getHeight() - 20); pdf.text(`Pagina ${i} di ${np}`, W - M, pdf.internal.pageSize.getHeight() - 20, { align: 'right' }); }
  scarica(pdf.output('blob'), nomeFile(d, 'pdf'));
}
async function esportaDOCX(d) {
  await carica('lib/docx.umd.js');
  const X = window.docx, blu = '4E73DF';
  const cella = (t, o) => new X.TableCell({ children: [new X.Paragraph({ alignment: o && o.n ? X.AlignmentType.RIGHT : X.AlignmentType.LEFT, children: [new X.TextRun({ text: String(t == null ? '' : t), bold: !!(o && o.b), color: o && o.h ? 'FFFFFF' : undefined, size: 18 })] })], shading: o && o.h ? { type: X.ShadingType.CLEAR, fill: blu, color: 'auto' } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 } });
  const tabella = (col, righe) => new X.Table({ width: { size: 100, type: X.WidthType.PERCENTAGE }, rows: [new X.TableRow({ tableHeader: true, children: col.map(c => cella(c.l, { b: 1, h: 1, n: c.n })) })].concat(righe.map(r => new X.TableRow({ children: r.map((x, i) => cella(x, { n: col[i] && col[i].n })) }))) });
  const ch = [new X.Paragraph({ heading: X.HeadingLevel.HEADING_1, children: [new X.TextRun({ text: d.titolo, color: '3A3B45' })] })];
  if (d.sottotitolo) ch.push(new X.Paragraph({ children: [new X.TextRun({ text: d.sottotitolo, color: '858796' })] }));
  d.info.forEach(([k, v]) => ch.push(new X.Paragraph({ children: [new X.TextRun({ text: k + ': ', bold: true }), new X.TextRun(String(v))] })));
  d.sezioni.forEach(s => { ch.push(new X.Paragraph({ heading: X.HeadingLevel.HEADING_2, spacing: { before: 240 }, children: [new X.TextRun({ text: s.titolo, color: blu })] })); ch.push(tabella(s.col, s.righe)); });
  if (d.note.length) { ch.push(new X.Paragraph({ heading: X.HeadingLevel.HEADING_2, spacing: { before: 240 }, children: [new X.TextRun({ text: 'Note', color: blu })] })); d.note.forEach(n => ch.push(new X.Paragraph({ bullet: { level: 0 }, children: [new X.TextRun(n)] }))); }
  ch.push(new X.Paragraph({ spacing: { before: 240 }, children: [new X.TextRun({ text: piede(), color: '858796', size: 16 })] }));
  const larga = d.sezioni.some(s => s.col.length > 6);
  const doc = new X.Document({ creator: 'Strumenti forensi', title: d.titolo, styles: { default: { document: { run: { font: 'Calibri', size: 21 } } } }, sections: [{ properties: larga ? { page: { size: { orientation: X.PageOrientation.LANDSCAPE } } } : {}, children: ch }] });
  scarica(await X.Packer.toBlob(doc), nomeFile(d, 'docx'));
}
async function esportaXLSX(d) {
  await carica('lib/xlsx.mini.min.js');
  const X = window.XLSX, wb = X.utils.book_new(), usati = new Set();
  const nomeFoglio = s => { let n = s.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31) || 'Foglio'; let i = 2; while (usati.has(n)) n = n.slice(0, 28) + ' ' + i++; usati.add(n); return n; };
  const testa = [[d.titolo], d.sottotitolo ? [d.sottotitolo] : [], ...d.info, [], [piede()]].filter(r => r.length || r === undefined);
  const info = X.utils.aoa_to_sheet(testa); info['!cols'] = [{ wch: 30 }, { wch: 60 }]; X.utils.book_append_sheet(wb, info, nomeFoglio('Informazioni'));
  d.sezioni.forEach(s => {
    const dati = (s.grezzi || s.righe).map(r => r.map(x => { if (typeof x === 'number') return x; const t = String(x == null ? '' : x); if (/^−?\s?€\s?[\d.]+,\d+$/.test(t) || /^-?[\d.]+(,\d+)?%?$/.test(t)) { const n = num(t.replace('−', '-').replace(/\s/g, '')); return isFinite(n) ? n : t; } return t; }));
    const ws = X.utils.aoa_to_sheet([s.col.map(c => c.l)].concat(dati)); ws['!cols'] = s.col.map((c, i) => ({ wch: Math.min(60, Math.max(10, c.l.length + 2, ...s.righe.slice(0, 200).map(r => String(r[i] == null ? '' : r[i]).length + 2))) }));
    X.utils.book_append_sheet(wb, ws, nomeFoglio(s.titolo));
  });
  if (d.note.length) X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet([['Note']].concat(d.note.map(n => [n]))), nomeFoglio('Note'));
  const out = X.write(wb, { bookType: 'xlsx', type: 'array' });
  scarica(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nomeFile(d, 'xlsx'));
}
document.querySelectorAll('[data-esporta]').forEach(b => b.addEventListener('click', async () => {
  let d = null;
  if (!$('ov').hidden) d = $('m-corpo')._esporta && $('m-corpo')._esporta();
  else if (S.vista && S.vista.tipo === 'tool') d = docTool();
  else if (S.esportaVista) d = S.esportaVista();
  if (!d) { toast('Niente da esportare: completa prima il calcolo', true); return; }
  const f = b.dataset.esporta; b.disabled = true;
  try { if (f === 'pdf') await esportaPDF(d); else if (f === 'docx') await esportaDOCX(d); else await esportaXLSX(d); toast('File ' + f.toUpperCase() + ' creato'); }
  catch (err) { toast('Esportazione non riuscita: ' + err.message, true); }
  finally { b.disabled = false; }
}));

/* ======================= avvio ======================= */
avvia().catch(err => { $('vista').innerHTML = `<div class="card"><div class="card-b"><p class="errore">Impossibile caricare le tabelle di riferimento.</p><p>${esc(err.message)}</p></div></div>`; });

/* per i test automatici */
window.__strumenti = { S, TOOLS, applica, statoTab, foi };
})();
