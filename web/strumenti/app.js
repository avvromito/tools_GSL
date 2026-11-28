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
      const note = [], cal = [['Data di partenza', fS(start), '']]; let end, sosp = 0; const step = v.dir === 'avanti' ? 1 : -1;
      if (v.unit === 'giorni') { let d = start, c = 0; while (c < n) { d = add(d, step); if (v.fer && inSosp(d)) { sosp++; continue; } c++; } end = d; }
      else {
        const mesi = v.unit === 'mesi' ? n : n * 12; const rng = sospensioni();
        const len = r => giorni(P('2001-' + r.dal), P('2001-' + r.al)) + 1;
        if (v.dir === 'avanti') {
          let s = start;
          if (v.fer && inSosp(s)) { const r = rng.find(r => { const md = iso(s).slice(5); return r.dal <= md && md <= r.al; }); s = P(s.getUTCFullYear() + '-' + r.al); note.push({ t: 'Il giorno di partenza cade nel periodo di sospensione: il termine decorre dal giorno successivo alla sua fine.' }); }
          end = addMonths(s, mesi);
          if (v.fer) { const fatti = new Set(); let ch = true; while (ch) { ch = false; for (let y = s.getUTCFullYear(); y <= end.getUTCFullYear(); y++) rng.forEach(r => { const k = y + r.dal; if (fatti.has(k)) return; const a1 = P(y + '-' + r.dal); if (a1 > s && a1 <= end) { fatti.add(k); end = add(end, len(r)); sosp += len(r); ch = true; } }); } }
        } else {
          end = addMonths(start, -mesi);
          if (v.fer) { const fatti = new Set(); let ch = true; while (ch) { ch = false; for (let y = end.getUTCFullYear(); y <= start.getUTCFullYear(); y++) rng.forEach(r => { const k = y + r.al; if (fatti.has(k)) return; const a2 = P(y + '-' + r.al); if (a2 < start && a2 >= end) { fatti.add(k); end = add(end, -len(r)); sosp += len(r); ch = true; } }); } }
        }
      }
      cal.push(['Scadenza calcolata', fS(end), '']);
      let fin = end, r; const spost = [];
      while ((r = nonUtile(fin, v.sat))) { spost.push(fS(fin) + ': ' + r); fin = add(fin, step); }
      if (sosp) note.push({ t: `Esclusi ${sosp} giorni di sospensione feriale.` });
      if (spost.length) { note.push({ t: `Scadenza ${v.dir === 'avanti' ? 'prorogata' : 'anticipata'} perché ${spost.join('; ')}.` }); cal.push([v.dir === 'avanti' ? 'Proroga al primo giorno utile' : 'Anticipo al giorno utile precedente', fS(fin), 'hl']); }
      else { note.push({ t: 'La scadenza cade in un giorno utile.', ok: 1 }); cal[cal.length - 1][2] = 'hl'; }
      const unitL = n === 1 ? { giorni: 'giorno', mesi: 'mese', anni: 'anno' }[v.unit] : v.unit;
      return { k: v.dir === 'avanti' ? 'Scadenza' : 'Ultimo giorno utile', v: cap(fL(fin)), sub: `${n} ${unitL} ${v.dir === 'avanti' ? 'dal' : 'prima del'} ${fS(start)}`,
        kv: [['Giorni di calendario', fmtI(Math.abs(giorni(start, fin)))], ['Giorni di sospensione esclusi', fmtI(sosp)], ['Sabato come festivo', v.sat ? 'Sì' : 'No']], note,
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
    } }
];
function scagCiv(v) { if (v.ind) return v.ind; const x = num(v.val); if (!(x > 0)) return null; return SCAG_CIV.find(s => x <= s[0])[1]; }
const TOOL = id => TOOLS.find(t => t.id === id);
const CATS = [['termini', 'Termini'], ['interessi', 'Interessi'], ['compensi', 'Compensi'], ['spese', 'Spese'], ['tabelle', 'Tabelle di riferimento']];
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
  if (c.tipo === 'data') return wrap(`<input type="date" id="${id}" value="${esc(v[c.id])}"${dis}>`);
  if (c.tipo === 'select') return wrap(`<select id="${id}"${dis}>${opzioni(c, v).map(([k, l]) => `<option value="${esc(k)}"${String(v[c.id]) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
  if (c.tipo === 'seg') return wrap(`<div class="seg" role="group" aria-labelledby="${id}-l" id="${id}">${opzioni(c, v).map(([k, l]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(v[c.id]) === String(k)}">${esc(l)}</button>`).join('')}</div>`);
  return wrap(`<input type="text" id="${id}" inputmode="${c.tipo === 'int' ? 'numeric' : 'decimal'}" value="${esc(v[c.id])}"${dis}>`);
}
function leggi(t, v) {
  t.campi.forEach(c => {
    const el = $('c-' + c.id);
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
  campi.addEventListener('click', e => { const b = e.target.closest('.seg button'); if (!b) return; b.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b ? 'true' : 'false')); ricalcola(b.parentElement.id.replace(/^c-/, '')); });
  $('apri-rif').onclick = () => apriRiferimenti(t, v);
  ricalcola(null);
}
const chev = () => `<button class="chev" type="button" aria-label="Chiudi o apri il pannello" data-chev>${svg('i-chev')}</button>`;
document.addEventListener('click', e => { const b = e.target.closest('[data-chev]'); if (b) b.closest('.card').classList.toggle('chiuso'); });

function calcolaTool(t, v) {
  const refs = t.tabelle.map(id => { const u = ultimoAgg(id), st = statoTab(id); return `${esc(T(id).titolo)}: agg. ${u ? fIso(u.data) : '—'}${st.warn ? ` <span class="badge bg-w">${esc(st.testo)}</span>` : ''}`; });
  $('refline').innerHTML = 'Riferimenti: ' + refs.join(' · ');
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
    else if (c.tipo === 'checks') x = opzioni(c, v).filter(o => x && x.has(o[0])).map(o => o[1]).join(', ');
    else if (c.tipo === 'select' || c.tipo === 'seg') { const o = opzioni(c, v).find(o => String(o[0]) === String(x)); x = o ? o[1] : x; }
    else if (c.tipo === 'data') x = fIso(x);
    return [lab(c, v), String(x == null ? '' : x)];
  }).filter(r => r[1] !== '' && r[0] !== 'Termini ricorrenti');
  const sez = [{ titolo: 'Risultato', col: [{ l: 'Voce' }, { l: 'Valore', n: 1 }], righe: [[R.k, R.v]].concat(R.sub ? [['', R.sub]] : []).concat(R.kv || []) }];
  if (R.dett) sez.push({ titolo: R.dett.titolo, col: R.dett.col, righe: R.dett.righe });
  sez.push({ titolo: 'Tabelle di riferimento usate', col: [{ l: 'Tabella' }, { l: 'Fonte' }, { l: 'Ultimo aggiornamento' }, { l: 'Stato' }], righe: t.tabelle.map(id => { const u2 = ultimoAgg(id); return [T(id).titolo, T(id).fonte, u2 ? fIso(u2.data) + ' (' + (u2.utente || '') + ')' : '', statoTab(id).testo]; }) });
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
