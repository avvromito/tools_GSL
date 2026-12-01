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
const num = s => { s = String(s == null ? '' : s).trim().replace(/\s|€|%/g, ''); if (s.includes(',')) s = s.replace(/\./g, '').replace(',', '.'); else if (/^-?\d{1,3}(\.\d{3})+$/.test(s)) s = s.replace(/\./g, ''); const v = parseFloat(s); return isFinite(v) ? v : NaN; };
const P = s => { if (!s || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return null; const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const iso = d => d.toISOString().slice(0, 10);
const add = (d, n) => new Date(d.getTime() + n * DAY);
const oggi = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const fS = d => d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fL = d => d.toLocaleDateString('it-IT', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
const fIso = s => { const d = P(s); return d ? fS(d) : (s || ''); };
/* date all'italiana: gg/mm/aaaa a video, aaaa-mm-gg all'interno */
const isoIt = s => { const d = P(s); return d ? fS(d) : ''; };
function itIso(t) {
  t = String(t || '').trim(); if (!t) return '';
  let m = t.match(/^(\d{1,2})[\/.\-\s](\d{1,2})[\/.\-\s](\d{2}|\d{4})$/) || t.match(/^(\d{2})(\d{2})(\d{4})$/); if (!m) return null;
  let y = +m[3]; if (m[3].length === 2) y += y < 70 ? 2000 : 1900;
  const d = new Date(Date.UTC(y, +m[2] - 1, +m[1])); if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return null; return iso(d);
}
const campoData = (attr, isoVal, extra) => `<span class="data-it"><input type="text" ${attr} inputmode="numeric" autocomplete="off" placeholder="gg/mm/aaaa" maxlength="10" value="${esc(isoIt(isoVal))}"${extra || ''}><button type="button" class="cal" data-cal aria-label="Apri il calendario">${svg('i-cal')}</button><input type="date" class="cal-nat" tabindex="-1" aria-hidden="true"></span>`;
const gmIt = s => /^\d{2}-\d{2}$/.test(s || '') ? s.slice(3) + '/' + s.slice(0, 2) : s === 'pasqua' ? 'Pasqua (mobile)' : s === 'pasquetta' ? 'Lunedì dell’Angelo (mobile)' : (s || '');
function itGm(t) { t = String(t || '').trim().toLowerCase(); if (t === 'pasqua' || t === 'pasquetta') return t; const m = t.match(/^(\d{1,2})[\/.\-](\d{1,2})$/); if (!m) return null; const d = new Date(Date.UTC(2024, +m[2] - 1, +m[1])); if (d.getUTCDate() !== +m[1] || d.getUTCMonth() !== +m[2] - 1) return null; return String(m[2]).padStart(2, '0') + '-' + String(m[1]).padStart(2, '0'); }
document.addEventListener('click', e => { const b = e.target.closest('[data-cal]'); if (!b) return; const w = b.closest('.data-it'), t = w.querySelector('input[type=text]'), n = w.querySelector('.cal-nat'); if (t.disabled) return; n.value = itIso(t.value) || ''; try { n.showPicker(); } catch (err) { n.focus(); n.click(); } });
document.addEventListener('change', e => {
  if (e.target.classList && e.target.classList.contains('cal-nat')) { const t = e.target.closest('.data-it').querySelector('input[type=text]'); if (e.target.value) { t.value = isoIt(e.target.value); t.classList.remove('err'); t.dispatchEvent(new Event('input', { bubbles: true })); t.dispatchEvent(new Event('change', { bubbles: true })); } return; }
  const w = e.target.closest && e.target.closest('.data-it'); if (w && e.target.type === 'text') { const x = itIso(e.target.value); if (x) e.target.value = isoIt(x); e.target.classList.toggle('err', x === null); }
}, true);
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
const S = { indiceCod: null, tab: null, modo: 'demo', utente: '', registro: [], cache: {}, valori: {}, vies: {}, lei: {}, capRis: {}, competenza: null, capDati: null, codici: null, storici: null, luoghiCF: null, cod: null, ultimo: null, vista: null, tabVista: null };
const API = (document.body.dataset.api || 'api').replace(/\/$/, '');
const CHIAVE_DEMO = 'strumenti-forensi-demo-v1';
/* «utente»: strumenti in sola lettura; «gestione»: solo tabelle di riferimento, modificabili dal gestore */
const MODO = document.body.dataset.modo === 'gestione' ? 'gestione' : 'utente';
const puoModificare = () => MODO === 'gestione' && S.gestore;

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
    S.tab = r.tabelle; S.utente = r.utente || ''; S.modo = 'server'; S.gestore = !!r.gestore; S.versione = r.versione;
    try { S.registro = (await api('GET', 'registro?limite=500')).voci || []; } catch (e) { S.registro = []; }
  } catch (e) {
    let r;
    try { r = await fetch(document.body.dataset.datiIniziali || 'dati-iniziali.json').then(x => { if (!x.ok) throw new Error('dati-iniziali.json non trovato'); return x.json(); }); }
    catch (err) { await carica('dati-iniziali.js'); r = window.DATI_INIZIALI; if (!r) throw err; } // pagina aperta dal disco (file://)
    S.iniziali = JSON.stringify(r.tabelle); S.modo = 'demo'; S.utente = MODO === 'gestione' ? 'gestore dimostrativo' : 'utente dimostrativo'; S.gestore = MODO === 'gestione';
    applicaDemo();
  }
  S.cache = {}; S.codici = null; caricamentoCodici = null; S.competenza = null; caricamentoCompetenza = null;
  statoDati();
  costruisciTabs();
  const h = location.hash.slice(1);
  vai(h || (MODO === 'gestione' ? 'riepilogo' : 'home'));
  avviaControlloVersione();
}
/* tabelle di default più le modifiche salvate nel browser (modalità dimostrativa) */
function applicaDemo() {
  S.tab = JSON.parse(S.iniziali);
  const d = caricaDemo();
  d.modifiche.forEach(m => { try { applica(S.tab[m.tab], m.req, m.utente, m.quando); } catch (err) { /* modifica non più applicabile */ } });
  S.registro = d.registro.slice().reverse();
}
/* aggiorna le pagine aperte quando il gestore modifica le tabelle */
function tabelleAggiornate() {
  S.cache = {}; S.codici = null; caricamentoCodici = null; S.competenza = null; caricamentoCompetenza = null; ridisegna();
  const aperta = !$('ov').hidden; if (!aperta) mostra(); else if (rifCtx) disegnaRif();
  toast('Tabelle di riferimento aggiornate dal gestore');
}
async function controllaVersione() {
  if (S.modo !== 'server') return;
  try {
    const r = await api('GET', 'versione'); if (r.versione === S.versione) return;
    const t = await api('GET', 'tabelle'); S.tab = t.tabelle; S.versione = t.versione;
    try { S.registro = (await api('GET', 'registro?limite=500')).voci || []; } catch (e) { /* registro non disponibile */ }
    tabelleAggiornate();
  } catch (e) { /* riprova al prossimo controllo */ }
}
function avviaControlloVersione() {
  setInterval(controllaVersione, 3 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) controllaVersione(); });
  window.addEventListener('storage', e => { if (S.modo === 'demo' && e.key === CHIAVE_DEMO) { applicaDemo(); tabelleAggiornate(); } });
}

function statoDati() {
  const g = MODO === 'gestione' ? (S.gestore ? '<span class="badge bg-p">Gestione tabelle</span>' : '<span class="badge bg-d">Sola lettura: accesso riservato al gestore</span>') : '';
  $('stato-dati').innerHTML = g + (S.modo === 'server'
    ? `<span class="badge bg-s">Dati del server</span><span>${esc(S.utente)}</span>`
    : `<span class="badge bg-w">Modalità dimostrativa</span><span>${MODO === 'gestione' ? 'le modifiche restano solo in questo browser' : 'tabelle di riferimento di default'}</span>`);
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
  S.cache = {}; S.codici = null; caricamentoCodici = null; S.competenza = null; caricamentoCompetenza = null;
}

async function aggiornaOra(tabId) {
  if (S.modo !== 'server') { toast('L’aggiornamento automatico funziona solo con il servizio installato sul server', true); return; }
  const r = await api('POST', 'aggiorna/' + encodeURIComponent(tabId));
  S.tab[tabId] = r.tabella; (r.voci || []).slice().reverse().forEach(v => S.registro.unshift(v)); S.cache = {}; S.codici = null; caricamentoCodici = null; S.competenza = null; caricamentoCompetenza = null;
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
const par = (g, k) => memo('par', () => { const m = {}; righe('parametri').forEach(r => m[r.v.gruppo + '|' + r.v.voce_id] = Number(r.v.valore)); return m; })[g + '|' + k];
/* valore della tabella «Parametri vari», o quello di legge se la riga manca */
const parV = (g, k, rif) => { const x = par(g, k); return isFinite(x) ? x : rif; };
const maggMor = pre13 => parV('moratori', pre13 ? 'magg_pre2013' : 'magg', pre13 ? 7 : 8);
const riduzGP = () => { const x = parV('gp', 'riduzione', 100 / 3); return Math.abs(x - 33.33) < 0.01 ? 1 / 3 : x / 100; };
const etichettaGP = () => { const r = riduzGP(); return Math.abs(r - 1 / 3) < 1e-9 ? '1/3' : nf(r * 100, 2).replace(/,00$/, '') + '%'; };

/* interessi semplici per periodi: tipo «legale», «moratorio» (BCE + maggiorazione) o «fisso» */
function periodiInteresse(C, a, b, tipo, fisso, magg) {
  const sr = tipo === 'legale' ? serie('tasso_legale', 'dal', 'tasso') : tipo === 'moratorio' ? serie('bce', 'dal', 'tasso') : [];
  const cuts = new Set([a.getTime(), b.getTime()]); for (let y = a.getUTCFullYear() + 1; y <= b.getUTCFullYear(); y++) cuts.add(Date.UTC(y, 0, 1));
  sr.forEach(r => { if (r.s > a && r.s < b) cuts.add(r.s.getTime()); });
  const pts = [...cuts].sort((x, y) => x - y).map(t => new Date(t)), out = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const s = pts[i], e = pts[i + 1], g = giorni(s, e), ref = tipo === 'fisso' ? null : rateAt(sr, s);
    if (tipo !== 'fisso' && !ref) throw new Error('La tabella dei tassi non copre il ' + fS(s));
    const r = tipo === 'fisso' ? fisso : tipo === 'moratorio' ? ref.r + (magg == null ? maggMor(false) : magg) : ref.r;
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
const SCAG_CU = [[1100, 'civ_1100'], [5200, 'civ_5200'], [26000, 'civ_26000'], [52000, 'civ_52000'], [260000, 'civ_260000'], [520000, 'civ_520000'], [Infinity, 'civ_oltre']];

function accessori(base, v, extra) {
  if (v.reg_on === false) {
    const rows = (extra || []).map(x => [x[0], fmtE(x[1]), x[2] || '']).concat([['Compenso', fmtE(base), 'hl']]);
    return { tot: base, netto: base, rit: 0, imp: base, iva: 0, es: 0, dett: { titolo: 'Prospetto', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rows.map(x => [x[0], x[1]]), cls: rows.map(x => x[2]) } };
  }
  const on = k => v[k + '_on'] !== false;
  const forf = v.reg === 'forf', useR = !forf && (v.ritp_on !== undefined ? v.ritp_on : v.rit);
  const sg = on('sg') ? (num(v.sg) || 0) / 100 : 0, cp = on('cpa') ? (num(v.cpa) || 0) / 100 : 0, iv = forf || !on('iva') ? 0 : (num(v.iva) || 0) / 100, rt = (num(v.ritp) || 0) / 100, es = on('es') ? (num(v.es) || 0) : 0;
  const S1 = base * sg, b2 = base + S1, cpa = b2 * cp, imp = b2 + cpa, iva = imp * iv;
  const bollo = forf && (imp + es) > aliq('soglia_bollo') ? aliq('bollo') : 0, tot = imp + iva + es + bollo, r = useR ? b2 * rt : 0;
  const rows = (extra || []).map(x => [x[0], fmtE(x[1]), x[2] || '']);
  rows.push(['Compenso', fmtE(base), 'tot']);
  if (on('sg')) rows.push([`Spese generali ${nf(sg * 100, 2).replace(/,00$/, '')}%`, fmtE(S1)]);
  if (on('cpa')) rows.push([`Cassa forense ${nf(cp * 100, 2).replace(/,00$/, '')}%`, fmtE(cpa)]);
  rows.push(['Imponibile', fmtE(imp), 'tot']);
  if (!forf && on('iva')) rows.push([`IVA ${nf(iv * 100, 2).replace(/,00$/, '')}%`, fmtE(iva)]);
  if (es) rows.push(['Spese esenti art. 15', fmtE(es)]);
  if (bollo) rows.push(['Imposta di bollo', fmtE(bollo)]);
  rows.push(['Totale', fmtE(tot), 'tot']);
  if (useR) rows.push([`Ritenuta d’acconto ${nf(rt * 100, 2).replace(/,00$/, '')}%`, fmtE(-r)]);
  rows.push(['Netto da incassare', fmtE(tot - r), 'hl']);
  return { tot, netto: tot - r, rit: r, imp, iva, es, dett: { titolo: 'Prospetto', col: [{ l: 'Voce' }, { l: 'Importo', n: 1 }], righe: rows.map(x => [x[0], x[1]]), cls: rows.map(x => x[2]) } };
}
const partiAum = (n, a, b) => { n = Math.max(1, Math.min(20, Math.round(n) || 1)); return Math.min(n - 1, 9) * a + Math.max(0, n - 10) * b; };
const campiParcella = [
  { id: 'reg', l: 'Regime fiscale', tipo: 'select', opz: OPZ_REG, val: 'ord' },
  { id: 'sg', l: 'Spese generali (%)', tipo: 'euro', val: () => nf(aliq('spese_generali'), 0) },
  { id: 'cpa', l: 'Cassa forense (%)', tipo: 'euro', val: () => nf(aliq('cpa'), 0) },
  { id: 'iva', l: 'IVA (%)', tipo: 'euro', val: () => nf(aliq('iva'), 0), disab: v => v.reg === 'forf' },
  { id: 'es', l: 'Spese esenti art. 15 (€)', tipo: 'euro', val: '0', hint: 'Contributo unificato, marche, notifiche' },
  { id: 'ritp', l: 'Ritenuta d’acconto (%)', tipo: 'euro', val: () => nf(aliq('ritenuta'), 0), disab: v => v.reg === 'forf' || !v.rit },
  { id: 'rit', l: 'Cliente sostituto d’imposta (ritenuta d’acconto)', tipo: 'check', val: false, disab: v => v.reg === 'forf' }
];
/* civile e penale: voci fiscali nel pannello sotto il Risultato, ciascuna includibile o no */
const campiFisco = [
  { id: 'reg', l: 'Regime fiscale', tipo: 'onsel', opz: OPZ_REG, on: true, val: 'ord', zona: 'fisco' },
  { id: 'sg', l: 'Spese generali', tipo: 'onval', unita: '%', on: true, val: () => nf(aliq('spese_generali'), 0), zona: 'fisco', disab: v => v.reg_on === false },
  { id: 'cpa', l: 'Cassa forense', tipo: 'onval', unita: '%', on: true, val: () => nf(aliq('cpa'), 0), zona: 'fisco', disab: v => v.reg_on === false },
  { id: 'iva', l: 'IVA', tipo: 'onval', unita: '%', on: true, val: () => nf(aliq('iva'), 0), zona: 'fisco', disab: v => v.reg_on === false || v.reg === 'forf' },
  { id: 'ritp', l: 'Ritenuta d’acconto', tipo: 'onval', unita: '%', on: false, val: () => nf(aliq('ritenuta'), 0), zona: 'fisco', disab: v => v.reg_on === false || v.reg === 'forf', hint: 'Se il cliente è sostituto d’imposta' },
  { id: 'es', l: 'Spese esenti art. 15', tipo: 'onval', unita: '€', on: false, val: '0', zona: 'fisco', disab: v => v.reg_on === false, hint: 'Contributo unificato, marche, notifiche' }
];
const campiPreventivo = [
  { id: 'prev', l: 'Dati del cliente per preventivo', tipo: 'check', val: false },
  { id: 'ptit', l: 'Titolo del documento', tipo: 'testo', val: 'Preventivo', mostra: v => v.prev },
  { id: 'pcli', l: 'Cliente', tipo: 'testo', val: '', mostra: v => v.prev },
  { id: 'pogg', l: 'Oggetto dell’incarico', tipo: 'testo', val: '', mostra: v => v.prev, larga: 1 },
  { id: 'pnote', l: 'Note per il cliente', tipo: 'testo', val: 'Il compenso è determinato secondo i parametri del D.M. 55/2014 e può variare in base all’effettiva complessità dell’incarico e alle attività svolte.', mostra: v => v.prev, larga: 1 }
];
const CAMPI_PREV = new Set(['prev', 'ptit', 'pcli', 'pogg', 'pnote']);
function conPreventivo(R, v) {
  if (R.errore || !v.prev) return R;
  R.k = (v.ptit || 'Preventivo') + (v.pcli ? ' per ' + v.pcli : '');
  if (v.pogg) R.sub = v.pogg + ' · ' + R.sub;
  if (v.pnote) R.note = [{ t: v.pnote, ok: 1 }].concat(R.note || []);
  R.doc = { titolo: v.ptit || 'Preventivo', info: [['Cliente', v.pcli], ['Oggetto dell’incarico', v.pogg], ['Data', fS(oggi())]].filter(x => x[1]) };
  return R;
}
const LIV = { min: 'minimo', med: 'medio', max: 'massimo', int: 'intermedio' };
/* valori intermedi: solo euro interi e percentuali intere */
const fattMin = () => 1 - parV('compensi', 'riduzione_max', 50) / 100, fattMax = () => 1 + parV('compensi', 'aumento_max', 50) / 100;
const limitiInt = med => [Math.ceil(med * fattMin()), Math.floor(med * fattMax())];
const fmtE0 = v => '€ ' + nf(Math.round(v), 0);
const pctFase = (med, val) => { const p = Math.round((val / med - 1) * 100); return p === 0 ? '±0%' : (p > 0 ? '+' : '−') + Math.abs(p) + '%'; };
const etichettaFase = (med, x) => x.mode === 'int' ? `intermedio, ${pctFase(med, valoreFase(med, x))} sul medio` : (LIV[x.mode] || 'medio');
function valoreFase(med, x) { if (!x) return med; if (x.mode === 'min') return med * fattMin(); if (x.mode === 'max') return med * fattMax(); if (x.mode === 'int') { const [lo, hi] = limitiInt(med), y = Math.round(num(x.val)); return isFinite(y) ? Math.min(hi, Math.max(lo, y)) : Math.round(med); } return med; }
const clampP = x => Math.max(-50, Math.min(50, isFinite(num(x)) ? num(x) : 0));

const CU_C1 = new Set(['cognizione', 'monitorio', 'opp_di', 'sfratto', 'finita', 'speciali', 'lavoro', 'previdenza', 'volontaria', 'fam_contenz', 'fam_congiunta', 'ind_gdp']);
function calcAcconti(C0, a, b, tipo, fx, lista) {
  const pag = (lista || []).map(p => ({ d: P(p.data), x: num(p.importo) })).filter(p => p.d && p.x > 0 && p.d > a && p.d <= b).sort((x, y) => x.d - y.d);
  let C = C0, I = 0, t0 = a, totI = 0; const rows = [];
  const tratto = (t1, p) => { const cap0 = C, seg = periodiInteresse(C, t0, t1, tipo, fx), it = seg.reduce((s, z) => s + z.it, 0); I += it; totI += it; let ai = 0, ac = 0; if (p) { ai = Math.min(p, I); I -= ai; ac = Math.min(p - ai, C); C -= ac; } rows.push([`${fS(t0)} – ${fS(add(t1, -1))}`, fmtI(giorni(t0, t1)), fmtE(cap0), fmtE(it), p ? fmtE(p) : '', p ? fmtE(ai) : '', p ? fmtE(ac) : '', fmtE(C), fmtE(I)]); t0 = t1; };
  try { pag.forEach(p => tratto(p.d, p.x)); if (t0 < b) tratto(b, 0); } catch (e) { return { errore: e.message }; }
  const versati = pag.reduce((s, p) => s + p.x, 0), resto = C + I;
  return { k: 'Residuo dovuto al ' + fS(b), v: fmtE(Math.max(0, resto)), sub: `Capitale ${fmtE(C)} + interessi ${fmtE(I)}`, kv: [['Capitale iniziale', fmtE(C0)], ['Interessi maturati', fmtE(totI)], ['Acconti versati', fmtE(versati)], ['Capitale residuo', fmtE(C)], ['Interessi residui', fmtE(I)]],
    note: [{ t: 'Ogni acconto copre prima gli interessi maturati e poi il capitale (art. 1194 c.c.). Interessi semplici, giorni su base 365.', ok: 1 }].concat(resto <= 0.004 ? [{ t: 'Il debito risulta estinto.' }] : []),
    dett: { titolo: 'Svolgimento con acconti', col: [{ l: 'Periodo' }, { l: 'Giorni', n: 1 }, { l: 'Capitale', n: 1 }, { l: 'Interessi', n: 1 }, { l: 'Acconto', n: 1 }, { l: 'A interessi', n: 1 }, { l: 'A capitale', n: 1 }, { l: 'Capitale residuo', n: 1 }, { l: 'Interessi residui', n: 1 }], righe: rows, cls: [] } };
}
const TOOLS = [
  /* ---------- TERMINI ---------- */
  { id: 'termini', cat: 'termini', titolo: 'Termini processuali', norma: 'art. 155 c.p.c. · L. 742/1969', tabelle: ['festivita', 'sospensione_feriale'],
    campi: [
      { id: 'start', l: v => v.dir === 'ritroso' ? 'Data di riferimento (udienza)' : 'Data di decorrenza', tipo: 'data', val: '2026-07-14' },
      { id: 'n', l: 'Durata', tipo: 'int', val: '30' },
      { id: 'unit', l: 'Unità', tipo: 'select', opz: [['giorni', 'Giorni'], ['mesi', 'Mesi'], ['anni', 'Anni']], val: 'giorni' },
      { id: 'dir', l: 'Direzione', tipo: 'seg', opz: [['avanti', 'In avanti'], ['ritroso', 'A ritroso']], val: 'avanti' },
      { id: 'fer', l: 'Sospensione feriale', tipo: 'check', val: true },
      { id: 'sat', l: 'Sabato equiparato al festivo (art. 155 c. 5 c.p.c.)', tipo: 'check', val: true }],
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
    campi: [{ id: 'a', l: 'Dal', tipo: 'data', val: '2026-03-02' }, { id: 'b', l: 'Al', tipo: 'data', val: '2026-11-30' },
      { id: 'liberi', l: 'Giorni liberi (esclusi sia il primo sia l’ultimo giorno)', tipo: 'check', val: false }],
    calcola(v) {
      let a = P(v.a), b = P(v.b); if (!a || !b) return { errore: 'Inserisci entrambe le date.' };
      let inv = false; if (b < a) { [a, b] = [b, a]; inv = true; }
      const ultimo = v.liberi ? add(b, -1) : b;
      let tot = 0, lav = 0, fest = 0, sab = 0, dom = 0, noS = 0; const hs = [];
      for (let d = add(a, 1); d <= ultimo; d = add(d, 1)) { tot++; const w = d.getUTCDay(), h = festivo(d); if (!inSosp(d)) noS++; if (h) { fest++; if (w !== 0 && w !== 6) hs.push(fS(d) + ' ' + h); } if (w === 0) dom++; else if (w === 6) sab++; else if (!h) lav++; }
      let y = b.getUTCFullYear() - a.getUTCFullYear(), m = b.getUTCMonth() - a.getUTCMonth(), dd = b.getUTCDate() - a.getUTCDate();
      if (dd < 0) { m--; dd += new Date(Date.UTC(b.getUTCFullYear(), b.getUTCMonth(), 0)).getUTCDate(); } if (m < 0) { y--; m += 12; }
      const parts = []; if (y) parts.push(y + (y === 1 ? ' anno' : ' anni')); if (m) parts.push(m + (m === 1 ? ' mese' : ' mesi')); parts.push(dd + (dd === 1 ? ' giorno' : ' giorni'));
      const note = [{ t: v.liberi ? 'Giorni liberi: esclusi sia il primo sia l’ultimo giorno.' : 'Il primo giorno è escluso, l’ultimo è incluso.', ok: 1 }]; if (inv) note.push({ t: 'Le date erano invertite e sono state scambiate.' });
      if (hs.length) note.push({ t: 'Festività in giorni feriali: ' + hs.slice(0, 15).join(' · ') + (hs.length > 15 ? ' …' : '') });
      const rr = [[v.liberi ? 'Giorni liberi' : 'Giorni di calendario', fmtI(tot)], ['Lavorativi (lunedì–venerdì, esclusi festivi)', fmtI(lav)], ['Sabati', fmtI(sab)], ['Domeniche', fmtI(dom)], ['Festività nazionali', fmtI(fest)], ['Esclusa la sospensione feriale', fmtI(noS)]];
      return { k: v.liberi ? 'Giorni liberi' : 'Giorni di calendario', v: fmtI(tot), sub: 'Distanza tra le date: ' + parts.join(', '), kv: rr.slice(1, 3).concat([rr[5]]), note,
        dett: { titolo: 'Conteggio', col: [{ l: 'Voce' }, { l: 'Giorni', n: 1 }], righe: rr, cls: rr.map((x, i) => i === 0 ? 'hl' : '') } };
    } },
  /* ---------- INTERESSI ---------- */
  { id: 'interessi', cat: 'interessi', titolo: 'Interessi legali', norma: 'art. 1284 c.c.', tabelle: ['tasso_legale'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '12.500,00' }, { id: 'modo', l: 'Tasso', tipo: 'select', opz: [['legale', 'Legale (tabella storica)'], ['fisso', 'Tasso fisso personalizzato']], val: 'legale' },
      { id: 'a', l: 'Dal', tipo: 'data', val: '2022-05-10' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) },
      { id: 'fisso', l: 'Tasso annuo (%)', tipo: 'euro', val: '8', mostra: v => v.modo === 'fisso' },
      { id: 'acc', l: 'Con acconti versati (imputati prima agli interessi, art. 1194 c.c.)', tipo: 'check', val: false },
      { id: 'pag', l: 'Acconti versati', tipo: 'lista', larga: 1, mostra: v => v.acc, col: [{ k: 'data', l: 'Data', tipo: 'data' }, { k: 'importo', l: 'Importo (€)', tipo: 'euro' }], val: () => [{ data: '2024-03-01', importo: '3.000,00' }] }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), b = P(v.b), fx = v.modo === 'fisso', fr = num(v.fisso), sr = serie('tasso_legale', 'dal', 'tasso');
      if (!(C > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva a quella iniziale.' };
      if (fx && !(fr >= 0)) return { errore: 'Inserisci un tasso valido.' };
      if (!fx && (!sr.length || a < sr[0].s)) return { errore: 'La tabella dei tassi legali non copre la data iniziale.' };
      if (v.acc) return calcAcconti(C, a, b, fx ? 'fisso' : 'legale', fr, v.pag);
      const seg = periodiInteresse(C, a, b, fx ? 'fisso' : 'legale', fr); let tot = 0;
      const rows = seg.map(z => { tot += z.it; return [`${fS(z.s)} – ${fS(add(z.e, -1))}`, fmtI(z.g), fmtP(z.r), z.o, fmtE(z.it)]; });
      const gg = giorni(a, b); rows.push(['Totale', fmtI(gg), '', '', fmtE(tot)]);
      return { k: 'Interessi legali maturati', v: fmtE(tot), sub: `Capitale ${fmtE(C)} · ${fmtI(gg)} giorni`, kv: [['Capitale', fmtE(C)], ['Giorni', fmtI(gg)], ['Totale dovuto', fmtE(C + tot)]],
        note: [{ t: 'Interesse semplice, giorni su base 365.', ok: 1 }],
        dett: { titolo: 'Dettaglio del calcolo', col: [{ l: 'Periodo' }, { l: 'Giorni', n: 1 }, { l: 'Tasso', n: 1 }, { l: 'Origine del tasso' }, { l: 'Interessi', n: 1 }], righe: rows, cls: rows.map((x, i) => i === rows.length - 1 ? 'tot' : '') } };
    } },
  { id: 'moratori', cat: 'interessi', titolo: 'Interessi moratori', norma: 'D.Lgs. 231/2002', tabelle: ['bce'],
    campi: [{ id: 'cap', l: 'Capitale (€)', tipo: 'euro', val: '18.300,00', larga: 1 }, { id: 'a', l: 'Dalla scadenza del', tipo: 'data', val: '2024-03-31' }, { id: 'b', l: 'Al', tipo: 'data', val: () => iso(oggi()) },
      { id: 'pre13', l: () => `Contratto concluso prima del 1° gennaio 2013 (maggiorazione di ${nf(maggMor(true), 2).replace(/,00$/, '')} punti)`, tipo: 'check', val: false },
      { id: 'f40', l: () => `Aggiungi ${fmtE(parV('moratori', 'forfait', 40)).replace(/,00$/, '')} di risarcimento forfettario (art. 6)`, tipo: 'check', val: true }],
    calcola(v) {
      const C = num(v.cap), a = P(v.a), b = P(v.b), sr = serie('bce', 'dal', 'tasso'), mg = maggMor(!!v.pre13);
      if (!(C > 0) || !a || !b || b <= a) return { errore: 'Inserisci un capitale positivo e una data finale successiva alla scadenza.' };
      if (!sr.length || a < sr[0].s) return { errore: 'Il D.Lgs. 231/2002 si applica ai ritardi dall’8 agosto 2002.' };
      const seg = periodiInteresse(C, a, b, 'moratorio', 0, mg); let tot = 0;
      const rows = seg.map(z => { tot += z.it; return [`${fS(z.s)} – ${fS(add(z.e, -1))}`, fmtI(z.g), fmtP(z.r - mg), fmtP(z.r), z.o, fmtE(z.it)]; });
      const f40 = v.f40 ? parV('moratori', 'forfait', 40) : 0, gg = giorni(a, b), ult = sr[sr.length - 1];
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
      { id: 'fasi', l: 'Fasi svolte', tipo: 'fasiLiv', opz: v => { const sc = scagCiv(v); return ((civMap()[v.comp + '|' + sc] || []).map(x => [String(x[0]), colOpz('parametri_civili', 'fase')[x[0]] || ('Fase ' + x[0]), x[1]])); } },
      { id: 'parti', l: 'Parti assistite', tipo: 'int', val: '1', hint: () => `+${nf(parV('compensi', 'civ_parti', 30), 0)}% per soggetto oltre il primo fino a 10, poi +${nf(parV('compensi', 'civ_parti_oltre', 10), 0)}% fino a 20 (art. 4 c. 2)` },
      { id: 'contro', l: 'Controparti', tipo: 'int', val: '1', hint: 'Stessa maggiorazione quando si assiste una parte contro più soggetti' },
      { id: 'conc', l: () => `Conciliazione: +${nf(parV('compensi', 'conciliazione', 25), 0)}% sulla fase decisionale (art. 4 c. 6)`, tipo: 'check', val: false }].concat(campiPreventivo, campiFisco),
    filtroRif: v => ({ parametri_civili: v.comp }),
    calcola(v) {
      const sc = scagCiv(v); if (!sc) return { errore: 'Inserisci il valore della causa o scegli un valore indeterminabile.' };
      const ph = civMap()[v.comp + '|' + sc] || [], FA = colOpz('parametri_civili', 'fase'), lines = []; let base = 0;
      ph.forEach(([c, med]) => { const x = (v.fasi || {})[String(c)]; if (!x || !x.on) return; let y = valoreFase(med, x); const dec = c === 40 || c === 80; if (v.conc && dec) y *= 1 + parV('compensi', 'conciliazione', 25) / 100; lines.push([`${FA[c] || 'Fase ' + c} (${etichettaFase(med, x)}${v.conc && dec ? ', +25% conciliazione' : ''})`, y]); base += y; });
      if (!lines.length) return { errore: 'Seleziona almeno una fase.' };
      const pp1 = parV('compensi', 'civ_parti', 30) / 100, pp2 = parV('compensi', 'civ_parti_oltre', 10) / 100, pa = partiAum(num(v.parti), pp1, pp2), pc = partiAum(num(v.contro), pp1, pp2), b0 = base;
      if (pa > 0) lines.push([`Aumento per più parti assistite (+${Math.round(pa * 100)}%)`, b0 * pa]);
      if (pc > 0) lines.push([`Aumento per più controparti (+${Math.round(pc * 100)}%)`, b0 * pc]);
      base = b0 * (1 + pa + pc);
      const acc = accessori(base, v, lines), SC = colOpz('parametri_civili', 'scaglione');
      return conPreventivo({ k: 'Totale', v: fmtE(acc.tot), sub: `${v.ind ? '' : 'Scaglione '}${SC[sc] || sc}`, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]].concat(acc.rit ? [['Ritenuta versata dal cliente', fmtE(acc.rit)]] : []), note: [], dett: acc.dett }, v);
    } },
  { id: 'stragiudiziale', cat: 'compensi', titolo: 'Compenso stragiudiziale', norma: 'D.M. 55/2014 tab. 25', tabelle: ['parametri_stragiudiziali', 'aliquote'],
    campi: [{ id: 'val', l: 'Valore dell’affare (€)', tipo: 'euro', val: '40.000,00' },
      { id: 'fasi', l: 'Compenso', tipo: 'fasiLiv', opz: v => { const x = num(v.val), s = x > 0 ? strList().find(r => x <= r.a) : null; return s ? [['comp', `Attività stragiudiziale (valore fino a ${fmtE(s.a)})`, s.m]] : []; } }].concat(campiPreventivo, campiFisco),
    calcola(v) {
      const x = num(v.val), L = strList(); if (!(x > 0)) return { errore: 'Inserisci il valore dell’affare.' };
      const s = L.find(r => x <= r.a); if (!s) return { errore: `Oltre ${fmtE(L[L.length - 1].a)} il compenso segue criteri percentuali non coperti da questo strumento.` };
      const f = (v.fasi || {}).comp || { on: true, mode: 'med', val: s.m }; if (!f.on) return { errore: 'Seleziona il compenso.' };
      const base = valoreFase(s.m, f), acc = accessori(base, v, [[`Attività stragiudiziale (${etichettaFase(s.m, f)})`, base]]); const i = L.indexOf(s);
      return conPreventivo({ k: 'Totale', v: fmtE(acc.tot), sub: `Valore fino a ${fmtE(s.a)} · ${etichettaFase(s.m, f)}`, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]].concat(acc.rit ? [['Ritenuta versata dal cliente', fmtE(acc.rit)]] : []), note: [{ t: `Scaglione ${i + 1} di ${L.length}: minimo ${fmtE(s.m * .5)}, medio ${fmtE(s.m)}, massimo ${fmtE(s.m * 1.5)}.`, ok: 1 }], dett: acc.dett }, v);
    } },
  { id: 'penale', cat: 'compensi', titolo: 'Compenso penale', norma: 'D.M. 55/2014 tab. 15', tabelle: ['parametri_penali', 'aliquote'],
    campi: [
      { id: 'proc', l: 'Procedimento', tipo: 'select', larga: 1, opz: () => [...penMap().keys()].map(k => [k, k]), val: 'Tribunale monocratico' },
      { id: 'fasi', l: 'Fasi svolte', tipo: 'fasiLiv', opz: v => { const m = penMap().get(v.proc) || {}, F = colOpz('parametri_penali', 'fase'); return Object.keys(F).filter(k => m[k]).map(k => [k, F[k], m[k][0]]); } },
      { id: 'parti', l: 'Assistiti', tipo: 'int', val: '1', hint: () => `+${nf(parV('compensi', 'pen_parti', 20), 0)}% per assistito oltre il primo fino a 10, poi +${nf(parV('compensi', 'pen_parti_oltre', 5), 0)}% (art. 12 c. 2)` },
      { id: 'gp', l: () => `Gratuito patrocinio: riduzione di ${etichettaGP()} (art. 106-bis D.P.R. 115/2002)`, tipo: 'check', val: false }].concat(campiPreventivo, campiFisco),
    filtroRif: v => ({ parametri_penali: v.proc }),
    calcola(v) {
      const m = penMap().get(v.proc) || {}, F = colOpz('parametri_penali', 'fase'), lines = []; let base = 0;
      Object.keys(F).forEach(f => { const x = (v.fasi || {})[f]; if (!m[f] || !x || !x.on) return; const y = valoreFase(m[f][0], x); lines.push([`${F[f]} (${etichettaFase(m[f][0], x)})`, y]); base += y; });
      if (!lines.length) return { errore: 'Seleziona almeno una fase.' };
      const pa = partiAum(num(v.parti), parV('compensi', 'pen_parti', 20) / 100, parV('compensi', 'pen_parti_oltre', 5) / 100); if (pa > 0) { lines.push([`Aumento per più assistiti (+${Math.round(pa * 100)}%)`, base * pa]); base *= 1 + pa; }
      if (v.gp) { const rg = riduzGP(); lines.push([`Riduzione gratuito patrocinio (−${etichettaGP()})`, -base * rg]); base -= base * rg; }
      const acc = accessori(base, v, lines);
      return conPreventivo({ k: 'Totale', v: fmtE(acc.tot), sub: v.proc, kv: [['Compenso', fmtE(base)], ['Netto da incassare', fmtE(acc.netto)]], note: [], dett: acc.dett }, v);
    } },
  /* ---------- SPESE ---------- */
  { id: 'fattura', cat: 'compensi', titolo: 'Proforma di fattura', norma: 'Spese generali · CPA · IVA · ritenuta', tabelle: ['aliquote'],
    campi: [{ id: 'int', l: 'Intestatario', tipo: 'testo', val: '' }, { id: 'dir', l: 'Calcolo', tipo: 'seg', opz: [['diretto', 'Dal compenso'], ['inverso', 'Dal netto']], val: 'diretto' },
      { id: 'descr', l: 'Descrizione della prestazione', tipo: 'testo', val: 'Attività professionale', larga: 1 },
      { id: 'amt', l: v => v.dir === 'inverso' ? 'Netto da incassare (€)' : 'Compenso (€)', tipo: 'euro', val: '2.000,00' }].concat(campiParcella.map(c => c.id === 'rit' ? Object.assign({}, c, { val: true }) : c)),
    calcola(v) {
      const forf = v.reg === 'forf', useR = !forf && v.rit, amt = num(v.amt), sg = (num(v.sg) || 0) / 100, CP = (num(v.cpa) || 0) / 100, IV = forf ? 0 : (num(v.iva) || 0) / 100, RT = (num(v.ritp) || 0) / 100, es = num(v.es) || 0;
      if (!(amt > 0)) return { errore: 'Inserisci l’importo.' };
      let c = amt;
      if (v.dir === 'inverso') { const f = (1 + sg) * (1 + CP) * (1 + IV) - (useR ? (1 + sg) * RT : 0); c = (amt - es) / f; const a0 = accessori(c, v); if (a0.netto > amt + 0.005) c = (amt - es - aliq('bollo')) / f; if (c <= 0) return { errore: 'Il netto deve superare le spese esenti.' }; }
      const acc = accessori(c, v);
      return { k: v.dir === 'diretto' ? 'Totale del documento' : 'Compenso da indicare', v: fmtE(v.dir === 'diretto' ? acc.tot : c), sub: `Netto da incassare ${fmtE(acc.netto)}`, kv: [['Compenso', fmtE(c)], ['Imponibile', fmtE(acc.imp)], ['Totale', fmtE(acc.tot)]].concat(useR ? [['Ritenuta versata dal cliente', fmtE(acc.rit)]] : []),
        note: [{ t: 'Proforma: non ha valore fiscale. La fattura si emette al momento del pagamento.', ok: 1 }].concat(forf ? [{ t: 'Regime forfettario: operazione senza IVA e senza ritenuta.' }] : []),
        dett: Object.assign(acc.dett, { titolo: 'Proforma' }), doc: { titolo: 'Proforma di fattura', info: [['Intestatario', v.int], ['Prestazione', v.descr], ['Data', fS(oggi())]].filter(x => x[1]) } };
    } },
  { id: 'contributo', cat: 'compensi', titolo: 'Contributo unificato', norma: 'artt. 9, 13 e 30 D.P.R. 115/2002', tabelle: ['contributo_unificato'],
    campi: [
      { id: 'giur', l: 'Giurisdizione', tipo: 'seg', opz: [['civ', 'Civile'], ['amm', 'Amministrativa'], ['trib', 'Tributaria']], val: 'civ', larga: 1 },
      { id: 'proc', l: 'Procedimento', tipo: 'select', larga: 1, mostra: v => v.giur === 'civ', val: 'cognizione', opz: [
        ['cognizione', 'Cognizione ordinaria o semplificata (per valore)'], ['monitorio', 'Ricorso per decreto ingiuntivo (metà)'], ['opp_di', 'Opposizione a decreto ingiuntivo (metà)'],
        ['sfratto', 'Convalida di sfratto per morosità (metà; valore = canoni non pagati)'], ['finita', 'Convalida per finita locazione (metà; valore = canone annuo)'],
        ['speciali', 'Altri procedimenti speciali, libro IV titolo I c.p.c. (metà: cautelari, possessori…)'], ['lavoro', 'Lavoro e pubblico impiego (metà, se dovuto)'], ['previdenza', 'Previdenza e assistenza obbligatorie (se dovuto)'],
        ['volontaria', 'Volontaria giurisdizione'], ['fam_contenz', 'Persone e famiglia: procedimenti contenziosi (art. 473-bis.47)'], ['fam_congiunta', 'Persone e famiglia: domanda congiunta (art. 473-bis.51)'],
        ['ind_gdp', 'Valore indeterminabile di competenza esclusiva del giudice di pace'], ['esec_imm', 'Esecuzione immobiliare'], ['esec_mob', 'Esecuzione mobiliare (per valore)'], ['esec_altri', 'Altre esecuzioni (presso terzi, obblighi di fare…)'],
        ['opp_atti', 'Opposizione agli atti esecutivi'], ['liquidazione', 'Fallimento o liquidazione giudiziale'], ['ricerca_beni', 'Istanza di ricerca dei beni (art. 492-bis)'], ['cittadinanza', 'Accertamento della cittadinanza italiana'], ['esente', 'Procedimento esente (art. 10)']] },
      { id: 'amm', l: 'Ricorso', tipo: 'select', larga: 1, mostra: v => v.giur === 'amm', val: 'altri', opz: [['altri', 'Ricorso ordinario o straordinario al Presidente della Repubblica'], ['a300', 'Accesso, silenzio, cittadinanza e soggiorno, ottemperanza'], ['impiego', 'Pubblico impiego (metà, per valore)'], ['abbreviato', 'Rito abbreviato (libro IV, titolo V c.p.a.)'], ['appalti', 'Contratti pubblici (art. 119 c. 1 lett. a e b c.p.a.)']] },
      { id: 'val', l: v => v.giur === 'civ' && v.proc === 'sfratto' ? 'Canoni non pagati alla notifica (€)' : v.giur === 'civ' && v.proc === 'finita' ? 'Canone annuo (€)' : v.giur === 'amm' && v.amm === 'appalti' ? 'Importo a base d’asta (€)' : 'Valore della causa (€)', tipo: 'euro', val: '35.000,00',
        mostra: v => v.giur === 'trib' || (v.giur === 'amm' && (v.amm === 'impiego' || v.amm === 'appalti')) || (v.giur === 'civ' && ['cognizione', 'monitorio', 'opp_di', 'sfratto', 'finita', 'speciali', 'lavoro', 'esec_mob'].includes(v.proc)), disab: v => v.ind },
      { id: 'grado', l: 'Grado', tipo: 'select', val: '1', opz: v => v.giur === 'amm' ? [['1', 'Primo grado'], ['1.5', 'Appello (+50%)']] : v.giur === 'trib' ? [['1', 'Primo grado'], ['app', 'Appello'], ['2', 'Cassazione']] : [['1', 'Primo grado'], ['1.5', 'Impugnazione (+50%)'], ['2', 'Cassazione (doppio)']],
        mostra: v => v.giur !== 'civ' || CU_C1.has(v.proc) },
      { id: 'nric', l: 'Ricorrenti', tipo: 'int', val: '1', mostra: v => v.giur === 'civ' && v.proc === 'cittadinanza' },
      { id: 'ind', l: 'Valore indeterminabile o non dichiarato', tipo: 'check', val: false, mostra: v => v.giur === 'trib' || (v.giur === 'amm' && v.amm === 'appalti') || (v.giur === 'civ' && ['cognizione', 'opp_di', 'monitorio', 'speciali', 'lavoro'].includes(v.proc)) },
      { id: 'reddito', l: 'Reddito della parte oltre il triplo della soglia del patrocinio (art. 9 c. 1-bis)', tipo: 'check', val: true, mostra: v => v.giur === 'civ' && (v.proc === 'lavoro' || v.proc === 'previdenza') },
      { id: 'impresa', l: 'Sezione specializzata in materia di impresa (doppio, art. 13 c. 1-ter)', tipo: 'check', val: false, mostra: v => v.giur === 'civ' && CU_C1.has(v.proc) },
      { id: 'pec', l: 'Mancata indicazione di PEC del difensore o codice fiscale della parte (+50%)', tipo: 'check', val: false },
      { id: 'resp', l: 'Impugnazione respinta, inammissibile o improcedibile: ulteriore importo (c. 1-quater)', tipo: 'check', val: false, mostra: v => v.giur === 'civ' && CU_C1.has(v.proc) && v.grado !== '1' },
      { id: 'ant', l: 'Anticipazione forfettaria di € 27 (art. 30)', tipo: 'check', val: true, mostra: v => v.giur === 'civ' || (v.giur === 'trib' && v.grado === '2') }],
    calcola(v) {
      const x = num(v.val), passi = [], note = []; let imp = 0, ant = v.ant ? cu('anticipazione') : 0, reg = 0;
      const scaglioneC1 = () => { if (v.ind) return ['civ_ind', 'Valore indeterminabile']; if (!(x > 0)) return null; const s = SCAG_CU.find(q => x <= q[0]); return [s[1], (righe('contributo_unificato').find(r => r.id === s[1]) || { v: { voce: '' } }).v.voce]; };
      const passo = (d, val) => passi.push([d, fmtE(val)]);
      if (v.giur === 'civ') {
        const p = v.proc; let base, lbl, meta = false, c1 = CU_C1.has(p);
        if (p === 'esente') return { k: 'Contributo unificato', v: fmtE(0), sub: 'Procedimento esente (art. 10 D.P.R. 115/2002)', kv: [], note: [{ t: 'L’esenzione va dichiarata nelle conclusioni dell’atto introduttivo (art. 10 c. 6). Sono esenti, tra gli altri, i processi sugli assegni di mantenimento della prole e la rettificazione di stato civile.', ok: 1 }] };
        if (['cognizione', 'monitorio', 'opp_di', 'sfratto', 'finita', 'speciali', 'lavoro'].includes(p)) { const s = scaglioneC1(); if (!s) return { errore: 'Inserisci il valore.' }; base = cu(s[0]); lbl = s[1]; meta = p !== 'cognizione'; }
        else if (p === 'previdenza') { base = cu('civ_previdenza'); lbl = 'Importo fisso (lett. a)'; }
        else if (p === 'volontaria') { base = cu('civ_volontaria'); lbl = 'Importo fisso (lett. b)'; }
        else if (p === 'fam_contenz') { base = cu('civ_famiglia_contenz'); lbl = 'Importo fisso (lett. b)'; }
        else if (p === 'fam_congiunta') { base = cu('civ_famiglia_congiunta'); lbl = 'Importo fisso (lett. a)'; }
        else if (p === 'ind_gdp') { base = cu('civ_ind_gdp'); lbl = 'Importo fisso (lett. c)'; }
        else if (p === 'esec_imm') { base = cu('esec_imm'); lbl = 'Importo fisso (c. 2)'; }
        else if (p === 'esec_mob') { if (!(x > 0)) return { errore: 'Inserisci il valore.' }; base = x < 2500 ? cu('esec_mob_2500') : cu('esec_altri'); lbl = x < 2500 ? 'Valore inferiore a € 2.500' : 'Valore da € 2.500'; }
        else if (p === 'esec_altri') { base = cu('esec_altri'); lbl = 'Importo fisso (c. 2)'; }
        else if (p === 'opp_atti') { base = cu('opp_atti'); lbl = 'Importo fisso (c. 2)'; }
        else if (p === 'liquidazione') { base = cu('liquidazione'); lbl = 'Importo fisso (c. 5)'; }
        else if (p === 'ricerca_beni') { base = cu('ricerca_beni'); lbl = 'Importo fisso (c. 1-quinquies)'; ant = 0; }
        else if (p === 'cittadinanza') { const n = Math.max(1, Math.round(num(v.nric)) || 1); base = cu('cittadinanza') * n; lbl = `€ ${nf(cu('cittadinanza'), 0)} per ${n} ricorrent${n === 1 ? 'e' : 'i'} (c. 1-sexies)`; }
        const g = v.grado === '2' ? 2 : v.grado === '1.5' ? 1.5 : 1;
        if ((p === 'lavoro' || p === 'previdenza') && !v.reddito) return { k: 'Contributo unificato', v: fmtE(0), sub: 'Esente: reddito non superiore a ' + fmtE(cu('soglia_lavoro')), kv: [], note: [{ t: 'Nelle controversie di lavoro, pubblico impiego e previdenza il contributo è dovuto solo se il reddito imponibile della parte supera il triplo della soglia dell’art. 76 (art. 9 c. 1-bis).', ok: 1 }] };
        if (p === 'lavoro' || p === 'previdenza') ant = 0;
        imp = base; passo(lbl, base);
        if (meta && !(p === 'lavoro' && g === 2)) { imp /= 2; passo('Riduzione alla metà (art. 13 c. 3)', imp); }
        if (p === 'lavoro' && g === 2) note.push({ t: 'In cassazione le controversie di lavoro pagano l’importo pieno (art. 9 c. 1-bis).' });
        if (c1 && v.impresa) { imp *= 2; passo('Sezione specializzata impresa: raddoppio (c. 1-ter)', imp); }
        if (c1 && g !== 1) { imp *= g; passo(g === 2 ? 'Cassazione: raddoppio (c. 1-bis)' : 'Impugnazione: aumento della metà (c. 1-bis)', imp); }
        if (v.pec) { imp *= 1.5; passo('Mancata indicazione di PEC o codice fiscale: +50% (c. 3-bis)', imp); }
        if (c1 && g !== 1 && v.resp) { passo('Ulteriore importo per impugnazione respinta (c. 1-quater)', imp); imp *= 2; }
        if (c1 && g === 2) { reg = cu('registro_cassazione'); note.push({ t: `In cassazione è dovuta anche l’imposta fissa di registro dei provvedimenti (${fmtE(reg)}, art. 13 c. 2-bis).` }); }
        if (meta) note.push({ t: p === 'sfratto' ? 'Sfratto per morosità: il valore è dato dai canoni non pagati alla data di notifica (art. 13 c. 3).' : p === 'finita' ? 'Finita locazione: il valore è il canone annuo (art. 13 c. 3).' : 'Riduzione alla metà per i procedimenti speciali, l’opposizione a decreto ingiuntivo e le controversie di lavoro (art. 13 c. 3). Verifica il regime nei gradi successivi.' });
      } else if (v.giur === 'amm') {
        const a = v.amm; let base, lbl;
        if (a === 'altri') { base = cu('amm_altri'); lbl = 'Importo fisso (c. 6-bis lett. e)'; }
        else if (a === 'a300') { base = cu('amm_300'); lbl = 'Importo fisso (c. 6-bis lett. a)'; }
        else if (a === 'abbreviato') { base = cu('amm_abbreviato'); lbl = 'Importo fisso (c. 6-bis lett. c)'; }
        else if (a === 'appalti') { if (v.ind || !(x > 0)) { base = cu('amm_appalti_oltre'); lbl = 'Valore non dichiarato'; } else { base = x <= 200000 ? cu('amm_appalti_200k') : x <= 1000000 ? cu('amm_appalti_1m') : cu('amm_appalti_oltre'); lbl = x <= 200000 ? 'Fino a € 200.000' : x <= 1000000 ? 'Fino a € 1.000.000' : 'Oltre € 1.000.000'; } }
        else { if (!(x > 0)) return { errore: 'Inserisci il valore.' }; const s = SCAG_CU.find(q => x <= q[0]); base = cu(s[1]) / 2; lbl = 'Pubblico impiego: metà dello scaglione civile (c. 6-bis lett. b)'; }
        imp = base; passo(lbl, base); ant = 0;
        if (v.grado === '1.5') { imp *= 1.5; passo('Appello: aumento della metà (L. 228/2012)', imp); }
        if (v.pec) { imp *= 1.5; passo('Mancata indicazione di PEC o codice fiscale: +50% (c. 6-bis.1)', imp); }
        note.push({ t: 'Il contributo è dovuto anche per il ricorso incidentale e per i motivi aggiunti che introducono domande nuove (c. 6-bis.1).', ok: 1 });
      } else {
        if (v.grado === '2') { const s = scaglioneC1(); if (!s) return { errore: 'Inserisci il valore.' }; imp = cu(s[0]); passo(s[1], imp); imp *= 2; passo('Cassazione: raddoppio (c. 1-bis)', imp); reg = cu('registro_cassazione'); }
        else { let id, lbl; if (v.ind) { id = 'trib_ind'; } else { if (!(x > 0)) return { errore: 'Inserisci il valore della lite.' }; id = x <= 2582.28 ? 'trib_2582' : x <= 5000 ? 'trib_5000' : x <= 25000 ? 'trib_25000' : x <= 75000 ? 'trib_75000' : x <= 200000 ? 'trib_200000' : 'trib_oltre'; }
          lbl = (righe('contributo_unificato').find(r => r.id === id) || { v: { voce: id } }).v.voce; imp = cu(id); passo(lbl, imp); ant = 0; }
        if (v.pec) { imp *= 1.5; passo('Mancata indicazione di PEC o codice fiscale: +50% (c. 3-bis)', imp); }
        note.push({ t: 'Il valore della lite è l’importo del tributo contestato, senza interessi e sanzioni; con le sole sanzioni, la loro somma (art. 12 D.Lgs. 546/1992).', ok: 1 });
      }
      if (ant) passi.push(['Anticipazione forfettaria (art. 30)', fmtE(ant)]);
      if (reg) passi.push(['Imposta fissa di registro (c. 2-bis)', fmtE(reg)]);
      passi.push(['Totale da versare', fmtE(imp + ant + reg)]);
      return { k: 'Contributo unificato', v: fmtE(imp), sub: `Totale con le altre somme dovute: ${fmtE(imp + ant + reg)}`, kv: [['Contributo unificato', fmtE(imp)]].concat(ant ? [['Anticipazione forfettaria', fmtE(ant)]] : []).concat(reg ? [['Imposta di registro', fmtE(reg)]] : []).concat([['Totale', fmtE(imp + ant + reg)]]), note,
        dett: { titolo: 'Calcolo', col: [{ l: 'Passaggio' }, { l: 'Importo', n: 1 }], righe: passi, cls: passi.map((q, i) => i === passi.length - 1 ? 'hl' : '') } };
    } },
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
  /* ---------- INTERESSI E RIVALUTAZIONE ---------- */
  { id: 'devalutazione', cat: 'interessi', titolo: 'Devalutazione monetaria', norma: 'Indice FOI', tabelle: ['foi', 'foi_raccordi'],
    campi: [{ id: 'imp', l: 'Importo (€)', tipo: 'euro', val: '50.000,00' }, { id: 'da', l: 'Data a cui si riferisce l’importo', tipo: 'data', val: () => iso(oggi()) }, { id: 'a', l: 'Esprimi il valore alla data', tipo: 'data', val: '2015-01-15' }],
    calcola(v) {
      const x = num(v.imp), d1 = P(v.da), d2 = P(v.a); if (!(x > 0) || !d1 || !d2) return { errore: 'Inserisci importo e date.' };
      const m1 = meseFoi(meseDi(d1)), m2 = meseFoi(meseDi(d2)), F = foi(); if (!m1 || !m2) return { errore: 'La tabella FOI parte da ' + fMese(F.primo) + '.' };
      const k = Math.round(coeffFoi(m1, m2) * 1000) / 1000, y = x * k;
      return { k: 'Valore a ' + fMese(m2), v: fmtE(y), sub: `${fmtE(x)} di ${fMese(m1)} · coefficiente ${nf(k, 3)}`, kv: [['Indice di partenza', `${fMese(m1)}: ${nf(F.m.get(m1).indice, 1)} (base ${F.m.get(m1).base})`], ['Indice di arrivo', `${fMese(m2)}: ${nf(F.m.get(m2).indice, 1)} (base ${F.m.get(m2).base})`], ['Differenza', fmtE(y - x)]],
        note: [{ t: d2 < d1 ? 'Devalutazione: importo riportato al potere d’acquisto della data più vecchia.' : 'Rivalutazione: importo riportato al potere d’acquisto della data più recente.', ok: 1 }].concat(m1 !== meseDi(d1) || m2 !== meseDi(d2) ? [{ t: 'Per i mesi non ancora pubblicati è usato l’ultimo indice disponibile (' + fMese(F.ultimo) + ').' }] : []) };
    } },
  { id: 'istat', cat: 'interessi', titolo: 'Aggiornamento ISTAT canone e assegni', norma: 'Indice FOI · art. 32 L. 392/1978', tabelle: ['foi', 'foi_raccordi'],
    campi: [{ id: 'imp', l: 'Importo mensile iniziale (€)', tipo: 'euro', val: '850,00' }, { id: 'perc', l: 'Percentuale della variazione ISTAT', tipo: 'seg', opz: [['75', '75%'], ['100', '100%']], val: '75' },
      { id: 'dec', l: 'Decorrenza', tipo: 'data', val: '2020-10-01' }, { id: 'al', l: 'Data finale', tipo: 'data', val: () => iso(oggi()) },
      { id: 'ris', l: 'Risultato', tipo: 'seg', larga: 1, opz: [['finale', 'Solo importo aggiornato alla data finale'], ['periodo', 'Anche importi maturati nel periodo']], val: 'finale' }],
    calcola(v) {
      const x0 = num(v.imp), p = num(v.perc) / 100, d0 = P(v.dec), d1 = P(v.al); if (!(x0 > 0) || !d0 || !d1 || d1 <= d0) return { errore: 'Inserisci importo e date.' };
      const F = foi(), rows = [], note = []; let x = x0, tot = 0, mesiTot = 0, agg = 0;
      for (let k = 0; ; k++) {
        const s = addMonths(d0, 12 * k); if (s > d1) break; const e = addMonths(d0, 12 * (k + 1));
        let vr = null, ind = '—';
        if (k > 0) { const mN0 = mesePrima(s), mN = meseFoi(mN0), mV = meseDi(addMonths(P(mN0 + '-01'), -12));
          if (mN && F.m.has(mV)) { vr = coeffFoi(mV, mN) - 1; x = x * (1 + vr * p); agg++; ind = `${fMese(mV)} → ${fMese(mN)}`; if (mN !== mN0) note.push({ t: `Per l’aggiornamento del ${fS(s)} è usato l’ultimo indice pubblicato (${fMese(mN)}).` }); }
          else note.push({ t: 'Indici non disponibili per l’aggiornamento del ' + fS(s) + '.' }); }
        let m = 0; for (let q = 0; q < 12; q++) { if (addMonths(s, q) <= d1) m++; }
        tot += x * m; mesiTot += m;
        rows.push([fS(s), ind, vr === null ? '—' : fmtP(vr * 100, 1), vr === null ? '—' : fmtP(vr * p * 100, 2), fmtE(x)].concat(v.ris === 'periodo' ? [fmtI(m), fmtE(x * m)] : []));
      }
      note.unshift({ t: 'Aggiornamento annuale con la variazione dell’indice FOI del mese precedente la ricorrenza. Per le locazioni spetta se previsto dal contratto e richiesto dal locatore, e non con la cedolare secca.', ok: 1 });
      const col = [{ l: 'Dal' }, { l: 'Indici' }, { l: 'Variazione ISTAT', n: 1 }, { l: 'Applicata', n: 1 }, { l: 'Importo mensile', n: 1 }].concat(v.ris === 'periodo' ? [{ l: 'Mesi', n: 1 }, { l: 'Maturato', n: 1 }] : []);
      if (v.ris === 'periodo') rows.push(['Totale', '', '', '', '', fmtI(mesiTot), fmtE(tot)]);
      const kv = [['Importo iniziale', fmtE(x0)], ['Importo aggiornato', fmtE(x)], ['Aumento mensile', fmtE(x - x0)], ['Aggiornamenti applicati', String(agg)]].concat(v.ris === 'periodo' ? [['Mensilità maturate', fmtI(mesiTot)], ['Totale maturato nel periodo', fmtE(tot)]] : []);
      return { k: v.ris === 'periodo' ? 'Totale maturato nel periodo' : 'Importo mensile aggiornato', v: fmtE(v.ris === 'periodo' ? tot : x), sub: v.ris === 'periodo' ? `${mesiTot} mensilità · importo attuale ${fmtE(x)}` : `Importo annuo ${fmtE(x * 12)}`, kv, note,
        dett: { titolo: 'Aggiornamenti annuali', col, righe: rows, cls: rows.map((r, i) => i === rows.length - 1 ? (v.ris === 'periodo' ? 'tot' : 'hl') : '') } };
    } },
  /* ---------- SPESE E ATTI ---------- */
  /* ---------- COMPENSI ---------- */
  /* ---------- CODICI E VERIFICHE ---------- */
  { id: 'codice_fiscale', cat: 'verifiche', titolo: 'Codice fiscale', norma: 'art. 6 D.M. 23/12/1976', tabelle: ['codici_catastali'],
    campi: [{ id: 'modo', l: 'Operazione', tipo: 'seg', opz: [['calcola', 'Calcola'], ['decodifica', 'Decodifica e verifica']], val: 'calcola', larga: 1 },
      { id: 'cognome', l: 'Cognome', tipo: 'testo', val: 'Rossi', mostra: v => v.modo === 'calcola' },
      { id: 'nome', l: 'Nome', tipo: 'testo', val: 'Maria', mostra: v => v.modo === 'calcola' },
      { id: 'sesso', l: 'Sesso', tipo: 'seg', opz: [['M', 'Maschio'], ['F', 'Femmina']], val: 'F', mostra: v => v.modo === 'calcola' },
      { id: 'nascita', l: 'Data di nascita', tipo: 'data', val: '1980-04-15', mostra: v => v.modo === 'calcola' },
      { id: 'dove', l: 'Nato in', tipo: 'seg', opz: [['it', 'Italia'], ['estero', 'Stato estero']], val: 'it', mostra: v => v.modo === 'calcola' },
      { id: 'comune', l: 'Comune di nascita', tipo: 'testo', val: 'Roma (RM)', lista: 'dl-comuni-cf', hint: 'Scrivi il nome e scegli dall’elenco; vale anche per i comuni soppressi o rinominati.', mostra: v => v.modo === 'calcola' && v.dove === 'it' },
      { id: 'stato', l: 'Stato di nascita', tipo: 'testo', val: '', lista: 'dl-esteri-cf', hint: 'Scrivi il nome e scegli dall’elenco.', mostra: v => v.modo === 'calcola' && v.dove === 'estero' },
      { id: 'cf', l: 'Codice fiscale da verificare', tipo: 'testo', val: 'RSSMRA80D55H501S', larga: 1, mostra: v => v.modo === 'decodifica' }],
    calcola(v) {
      const C0 = codiciCatastali(); if (!C0) return { errore: 'Caricamento dell’elenco dei comuni…' };
      comuniStorici(); const C = luoghiCF(C0);
      if (v.modo === 'decodifica') return decodificaCF(v.cf, C);
      const cg = lettereCF(v.cognome, false), nm = lettereCF(v.nome, true), d = P(v.nascita);
      if (!cg || !nm) return { errore: 'Inserisci cognome e nome.' };
      if (!d) return { errore: 'Inserisci la data di nascita.' };
      const luogo = v.dove === 'it' ? trovaLuogo(v.comune, C.comuni) : trovaLuogo(v.stato, C.esteri);
      if (luogo.errore) return { errore: luogo.errore };
      const L = luogo.r, y = d.getUTCFullYear(), gg = d.getUTCDate() + (v.sesso === 'F' ? 40 : 0);
      const base = cg + nm + String(y % 100).padStart(2, '0') + MESI_CF[d.getUTCMonth()] + String(gg).padStart(2, '0') + L.codice, cf = base + carControlloCF(base);
      const note = [{ t: 'Il codice calcolato è quello teorico. Fa fede il codice attribuito dall’Agenzia delle Entrate, che in caso di omocodia sostituisce alcune cifre con lettere.', ok: 1 }];
      if (L.soppresso && !L.storico) note.push({ t: `${L.nome} è un comune soppresso: per i nati prima della soppressione si usa il suo codice (${L.codice}).` });
      const kv = [['Cognome', cg], ['Nome', nm], ['Anno e mese', String(y % 100).padStart(2, '0') + MESI_CF[d.getUTCMonth()] + ` (${MESI_IT[d.getUTCMonth()]} ${y})`], ['Giorno e sesso', String(gg).padStart(2, '0') + (v.sesso === 'F' ? ' (giorno + 40: femmina)' : ' (maschio)')], ['Luogo', `${L.codice} · ${L.nome}${L.prov ? ' (' + L.prov + ')' : ''}${L.estero ? ' · Stato estero' : ''}`]];
      storiaLuogo(L, [d], kv, note);
      kv.push(['Carattere di controllo', cf[15]]);
      return { k: 'Codice fiscale', v: cf, sub: `${v.cognome.trim()} ${v.nome.trim()} · nata/o il ${fS(d)} · luogo di nascita: ${L.nome}${L.prov ? ' (' + L.prov + ')' : ''}`, kv, note };
    } },
  { id: 'partita_iva', cat: 'verifiche', titolo: 'Verifica partita IVA', norma: 'art. 35 D.P.R. 633/1972 · VIES', tabelle: [],
    campi: [{ id: 'paese', l: 'Paese', tipo: 'select', opz: () => PAESI_IVA, val: 'IT' },
      { id: 'piva', l: 'Partita IVA', tipo: 'testo', val: '00484960588', hint: 'Anche con il prefisso del paese (es. IT00484960588).' }],
    calcola(v) {
      let n = String(v.piva || '').toUpperCase().replace(/[\s.\-]/g, ''), paese = v.paese;
      if (/^[A-Z]{2}/.test(n) && PAESI_IVA.some(p => p[0] === n.slice(0, 2))) { paese = n.slice(0, 2); n = n.slice(2); }
      if (!n) return { errore: 'Inserisci la partita IVA.' };
      const kv = [['Paese', (PAESI_IVA.find(p => p[0] === paese) || [paese, paese])[1]], ['Numero', paese + ' ' + n]], note = [];
      let esito = 'Formato da verificare nell’archivio VIES', ok = null;
      if (paese === 'IT') {
        const c = controlloPIVA(n); ok = c.ok; esito = c.ok ? 'Formalmente corretta' : 'Non valida';
        kv.push(['Cifra di controllo', c.cc === null ? '—' : `${n[10] || '—'} (attesa ${c.cc})`], ['Codice dell’ufficio', c.uff || '—']);
        c.msg.forEach(t => note.push({ t, ok: c.ok ? 1 : 0 }));
      } else note.push({ t: 'Per le partite IVA estere la pagina controlla solo l’esistenza nell’archivio VIES.' });
      const viesK = paese + n, vr = S.vies[viesK];
      if (vr) {
        if (vr.errore) note.push({ t: 'VIES: ' + vr.errore });
        else { kv.push(['VIES', vr.valido ? 'Attiva per operazioni intracomunitarie' : 'Non attiva nell’archivio VIES'], ['Denominazione (VIES)', vr.nome || '—'], ['Indirizzo (VIES)', vr.indirizzo || '—'], ['Verificata il', vr.data || '']); }
      }
      if (ok) {
        const L = S.lei[paese + n];
        if (!L) cercaLei(paese, n);
        else if (L.stato === 'ok') {
          kv.push(['Denominazione', L.nome], ['Forma giuridica', L.forma || '—'], ['Stato dell’impresa', L.statoEnt === 'ACTIVE' ? 'attiva' : L.statoEnt === 'INACTIVE' ? 'non attiva' : (L.statoEnt || '—')],
            ['Registro', (L.reg === 'RA000407' ? 'Registro delle imprese' : (L.reg || '—')) + (L.regN ? ', n. ' + L.regN : '')], ['Sede legale', L.sede || '—']);
          if (L.dir && L.dir !== L.sede) kv.push(['Sede della direzione', L.dir]);
          if (L.costituz) kv.push(['Costituzione', dRoma(L.costituz)]);
          if (L.padre) kv.push(['Società controllante diretta', L.padre]);
          if (L.figli && L.figli.n) kv.push(['Società controllate dirette', L.figli.n + ': ' + L.figli.nomi.join('; ') + (L.figli.n > L.figli.nomi.length ? '…' : '')]);
          kv.push(['Codice LEI', L.lei], ['Stato del LEI', (STATI_LEI[L.statoLei] || L.statoLei) + (L.rinnovo ? ', rinnovo entro il ' + dRoma(L.rinnovo) : '')], ['Dati LEI aggiornati al', dRoma(L.agg)]);
          note.push({ t: 'Dati dell’impresa tratti dalla banca dati pubblica dei codici LEI (GLEIF).', ok: 1 });
          if (L.statoLei === 'LAPSED') note.push({ t: 'Il codice LEI non è stato rinnovato: i dati potrebbero non essere aggiornati.' });
        }
      }
      note.push({ t: 'Il controllo formale verifica la cifra di controllo, non che la partita IVA sia attiva. L’Agenzia delle Entrate offre la verifica ufficiale sul proprio sito.' });
      return { k: 'Esito', v: esito, sub: paese + ' ' + n, kv, note, azione: viesBox(paese, n, vr) };
    } },
  { id: 'iban', cat: 'verifiche', titolo: 'Verifica IBAN', norma: 'ISO 13616', tabelle: [],
    campi: [{ id: 'iban', l: 'IBAN', tipo: 'testo', val: 'IT60 X054 2811 1010 0000 0123 456', larga: 1 }],
    calcola(v) {
      const s = String(v.iban || '').toUpperCase().replace(/[\s\-.]/g, '').replace(/^IBAN/, '');
      if (!s) return { errore: 'Inserisci l’IBAN.' };
      const paese = s.slice(0, 2), lung = IBAN_LUNGHEZZE[paese], note = [], kv = [['Paese', paese + (NOMI_PAESI[paese] ? ' · ' + NOMI_PAESI[paese] : '')], ['Lunghezza', `${s.length} caratteri` + (lung ? ` (attesi ${lung})` : '')]];
      let ok = /^[A-Z]{2}\d{2}[A-Z0-9]+$/.test(s);
      if (!ok) note.push({ t: 'Formato non valido: due lettere del paese, due cifre di controllo e poi il codice del conto.' });
      if (ok && lung && s.length !== lung) { ok = false; note.push({ t: `Per ${NOMI_PAESI[paese] || paese} l’IBAN ha ${lung} caratteri.` }); }
      if (ok && !lung) note.push({ t: 'Lunghezza non controllata: paese non presente nell’elenco della pagina.' });
      const m97 = ok ? mod97(s.slice(4) + s.slice(0, 4)) : null;
      if (ok) { kv.push(['Cifre di controllo', s.slice(2, 4) + (m97 === 1 ? ' corrette' : ' errate')]); if (m97 !== 1) { ok = false; note.push({ t: 'Le cifre di controllo non corrispondono: c’è un errore di battitura.' }); } }
      if (paese === 'IT' && s.length === 27) {
        const cin = s[4], abi = s.slice(5, 10), cab = s.slice(10, 15), conto = s.slice(15), atteso = cinIT(abi + cab + conto);
        kv.push(['CIN', cin + (atteso === cin ? ' corretto' : ` errato (atteso ${atteso})`)], ['ABI (banca)', abi], ['CAB (sportello)', cab], ['Numero di conto', conto]);
        if (atteso !== cin) { ok = false; note.push({ t: 'Il CIN non corrisponde a ABI, CAB e conto.' }); }
      }
      if (ok) note.push({ t: 'L’IBAN è formalmente corretto. Il controllo non verifica che il conto esista o a chi sia intestato.', ok: 1 });
      return { k: 'Esito', v: ok ? 'IBAN formalmente corretto' : 'IBAN non valido', sub: s.replace(/(.{4})/g, '$1 ').trim(), kv, note };
    } },
  { id: 'competenza', cat: 'verifiche', titolo: 'Uffici giudiziari competenti', norma: 'Tab. A R.D. 12/1941 · D.M. 10/11/2014 e succ.', tabelle: ['competenza_integrazioni'],
    campi: [{ id: 'comune', l: 'Comune', tipo: 'testo', val: 'Lucca (LU)', lista: 'dl-comuni', larga: 1, hint: 'Scrivi il nome e scegli dall’elenco; vale anche per i comuni soppressi o fusi.' }],
    calcola(v) {
      const C = codiciCatastali(), K = competenzaTerritoriale(); if (!C || !K) return { errore: 'Caricamento dei dati di competenza…' };
      const L = trovaLuogo(v.comune, C.comuni); if (L.errore) return { errore: L.errore };
      const cm = L.r, rec = K.comuni[cm.codice], integ = righe('competenza_integrazioni').map(r => r.v).find(x => String(x.codice || '').toUpperCase().trim() === cm.codice);
      if (!rec && !integ) return { errore: `Nessun dato di competenza per ${etichettaLuogo(cm)}. Si può aggiungere nella tabella «Competenza territoriale: integrazioni».` };
      const U = K.uffici, o = (rec && rec.o) || {}, n = (rec && rec.n) || {};
      const descr = (tipo, i) => { let s = U[i]; const orig = o[tipo + i], nota = n[tipo + i], piu = (tipo === 't' ? rec.t : rec.g).length > 1; if (nota) s += ` (${nota})`; else if (piu && orig && orig.length && !(orig.length === 1 && orig[0] === cm.nome)) s += ` (territorio già di ${orig.join(', ')})`; return s; };
      let trib = rec ? rec.t.map(i => descr('t', i) + (rec.p ? ' (operativo per il rinvio della soppressione)' : '')) : [], gdp = rec ? rec.g.map(i => descr('g', i)) : [], corti = rec ? [...new Set(rec.t.map(i => U[K.corte[i]]))] : [];
      const note = [];
      if (integ) {
        if (integ.tribunale) trib = [integ.tribunale]; if (integ.giudice_pace) gdp = [integ.giudice_pace]; if (integ.corte) corti = [integ.corte];
        note.push({ t: 'Dato corretto dal gestore' + (integ.nota ? ': ' + integ.nota : '.'), ok: 1 });
      }
      // nel risultato si indica solo il territorio quando la descrizione nomina già l'ufficio («Tribunale» → «Firenze»)
      const corto = (pref, x) => String(x).replace(new RegExp('^' + pref + ' (di |della |del )?', 'i'), '');
      let oggiIn = '';
      if (cm.soppresso && rec && rec.v) { const d = C.perCodice.get(rec.v); oggiIn = d ? etichettaLuogo(d) : rec.v; }
      const kv = [];
      kv.push([trib.length > 1 ? 'Tribunali' : 'Tribunale', trib.map(x => corto('Tribunale', x)).join(' · ') || '—']);
      if (rec && rec.p && rec.l && rec.l.length && !integ) kv.push(['Tribunale secondo la tabella di legge', rec.l.map(i => corto('Tribunale', U[i])).join(' · ')]);
      kv.push([gdp.length > 1 ? 'Giudici di pace' : 'Giudice di pace', gdp.map(x => corto('Giudice di pace', x)).join(' · ') || '—'], [corti.length > 1 ? 'Corti d’appello' : 'Corte d’appello', corti.map(x => corto("Corte d['’]appello", x)).join(' · ') || '—']);
      if (rec && K.altri && !integ) altriUffici(K, rec, cm, kv, note);
      if (trib.length > 1 || gdp.length > 1) note.push({ t: rec && rec.s ? 'Comune costituito con territori di più comuni: la competenza resta quella del comune di provenienza del territorio. Verifica in quale parte si trova il luogo che interessa.' : 'Il comune è diviso tra più uffici: verifica in quale parte si trova il luogo che interessa.' });
      else if (rec && rec.s) note.push({ t: 'Comune nato da fusione o scorporo dopo la riforma: la competenza è ricavata dai comuni di origine, che la legge lascia invariata.', ok: 1 });
      if (rec && rec.p) note.push({ t: K.nota_proroga });
      if (rec && rec.m && !(integ && integ.giudice_pace)) for (const [k, t] of Object.entries(rec.m)) note.push({ t: `${U[+k.slice(1)]}: ${t}.`, ok: 1 });
      note.push({ t: `Fonte: tribunali dalla Tabella A del R.D. 12/1941 nel testo vigente su Normattiva al ${fS(P(K.aggiornato))}; giudici di pace dal D.M. 10/11/2014 con i decreti successivi fino al ${fS(P(K.gdp_aggiornato || K.aggiornato))}; codici ISTAT.`, ok: 1 });
      note.push({ t: 'Per i giudici di pace verificare eventuali decreti ministeriali più recenti: le correzioni si inseriscono nella tabella «Competenza territoriale: integrazioni».' });
      kv.sort((a, b) => a[0].localeCompare(b[0], 'it', { sensitivity: 'base' }));   // in ordine alfabetico della descrizione
      return { k: 'Uffici giudiziari competenti per', v: etichettaLuogo(cm), sub: 'Codice catastale ' + cm.codice + (oggiIn ? ' · oggi nel comune di ' + oggiIn : ''), kv, kvSx: 1, note };
    } },
  { id: 'cap', cat: 'verifiche', titolo: 'Trova CAP', norma: 'Openapi · OpenStreetMap', tabelle: [],
    campi: [{ id: 'comune', l: 'Comune', tipo: 'testo', val: 'Casal Velino (SA)', lista: 'dl-comuni', larga: 1 },
      { id: 'via', l: 'Via e numero civico', tipo: 'testo', val: '', larga: 1, hint: 'Il comune ha CAP diversi per zona: indica la via e il numero civico.', mostra: v => { const i = capComune(v.comune); return !!i && (i.zona || !i.dati); } }],
    calcola(v) {
      const C = codiciCatastali(), D = capDati(), K = competenzaTerritoriale(); if (!C || !D) return { errore: 'Caricamento dell’elenco dei CAP…' };
      const com = String(v.comune || '').trim(); if (!com) return { errore: 'Inserisci il comune.' };
      const i = capComune(com); if (i && i.errore) return { errore: i.errore };
      const fW = { t: `CAP dei comuni aggiornati al ${fS(P(D.aggiornato))}. Per spedizioni importanti verificare sul sito di Poste Italiane.` };
      const fO = { t: 'CAP per indirizzo: dati © OpenStreetMap contributors (licenza ODbL), servizio Nominatim.' };
      const kv0 = [['Comune', etichettaLuogo(i.luogo)]];
      if (i.luogo.soppresso && i.oggi) kv0.push(['Oggi nel comune di', etichettaLuogo(i.oggi)]);
      if (i.dati && !i.zona) {
        const cs = i.dati.c, uno = cs.length === 1;
        return { k: 'CAP', v: uno ? cs[0] : cs.map(c => c.replace(/\s*\(.*$/, '')).join(' · '), sub: etichettaLuogo(i.oggi || i.luogo), kv: kv0.concat(uno ? [] : [['CAP del comune', cs.join(' · ')]]),
          note: (uno ? [{ t: 'Il comune ha un solo CAP: non serve l’indirizzo.', ok: 1 }] : [{ t: 'Il comune ha più CAP, di solito per le frazioni: verifica quello della località.' }]).concat([fW]) };
      }
      const via = String(v.via || '').trim(), key = (via + '|' + com).toLowerCase(), R = S.capRis[key];
      const btn = `<button class="btn b-doc" type="button" data-cap="${esc(key)}">${svg('i-sync')}${R ? 'Cerca di nuovo' : 'Cerca il CAP'}</button>`;
      const kvz = kv0.concat(i.dati ? [['CAP della città', i.dati.c.length > 3 ? i.dati.c[0] + ' … ' + i.dati.c[i.dati.c.length - 1] : i.dati.c.join(' · ')]] : []);
      if (!via) return { k: 'CAP', v: '—', sub: etichettaLuogo(i.luogo), kv: kvz, note: [{ t: i.zona ? 'In questo comune il CAP cambia secondo la zona: indica via e numero civico.' : 'CAP del comune non disponibile: indica via e numero civico.' }, fW] };
      if (!R) return { k: 'CAP', v: '—', sub: via + ', ' + com, kv: kvz, note: [{ t: 'Premi «Cerca il CAP»: la ricerca parte solo su richiesta.', ok: 1 }, fO], azione: btn };
      if (R.stato === 'carico') return { k: 'CAP', v: 'Ricerca in corso…', sub: via + ', ' + com, kv: kvz, note: [fO], azione: `<button class="btn b-doc" type="button" disabled>${svg('i-sync')}Ricerca in corso…</button>` };
      if (R.stato === 'errore') return { k: 'CAP', v: '—', sub: via + ', ' + com, kv: kvz, note: [R.avviso ? { t: R.avviso } : null, { t: 'Ricerca non riuscita: ' + R.msg }, fO].filter(Boolean), azione: btn };
      if (!R.ris.length) return { k: 'CAP', v: 'Non trovato', sub: via + ', ' + com, kv: kvz, note: [R.avviso ? { t: R.avviso } : null, { t: 'Indirizzo non trovato: controlla la via o prova senza numero civico.' }, fO].filter(Boolean), azione: btn };
      const nomeCom = normNome(i.luogo.nome), nel = R.ris.filter(r => normNome(r.comune) === nomeCom), lista = nel.length ? nel : R.ris;
      const fR = R.fonte === 'openapi' ? { t: `CAP per indirizzo: Openapi Geocoding (dati HERE, Google Maps o OpenStreetMap). Ricerche gratuite usate questo mese: ${R.usate} di ${R.limite}.` }
        : R.fonte === 'anncsu' ? { t: 'CAP ricavato dalla posizione del numero civico nell’Archivio nazionale dei numeri civici (ANNCSU, Agenzia delle Entrate e Istat, licenza CC BY 4.0) e dal tratto di strada corrispondente su OpenStreetMap (© OpenStreetMap contributors, licenza ODbL).' } : fO;
      const p = lista[0], caps = [...new Set(lista.map(r => r.cap).filter(Boolean))], note = [fR];
      if (R.avviso) note.unshift({ t: R.avviso });
      if (R.fonte === 'anncsu' && R.vicino) note.push({ t: `Il civico indicato non è nell’archivio: è stata usata la posizione del civico ${R.vicino}, dallo stesso lato della strada.` });
      if (!nel.length) note.unshift({ t: 'Nessun risultato nel comune indicato: quelli mostrati sono in comuni vicini. Controlla la via o il comune.' });
      const conCivico = lista.filter(r => r.civico), incerto = !conCivico.length && caps.length > 1;
      if (incerto && R.fonte === 'anncsu') note.unshift({ t: `Il civico si trova vicino al punto in cui la via cambia CAP (${caps.join(' o ')}): verificalo sul sito di Poste Italiane.` });
      else if (incerto) note.unshift({ t: `Questa via ha tratti con CAP diversi (${caps.join(', ')}) e ${R.fonte === 'openapi' ? 'il servizio' : 'OpenStreetMap'} non ha i numeri civici: il CAP esatto dipende dal civico. Verificalo sul sito di Poste Italiane${R.fonte === 'openapi' || S.modo === 'server' ? '' : ' oppure dentro GSL, dove la ricerca usa Openapi'}.` });
      else if (!p.civico) note.unshift({ t: 'Numero civico non trovato: il CAP è quello della via. Una via lunga può avere più CAP.' });
      else if (caps.length > 1) note.unshift({ t: 'Ci sono più risultati con CAP diversi: controlla l’indirizzo nel dettaglio.' });
      return { k: incerto ? 'CAP possibili' : 'CAP', v: incerto ? caps.join(' o ') : (conCivico[0] || p).cap || 'non indicato', sub: p.indirizzo, kv: kvz.concat([['Via', [p.via, p.civico].filter(Boolean).join(' ') || '—'], ['Zona', p.zona || '—']]), note, azione: btn,
        dett: lista.length > 1 ? { titolo: nel.length ? 'Tratti della via trovati nel comune' : 'Risultati trovati', col: [{ l: 'CAP' }, { l: 'Indirizzo' }], righe: lista.map(r => [r.cap || '—', r.indirizzo]) } : null };
    } },
  { id: 'registro', cat: 'verifiche', titolo: 'Imposta di registro', norma: 'D.P.R. 131/1986 · D.Lgs. 123/2025', tabelle: ['imposta_registro', 'tasso_legale'],
    campi: [{ id: 'modo', l: 'Estremi dell’atto', tipo: 'seg', larga: 1, opz: [['ade', 'Conosco gli estremi: verifica sull’Agenzia delle Entrate'], ['calc', 'Non conosco gli estremi: calcolo dell’imposta']], val: () => S.modo === 'server' ? 'ade' : 'calc' },
      { id: 'tipo', l: 'Atto', tipo: 'select', larga: 1, opz: [['giud', 'Sentenza o altro provvedimento giudiziario civile'], ['concil', 'Verbale di conciliazione giudiziale'], ['trasf', 'Compravendita di immobile'], ['loc', 'Locazione o affitto di immobile']], val: 'giud', mostra: v => v.modo !== 'ade' },
      { id: 'data', l: 'Data dell’atto', tipo: 'data', val: () => iso(oggi()), mostra: v => v.modo !== 'ade' },
      { id: 'a_uff', l: 'Ufficio dell’Agenzia delle Entrate', tipo: 'select', larga: 1, opz: () => adeUffici() || [['', S.modo === 'server' ? 'Caricamento degli uffici…' : '— disponibile in GSL —']], val: '', mostra: v => v.modo === 'ade' },
      { id: 'a_ente', l: 'Ufficio giudiziario che ha emesso l’atto', tipo: 'select', larga: 1, opz: v => (adeEstremi(adeCodice(v.a_uff)) || {}).enti || [['', adeCodice(v.a_uff) ? 'Caricamento…' : '— scegli prima l’ufficio dell’Agenzia —']], val: '', mostra: v => v.modo === 'ade' },
      { id: 'a_nat', l: 'Tipo di provvedimento', tipo: 'select', opz: v => (adeEstremi(adeCodice(v.a_uff)) || {}).nature || [['SC', 'SC - SENTENZA CIVILE']], val: 'SC', mostra: v => v.modo === 'ade' },
      { id: 'a_anno', l: 'Anno', tipo: 'select', opz: v => (adeEstremi(adeCodice(v.a_uff)) || {}).anni || [[String(oggi().getUTCFullYear()), String(oggi().getUTCFullYear())]], val: String(new Date().getFullYear() - 1), mostra: v => v.modo === 'ade' },
      { id: 'a_num', l: 'Numero del provvedimento', tipo: 'testo', val: '', mostra: v => v.modo === 'ade' },
      { id: 'g_cont', l: 'Contenuto del provvedimento', tipo: 'select', larga: 1, opz: v => v.g_amm ? [['cond', 'Condanna al pagamento di somme o valori (3%)'], ['nessuno', 'Nessun contenuto patrimoniale (misura fissa)']] : [['cond', 'Condanna al pagamento di somme o valori (3%)'], ['acc', 'Accertamento di diritti a contenuto patrimoniale (1%)'], ['nessuno', 'Nessun contenuto patrimoniale, es. nullità, risoluzione, rigetto (misura fissa)']], val: 'cond', mostra: v => v.modo !== 'ade' && v.tipo === 'giud' },
      { id: 'g_val', l: v => v.tipo === 'concil' ? 'Somme o valori oggetto della conciliazione (€)' : v.g_cont === 'acc' ? 'Valore dei diritti accertati (€)' : 'Somme di condanna (€)', tipo: 'euro', val: '25.000,00', mostra: v => v.modo !== 'ade' && (v.tipo === 'concil' || (v.tipo === 'giud' && v.g_cont !== 'nessuno')) },
      { id: 'g_iva', l: 'Di cui corrispettivi soggetti a IVA (€)', tipo: 'euro', val: '0,00', hint: 'Esclusi dall’imposta proporzionale.', mostra: v => v.modo !== 'ade' && (v.tipo === 'concil' || (v.tipo === 'giud' && v.g_cont !== 'nessuno')) },
      { id: 'g_amm', l: 'Provvedimento del TAR o del Consiglio di Stato', tipo: 'check', val: false, mostra: v => v.modo !== 'ade' && v.tipo === 'giud' },
      { id: 'g_gdp', l: 'Causa davanti al giudice di pace', tipo: 'check', val: false, mostra: v => v.modo !== 'ade' && ((v.tipo === 'giud' && !v.g_amm) || v.tipo === 'concil') },
      { id: 't_tipo', l: 'Immobile', tipo: 'select', larga: 1, opz: [['prima', 'Abitazione «prima casa» (non A1, A8, A9)'], ['abit', 'Altra abitazione'], ['altro', 'Altri fabbricati o terreni non agricoli'], ['agricolo', 'Terreno agricolo (acquirente non coltivatore diretto o IAP)'], ['iva', 'Abitazione acquistata da impresa con IVA']], val: 'prima', mostra: v => v.modo !== 'ade' && v.tipo === 'trasf' },
      { id: 't_base', l: 'Base imponibile', tipo: 'seg', opz: [['prezzo', 'Prezzo'], ['pv', 'Valore catastale (prezzo-valore)']], val: 'pv', mostra: v => v.modo !== 'ade' && v.tipo === 'trasf' && (v.t_tipo === 'prima' || v.t_tipo === 'abit') },
      { id: 't_prezzo', l: 'Prezzo dichiarato (€)', tipo: 'euro', val: '180.000,00', mostra: v => v.modo !== 'ade' && v.tipo === 'trasf' && v.t_tipo !== 'iva' },
      { id: 't_rendita', l: 'Rendita catastale (€)', tipo: 'euro', val: '750,00', hint: 'Abitazione più pertinenze, come da visura.', mostra: v => v.modo !== 'ade' && v.tipo === 'trasf' && (v.t_tipo === 'prima' || v.t_tipo === 'abit') && v.t_base === 'pv' },
      { id: 'l_tipo', l: 'Immobile locato', tipo: 'select', larga: 1, opz: [['abit', 'Abitazione o altro immobile urbano'], ['strum', 'Immobile strumentale (anche con IVA)'], ['rustico', 'Fondo rustico']], val: 'abit', mostra: v => v.modo !== 'ade' && v.tipo === 'loc' },
      { id: 'l_canone', l: 'Canone annuo (€)', tipo: 'euro', val: '9.600,00', mostra: v => v.modo !== 'ade' && v.tipo === 'loc' },
      { id: 'l_anni', l: 'Durata in anni', tipo: 'int', val: '4', mostra: v => v.modo !== 'ade' && v.tipo === 'loc' },
      { id: 'l_pag', l: 'Pagamento', tipo: 'seg', opz: [['annuo', 'Anno per anno'], ['intero', 'Per l’intera durata']], val: 'annuo', mostra: v => v.modo !== 'ade' && v.tipo === 'loc' }],
    calcola(v) {
      if (v.modo === 'ade') return verificaTassazione(v);
      const d = P(v.data) || oggi(), tu = d >= new Date(Date.UTC(2027, 0, 1)), rif = art => tu ? `D.Lgs. 123/2025, all. 1, Tariffa parte I art. ${art}` : `D.P.R. 131/1986, Tariffa parte I art. ${art}`;
      const R = k => { const x = preg(k); if (!isFinite(x)) throw new Error('manca la voce «' + k + '» nella tabella Imposta di registro'); return x; };
      const arr = x => Math.round(x), note = [{ t: tu ? 'Atto dal 1° gennaio 2027: si applica il Testo unico D.Lgs. 1 agosto 2025 n. 123.' : 'Atto fino al 31 dicembre 2026: si applica il D.P.R. 26 aprile 1986 n. 131. Dal 2027 vale il Testo unico D.Lgs. 123/2025, con le stesse aliquote per questi atti.', ok: 1 }];
      // importi: un campo vuoto vale zero; un testo che non è un importo è un errore
      const imp = (x, nome) => { const t = String(x == null ? '' : x).trim(); if (!t) return 0; const n = num(t); if (!isFinite(n) || n < 0) throw new Error(`Importo non valido in «${nome}»: scrivi solo cifre, per esempio 25.000,00.`); return n; };
      if (v.tipo === 'giud' || v.tipo === 'concil') {
        const concil = v.tipo === 'concil', amm = !concil && v.g_amm;
        const cont = concil ? 'cond' : (amm && v.g_cont === 'acc' ? 'cond' : (v.g_cont || 'cond'));
        const somme = cont === 'nessuno' ? 0 : imp(v.g_val, concil ? 'Somme o valori oggetto della conciliazione' : cont === 'acc' ? 'Valore dei diritti accertati' : 'Somme di condanna');
        const iva = cont === 'nessuno' ? 0 : imp(v.g_iva, 'Di cui corrispettivi soggetti a IVA');
        if (iva > somme) return { errore: 'I corrispettivi soggetti a IVA non possono superare l’importo indicato.' };
        // la sentenza è tassata sulla condanna oppure sull'accertamento, secondo il suo contenuto
        const cond = cont === 'cond' ? somme - iva : 0, acc = cont === 'acc' ? somme - iva : 0, valore = somme;
        if (v.g_gdp && !amm && valore <= R('gdp_esente')) return { k: 'Imposta di registro', v: fmtE(0), sub: 'Esente', kv: [['Valore', fmtE(valore)]], note: note.concat([{ t: `Cause davanti al giudice di pace fino a ${fmtE(R('gdp_esente'))}: si paga solo il contributo unificato (art. 46 L. 374/1991).`, ok: 1 }]) };
        if (concil && valore <= R('conciliazione_esente')) return { k: 'Imposta di registro', v: fmtE(0), sub: 'Esente', kv: [['Valore', fmtE(valore)]], note: note.concat([{ t: `Verbali di conciliazione fino a ${fmtE(R('conciliazione_esente'))}: esenti dall’imposta di registro.`, ok: 1 }]) };
        const ac = amm ? R('giud_amm_condanna') : R('giud_condanna'), ia = cond * ac / 100, ib = acc * R('giud_accertamento') / 100, prop = ia + ib, fissa = R('fissa'), tot = Math.max(arr(prop), fissa);
        const righe = [];
        if (cont === 'cond') righe.push([concil ? 'Somme oggetto della conciliazione' : 'Condanna', fmtE(cond), fmtP(ac), fmtE(ia), rif(amm ? (tu ? '8 c. 2' : '8 c. 1-bis') : '8 c. 1 lett. b')]);
        if (cont === 'acc') righe.push(['Accertamento', fmtE(acc), fmtP(R('giud_accertamento')), fmtE(ib), rif('8 c. 1 lett. c')]);
        if (cont === 'nessuno') righe.push(['Nessun contenuto patrimoniale', fmtE(0), '—', fmtE(0), rif('8 c. 1 lett. d') + ' (misura fissa)']);
        if (concil) note.push({ t: `Verbale di conciliazione di valore superiore a ${fmtE(R('conciliazione_esente'))}: si applica l’imposta proporzionale sulle somme.` });
        if (iva > 0) righe.push(['Corrispettivi soggetti a IVA', fmtE(iva), '—', 'esclusi', rif('8 nota II')]);
        if (prop < fissa) note.push({ t: prop > 0 ? `L’imposta proporzionale (${fmtE(prop)}) è inferiore al minimo: si applica la misura fissa di ${fmtE(fissa)}.` : `Senza condanne o accertamenti patrimoniali (es. nullità, risoluzione, omologazione) si applica la misura fissa di ${fmtE(fissa)}.` });
        note.push({ t: 'Per gli atti giudiziari l’imposta è liquidata dall’Agenzia delle Entrate. Le parti sono obbligate in solido.' });
        note.push({ t: 'Non sono considerati: trasferimenti di immobili disposti dalla sentenza (stesse imposte della compravendita), provvedimenti di separazione e divorzio, esenzioni speciali.' });
        return { k: 'Imposta di registro', v: fmtE(tot), sub: prop < fissa ? 'Misura fissa' : 'Imposta proporzionale arrotondata all’euro', kv: [['Base imponibile', fmtE(cond + acc)], ['Imposta proporzionale', fmtE(prop)], ['Imposta dovuta', fmtE(tot)]], note,
          dett: { titolo: 'Calcolo per disposizione', col: [{ l: 'Disposizione' }, { l: 'Importo', n: 1 }, { l: 'Aliquota', n: 1 }, { l: 'Imposta', n: 1 }, { l: 'Norma' }], righe: righe.concat([['Totale', fmtE(cond + acc), '', fmtE(tot), prop < fissa ? 'misura fissa' : 'arrotondato all’euro']]), cls: righe.map(() => '').concat(['tot']) } };
      }
      if (v.tipo === 'trasf') {
        if (v.t_tipo === 'iva') { const f = R('iva_fissa'); note.push({ t: 'Cessione soggetta a IVA: le tre imposte sono fisse. L’IVA (4% «prima casa», 10% o 22%) si paga al venditore e non è calcolata qui.' }); return { k: 'Imposte dovute', v: fmtE(3 * f), sub: 'Registro, ipotecaria e catastale in misura fissa', kv: [['Imposta di registro', fmtE(f)], ['Imposta ipotecaria', fmtE(f)], ['Imposta catastale', fmtE(f)]], note }; }
        const prezzo = num(v.t_prezzo), abit = v.t_tipo === 'prima' || v.t_tipo === 'abit', pv = abit && v.t_base === 'pv';
        const aliq = v.t_tipo === 'prima' ? R('trasf_prima_casa') : v.t_tipo === 'agricolo' ? R('trasf_agricoli') : R('trasf_ordinaria');
        let base = prezzo, kvb = [['Prezzo dichiarato', fmtE(prezzo)]];
        if (pv) { const ren = num(v.t_rendita), molt = v.t_tipo === 'prima' ? R('pv_prima_casa') : R('pv_altre'); if (!(ren > 0)) return { errore: 'Inserisci la rendita catastale.' }; base = ren * (1 + R('pv_rivalutazione') / 100) * molt; kvb = [['Rendita rivalutata', `${fmtE(ren)} × ${nf(1 + R('pv_rivalutazione') / 100, 2)} = ${fmtE(ren * (1 + R('pv_rivalutazione') / 100))}`], ['Moltiplicatore', nf(molt, 0)], ['Valore catastale', fmtE(base)]]; note.push({ t: 'Prezzo-valore: vale se l’acquirente è una persona fisica che non agisce come impresa e lo chiede al notaio. Nell’atto va comunque indicato il prezzo effettivo.' }); }
        if (!(base > 0)) return { errore: 'Inserisci il prezzo.' };
        const reg = Math.max(arr(base * aliq / 100), R('trasf_minimo')), ic = R('ipocat_fissa');
        if (arr(base * aliq / 100) < R('trasf_minimo')) note.push({ t: `L’imposta calcolata è inferiore al minimo di ${fmtE(R('trasf_minimo'))}.` });
        if (v.t_tipo === 'prima') note.push({ t: 'Agevolazione «prima casa»: residenza nel comune entro 18 mesi e nessun’altra abitazione acquistata con le agevolazioni (salvo vendita entro due anni).' });
        return { k: 'Imposte dovute', v: fmtE(reg + 2 * ic), sub: `Registro ${fmtP(aliq)} su ${fmtE(base)}`, kv: kvb.concat([['Imposta di registro', fmtE(reg)], ['Imposta ipotecaria', fmtE(ic)], ['Imposta catastale', fmtE(ic)]]), note: note.concat([{ t: 'Norma: ' + rif('1') + '. L’atto è esente da bollo, tributi speciali catastali e tasse ipotecarie.' }]) };
      }
      const can = num(v.l_canone), anni = Math.max(1, Math.round(num(v.l_anni) || 1)); if (!(can > 0)) return { errore: 'Inserisci il canone annuo.' };
      const aliq = v.l_tipo === 'strum' ? R('loc_strumentale') : v.l_tipo === 'rustico' ? R('loc_rustici') : R('loc_abitativa'), min = R('loc_minimo');
      note.push({ t: 'Con la cedolare secca l’imposta di registro non è dovuta.' });
      if (v.l_pag === 'annuo') {
        const y = Math.max(arr(can * aliq / 100), min), rows = []; for (let k = 1; k <= anni; k++) rows.push([String(k), fmtE(can), fmtP(aliq), fmtE(y)]);
        if (arr(can * aliq / 100) < min) note.push({ t: `Imposta annua inferiore al minimo: si paga ${fmtE(min)}.` });
        note.push({ t: 'Il primo anno si paga alla registrazione (entro 30 giorni); gli anni successivi entro 30 giorni dalla scadenza di ciascuna annualità.' });
        return { k: 'Imposta per il primo anno', v: fmtE(y), sub: `${fmtP(aliq)} del canone annuo · ${rif('5')}`, kv: [['Imposta annua', fmtE(y)], [`Totale in ${anni} anni`, fmtE(y * anni)]], note, dett: { titolo: 'Imposta per annualità', col: [{ l: 'Anno' }, { l: 'Canone', n: 1 }, { l: 'Aliquota', n: 1 }, { l: 'Imposta', n: 1 }], righe: rows.concat([['Totale', fmtE(can * anni), '', fmtE(y * anni)]]), cls: rows.map(() => '').concat(['tot']) } };
      }
      const sr = serie('tasso_legale', 'dal', 'tasso'), tl = (sr.filter(x => x.s <= d).pop() || sr[sr.length - 1] || { r: 0 }).r, lordo = can * anni * aliq / 100, rid = Math.min(100, tl / 2 * anni), tot = Math.max(arr(lordo * (1 - rid / 100)), min);
      note.push({ t: `Pagando per l’intera durata l’imposta si riduce della metà del tasso legale (${fmtP(tl)}) per il numero delle annualità: ${fmtP(rid)}.` });
      return { k: 'Imposta per l’intera durata', v: fmtE(tot), sub: `${anni} anni · riduzione ${fmtP(rid)}`, kv: [['Canoni dell’intera durata', fmtE(can * anni)], ['Imposta senza riduzione', fmtE(lordo)], ['Riduzione', fmtP(rid) + ' = ' + fmtE(lordo - tot)], ['Imposta dovuta', fmtE(tot)]], note: note.concat([{ t: 'Norma: ' + rif('5') + ', nota I.' }]) };
    } },
  /* ---------- SUCCESSIONI ---------- */
  { id: 'quote_ereditarie', cat: 'termini', titolo: 'Quote ereditarie', norma: 'artt. 536 ss. e 565 ss. c.c.', tabelle: [],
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
  { id: 'usufrutto', cat: 'termini', titolo: 'Usufrutto e nuda proprietà', norma: 'artt. 46 e 48 D.P.R. 131/1986', tabelle: ['usufrutto_eta', 'parametri'],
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
    } },];
/* ---------- codice fiscale, partita IVA, IBAN, imposta di registro ---------- */
const preg = k => memo('preg', () => { const m = {}; righe('imposta_registro').forEach(r => m[r.v.voce_id || r.id] = Number(r.v.valore)); return m; })[k];
const MESI_CF = 'ABCDEHLMPRST', MESI_IT = ['gennaio', 'febbraio', 'marzo', 'aprile', 'maggio', 'giugno', 'luglio', 'agosto', 'settembre', 'ottobre', 'novembre', 'dicembre'];
const CF_DISPARI = { 0: 1, 1: 0, 2: 5, 3: 7, 4: 9, 5: 13, 6: 15, 7: 17, 8: 19, 9: 21, A: 1, B: 0, C: 5, D: 7, E: 9, F: 13, G: 15, H: 17, I: 19, J: 21, K: 2, L: 4, M: 18, N: 20, O: 11, P: 3, Q: 6, R: 8, S: 12, T: 14, U: 16, V: 10, W: 22, X: 25, Y: 24, Z: 23 };
const valPari = ch => /\d/.test(ch) ? +ch : ch.charCodeAt(0) - 65;
function carControlloCF(s15) { let t = 0; for (let i = 0; i < s15.length; i++) t += i % 2 === 0 ? CF_DISPARI[s15[i]] : valPari(s15[i]); return String.fromCharCode(65 + t % 26); }
const cinIT = s => carControlloCF(s);
const normNome = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z]/g, '');
function lettereCF(s, nome) {
  const t = normNome(s); if (!t) return '';
  const cons = t.replace(/[AEIOU]/g, ''), voc = t.replace(/[^AEIOU]/g, '');
  if (nome && cons.length >= 4) return cons[0] + cons[2] + cons[3];
  return (cons + voc + 'XXX').slice(0, 3);
}
/* comuni nuovi, rinominati o soppressi dopo la preparazione dei file della pagina: li fornisce il server (elenco ISTAT) */
let caricamentoComuniAgg = null;
const comuniAgg = () => caricamentoComuniAgg || (caricamentoComuniAgg = S.modo === 'server' ? api('GET', 'comuni-aggiornamenti').catch(() => ({})) : Promise.resolve({}));
let caricamentoCodici = null;
function codiciCatastali() {
  if (S.codici) return S.codici;
  if (!caricamentoCodici) caricamentoCodici = Promise.all([caricaCodici(), comuniAgg()]).then(([d, ag]) => {
    if (ag && ag.aggiornato) {          // aggiornamenti ISTAT del server sopra l'elenco della pagina
      const m = new Map(d.comuni.map(c => [c[0], c.slice()]));
      (ag.modificati || []).forEach(x => { const c = m.get(x.c); if (c) { c[1] = x.n; c[2] = x.p; } });
      (ag.soppressi || []).forEach(x => { const c = m.get(x.c); if (c) c[3] = 1; });
      (ag.nuovi || []).forEach(x => m.set(x.c, [x.c, x.n, x.p, 0]));
      d = Object.assign({}, d, { comuni: [...m.values()] });
    }
    const extra = righe('codici_catastali').map(r => r.v);
    const comuni = d.comuni.map(([codice, nome, prov, sop]) => ({ codice, nome, prov, soppresso: !!sop }));
    const esteri = d.esteri.map(([codice, nome]) => ({ codice, nome, prov: '', estero: true }));
    extra.forEach(x => { const o = { codice: String(x.codice || '').toUpperCase().trim(), nome: String(x.denominazione || '').trim(), prov: String(x.provincia || '').toUpperCase().trim(), soppresso: x.stato === 'soppresso', estero: x.stato === 'estero' }; if (!o.codice || !o.nome) return; const L = o.estero ? esteri : comuni; const i = L.findIndex(y => y.codice === o.codice); if (i >= 0) L[i] = o; else L.push(o); });
    const cmp = (a, b) => a.nome.localeCompare(b.nome, 'it');
    comuni.sort(cmp); esteri.sort(cmp);
    S.codici = { comuni, esteri, perCodice: new Map(comuni.concat(esteri).map(x => [x.codice, x])), aggiornato: d.aggiornato };
    const dl = (id, L) => { let el = $(id); if (!el) { el = document.createElement('datalist'); el.id = id; document.body.append(el); } el.innerHTML = L.map(x => `<option value="${esc(etichettaLuogo(x))}"></option>`).join(''); };
    dl('dl-comuni', comuni); dl('dl-esteri', esteri); dl('dl-comuni-cf', comuni); dl('dl-esteri-cf', esteri);
    if (S.vista && S.vista.tipo === 'tool' && S.vista.id === 'cap') vistaTool(TOOL('cap'));
    else if (S.vista && S.vista.tipo === 'tool' && S.valori[S.vista.id]) calcolaTool(TOOL(S.vista.id), S.valori[S.vista.id]);
  }).catch(err => { caricamentoCodici = null; toast('Elenco dei codici catastali non disponibile: ' + err.message, true); });
  return null;
}
function caricaCodici() {
  if (window.CODICI_CATASTALI) return Promise.resolve(window.CODICI_CATASTALI);
  const url = document.body.dataset.codiciCatastali || 'codici-catastali.json';
  return fetch(url, { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('risposta ' + r.status); return r.json(); })
    .catch(() => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'codici-catastali.js'; s.onload = () => window.CODICI_CATASTALI ? ok(window.CODICI_CATASTALI) : ko(new Error('file non valido')); s.onerror = () => ko(new Error('file non trovato')); document.head.append(s); }));
}
/* ---------- storico dei comuni (denominazioni e province nel tempo) per il codice fiscale ---------- */
let caricamentoStorici = null;
function comuniStorici() {
  if (S.storici) return S.storici;
  if (!caricamentoStorici) caricamentoStorici = (window.COMUNI_STORICI ? Promise.resolve(window.COMUNI_STORICI)
    : fetch(document.body.dataset.comuniStorici || 'comuni-storici.json', { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('risposta ' + r.status); return r.json(); })
      .catch(() => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'comuni-storici.js'; s.onload = () => window.COMUNI_STORICI ? ok(window.COMUNI_STORICI) : ko(new Error('file non valido')); s.onerror = () => ko(new Error('file non trovato')); document.head.append(s); })))
    .then(d => { S.storici = d.comuni; S.luoghiCF = null; if (S.vista && S.vista.tipo === 'tool' && S.vista.id === 'codice_fiscale') ricalcolaVista(); })
    .catch(err => { caricamentoStorici = null; console.warn('Storico dei comuni non disponibile: ' + err.message); });
  return null;
}
/* elenco dei luoghi per il codice fiscale: quelli attuali più i comuni e gli Stati non più esistenti */
function luoghiCF(C) {
  const H = S.storici;
  if (S.luoghiCF && S.luoghiCF.base === C && S.luoghiCF.conStorico === !!H) return S.luoghiCF;
  const comuni = C.comuni.slice(), esteri = C.esteri.slice(), perCodice = new Map(C.perCodice);
  if (H) for (const [codice, vv] of Object.entries(H)) {
    if (perCodice.has(codice)) continue;
    const u = vv[vv.length - 1], o = codice[0] === 'Z' ? { codice, nome: u[0], prov: '', estero: true, storico: true } : { codice, nome: u[0], prov: u[1], soppresso: true, storico: true };
    (o.estero ? esteri : comuni).push(o); perCodice.set(codice, o);
  }
  const cmp = (a, b) => a.nome.localeCompare(b.nome, 'it'); comuni.sort(cmp); esteri.sort(cmp);
  const dl = (id, L) => { let el = $(id); if (!el) { el = document.createElement('datalist'); el.id = id; document.body.append(el); } el.innerHTML = L.map(x => `<option value="${esc(etichettaLuogo(x))}"></option>`).join(''); };
  dl('dl-comuni-cf', comuni); dl('dl-esteri-cf', esteri);
  return (S.luoghiCF = { comuni, esteri, perCodice, aggiornato: C.aggiornato, base: C, conStorico: !!H });
}
const dataIso = d => d.toISOString().slice(0, 10), dataIt = s => s ? s.split('-').reverse().join('/') : '';
/* nome e provincia del luogo alle date indicate; avvisa se a quelle date il codice non era in uso */
function storiaLuogo(L, date, kv, note) {
  const H = S.storici && S.storici[L.codice]; if (!H) return;
  const trova = d => H.find(x => (!x[2] || x[2] <= d) && (!x[3] || d <= x[3]));
  const ris = date.map(d => ({ d, r: trova(dataIso(d)) })), validi = ris.filter(x => x.r);
  if (validi.length) {
    const oggi_ = L.nome + (L.prov ? ' (' + L.prov + ')' : ''), nome = r => r[0] + (r[1] ? ' (' + r[1] + ')' : '');
    const diversi = validi.filter(x => nome(x.r) !== oggi_);
    if (diversi.length) kv.push(['Alla data di nascita', diversi.map(x => nome(x.r) + (date.length > 1 ? ' se nato/a il ' + fS(x.d) : '')).join(' · ')]);
    const r = validi[0].r;
    if (L.storico) note.push({ t: `${r[0]} non esiste più: il codice ${L.codice} era in uso ${r[2] ? 'dal ' + dataIt(r[2]) + ' ' : ''}${r[3] ? 'al ' + dataIt(r[3]) : ''}.`, ok: 1 });
    return;
  }
  const primo = H[0], ult = H[H.length - 1], d0 = dataIso(date[date.length - 1]), d1 = dataIso(date[0]);
  if (primo[2] && d1 < primo[2]) note.push({ t: `Alla data di nascita il codice ${L.codice} non era ancora in uso (lo è dal ${dataIt(primo[2])}): verifica il comune di nascita di allora.` });
  else if (ult[3] && d0 > ult[3]) note.push({ t: `${ult[0]} è stato soppresso o ha cambiato codice il ${dataIt(ult[3])}: per chi è nato dopo si usa il codice del comune subentrato.` });
}
const etichettaLuogo = x => x.estero ? x.nome : `${x.nome} (${x.prov})${x.soppresso ? ' – soppresso' : ''}`;
function trovaLuogo(testo, L) {
  const t = String(testo || '').trim(); if (!t) return { errore: 'Scegli il luogo di nascita dall’elenco.' };
  const esatto = L.filter(x => etichettaLuogo(x).toLowerCase() === t.toLowerCase()); if (esatto.length) return { r: esatto[0] };
  const m = t.match(/^(.*?)\s*\(([A-Za-z]{2})\)/), nome = normNome(m ? m[1] : t.replace(/\s+–\s+soppresso$/i, '')), prov = m ? m[2].toUpperCase() : '';
  const cod = t.toUpperCase().match(/^[A-Z]\d{3}$/); if (cod) { const x = L.find(y => y.codice === cod[0]); if (x) return { r: x }; }
  let c = L.filter(x => normNome(x.nome) === nome && (!prov || x.prov === prov));
  if (c.length > 1) { const att = c.filter(x => !x.soppresso); if (att.length === 1) c = att; }
  if (c.length === 1) return { r: c[0] };
  if (c.length > 1) return { errore: 'Più luoghi con questo nome: ' + c.map(etichettaLuogo).join('; ') + '. Scegli dall’elenco.' };
  const simili = L.filter(x => normNome(x.nome).startsWith(nome.slice(0, 4))).slice(0, 5).map(etichettaLuogo);
  return { errore: `«${t}» non è nell’elenco.` + (simili.length ? ' Forse: ' + simili.join('; ') + '.' : '') };
}
const OMO = 'LMNPQRSTUV';
function decodificaCF(input, C) {
  const cf = String(input || '').toUpperCase().replace(/\s/g, '');
  if (!cf) return { errore: 'Inserisci il codice fiscale.' };
  if (/^\d{11}$/.test(cf)) { const c = controlloPIVA(cf); return { k: 'Codice fiscale numerico', v: c.ok ? 'Formalmente corretto' : 'Non valido', sub: cf, kv: [['Tipo', 'Società, ente o codice provvisorio (11 cifre)'], ['Cifra di controllo', c.cc === null ? '—' : `${cf[10]} (attesa ${c.cc})`]], note: c.msg.map(t => ({ t, ok: c.ok ? 1 : 0 })) }; }
  if (!/^[A-Z]{6}[0-9LMNPQRSTUV]{2}[ABCDEHLMPRST][0-9LMNPQRSTUV]{2}[A-Z][0-9LMNPQRSTUV]{3}[A-Z]$/.test(cf)) return { k: 'Esito', v: 'Codice non valido', sub: cf, kv: [['Lunghezza', cf.length + ' caratteri (attesi 16)']], note: [{ t: 'Il formato non corrisponde a quello di un codice fiscale: 6 lettere, 2 cifre, 1 lettera, 2 cifre, 1 lettera, 3 cifre, 1 lettera.' }] };
  const norm = cf.split('').map((ch, i) => [6, 7, 9, 10, 12, 13, 14].includes(i) && OMO.includes(ch) ? String(OMO.indexOf(ch)) : ch).join(''), omocodia = norm !== cf;
  const cc = carControlloCF(cf.slice(0, 15)), okCC = cc === cf[15];
  const yy = +norm.slice(6, 8), mese = MESI_CF.indexOf(norm[8]), g0 = +norm.slice(9, 11), F = g0 > 40, gg = F ? g0 - 40 : g0, annoOra = oggi().getUTCFullYear() % 100;
  const anni = yy <= annoOra ? [2000 + yy, 1900 + yy] : [1900 + yy];
  const dataOk = gg >= 1 && gg <= 31 && new Date(Date.UTC(anni[0], mese, gg)).getUTCDate() === gg;
  const L = C.perCodice.get(norm.slice(11, 15));
  const note = [], storia = [];
  if (L && dataOk) storiaLuogo(L, anni.map(a => new Date(Date.UTC(a, mese, gg))), storia, note);
  if (!okCC) note.push({ t: `Il carattere di controllo non corrisponde: è ${cf[15]}, dovrebbe essere ${cc}. Probabile errore di battitura.` });
  if (!dataOk) note.push({ t: 'Il giorno di nascita non è valido.' });
  if (!L) note.push({ t: `Codice di luogo ${norm.slice(11, 15)} non presente nell’elenco. Si può aggiungere nella tabella «Codici catastali: integrazioni».` });
  if (omocodia) note.push({ t: 'Codice con omocodia: alcune cifre sono sostituite da lettere, come fa l’Agenzia delle Entrate quando due persone avrebbero lo stesso codice.', ok: 1 });
  if (anni.length > 1) note.push({ t: `L’anno può essere ${anni[1]} o ${anni[0]}: il codice riporta solo le ultime due cifre.` });
  const ok = okCC && dataOk;
  if (ok) note.unshift({ t: 'Codice formalmente corretto. Il controllo non verifica che il codice sia stato davvero attribuito.', ok: 1 });
  return { k: 'Esito', v: ok ? 'Codice formalmente corretto' : 'Codice non valido', sub: cf,
    kv: [['Sesso', F ? 'Femmina' : 'Maschio'], ['Data di nascita', dataOk ? anni.slice().reverse().map(a => fS(new Date(Date.UTC(a, mese, gg)))).join(' oppure ') : '—'], ['Luogo di nascita', L ? `${etichettaLuogo(L)}${L.estero ? ' · Stato estero' : ''} · ${L.codice}` : norm.slice(11, 15) + ' (non trovato)'], ...storia, ['Lettere del cognome', cf.slice(0, 3)], ['Lettere del nome', cf.slice(3, 6)], ['Carattere di controllo', cf[15] + (okCC ? ' corretto' : ` errato (atteso ${cc})`)]], note };
}
function controlloPIVA(n) {
  const msg = []; if (!/^\d{11}$/.test(n)) return { ok: false, cc: null, uff: '', msg: ['La partita IVA italiana è formata da 11 cifre.'] };
  let s = 0; for (let i = 0; i < 10; i++) { let x = +n[i]; if (i % 2 === 1) { x *= 2; if (x > 9) x -= 9; } s += x; }
  const cc = (10 - s % 10) % 10, uff = n.slice(7, 10), u = +uff, uffOk = (u >= 1 && u <= 100) || u === 120 || u === 121 || u === 888 || u === 999;
  if (cc !== +n[10]) msg.push(`L’ultima cifra dovrebbe essere ${cc}: probabile errore di battitura.`);
  if (/^0{7}/.test(n)) msg.push('Le prime sette cifre (numero progressivo) non possono essere tutte zero.');
  if (!uffOk) msg.push(`Il codice dell’ufficio (${uff}) non è tra quelli previsti.`);
  const ok = !msg.length; if (ok) msg.push('Cifra di controllo e codice dell’ufficio corretti.');
  return { ok, cc, uff: uff + (u === 999 ? ' (attribuita d’ufficio)' : u === 888 ? ' (codice provvisorio)' : u >= 120 ? ' (soggetti non residenti)' : ''), msg };
}
const PAESI_IVA = [['IT', 'Italia'], ['AT', 'Austria'], ['BE', 'Belgio'], ['BG', 'Bulgaria'], ['CY', 'Cipro'], ['HR', 'Croazia'], ['DK', 'Danimarca'], ['EE', 'Estonia'], ['FI', 'Finlandia'], ['FR', 'Francia'], ['DE', 'Germania'], ['EL', 'Grecia'], ['IE', 'Irlanda'], ['XI', 'Irlanda del Nord'], ['LV', 'Lettonia'], ['LT', 'Lituania'], ['LU', 'Lussemburgo'], ['MT', 'Malta'], ['NL', 'Paesi Bassi'], ['PL', 'Polonia'], ['PT', 'Portogallo'], ['CZ', 'Repubblica Ceca'], ['RO', 'Romania'], ['SK', 'Slovacchia'], ['SI', 'Slovenia'], ['ES', 'Spagna'], ['SE', 'Svezia'], ['HU', 'Ungheria']];
function viesBox(paese, n, vr) {
  if (S.modo !== 'server') return '';
  return `<button class="btn b-doc" type="button" data-vies="${esc(paese)}|${esc(n)}">${svg('i-sync')}${vr ? 'Verifica di nuovo nel VIES' : 'Verifica nell’archivio VIES'}</button>`;
}
async function verificaVies(e) {
  const b = e.target.closest('[data-vies]'); if (!b || b.disabled || (e.type === 'pointerdown' && e.button !== 0)) return;
  const [paese, n] = b.dataset.vies.split('|'); if (verificaVies.inCorso === paese + n) return; verificaVies.inCorso = paese + n; b.disabled = true; b.lastChild.textContent = 'Verifica in corso…';
  try { const r = await api('GET', `vies?paese=${encodeURIComponent(paese)}&numero=${encodeURIComponent(n)}`); S.vies[paese + n] = r; }
  catch (err) { S.vies[paese + n] = { errore: err.message }; }
  verificaVies.inCorso = null;
  if (S.vista && S.vista.tipo === 'tool') calcolaTool(TOOL(S.vista.id), S.valori[S.vista.id]);
}
document.addEventListener('pointerdown', verificaVies); document.addEventListener('click', verificaVies);
/* ---------- banca dati LEI (GLEIF) e collegamenti alle verifiche manuali ---------- */
const GLEIF = 'https://api.gleif.org/api/v1';
const qGl = s => s.replace(/\[/g, '%5B').replace(/\]/g, '%5D');
function gleif(path) {
  const k = 'gleif:' + path; if (cacheNT.has(k)) return cacheNT.get(k);
  const p = S.modo === 'server'
    ? api('GET', 'gleif?percorso=' + encodeURIComponent(path)).then(j => j.nontrovato ? null : j)   // dentro GSL la richiesta parte dal server
    : fetch(GLEIF + qGl(path), { headers: { Accept: 'application/vnd.api+json' } }).then(r => { if (r.status === 404) return null; if (!r.ok) throw new Error('GLEIF ha risposto ' + r.status); return r.json(); });
  cacheNT.set(k, p); p.catch(() => cacheNT.delete(k)); return p;
}
const dRoma = s => s ? new Date(s).toLocaleDateString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric' }) : '';
const STATI_LEI = { ISSUED: 'valido', LAPSED: 'scaduto, non rinnovato', RETIRED: 'ritirato', MERGED: 'impresa fusa', ANNULLED: 'annullato', PENDING_TRANSFER: 'in trasferimento', PENDING_ARCHIVAL: 'in archiviazione', DUPLICATE: 'duplicato' };
const paeseGl = p => p === 'EL' ? 'GR' : p === 'XI' ? 'GB' : p;
const indirizzoGl = a => a ? [(a.addressLines || []).join(', '), [a.postalCode, a.city, a.region && /^IT-/.test(a.region) ? '(' + a.region.slice(3) + ')' : ''].filter(Boolean).join(' '), a.country && a.country !== 'IT' ? a.country : ''].filter(Boolean).join(' – ') : '';
function ricalcolaVista() { if (S.vista && S.vista.tipo === 'tool') calcolaTool(TOOL(S.vista.id), S.valori[S.vista.id]); }
async function cercaLei(paese, n) {
  const key = paese + n; if (S.lei[key]) return; S.lei[key] = { stato: 'carico' };
  try {
    const j = await gleif(`/lei-records?filter[entity.registeredAs]=${encodeURIComponent(n)}&filter[entity.legalAddress.country]=${paeseGl(paese)}&page[size]=3`);
    const r = (j && j.data || [])[0];
    if (!r) S.lei[key] = { stato: 'nessuno' };
    else {
      const a = r.attributes, e = a.entity; let forma = e.legalForm && e.legalForm.id;
      try { if (forma && !/^(8888|9999)$/.test(forma)) { const f = await gleif('/entity-legal-forms/' + forma); const nm = (f && f.data.attributes.names) || []; forma = (nm.find(x => /^it/i.test(x.language || x.languageCode || '')) || nm[0] || {}).localName || forma; } else forma = (e.legalForm && e.legalForm.other) || ''; } catch (x) { /* forma non decodificata */ }
      let figli = null, padre = null;
      try { const c = await gleif(`/lei-records/${a.lei}/direct-children?page[size]=5`); if (c) figli = { n: c.meta.pagination.total, nomi: c.data.map(x => x.attributes.entity.legalName.name) }; } catch (x) { /* nessuna controllata */ }
      try { const pp = await gleif(`/lei-records/${a.lei}/direct-parent`); padre = pp && pp.data ? pp.data.attributes.entity.legalName.name : null; } catch (x) { /* nessuna controllante */ }
      S.lei[key] = { stato: 'ok', lei: a.lei, nome: e.legalName.name, forma, statoEnt: e.status, reg: e.registeredAt && e.registeredAt.id, regN: e.registeredAs, sede: indirizzoGl(e.legalAddress), dir: indirizzoGl(e.headquartersAddress), costituz: e.creationDate, statoLei: a.registration.status, rinnovo: a.registration.nextRenewalDate, agg: a.registration.lastUpdateDate, figli, padre };
    }
  } catch (err) { S.lei[key] = { stato: 'errore', msg: err.message }; }
  ricalcolaVista();
}
/* ---------- competenza territoriale e CAP ---------- */
let caricamentoCompetenza = null;
function competenzaTerritoriale() {
  if (S.competenza) return S.competenza;
  if (!caricamentoCompetenza) caricamentoCompetenza = (window.COMPETENZA_TERRITORIALE ? Promise.resolve(window.COMPETENZA_TERRITORIALE)
    : fetch('competenza-territoriale.json', { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('risposta ' + r.status); return r.json(); })
      .catch(() => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'competenza-territoriale.js'; s.onload = () => window.COMPETENZA_TERRITORIALE ? ok(window.COMPETENZA_TERRITORIALE) : ko(new Error('file non valido')); s.onerror = () => ko(new Error('file non trovato')); document.head.append(s); })))
    .then(d => comuniAgg().then(ag => {   // un comune nuovo prende gli uffici del comune d'origine
      (ag.nuovi || []).forEach(x => { if (!d.comuni[x.c]) { const o = (x.da || []).find(c => d.comuni[c]); if (o) d.comuni[x.c] = d.comuni[o]; } });
      return d;
    }))
    .then(d => { S.competenza = d; ricalcolaVista(); })
    .catch(err => { caricamentoCompetenza = null; toast('Dati di competenza non disponibili: ' + err.message, true); });
  return null;
}
let caricamentoCap = null;
function capDati() {
  if (S.capDati) return S.capDati;
  if (!caricamentoCap) caricamentoCap = (window.CAP_COMUNI ? Promise.resolve(window.CAP_COMUNI)
    : fetch('cap-comuni.json', { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('risposta ' + r.status); return r.json(); })
      .catch(() => new Promise((ok, ko) => { const s = document.createElement('script'); s.src = 'cap-comuni.js'; s.onload = () => window.CAP_COMUNI ? ok(window.CAP_COMUNI) : ko(new Error('file non valido')); s.onerror = () => ko(new Error('file non trovato')); document.head.append(s); })))
    .then(d => { S.capDati = d; if (S.vista && S.vista.tipo === 'tool' && S.vista.id === 'cap') vistaTool(TOOL('cap')); })
    .catch(err => { caricamentoCap = null; toast('Elenco dei CAP non disponibile: ' + err.message, true); });
  return null;
}
/* Comune scelto: dati del CAP e se serve l'indirizzo. undefined finché i dati non sono caricati o il comune non è riconosciuto. */
function capComune(testo) {
  const C = S.codici, D = S.capDati; if (!C || !D || !String(testo || '').trim()) return undefined;
  const L = trovaLuogo(testo, C.comuni); if (L.errore) return { errore: L.errore };
  let oggi = null, cod = L.r.codice;
  if (L.r.soppresso && S.competenza && S.competenza.comuni[cod] && S.competenza.comuni[cod].v) { cod = S.competenza.comuni[cod].v; oggi = C.perCodice.get(cod) || null; }
  const dati = D.comuni[cod];
  return { luogo: L.r, oggi, dati, zona: !!(dati && dati.z) };
}
/* uffici ricavati dal circondario, dal distretto, dalla provincia o dalla regione del comune */
const ART_REG = { Piemonte: 'del Piemonte', "Valle d'Aosta": "della Valle d'Aosta", Lombardia: 'della Lombardia', Veneto: 'del Veneto', 'Friuli-Venezia Giulia': 'del Friuli-Venezia Giulia', Liguria: 'della Liguria', 'Emilia-Romagna': "dell'Emilia-Romagna", Toscana: 'della Toscana', Umbria: "dell'Umbria", Marche: 'delle Marche', Lazio: 'del Lazio', Abruzzo: "dell'Abruzzo", Molise: 'del Molise', Campania: 'della Campania', Puglia: 'della Puglia', Basilicata: 'della Basilicata', Calabria: 'della Calabria', Sicilia: 'della Sicilia', Sardegna: 'della Sardegna' };
function altriUffici(K, rec, cm, kv, note) {
  const A = K.altri, U = K.uffici, uniq = a => [...new Set(a.filter(Boolean))], j = a => uniq(a).join(' · ') || '—';
  const tt = rec.t.length ? rec.t : [], corti = [...new Set(tt.map(i => K.corte[i]).filter(x => x !== undefined))];
  const perLegge = i => (rec.p && rec.l && rec.l.length ? rec.l : [i]);   // tribunali in proroga: uffici della tabella di legge
  const da = (mappa, i) => mappa[i] || perLegge(i).map(x => mappa[x]).find(Boolean) || '';
  const dist = corti.map(c => A.dist[c]).filter(Boolean), citta = dist.map(d => d.c);
  const sigla = rec.ps || cm.prov, hp = A.hprov[rec.h || A.hp[sigla]] || {}, reg = rec.rg || A.reg[sigla] || hp.r || '', regN = reg.split('/')[0];
  const r = [];
  const via = (pref, x) => String(x || '').replace(new RegExp('^' + pref + ' di '), '');
  r.push(['Procura della Repubblica', j(tt.map(i => 'presso il ' + U[i]))]);
  r.push(['Procura generale', j(corti.map(c => 'presso la ' + U[c]))]);
  r.push(['Tribunale per i minorenni', j(citta)]);
  r.push(['Procura per i minorenni', j(citta.map(c => 'presso il Tribunale per i minorenni di ' + c))]);
  r.push(['Tribunale di sorveglianza', j(tt.map(i => via('Tribunale di sorveglianza', da(A.tsorv, i))))]);
  r.push(['Ufficio di sorveglianza', j(tt.map(i => via('Ufficio di sorveglianza', da(A.sorv, i))))]);
  const ass = tt.map(i => via("Corte d'assise", da(A.assise, i)));
  r.push(['Corte d’assise', ass.some(Boolean) ? j(ass) : 'non indicata nella tabella N: verificare']);
  r.push(['Corte d’assise d’appello', j(citta)]);
  r.push(['Ufficiali giudiziari (UNEP)', j(tt.map(i => 'UNEP presso il ' + U[i]))]);
  const regImp = reg.startsWith('Valle') ? 'Torino' : A.capoluoghi[reg];
  const impSede = i => { const d = A.dist[K.corte[i]] || {}, rt = A.treg[i] || reg; return d.imp || (rt.startsWith('Valle') ? 'Torino' : A.capoluoghi[rt]) || regImp; };
  r.push(['Sezione specializzata imprese', j(tt.map(i => 'presso il Tribunale di ' + impSede(i)))]);
  const capo = A.capoluoghi[reg] || '';
  let tar;
  if (reg.startsWith('Trentino')) tar = hp.tar === 'Bolzano' ? 'Tribunale regionale di giustizia amministrativa, sezione autonoma di Bolzano' : 'Tribunale regionale di giustizia amministrativa di Trento';
  else tar = (hp.tar && !rec.rg) ? `${regN}, sezione staccata di ${hp.tar}` : `${regN} (${capo})`;
  r.push(['TAR', tar]);
  r.push(['Corte di giustizia tributaria di primo grado', hp.cgt || '—']);
  r.push(['Corte di giustizia tributaria di secondo grado', reg.startsWith('Trentino') ? (hp.cgt || 'Trento') : `${regN} (${capo})`]);   // sede nel capoluogo di regione (art. 1 c. 1 D.Lgs. 175/2024)
  const usi = A.usi[reg]; if (usi) r.push(['Commissario per gli usi civici', usi]);
  kv.push(...r);
  const est = uniq(dist.map(d => d.e)), anti = uniq(dist.map(d => d.a));
  note.push({ t: `Sezioni specializzate in materia di impresa: per le cause con società con sede all’estero è competente ${est.map(x => 'Tribunale di ' + x).join(' o ')}; per le cause antitrust (art. 3, comma 1, lett. c e d, D.Lgs. 168/2003) ${anti.map(x => 'Tribunale di ' + x).join(' o ')}. In appello, la sezione della corte d’appello della stessa sede.`, ok: 1 });
  if (rec.rg || (hp.r && reg && hp.r !== reg)) note.push({ t: 'Il comune ha cambiato provincia o regione: per TAR e giustizia tributaria verifica l’ufficio competente.' });
  note.push({ t: 'Tribunale per i minorenni: dal 18/10/2027 è previsto il passaggio al tribunale per le persone, per i minorenni e per le famiglie (D.Lgs. 149/2022, termine più volte rinviato). Le corti di giustizia tributaria di secondo grado possono avere sezioni staccate (art. 1, comma 2, D.Lgs. 175/2024).' });
  note.push({ t: 'Fonti degli altri uffici: ' + Object.values(A.fonti).join('; ') + '.', ok: 1 });
}
let ultimaRicercaCap = 0;
async function cercaCap(e) {
  const b = e.target.closest('[data-cap]'); if (!b || (e.type === 'pointerdown' && e.button !== 0)) return;
  const key = b.dataset.cap, [via, com] = key.split('|');
  if (S.capRis[key] && S.capRis[key].stato === 'carico') return;
  const m = com.match(/^(.*?)\s*\(([a-z]{2})\)/i), comune = (m ? m[1] : com.replace(/\s+–\s+soppresso$/i, '')).trim();
  S.capRis[key] = { stato: 'carico' }; ricalcolaVista();
  /* dentro GSL: 1) posizione del civico nell'ANNCSU + tratti di strada di OpenStreetMap; 2) Openapi Geocoding (entro il limite mensile); 3) OpenStreetMap */
  let avviso = '', anncsuIncerto = null;
  const pc = via.match(/^(.*?)[\s,]+(\d{1,5})\s*(?:\/\s*)?([a-z]{1,3}|bis|ter)?\s*$/i);
  if (S.modo === 'server' && pc) {
    try {
      const i = capComune(com), cod = i && (i.oggi || i.luogo) && (i.oggi || i.luogo).codice;
      // il server cerca il civico nell'ANNCSU e il CAP del tratto di via su OpenStreetMap
      const a = cod ? await api('GET', `civico?comune=${cod}&nome=${encodeURIComponent(comune)}&via=${encodeURIComponent(pc[1])}&civico=${pc[2]}&esponente=${encodeURIComponent(pc[3] || '')}`) : null;
      if (a && a.stato === 'ok' && a.lat != null) {
        const t = a.cap ? { cap: a.cap, dist: a.distanza, zona: a.zona || '', alt: a.alt || [] } : null;
        if (t && t.alt.length) anncsuIncerto = { a, t };
        else if (t) {
          const nomeVia = a.strada.toLowerCase().replace(/(^|\s|')(\p{L})/gu, (x, p, c) => p + c.toUpperCase());
          S.capRis[key] = { stato: 'ok', fonte: 'anncsu', vicino: a.vicino, distanza: t.dist, ris: [{ cap: t.cap, via: nomeVia, civico: a.civico, zona: t.zona, comune, prov: m ? m[2].toUpperCase() : '', indirizzo: `${nomeVia} ${a.civico}, ${t.cap} ${comune}` }] };
          ricalcolaVista(); return;
        }
      }
    } catch (err) { /* si passa alla fonte successiva */ }
  }
  if (S.modo === 'server') {
    try {
      const o = await api('GET', 'cap?indirizzo=' + encodeURIComponent([via, comune + (m ? ' ' + m[2] : ''), 'Italia'].filter(Boolean).join(', ')));
      if (o.stato === 'ok' && o.cap) {
        const ind = [[o.via, o.civico].filter(Boolean).join(' '), [o.cap, o.comune, o.prov].filter(Boolean).join(' ')].filter(Boolean).join(', ');
        S.capRis[key] = { stato: 'ok', fonte: 'openapi', usate: o.usate, limite: o.limite, ris: [{ cap: o.cap, via: o.via, civico: o.civico, zona: o.zona, comune: o.comune, prov: o.prov, indirizzo: ind }] };
        ricalcolaVista(); return;
      }
      avviso = { esaurito: `Raggiunto il limite mensile di ${o.limite || 1000} ricerche gratuite con Openapi: risultato da OpenStreetMap.`, non_configurato: '', non_trovato: 'Openapi non ha trovato l’indirizzo: risultato da OpenStreetMap.',
        non_autorizzato: 'Openapi ha rifiutato il token: risultato da OpenStreetMap. Avvisa il gestore.' }[o.stato];
      if (avviso === undefined) avviso = 'Openapi non disponibile' + (o.messaggio ? ' (' + o.messaggio + ')' : '') + ': risultato da OpenStreetMap.';
      if (o.stato === 'ok') avviso = 'Openapi non ha indicato il CAP: risultato da OpenStreetMap.';
    } catch (err) { avviso = 'Openapi non disponibile: risultato da OpenStreetMap.'; }
  }
  if (anncsuIncerto) {
    const { a, t } = anncsuIncerto, nomeVia = a.strada.toLowerCase().replace(/(^|\s|')(\p{L})/gu, (x, p, c) => p + c.toUpperCase());
    S.capRis[key] = { stato: 'ok', fonte: 'anncsu', vicino: a.vicino, avviso, ris: [t.cap].concat(t.alt).map(c => ({ cap: c, via: nomeVia, civico: '', zona: t.zona, comune, prov: m ? m[2].toUpperCase() : '', indirizzo: `${nomeVia} ${a.civico}, ${comune}` })) };
    ricalcolaVista(); return;
  }
  const qOsm = [via, comune, m ? m[2] : '', 'Italia'].filter(Boolean).join(', ');
  if (S.modo === 'server') {   // dentro GSL anche OpenStreetMap si interroga dal server
    try {
      const o = await api('GET', 'osm?q=' + encodeURIComponent(qOsm));
      if (o.stato !== 'ok') throw new Error(o.messaggio || 'OpenStreetMap non disponibile');
      S.capRis[key] = { stato: 'ok', ris: o.risultati, avviso };
    } catch (err) { S.capRis[key] = { stato: 'errore', msg: err.message, avviso }; }
    ricalcolaVista(); return;
  }
  const attesa = Math.max(0, 1100 - (Date.now() - ultimaRicercaCap)); if (attesa) await new Promise(ok => setTimeout(ok, attesa)); ultimaRicercaCap = Date.now();
  try {
    const q = new URLSearchParams({ format: 'jsonv2', addressdetails: '1', countrycodes: 'it', limit: '10', 'accept-language': 'it', q: [via, comune, m ? m[2] : '', 'Italia'].filter(Boolean).join(', ') });
    const r = await fetch('https://nominatim.openstreetmap.org/search?' + q, { headers: { Accept: 'application/json' } });
    if (!r.ok) throw new Error('OpenStreetMap ha risposto ' + r.status);
    const j = await r.json();
    S.capRis[key] = { stato: 'ok', ris: j.filter(x => x.address).map(x => { const a = x.address; return { cap: a.postcode || '', via: a.road || a.pedestrian || a.square || '', civico: a.house_number || '', zona: a.suburb || a.quarter || a.neighbourhood || a.hamlet || a.village || '', comune: a.city || a.town || a.village || a.municipality || '', prov: a.county || '', indirizzo: x.display_name }; }), avviso };
  } catch (err) { S.capRis[key] = { stato: 'errore', msg: err.message, avviso }; }
  ricalcolaVista();
}
/* ---------- importi liquidati dall'Agenzia delle Entrate per gli atti giudiziari (servizio pubblico, letto dal server) ---------- */
S.ade = { uffici: null, estremi: {}, ris: {} };
const adeCodice = t => { const m = String(t || '').match(/·\s*([A-Z0-9]{3})\s*$/) || String(t || '').trim().toUpperCase().match(/^([A-Z0-9]{3})$/); return m ? m[1] : ''; };
/* elenco degli uffici dell'Agenzia come opzioni del menu a tendina (null finché non è caricato) */
function adeUffici() {
  if (S.modo !== 'server') return null;
  if (Array.isArray(S.ade.uffici)) return S.ade.uffici;
  if (S.ade.uffici === 'carico') return null;
  S.ade.uffici = 'carico';
  api('GET', 'tassazione?azione=uffici').then(o => {
    if (o.stato !== 'ok') throw new Error(o.messaggio || 'servizio non disponibile');
    S.ade.uffici = [['', '— scegli l’ufficio —']].concat(o.uffici.map(([c, n]) => [c, n.replace(/\s+/g, ' ')]));
    if (S.vista && S.vista.tipo === 'tool' && S.vista.id === 'registro') vistaTool(TOOL('registro'));
  }).catch(err => { S.ade.uffici = null; toast('Elenco degli uffici dell’Agenzia non disponibile: ' + err.message, true); });
  return null;
}
function adeEstremi(cod) {
  if (!cod || S.modo !== 'server') return null;
  const e = S.ade.estremi[cod]; if (e) return e === 'carico' ? null : e;
  S.ade.estremi[cod] = 'carico';
  api('GET', 'tassazione?azione=estremi&ufficio=' + cod).then(o => {
    if (o.stato !== 'ok') throw new Error(o.messaggio || 'servizio non disponibile');
    S.ade.estremi[cod] = { enti: o.enti, anni: o.anni, nature: o.nature };
    if (S.vista && S.vista.tipo === 'tool' && S.vista.id === 'registro') vistaTool(TOOL('registro')); else ricalcolaVista();   // ridisegna gli elenchi
  }).catch(err => { delete S.ade.estremi[cod]; toast('Dati dell’ufficio non disponibili: ' + err.message, true); });
  return null;
}
function verificaTassazione(v) {
  const fonte = { t: 'Dati del servizio pubblico dell’Agenzia delle Entrate «Calcolo degli importi per la tassazione degli atti giudiziari». Il pagamento si esegue con modello F24, anche dal sito dell’Agenzia.', ok: 1 };
  if (S.modo !== 'server') return { k: 'Importo liquidato', v: 'Disponibile in GSL', sub: 'Verifica sull’Agenzia delle Entrate', kv: [], note: [{ t: 'La verifica dell’importo liquidato interroga l’Agenzia delle Entrate tramite il server di GSL: in questa anteprima non è disponibile.' }] };
  adeUffici();
  const cod = adeCodice(v.a_uff);
  if (!cod) return { errore: Array.isArray(S.ade.uffici) ? 'Scegli l’ufficio dell’Agenzia delle Entrate.' : 'Caricamento dell’elenco degli uffici dell’Agenzia…' };
  if (!adeEstremi(cod)) return { errore: 'Caricamento degli uffici giudiziari collegati…' };
  const num = String(v.a_num || '').trim();
  if (!/^\d{1,9}$/.test(num)) return { errore: 'Inserisci il numero del provvedimento (solo cifre).' };
  const key = [cod, v.a_ente, v.a_anno, v.a_nat, num].join('|'), R = S.ade.ris[key];
  const btn = `<button class="btn b-doc" type="button" data-ade="${esc(key)}">${svg('i-sync')}${R && R.stato !== 'carico' ? 'Verifica di nuovo' : 'Verifica sull’Agenzia delle Entrate'}</button>`;
  const E = S.ade.estremi[cod], nome = (L, c) => ((L || []).find(x => x[0] === c) || [c, c])[1];
  const sub = `${nome(E.nature, v.a_nat).replace(/^[A-Z]{2} - /, '')} n. ${num}/${v.a_anno} · ${nome(E.enti, v.a_ente).replace(/^\d{3} - /, '')}`;
  if (!R) return { k: 'Importo liquidato', v: '—', sub, kv: [], note: [{ t: 'Premi «Verifica sull’Agenzia delle Entrate»: la ricerca parte solo su richiesta.', ok: 1 }, fonte], azione: btn };
  if (R.stato === 'carico') return { k: 'Importo liquidato', v: 'Ricerca in corso…', sub, kv: [], note: [fonte], azione: `<button class="btn b-doc" type="button" disabled>${svg('i-sync')}Ricerca in corso…</button>` };
  if (R.stato !== 'ok') return { k: 'Importo liquidato', v: R.stato === 'non_trovato' ? 'Non trovato' : '—', sub, kv: [],
    note: [{ t: R.stato === 'non_trovato' ? 'Provvedimento non trovato: controlla gli estremi. Può anche darsi che l’atto non sia ancora arrivato all’ufficio o non sia stato ancora tassato.' : 'Verifica non riuscita: ' + (R.messaggio || 'servizio non disponibile') }, fonte], azione: btn };
  const D = R.dati || {}, kv = Object.entries(D).map(([k, x]) => [k, x]);
  (R.tributi || []).forEach(t => kv.push([`Tributo ${t.codice}`, `${t.descrizione.toLowerCase().replace(/^./, c => c.toUpperCase())}: € ${t.euro}`]));
  return { k: 'Totale liquidato', v: R.totale ? '€ ' + R.totale : '—', sub, kv,
    note: [{ t: `Verificato il ${R.quando}.`, ok: 1 }, fonte], azione: btn,
    dett: (R.tributi || []).length ? { titolo: 'Dettaglio dei tributi', col: [{ l: 'Codice tributo' }, { l: 'Descrizione' }, { l: 'Euro', n: 1 }], righe: R.tributi.map(t => [t.codice, t.descrizione, t.euro]).concat([['', 'Totale', R.totale]]) } : null };
}
async function cercaTassazione(e) {
  const b = e.target.closest('[data-ade]'); if (!b || (e.type === 'pointerdown' && e.button !== 0)) return;
  const key = b.dataset.ade; if (S.ade.ris[key] && S.ade.ris[key].stato === 'carico') return;
  const [uff, ente, anno, nat, num] = key.split('|');
  S.ade.ris[key] = { stato: 'carico' }; ricalcolaVista();
  try {
    const o = await api('GET', `tassazione?azione=atto&ufficio=${uff}&ente=${ente}&anno=${anno}&natura=${nat}&numero=${num}`);
    S.ade.ris[key] = Object.assign(o, { quando: new Date().toLocaleString('it-IT', { timeZone: 'Europe/Rome', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) });
  } catch (err) { S.ade.ris[key] = { stato: 'errore', messaggio: err.message }; }
  ricalcolaVista();
}
document.addEventListener('pointerdown', cercaTassazione); document.addEventListener('click', cercaTassazione);
/* pointerdown: parte prima che l'uscita dal campo ridisegni il risultato e faccia perdere il clic */
document.addEventListener('pointerdown', cercaCap); document.addEventListener('click', cercaCap);
function mod97(s) { let r = 0; for (const ch of s) { const v = /\d/.test(ch) ? ch : String(ch.charCodeAt(0) - 55); for (const d of v) r = (r * 10 + +d) % 97; } return r; }
const IBAN_LUNGHEZZE = { AD: 24, AE: 23, AL: 28, AT: 20, AZ: 28, BA: 20, BE: 16, BG: 22, BH: 22, BR: 29, BY: 28, CH: 21, CR: 22, CY: 28, CZ: 24, DE: 22, DK: 18, DO: 28, EE: 20, EG: 29, ES: 24, FI: 18, FO: 18, FR: 27, GB: 22, GE: 22, GI: 23, GL: 18, GR: 27, GT: 28, HR: 21, HU: 28, IE: 22, IL: 23, IQ: 23, IS: 26, IT: 27, JO: 30, KW: 30, KZ: 20, LB: 28, LC: 32, LI: 21, LT: 20, LU: 20, LV: 21, MC: 27, MD: 24, ME: 22, MK: 19, MR: 27, MT: 31, MU: 30, NL: 18, NO: 15, PK: 24, PL: 28, PS: 29, PT: 25, QA: 29, RO: 24, RS: 22, SA: 24, SC: 31, SE: 24, SI: 19, SK: 24, SM: 27, ST: 25, SV: 28, TL: 23, TN: 24, TR: 26, UA: 29, VA: 22, VG: 24, XK: 20 };
const NOMI_PAESI = Object.assign(Object.fromEntries(PAESI_IVA), { GR: 'Grecia', CH: 'Svizzera', GB: 'Regno Unito', SM: 'San Marino', VA: 'Città del Vaticano', MC: 'Monaco', NO: 'Norvegia', LI: 'Liechtenstein', IS: 'Islanda', AL: 'Albania', RS: 'Serbia', TR: 'Turchia', UA: 'Ucraina' });
function scagCiv(v) { if (v.ind) return v.ind; const x = num(v.val); if (!(x > 0)) return null; return SCAG_CIV.find(s => x <= s[0])[1]; }
const TOOL = id => TOOLS.find(t => t.id === id);
const META = {"termini": ["ic-termini", "Scadenze in avanti e a ritroso"], "giorni": ["ic-giorni", "Anche liberi e lavorativi"], "impugnazioni": ["ic-impugnazioni", "Civile, amministrativo, tributario"], "interessi": ["ic-interessi", "Anche con acconti"], "moratori": ["ic-moratori", "BCE + 8 punti"], "rivalutazione": ["ic-rivalutazione", "Indice FOI con interessi"], "devalutazione": ["ic-devalutazione", "Valore a un’altra data"], "istat": ["ic-istat", "Canoni e assegni periodici"], "civile": ["ic-civile", "D.M. 55/2014, per fasi"], "stragiudiziale": ["ic-stragiudiziale", "Tabella 25"], "penale": ["ic-penale", "Tabella 15, per fasi"], "fattura": ["ic-fattura", "Diretta e scorporo"], "contributo": ["ic-contributo", "Civile, amministrativo, tributario"], "quote_ereditarie": ["ic-quote", "Legittima e riserva"], "usufrutto": ["ic-usufrutto", "Vitalizio e a termine"], "codice_fiscale": ["ic-cf", "Calcolo e decodifica"], "partita_iva": ["ic-piva", "Controllo e archivio VIES"], "iban": ["ic-iban", "Controllo formale, ABI e CAB"], "competenza": ["ic-tribunale", "Tutte le autorità per comune"], "cap": ["ic-cap", "Per comune e, nelle città, per via"], "registro": ["ic-registro", "Importo liquidato AdE o calcolo"]};
TOOLS.forEach(t => { const m = META[t.id]; if (m) { t.icona = m[0]; t.descr = m[1]; } });

const CATS = MODO === 'gestione' ? [['tabelle', 'Tabelle di riferimento']] : [['termini', 'Termini e quote'], ['interessi', 'Interessi e rivalutazione'], ['compensi', 'Compensi e spese'], ['verifiche', 'Verifiche su DB pubblici']];
const ORIG = { automatico: 'Automatico', manuale: 'Corretto a mano', provvisorio: 'Provvisorio', iniziale: 'Dati di default' };
const etichettaOrigine = r => r ? (ORIG[r.origine] || r.origine) : '';
const badgeOrigine = r => `<span class="src src-${esc(r.origine)}">${esc(etichettaOrigine(r))}</span>`;

/* ======================= navigazione ======================= */
function costruisciTabs() {
  $('tabs').hidden = true; return;
  $('tabs').innerHTML = CATS.map(([k, l]) => `<button type="button" role="tab" data-cat="${k}" aria-selected="false">${l}${k === 'tabelle' ? '<span class="cnt" id="cnt-avvisi"></span>' : ''}</button>`).join('');
  $('tabs').onclick = e => { const b = e.target.closest('[data-cat]'); if (!b) return; vai('riepilogo'); };
}
const icoTool = t => `<span class="ico">${svg(t.icona || 'i-calc')}</span>`;
function aggiornaAvvisi() { const n = Object.keys(S.tab).filter(id => statoTab(id).warn).length; const el = $('cnt-avvisi'); if (el) el.innerHTML = n ? `<span class="badge bg-w">${n}</span>` : ''; }
function vai(h) {
  if (MODO === 'gestione' && (h.startsWith('t-') || h === 'home')) h = 'riepilogo';
  const mc = h.match(/^c-([a-z]+)(?:-([0-9a-z.]+))?$/);
  if (MODO === 'utente' && !(h.startsWith('t-') && TOOL(h.slice(2))) && !(mc && CODICE(mc[1]))) h = 'home';
  if (location.hash.slice(1) !== h) history.replaceState(null, '', '#' + h);
  const pl = $('pills');
  if (MODO === 'utente') {
    pl.className = 'nav-tool';
    if (h === 'home') { S.vista = { tipo: 'home' }; pl.innerHTML = ''; pl.hidden = true; }
    else if (mc && CODICE(mc[1])) { S.vista = { tipo: 'codice', k: mc[1], art: mc[2] || '' }; pl.hidden = false; pl.innerHTML = `<div class="percorso"><button type="button" class="btn-back" data-h="home">‹ Strumenti</button><span class="briciole">Codici › <b>${esc(CODICE(mc[1]).titolo)}</b></span></div>`; }
    else {
      const t = TOOL(h.slice(2)); S.vista = { tipo: 'tool', id: t.id }; pl.hidden = false;
      const cl = (CATS.find(c => c[0] === t.cat) || [, ''])[1];
      pl.innerHTML = `<div class="percorso"><button type="button" class="btn-back" data-h="home">‹ Strumenti</button><span class="briciole">${esc(cl)} › <b>${esc(t.titolo)}</b></span></div>`;
    }
    pl.onclick = e => { const b = e.target.closest('[data-h]'); if (b) { vai(b.dataset.h); window.scrollTo(0, 0); } };
    mostra(); return;
  }
  if (h !== 'riepilogo' && h !== 'registro' && h !== 'elenco' && !(h.startsWith('tab-') && T(h.slice(4)))) h = 'riepilogo';
  S.vista = h === 'riepilogo' ? { tipo: 'pannelli' } : h === 'elenco' ? { tipo: 'riepilogo' } : h === 'registro' ? { tipo: 'registro' } : { tipo: 'tabella', id: h.slice(4) };
  pl.className = 'nav-tool';
  if (h === 'riepilogo') { pl.innerHTML = ''; pl.hidden = true; }
  else {
    pl.hidden = false;
    const id = h.startsWith('tab-') ? h.slice(4) : null;
    const dove = id ? `${esc(gruppoTab(id)[0])} › <b>${esc(T(id).titolo)}</b>` : `<b>${h === 'registro' ? 'Registro modifiche' : 'Riepilogo dettagliato'}</b>`;
    pl.innerHTML = `<div class="percorso"><button type="button" class="btn-back" data-h="riepilogo">‹ Tabelle</button><span class="briciole">${dove}</span></div>`;
  }
  pl.onclick = e => { const b = e.target.closest('[data-h]'); if (b) { vai(b.dataset.h); window.scrollTo(0, 0); } };
  aggiornaAvvisi();
  mostra();
}
/* ======================= codici (testi da Normattiva) ======================= */
const NORMATTIVA_API = 'https://api.normattiva.it/t/normattiva.api/bff-opendata/v1/api/v1/atto/dettaglio-atto-urn';
const CODICI = [
  { k: 'cc', titolo: 'Codice civile', breve: 'Codice civile', sigla: 'c.c.', urn: 'regio.decreto:1942-03-16;262:2', atto: 'R.D. 16 marzo 1942, n. 262', es: '2043' },
  { k: 'ccprel', padre: 'cc', titolo: 'Disposizioni sulla legge in generale (preleggi)', breve: 'Disposizioni sulla legge in generale (preleggi)', sigla: 'prel.', urn: 'regio.decreto:1942-03-16;262:1', atto: 'R.D. 16 marzo 1942, n. 262', es: '12' },
  { k: 'ccatt', padre: 'cc', titolo: 'Disposizioni di attuazione del codice civile', breve: 'Disposizioni di attuazione e transitorie', sigla: 'disp. att. c.c.', urn: 'regio.decreto:1942-03-30;318:1', atto: 'R.D. 30 marzo 1942, n. 318', es: '79' },
  { k: 'cpc', titolo: 'Codice di procedura civile', breve: 'Codice di procedura civile', sigla: 'c.p.c.', urn: 'regio.decreto:1940-10-28;1443:1', atto: 'R.D. 28 ottobre 1940, n. 1443', es: '183' },
  { k: 'cpcatt', padre: 'cpc', titolo: 'Disposizioni di attuazione del codice di procedura civile', breve: 'Disposizioni di attuazione e transitorie', sigla: 'disp. att. c.p.c.', urn: 'regio.decreto:1941-12-18;1368:1', atto: 'R.D. 18 dicembre 1941, n. 1368', es: '118' },
  { k: 'cp', titolo: 'Codice penale', breve: 'Codice penale', sigla: 'c.p.', urn: 'regio.decreto:1930-10-19;1398:1', atto: 'R.D. 19 ottobre 1930, n. 1398', es: '640' },
  { k: 'cpcoord', padre: 'cp', titolo: 'Disposizioni di coordinamento e transitorie del codice penale', breve: 'Disposizioni di coordinamento e transitorie', sigla: 'disp. coord. c.p.', urn: 'regio.decreto:1931-05-28;601', atto: 'R.D. 28 maggio 1931, n. 601', es: '1' },
  { k: 'cpp', titolo: 'Codice di procedura penale', breve: 'Codice di procedura penale', sigla: 'c.p.p.', urn: 'decreto.del.presidente.della.repubblica:1988-09-22;447', atto: 'D.P.R. 22 settembre 1988, n. 447', es: '405' },
  { k: 'cppatt', padre: 'cpp', titolo: 'Norme di attuazione del codice di procedura penale', breve: 'Norme di attuazione, di coordinamento e transitorie', sigla: 'disp. att. c.p.p.', urn: 'decreto.legislativo:1989-07-28;271:1', atto: 'D.Lgs. 28 luglio 1989, n. 271', es: '1' },
  { k: 'appalti', titolo: 'Codice dei contratti pubblici', breve: 'Codice dei contratti pubblici', sigla: 'D.Lgs. 36/2023', urn: 'decreto.legislativo:2023-03-31;36', atto: 'D.Lgs. 31 marzo 2023, n. 36', es: '17' },
  { k: 'consumo', titolo: 'Codice del consumo', breve: 'Codice del consumo', sigla: 'cod. cons.', urn: 'decreto.legislativo:2005-09-06;206', atto: 'D.Lgs. 6 settembre 2005, n. 206', es: '33' },
  { k: 'cpa', titolo: 'Codice del processo amministrativo', breve: 'Codice del processo amministrativo', sigla: 'c.p.a.', urn: 'decreto.legislativo:2010-07-02;104:2', atto: 'D.Lgs. 2 luglio 2010, n. 104, allegato 1', es: '29' },
  { k: 'cpaatt', padre: 'cpa', titolo: 'Norme di attuazione del codice del processo amministrativo', breve: 'Norme di attuazione', sigla: 'disp. att. c.p.a.', urn: 'decreto.legislativo:2010-07-02;104:3', atto: 'D.Lgs. 2 luglio 2010, n. 104, allegato 2', es: '1' },
  { k: 'cpatrans', padre: 'cpa', titolo: 'Norme transitorie del codice del processo amministrativo', breve: 'Norme transitorie', sigla: 'norme trans. c.p.a.', urn: 'decreto.legislativo:2010-07-02;104:4', atto: 'D.Lgs. 2 luglio 2010, n. 104, allegato 3', es: '1' },
  { k: 'crisi', titolo: 'Codice della crisi d’impresa e dell’insolvenza', breve: 'Codice della crisi d’impresa e dell’insolvenza', sigla: 'CCII', urn: 'decreto.legislativo:2019-01-12;14', atto: 'D.Lgs. 12 gennaio 2019, n. 14', es: '2' },
  { k: 'nav', titolo: 'Codice della navigazione', breve: 'Codice della navigazione', sigla: 'c. nav.', urn: 'regio.decreto:1942-03-30;327:1', atto: 'R.D. 30 marzo 1942, n. 327', es: '1' },
  { k: 'navreg', padre: 'nav', titolo: 'Regolamento per l’esecuzione del codice della navigazione (navigazione marittima)', breve: 'Regolamento di esecuzione (navigazione marittima)', sigla: 'reg. nav. mar.', urn: 'decreto.del.presidente.della.repubblica:1952-02-15;328:1', atto: 'D.P.R. 15 febbraio 1952, n. 328', es: '1' },
  { k: 'privacy', titolo: 'Codice della privacy', breve: 'Codice in materia di protezione dei dati personali', sigla: 'cod. privacy', urn: 'decreto.legislativo:2003-06-30;196', atto: 'D.Lgs. 30 giugno 2003, n. 196', es: '2-ter' },
  { k: 'strada', titolo: 'Codice della strada', breve: 'Codice della strada', sigla: 'C.d.S.', urn: 'decreto.legislativo:1992-04-30;285', atto: 'D.Lgs. 30 aprile 1992, n. 285', es: '142' },
  { k: 'cdsreg', padre: 'strada', titolo: 'Regolamento di esecuzione e di attuazione del codice della strada', breve: 'Regolamento di esecuzione e di attuazione', sigla: 'reg. C.d.S.', urn: 'decreto.del.presidente.della.repubblica:1992-12-16;495', atto: 'D.P.R. 16 dicembre 1992, n. 495', es: '1' },
  { k: 'assic', titolo: 'Codice delle assicurazioni private', breve: 'Codice delle assicurazioni private', sigla: 'cod. ass.', urn: 'decreto.legislativo:2005-09-07;209', atto: 'D.Lgs. 7 settembre 2005, n. 209', es: '148' },
  { k: 'cost', titolo: 'Costituzione', breve: 'Costituzione della Repubblica italiana', sigla: 'Cost.', urn: 'costituzione:1947-12-27', atto: 'Costituzione della Repubblica italiana', es: '24' }];
const PRINCIPALI = CODICI.filter(c => !c.padre), N_MAGGIORI = 4,   // codice civile, di procedura civile, penale, di procedura penale; poi una linea
  testiDi = k => CODICI.filter(c => c.k === k || c.padre === k);
const CODICE = k => CODICI.find(c => c.k === k);
const LATINI = ['bis', 'ter', 'quater', 'quinquies', 'sexies', 'septies', 'octies', 'novies', 'decies', 'undecies', 'duodecies', 'terdecies', 'quaterdecies', 'quinquiesdecies', 'sexiesdecies', 'septiesdecies', 'octiesdecies'];
function normArt(s) {
  const m = String(s || '').toLowerCase().replace(/^art(icolo)?\.?\s*/, '').match(/^(\d{1,4})\s*[-\s]?\s*([a-z]*)\s*(?:[.\s]\s*(\d{1,3}))?$/);
  if (!m) return null;
  return { id: m[1] + m[2] + (m[3] ? '.' + m[3] : ''), label: m[1] + (m[2] ? '-' + m[2] : '') + (m[3] ? '.' + m[3] : ''), n: +m[1], suf: m[2], sub: m[3] ? +m[3] : 0 };
}
/* indice ordinato degli articoli di ogni codice (da Normattiva), per i vicini e per «‹ ›» */
let caricamentoIndice = null;
function indiceCodici() {
  if (S.indiceCod) return S.indiceCod;
  const fisso = () => (window.CODICI_INDICE ? Promise.resolve(window.CODICI_INDICE)
    : fetch(document.body.dataset.codiciIndice || 'codici-indice.json', { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error('risposta ' + r.status); return r.json(); })
      .catch(() => new Promise((ok, ko) => { const x = document.createElement('script'); x.src = 'codici-indice.js'; x.onload = () => window.CODICI_INDICE ? ok(window.CODICI_INDICE) : ko(new Error('file non valido')); x.onerror = () => ko(new Error('file non trovato')); document.head.append(x); })));
  // dentro GSL l'indice aggiornato ogni settimana dal server ha la precedenza su quello della pagina
  const server = () => S.modo === 'server' ? api('GET', 'indice').then(d => (d && d.codici) || {}).catch(() => ({})) : Promise.resolve({});
  if (!caricamentoIndice) caricamentoIndice = Promise.all([fisso().catch(() => ({ codici: {} })), server()])
    .then(([f, sv]) => { S.indiceCod = Object.assign({}, f.codici || {}, sv); if (S.aggiornaSottonumeri) S.aggiornaSottonumeri(); if (S.cod && S.cod.vicini) { S.cod.vicini = null; articoliVicini(); } })
    .catch(() => { caricamentoIndice = null; S.indiceCod = {}; if (S.cod && S.cod.vicini) { S.cod.vicini = null; articoliVicini(); } });
  return null;
}
const etichettaId = id => { const a = normArt(id); return a ? a.label : id; };
const urnArt = (c, a, vig) => `urn:nir:stato:${c.urn}~art${a.id}${vig ? '!vig=' + vig : ''}`;
const linkNormattiva = (c, a, vig) => 'https://www.normattiva.it/uri-res/N2Ls?' + urnArt(c, a, vig);
const dataNT = s => (!s || s === '0' || s === '99999999' || s.length !== 8) ? null : new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
const cacheNT = new Map();
async function chiamaNormattiva(urn) {
  if (cacheNT.has(urn)) return cacheNT.get(urn);
  const prova = async n => {
    if (S.modo === 'server') return api('GET', 'normattiva?urn=' + encodeURIComponent(urn));   // dentro GSL la richiesta parte dal server
    const r = await fetch(NORMATTIVA_API, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ urn }) });
    if (r.status === 404) return { data: {} };   // articolo inesistente (es. un bis che non c'è)
    if (r.status >= 500 && n < 3) { await new Promise(ok => setTimeout(ok, 1200 * (n + 1))); return prova(n + 1); }
    if (!r.ok) throw new Error('Normattiva ha risposto ' + r.status); return r.json();
  };
  const p = prova(0)
    .then(j => { const D = j.data || {}; const a = D.atto || (D.lista || [])[0]; if (!a || !a.articoloHtml) return null; return { html: a.articoloHtml, dal: a.articoloDataInizioVigenza, al: a.articoloDataFineVigenza }; });
  cacheNT.set(urn, p); p.catch(() => cacheNT.delete(urn));
  return p;
}
/* Converte l'HTML di Normattiva in righe sicure: solo testo, a capo e collegamenti a normattiva.it. */
function analizzaArticolo(html) {
  const d = new DOMParser().parseFromString(html, 'text/html');
  const agg = [...d.querySelectorAll('.art_aggiornamento-akn')].map(x => { const t = x.querySelector('.art_aggiornamento_title-akn'), b = x.querySelector('.art_aggiornamento_testo-akn'); x.remove(); return { titolo: t ? t.textContent.trim() : 'Aggiornamento', testo: b ? b.textContent.replace(/\s+/g, ' ').trim() : '' }; }).filter(x => x.testo);
  const ricco = n => {
    if (n.nodeType === 3) return esc(n.nodeValue);
    if (n.nodeType !== 1) return '';
    const tag = n.tagName; if (tag === 'BR') return '\n'; if (tag === 'SCRIPT' || tag === 'STYLE') return '';
    const dentro = [...n.childNodes].map(ricco).join('');
    if (tag === 'A') { const m = (n.getAttribute('href') || '').match(/^https?:\/\/(?:www\.)?normattiva\.it\/([^"'<>\s]*)$/); return m ? `<a href="https://www.normattiva.it/${esc(m[1])}" target="_blank" rel="noopener">${dentro}</a>` : dentro; }
    return /^(DIV|P|H1|H2|H3|H4|LI|TR)$/.test(tag) ? '\n' + dentro + '\n' : dentro;
  };
  let righeH = ricco(d.body).split('\n').map(r => r.replace(/\s+/g, ' ').trim()).filter(Boolean);
  if (righeH.length && /^[A-Z ]{6,}$/.test(righeH[0].replace(/<[^>]+>/g, '')) && !/^ART/i.test(righeH[0])) righeH.shift();
  // Normattiva unisce all'art. 1 di alcuni atti la formula di emanazione del decreto: la si toglie
  if (righeH.length && /^(VITTORIO|IL PRESIDENTE|PER GRAZIA|Vist[oa]\b|UMBERTO)/i.test(righeH[0].replace(/<[^>]+>/g, ''))) {
    const i = righeH.findIndex(r => /^(<mark>)?(\(\()?\s*Art\.\s*\d/i.test(r.replace(/<\/?mark>/g, '').trim()));
    if (i > 0) righeH = righeH.slice(i);
  }
  if (righeH.length && !/^(<mark>)?(\(\()?\s*Art\./i.test(righeH[0].replace(/<\/?mark>/g, '').trim())) {
    const i = righeH.slice(0, 6).findIndex(r => /^(<mark>)?(\(\()?\s*Art\.\s*\d/i.test(r.replace(/<\/?mark>/g, '').trim()));
    if (i > 0) righeH = righeH.slice(i);
  }
  let aperto = false;
  righeH = righeH.map(r => { let x = (aperto ? '<mark>' : '') + r.replace(/\(\(/g, () => { aperto = true; return '<mark>(('; }).replace(/\)\)/g, () => { aperto = false; return '))</mark>'; }); if (aperto) x += '</mark>'; return x; });
  const testo = righeH.map(r => r.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'"));
  return { righe: righeH, testo, agg };
}
function diffParole(a, b) {
  const A = a.split(/(\s+)/).filter(x => x !== ''), B = b.split(/(\s+)/).filter(x => x !== '');
  if (A.length * B.length > 4e6) return null;
  const n = A.length, m = B.length, L = Array.from({ length: n + 1 }, () => new Uint16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = A[i] === B[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  let i = 0, j = 0, out = '';
  while (i < n && j < m) { if (A[i] === B[j]) { out += esc(A[i]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) { out += `<del>${esc(A[i])}</del>`; i++; } else { out += `<ins>${esc(B[j])}</ins>`; j++; } }
  while (i < n) out += `<del>${esc(A[i++])}</del>`; while (j < m) out += `<ins>${esc(B[j++])}</ins>`;
  return out.replace(/<\/del>(\s*)<del>/g, '$1').replace(/<\/ins>(\s*)<ins>/g, '$1');
}
/* ===== Giurisprudenza sull'articolo al centro: tasto (solo se ci sono massime) e finestra con le due schede =====
   Dentro GSL le massime vengono dal server (GET api/giurisprudenza), che le scarica dalla Rassegna mensile della
   Cassazione e dai dati aperti della Corte costituzionale. Fuori da GSL (anteprima) c'è solo l'esempio dell'art. 91 c.p.c. */
let giurEsempio = null;
function giurEsempioCarica() {
  // copia .js di riserva: aprendo la pagina direttamente dal disco il browser non legge i file .json
  const daScript = () => new Promise(ok => { if (window.GIUR_ESEMPIO) return ok(window.GIUR_ESEMPIO); const x = document.createElement('script'); x.src = 'giurisprudenza-esempio.js'; x.onload = () => ok(window.GIUR_ESEMPIO || {}); x.onerror = () => ok({}); document.head.append(x); });
  if (!giurEsempio) giurEsempio = fetch(document.body.dataset.giurEsempio || 'giurisprudenza-esempio.json', { credentials: 'same-origin' }).then(r => { if (!r.ok) throw new Error(); return r.json(); }).catch(daScript);
  return giurEsempio;
}
/** Stessa risposta del server: totali e, con «fonte», una pagina di massime filtrate. */
async function giurApi(k, id, fonte, cerca, filtro, da, n) {
  if (S.modo === 'server') {
    const q = new URLSearchParams({ k, art: id }); if (fonte) { q.set('fonte', fonte); q.set('da', da || 0); q.set('n', n || 30); if (cerca) q.set('cerca', cerca); if (filtro) q.set('filtro', filtro); }
    return api('GET', 'giurisprudenza?' + q);
  }
  const E = (await giurEsempioCarica())[k + ':' + id] || { cass: [], cost: [] }, tot = { cass: E.cass.length, cost: E.cost.length };
  if (!fonte) return { pronto: true, tot, esempio: true };
  const L = E[fonte] || [], chiave = x => fonte === 'cass' ? x.settore + '|' + x.sez : x.ruolo;
  const conta = {}; L.forEach(x => { conta[chiave(x)] = (conta[chiave(x)] || 0) + 1; });
  const parole = giurNorm(cerca || '').split(/\s+/).filter(Boolean);
  const scelte = L.filter(x => (!filtro || chiave(x) === filtro) && parole.every(p => giurNorm(JSON.stringify(x)).includes(p)));
  return { pronto: true, tot, esempio: true, fonte, trovate: scelte.length, da: da || 0, voci: scelte.slice(da || 0, (da || 0) + (n || 30)), filtri: Object.keys(conta).sort().map(v => ({ v, n: conta[v] })) };
}
const giurNorm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/’/g, "'");
const esitoCost = t => { const m = String(t).replace(/\s*\(Classif\.[^)]*\)\.?\s*$/, '').match(/(Manifesta inammissibilità|Inammissibilità|Manifesta infondatezza|Non fondatezza|Illegittimità costituzionale(?: parziale| consequenziale)?|Restituzione degli atti|Estinzione del processo|Cessazione della materia del contendere)[^-]*\.?\s*$/i); return m ? m[1] : ''; };
const coloreEsito = e => /^Illegittimità/i.test(e) ? 'bg-d' : /infondatezza|Non fondatezza/i.test(e) ? 'bg-s' : 'bg-g';
const estremiCass = x => `Cass. ${x.settore === 'penale' ? 'pen.' : 'civ.'}, ${x.sez === 'Sez. U' ? 'Sez. Un.' : x.sez}, ${String(x.tipo).toLowerCase()} n. ${x.num} del ${x.data}${x.dep ? ` (dep. ${x.dep})` : ''}`;
const estremiCost = x => `Corte cost., ${x.tipo === 'S' ? 'sent.' : 'ord.'} n. ${x.num}/${x.anno}`;
const anteprima = t => t.length > 230 ? t.slice(0, 230).replace(/\s+\S*$/, '') + '…' : t;
/* parole della ricerca evidenziate nel testo (senza distinguere maiuscole e accenti, come la ricerca) */
const paroleGiur = () => { const g = S.cod && S.cod.giur; return g && g.cerca ? giurNorm(g.cerca).split(/\s+/).filter(Boolean) : []; };
function intervalli(t, parole) {
  let n = '', mappa = [];
  for (let i = 0; i < t.length; i++) { const c = giurNorm(t[i]); for (let j = 0; j < c.length; j++) { n += c[j]; mappa.push(i); } }
  const r = [];
  parole.forEach(p => { let i = n.indexOf(p); while (i >= 0) { r.push([mappa[i], mappa[i + p.length - 1] + 1]); i = n.indexOf(p, i + p.length); } });
  r.sort((a, b) => a[0] - b[0]);
  const u = []; r.forEach(x => { const l = u[u.length - 1]; if (l && x[0] <= l[1]) l[1] = Math.max(l[1], x[1]); else u.push(x.slice()); });
  return u;
}
function evid(t, parole) {
  t = String(t == null ? '' : t); if (!parole.length) return esc(t);
  let o = '', da = 0;
  intervalli(t, parole).forEach(([a, b]) => { o += esc(t.slice(da, a)) + '<mark class="g-ev">' + esc(t.slice(a, b)) + '</mark>'; da = b; });
  return o + esc(t.slice(da));
}
// anteprima della massima chiusa: con la ricerca parte vicino alla prima parola trovata
function anteprimaEv(t, parole) {
  const iv = parole.length ? intervalli(t, parole) : [];
  if (!iv.length || iv[0][0] < 160) return evid(anteprima(t), parole);
  let a = t.lastIndexOf(' ', iv[0][0] - 60); a = a < 0 ? 0 : a + 1;
  const pezzo = t.slice(a), corto = pezzo.length > 230 ? pezzo.slice(0, 230).replace(/\s+\S*$/, '') + '…' : pezzo;
  return '…' + evid(corto, parole);
}
// riferimento collegato all'articolo: evidenziato se è l'articolo aperto, altrimenti cliccabile
function chipRif(r, k, id) {
  const qui = r.k === k && r.id === id;
  const tx = esc(r.t) + (r.cc ? ' <abbr title="Norma oggetto anche di pronunce della Corte costituzionale">C. cost.</abbr>' : '') + (r.pend ? ' <abbr title="Questione pendente davanti alla Corte costituzionale">pend.</abbr>' : '');
  return `<span class="g-rif${qui ? ' qui' : ''}">${r.k && CODICE(r.k) && !qui ? `<a href="#c-${r.k}-${esc(r.id)}">${tx}</a>` : tx}</span>`;
}
function massimaCass(x, k, id) {
  const v = x.voci || [], P = paroleGiur();
  return `<li><details class="g-m"><summary>
    <span class="g-estremi"><b>${esc(estremiCass(x))}</b><span class="g-rv">Rv. ${esc(x.rv)}</span></span>
    ${v[0] ? `<span class="g-classe">${evid(v[0].classe, P)}</span>` : ''}
    <span class="g-ant">${anteprimaEv(x.testo, P)}</span><span class="g-apri">Leggi la massima</span></summary>
    <div class="g-dett"><p class="g-testo">${evid(x.testo, P)}</p>
    <dl>${x.esito ? `<dt>Esito</dt><dd>${evid(x.esito, P)}</dd>` : ''}
    ${v.length ? `<dt>Voci</dt><dd>${v.map(y => `<span class="g-voce"><b>${evid(y.classe, P)}</b>${/^in genere\.?$/i.test(y.sommario) ? '' : ' ' + evid(y.sommario, P)}</span>`).join('')}</dd>` : ''}
    ${(x.rif || []).length ? `<dt>Riferimenti normativi</dt><dd class="g-rifs">${x.rif.map(r => chipRif(r, k, id)).join('')}</dd>` : ''}
    ${(x.prec || []).length ? `<dt>Massime precedenti</dt><dd>${x.prec.map(p => `<span class="g-prec"><i>${esc(p[0])}:</i> ${esc(p[1])}</span>`).join('')}</dd>` : ''}
    <dt>Fonte</dt><dd>${esc(x.fonte || 'Rassegna mensile del Massimario')}</dd></dl></div></details></li>`;
}
function massimaCost(x, k, id) {
  const P = paroleGiur(), e = esitoCost(x.titolo), tit = String(x.titolo).replace(/\s*\(Classif\.[^)]*\)\.?\s*$/, '');
  return `<li><details class="g-m"><summary>
    <span class="g-estremi"><b>${esc(estremiCost(x))}</b><span class="g-rv">dep. ${esc(x.dep)} · mass. ${esc(x.mass)}</span>
    ${e ? `<span class="badge ${coloreEsito(e)}">${esc(e)}</span>` : ''}<span class="badge g-ruolo">${x.ruolo === 'norma' ? 'Norma impugnata' : 'Parametro'}</span></span>
    <span class="g-ant">${anteprimaEv(x.testo, P)}</span><span class="g-apri">Leggi la massima</span></summary>
    <div class="g-dett"><p class="g-classe2">${evid(tit, P)}</p><p class="g-testo">${evid(x.testo, P)}</p>
    <dl><dt>Giudizio</dt><dd>${esc(String(x.giudizio || '').toLowerCase().replace(/^./, s => s.toUpperCase()))}${x.dec ? `, deciso il ${esc(x.dec)}` : ''}</dd>
    ${(x.norme || []).length ? `<dt>Norme impugnate</dt><dd class="g-rifs">${x.norme.map(r => chipRif(r, k, id)).join('')}</dd>` : ''}
    ${(x.parametri || []).length ? `<dt>Parametri</dt><dd class="g-rifs">${x.parametri.map(r => chipRif(r, k, id)).join('')}</dd>` : ''}</dl>
    <a class="g-link" href="https://www.cortecostituzionale.it/scheda-pronuncia/${encodeURIComponent(x.anno)}/${encodeURIComponent(x.num)}" target="_blank" rel="noopener">Apri la pronuncia sul sito della Corte</a></div></details></li>`;
}
const FONTE_GIUR = { cass: 'Fonte: Corte di cassazione, Ufficio del Massimario e del Ruolo, Rassegna mensile della giurisprudenza civile e penale.', cost: 'Fonte: Corte costituzionale, dati.cortecostituzionale.it, licenza CC BY-SA 3.0.' };

/** Tasto «Giurisprudenza n» nell'intestazione dell'articolo al centro: compare solo se ci sono massime. */
function tastoGiur() {
  const st = S.cod, b = $('apri-giur'); if (!b || !st || !st.art) return;
  b.hidden = true;
  const k = st.k, id = st.art.id;
  giurApi(k, id).then(r => {
    if (!$('apri-giur') || S.cod !== st || !st.art || st.art.id !== id || st.k !== k) return;
    const n = r.tot.cass + r.tot.cost;
    st.giurTot = r.tot;
    if (n) { $('giur-n').textContent = fmtI(n); $('apri-giur').hidden = false; $('apri-giur').onclick = apriGiur; }
  }).catch(() => { /* senza giurisprudenza il tasto resta nascosto */ });
}
let espPrimaGiur = null;
function apriGiur() {
  const st = S.cod; if (!st || !st.art) return;
  const t = st.giurTot || { cass: 0, cost: 0 };
  st.giur = { chiave: st.k + ':' + st.art.id, scheda: t.cass ? 'cass' : 'cost', cerca: '', filtro: '', voci: [], trovate: 0, filtri: [], tok: 0 };
  espPrimaGiur = S.esportaVista; S.esportaVista = docGiur;
  $('giur-tit').textContent = `Giurisprudenza sull’art. ${st.art.label} ${CODICE(st.k).sigla}`;
  $('ov-giur').hidden = false; document.body.classList.add('ov-aperta');
  caricaGiur(false); $('giur-chiudi').focus();
}
function chiudiGiur() {
  if (!$('ov-giur') || $('ov-giur').hidden) return;
  $('ov-giur').hidden = true; document.body.classList.remove('ov-aperta'); S.esportaVista = espPrimaGiur || docArticolo;
  const b = $('apri-giur'); if (b && !b.hidden) b.focus();
}
/** Carica la prima pagina (o la successiva, con «altre») della scheda aperta. */
async function caricaGiur(altre) {
  const st = S.cod, g = st && st.giur; if (!g) return;
  const tok = ++g.tok;
  if (!altre) { g.voci = []; disegnaGiur(true); }
  try {
    const r = await giurApi(st.k, st.art.id, g.scheda, g.cerca, '', altre ? g.voci.length : 0, 30);
    if (tok !== g.tok || S.cod !== st || st.giur !== g) return;
    g.voci = altre ? g.voci.concat(r.voci) : r.voci; g.trovate = r.trovate; g.filtri = r.filtri || []; g.tot = r.tot; g.esempio = r.esempio; g.errore = '';
  } catch (err) { if (tok === g.tok) g.errore = err.message; }
  if (tok === g.tok) disegnaGiur(false);
}
function disegnaGiur(caricando) {
  const st = S.cod, g = st && st.giur, el = $('giur-corpo'); if (!g || !el) return;
  const t = g.tot || st.giurTot || { cass: 0, cost: 0 }, k = st.k, id = st.art.id, cass = g.scheda === 'cass';
  const focus = document.activeElement && document.activeElement.id === 'g-cerca' ? $('g-cerca').selectionStart : null;
  el.innerHTML = `<div class="g-tabs" role="tablist">
      <button type="button" role="tab" data-g-scheda="cass" aria-selected="${cass}"${t.cass ? '' : ' disabled'}>Corte di cassazione <span class="badge ${t.cass ? 'bg-i' : 'bg-g'}">${fmtI(t.cass)}</span></button>
      <button type="button" role="tab" data-g-scheda="cost" aria-selected="${!cass}"${t.cost ? '' : ' disabled'}>Corte costituzionale <span class="badge ${t.cost ? 'bg-i' : 'bg-g'}">${fmtI(t.cost)}</span></button></div>
    <div class="g-filtri"><input type="search" id="g-cerca" placeholder="Cerca nelle massime (una o più parole)" value="${esc(g.cerca)}" autocomplete="off" aria-label="Cerca nelle massime">
      </div>
    ${g.esempio ? '<p class="hint">Anteprima: qui ci sono le massime del solo art. 91 c.p.c. Dentro GSL il server collega le massime a tutti gli articoli.</p>' : ''}
    ${g.errore ? `<p class="errore">Giurisprudenza non disponibile: ${esc(g.errore)}</p>` : caricando ? '<p class="hint">Caricamento delle massime…</p>'
      : `<p class="g-conto">${g.trovate === (cass ? t.cass : t.cost) ? `${fmtI(g.trovate)} massime` : `${fmtI(g.trovate)} massime trovate su ${fmtI(cass ? t.cass : t.cost)}`}, dalla più recente</p>
      <ul class="g-lista">${g.voci.map(x => cass ? massimaCass(x, k, id) : massimaCost(x, k, id)).join('')}</ul>
      ${g.voci.length < g.trovate ? `<button type="button" class="btn b-light b-sm g-altre" id="g-altre">Mostra altre massime (${fmtI(Math.min(30, g.trovate - g.voci.length))} di ${fmtI(g.trovate - g.voci.length)})</button>` : ''}
      <p class="g-fonte">${FONTE_GIUR[g.scheda]}</p>`}`;
  const ce = $('g-cerca'); let attesa;
  ce.oninput = () => { clearTimeout(attesa); attesa = setTimeout(() => { g.cerca = ce.value.trim(); caricaGiur(false); }, 350); };
  if (focus !== null) { ce.focus(); ce.setSelectionRange(focus, focus); }
  el.querySelectorAll('[data-g-scheda]').forEach(b => b.onclick = () => { if (b.dataset.gScheda === g.scheda) return; g.scheda = b.dataset.gScheda; caricaGiur(false); });
  if ($('g-altre')) $('g-altre').onclick = () => { $('g-altre').disabled = true; caricaGiur(true); };
}
/** Esportazione: tutte le massime della scheda aperta, con ricerca e filtro. */
async function docGiur() {
  const st = S.cod, g = st && st.giur; if (!g) return null;
  const r = await giurApi(st.k, st.art.id, g.scheda, g.cerca, '', 0, 2000), cass = g.scheda === 'cass', c = CODICE(st.k);
  const righe = r.voci.map(x => cass ? [estremiCass(x), x.rv, x.testo, (x.rif || []).map(y => y.t).join('; ')] : [estremiCost(x), x.dep, x.testo, x.ruolo === 'norma' ? 'Norma impugnata' : 'Parametro']);
  const info = []; if (g.cerca) info.push(['Ricerca', g.cerca]);
  return { titolo: `Giurisprudenza sull’art. ${st.art.label} ${c.sigla}`, sottotitolo: cass ? 'Massime della Corte di cassazione' : 'Massime della Corte costituzionale', info,
    sezioni: [{ titolo: `Massime (${righe.length})`, col: cass ? [{ l: 'Provvedimento' }, { l: 'Rv.' }, { l: 'Massima' }, { l: 'Riferimenti normativi' }] : [{ l: 'Pronuncia' }, { l: 'Deposito' }, { l: 'Massima' }, { l: 'Ruolo dell’articolo' }], righe }],
    note: [FONTE_GIUR[g.scheda]] };
}
if ($('ov-giur')) {
  $('giur-chiudi').onclick = chiudiGiur; $('giur-fine').onclick = chiudiGiur;
  $('ov-giur').addEventListener('click', e => { if (e.target === $('ov-giur') || e.target.closest('a[href^="#c-"]')) chiudiGiur(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') chiudiGiur(); });
}
function vistaCodice(k, artIn) {
  const c = CODICE(k), st = S.cod && S.cod.k === k ? S.cod : (S.cod = { k, art: null, vers: [], sel: 0, evid: '', stato: '' });
  const a = normArt(artIn || (st.art && st.art.label) || c.es);
  // la struttura della pagina si costruisce una volta per testo: cambiando articolo restano i riquadri, che scorrono
  if (!($('palco') && $('palco').dataset.k === k)) {
    $('vista').innerHTML = `
  <section class="card" id="card-cerca"><div class="card-b cerca-art">
    <div class="f"><label for="cod-k">Codice</label><select id="cod-k">${PRINCIPALI.map((x, i) => (i === N_MAGGIORI ? '<option disabled>──────────────</option>' : '') + `<option value="${x.k}"${x.k === (c.padre || c.k) ? ' selected' : ''}>${esc(x.titolo)}</option>`).join('')}</select></div>
    <div class="f"><label for="cod-t">Testo</label><select id="cod-t"${testiDi(c.padre || c.k).length < 2 ? ' disabled' : ''}>${testiDi(c.padre || c.k).map(x => `<option value="${x.k}"${x.k === k ? ' selected' : ''}>${esc(x.breve)}</option>`).join('')}</select></div>
    <div class="f"><label for="cod-art">Articolo</label><div class="art-nav"><button type="button" class="btn b-light b-sm" data-art-p="-1" aria-label="Articolo precedente">‹</button><input type="text" id="cod-art" inputmode="numeric" value="${esc(a ? String(a.n) : '')}" placeholder="es. ${esc(c.es)}" autocomplete="off"><select id="cod-sub" aria-label="Sottonumero" title="Sottonumero (bis, ter…)"></select><button type="button" class="btn b-light b-sm" data-art-p="1" aria-label="Articolo successivo">›</button><button type="button" class="btn b-doc b-sm" id="cod-vai">Mostra</button></div></div>
    <div class="hint" id="cod-link"></div>
  </div></section>
  <div class="palco" id="palco" data-k="${esc(k)}" aria-live="polite"></div>
  <section class="card vers-card" id="card-vers"><div class="card-h"><h2>${svg('i-log')}Versioni e aggiornamenti <span class="badge bg-i" id="vers-n"></span></h2></div>
    <div class="card-b"><ul class="vers" id="vers"></ul><p class="hint" id="vers-stato"></p></div></section>
  <p class="hint vic-nota" id="vic-nota" hidden></p>`;
    st.carte = {}; st.seq = null; st.vicini = null;
    // sottonumeri (bis, ter, bis.1…) previsti per il numero scritto, presi dall'indice del testo
    const sottonumeri = () => {
      const sel = $('cod-sub'), x = normArt($('cod-art').value), L = (S.indiceCod || {})[k] || [];
      if (!x) { sel.innerHTML = '<option value="">—</option>'; return; }
      const varianti = L.filter(id => id === String(x.n) || (id.startsWith(String(x.n)) && /^[a-z.]/.test(id.slice(String(x.n).length))));
      const voci = varianti.length ? varianti : [x.id];
      const scelto = x.suf || x.sub ? x.id : (sel.dataset.voluto && voci.includes(sel.dataset.voluto) ? sel.dataset.voluto : voci[0]);
      sel.innerHTML = voci.map(id => { const r = id.slice(String(x.n).length); return `<option value="${esc(id)}"${id === scelto ? ' selected' : ''}>${r ? esc(r) : '—'}</option>`; }).join('');
      if (x.suf || x.sub) $('cod-art').value = String(x.n);   // il sottonumero passa nel menu accanto
    };
    S.aggiornaSottonumeri = sottonumeri;
    $('cod-art').addEventListener('input', () => { $('cod-sub').dataset.voluto = ''; sottonumeri(); });
    const vai2 = () => { const x = normArt($('cod-art').value); if (!x) { toast('Numero di articolo non valido (es. 2043)', true); return; } vai('c-' + $('cod-t').value + '-' + ($('cod-sub').value || x.id)); };
    $('cod-vai').onclick = vai2; $('cod-art').addEventListener('keydown', e => { if (e.key === 'Enter') vai2(); }); $('cod-sub').onchange = vai2;
    $('cod-k').onchange = () => vai('c-' + $('cod-k').value);
    $('cod-t').onchange = () => vai('c-' + $('cod-t').value);
    document.querySelectorAll('[data-art-p]').forEach(b => b.onclick = () => spostaArt(+b.dataset.artP));
    const palco = $('palco');
    palco.addEventListener('click', e => {
      const el = e.target.closest('.art-c'); if (!el || el.classList.contains('centro') || e.target.closest('a')) return;
      vai('c-' + k + '-' + el.dataset.id);
    });
    palco.addEventListener('keydown', e => { const el = e.target.closest('.art-c'); if (el && !el.classList.contains('centro') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); vai('c-' + k + '-' + el.dataset.id); } });
    // le due evidenziazioni sono alternative: attivarne una spegne l'altra
    palco.addEventListener('change', e => {
      const t = e.target; if (t.id !== 'ev-conf' && t.id !== 'ev-mod') return;
      S.cod.evid = t.checked ? (t.id === 'ev-conf' ? 'conf' : 'mod') : '';
      const altra = $(t.id === 'ev-conf' ? 'ev-mod' : 'ev-conf'); if (altra) altra.checked = false;
      mostraVersione();
    });
    let x0 = null;   // sul telefono si scorre trascinando col dito
    palco.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    palco.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) spostaArt(dx < 0 ? 1 : -1); });
    if (window.ResizeObserver) { S.cod.ro = new ResizeObserver(() => altezzaPalco()); }
    $('vers').onclick = e => { const b = e.target.closest('[data-vers]'); if (!b) return; S.cod.sel = +b.dataset.vers; mostraVersione(); };
  } else { $('cod-art').value = a ? String(a.n) : ''; }
  $('cod-sub').dataset.voluto = a ? a.id : '';
  S.aggiornaSottonumeri();
  indiceCodici();
  S.esportaVista = docArticolo;
  if (!a) { st.art = null; st.seq = null; disponi(); $('palco').insertAdjacentHTML('beforeend', '<p class="errore palco-err">Numero di articolo non valido: scrivi per esempio 2043 o 2645-bis.</p>'); return; }
  const pe = $('palco').querySelector('.palco-err'); if (pe) pe.remove();
  if (!st.art || st.art.id !== a.id || st.k !== k) { st.art = a; st.vers = []; st.sel = 0; st.completo = false; st.token = {}; disegnaVersioni(); $('vers-stato').textContent = ''; }
  centra(a.id);
  $('cod-link').innerHTML = `${esc(c.atto)} · <a href="${esc(linkNormattiva(c, a))}" target="_blank" rel="noopener">apri l’articolo su Normattiva</a>`;
  if (st.vers.length) { mostraVersione(); disegnaVersioni(); if (!st.completo) { st.token = {}; cercaVersioni(c, a, st, st.token); } return; }
  const tok = st.token;
  chiamaNormattiva(urnArt(c, a)).then(v => {
    if (st.token !== tok || S.cod !== st || !$('art-testo')) return;
    if (!v || /NON ANCORA ESISTENTE/i.test(v.html) && !dataNT(v.dal)) { $('art-testo').innerHTML = `<p class="errore">L’articolo ${esc(a.label)} non è presente nel ${esc(c.titolo.toLowerCase())}.</p>`; $('art-tit').textContent = 'Art. ' + a.label + ' ' + c.sigla; articoliVicini(); return; }
    st.vers = [Object.assign(v, analizzaArticolo(v.html))]; st.sel = 0; mostraVersione(); disegnaVersioni(); cercaVersioni(c, a, st, tok);
  }).catch(err => { if (st.token !== tok || S.cod !== st || !$('art-testo')) return; $('art-testo').innerHTML = `<p class="errore">Normattiva non è raggiungibile (${esc(err.message)}).</p><p><a href="${esc(linkNormattiva(c, a))}" target="_blank" rel="noopener">Apri l’articolo direttamente su Normattiva</a></p>`; articoliVicini(); });
}
/* ‹ ›: articolo precedente o successivo nella sequenza del codice */
function spostaArt(d) {
  const st = S.cod; if (!st) return;
  const x = normArt($('cod-sub').value || $('cod-art').value) || st.art; if (!x) return;
  const L = (S.indiceCod || {})[st.k], pos = L ? L.indexOf(x.id) : -1;
  if (pos >= 0) { vai('c-' + st.k + '-' + L[Math.min(L.length - 1, Math.max(0, pos + d))]); return; }
  const vic = st.seq && st.seq.centro === x.id ? (d < 0 ? st.seq.prima[st.seq.prima.length - 1] : st.seq.dopo[0]) : null;
  vai('c-' + st.k + '-' + (vic || Math.max(1, x.n + d)));
}
if (!window.__frecceCodici) {
  window.__frecceCodici = true;
  document.addEventListener('keydown', e => {
    if (!S.vista || S.vista.tipo !== 'codice' || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
    if (e.key === 'ArrowLeft') spostaArt(-1); else if (e.key === 'ArrowRight') spostaArt(1);
  });
  let attesa; window.addEventListener('resize', () => { clearTimeout(attesa); attesa = setTimeout(() => { if (S.vista && S.vista.tipo === 'codice') disponi(); }, 80); });
}
/* ===== articoli a scorrimento: al centro l'articolo cercato, ai lati due precedenti e due successivi ===== */
// larghezza fissa dell'articolo centrale; se lo spazio non basta si toglie prima un articolo per lato, poi l'altro
function geometria(W) {
  const g = W < 600 ? 10 : 16, C0 = 640, N = 180, F = 140;
  let C = C0, near, far, lati;
  if (W >= C0 + 2 * (N + F) + 4 * g) { const r = (W - C - 4 * g) / 2; near = Math.round(r * .56); far = r - near; lati = 2; }
  else if (W >= C0 + 2 * N + 2 * g) { near = (W - C - 2 * g) / 2; far = F; lati = 1; }
  else { const bordo = W < 600 ? 14 : 28; C = Math.min(C0, W - 2 * (bordo + g)); near = N; far = F; lati = 0; }
  return { W, C, near, far, g, x0: (W - C) / 2, lati };
}
function collocazione(G, p) {
  const P = { 0: [G.x0, G.C] };
  P[-1] = [G.x0 - G.g - G.near, G.near]; P[1] = [G.x0 + G.C + G.g, G.near];
  P[-2] = [P[-1][0] - G.g - G.far, G.far]; P[2] = [P[1][0] + G.near + G.g, G.far];
  P[-3] = [P[-2][0] - G.g - G.far, G.far]; P[3] = [P[2][0] + G.far + G.g, G.far];
  return P[Math.max(-3, Math.min(3, p))];
}
function colloca(el, p, G) {
  const [x, w] = collocazione(G, p);
  el.style.left = x + 'px'; el.style.width = w + 'px'; el.dataset.pos = p;
  const fuori = x + w <= 0 || x >= G.W, bordo = !fuori && (x < 0 || x + w > G.W);
  el.classList.toggle('nascosto', fuori); el.classList.toggle('bordo', bordo);
  el.tabIndex = p === 0 || fuori ? -1 : 0;
}
function centra(id) {
  const st = S.cod; if (!$('palco')) return;
  const L = (S.indiceCod || {})[st.k], pos = L ? L.indexOf(id) : -1;
  if (pos >= 0) st.seq = { centro: id, prima: L.slice(Math.max(0, pos - 2), pos), dopo: L.slice(pos + 1, pos + 3) };
  else if (st.seq && st.seq.centro !== id) {   // senza indice: si riusano gli articoli già noti attorno al nuovo centro
    const v = [...st.seq.prima, st.seq.centro, ...st.seq.dopo], j = v.indexOf(id);
    st.seq = j >= 0 ? { centro: id, prima: v.slice(Math.max(0, j - 2), j), dopo: v.slice(j + 1, j + 3) } : { centro: id, prima: [], dopo: [] };
  } else if (!st.seq) st.seq = { centro: id, prima: [], dopo: [] };
  disponi(); tastoGiur();
}
const cartaCentro = testo => `<div class="a-h"><h2 id="art-tit">Articolo</h2><button type="button" class="btn b-light b-sm btn-giur" id="apri-giur" hidden title="Massime della Corte di cassazione e della Corte costituzionale su questo articolo">Giurisprudenza <span class="badge bg-i" id="giur-n"></span></button><span class="esporta-ris">${ESP_BTN}</span></div>
  <div class="a-b"><div class="art-meta" id="art-meta"></div>
    <div class="art-evid"><label class="check"><input type="checkbox" id="ev-conf"${S.cod.evid === 'conf' ? ' checked' : ''}> Evidenzia le modifiche rispetto alla versione precedente</label><label class="check"><input type="checkbox" id="ev-mod"${S.cod.evid === 'mod' ? ' checked' : ''}> Evidenzia le parti modificate nel tempo</label></div>
    <div class="art-testo" id="art-testo">${testo || '<p class="hint">Caricamento da Normattiva…</p>'}</div><div id="art-agg"></div></div>`;
function riempiLato(el, id) {
  const c = CODICE(S.cod.k);
  el.innerHTML = `<div class="a-dir"></div><div class="art-testo"><p>Art. ${esc(etichettaId(id))}</p><p class="hint">Caricamento…</p></div>`;
  el.setAttribute('aria-label', `Art. ${etichettaId(id)} ${c.sigla}: porta al centro`);
  chiamaNormattiva(urnArt(c, { id })).then(v => {
    if (!el.isConnected || el.classList.contains('centro')) return;
    const t = el.querySelector('.art-testo');
    if (!v || (/NON ANCORA ESISTENTE/i.test(v.html) && !dataNT(v.dal))) { t.innerHTML = `<p>Art. ${esc(etichettaId(id))}</p><p class="hint">Non disponibile.</p>`; return; }
    t.innerHTML = righePulite(analizzaArticolo(v.html).righe).map(r => `<p>${r}</p>`).join('');
    segnaTitolo(t);
    t.querySelectorAll('a').forEach(x => x.tabIndex = -1);
    altezzaPalco();
  }).catch(() => { if (el.isConnected && !el.classList.contains('centro')) el.querySelector('.art-testo').innerHTML = `<p>Art. ${esc(etichettaId(id))}</p><p class="hint">Normattiva non risponde.</p>`; });
}
function disponi() {
  const st = S.cod, palco = $('palco'); if (!palco || !st) return;
  const G = geometria(palco.clientWidth), pos = {}, seq = st.seq;
  if (seq) { pos[seq.centro] = 0; seq.prima.forEach((id, i) => { pos[id] = i - seq.prima.length; }); seq.dopo.forEach((id, i) => { pos[id] = i + 1; }); }
  const L = (S.indiceCod || {})[st.k], ord = id => L ? L.indexOf(id) : -1;
  for (const id of Object.keys(st.carte)) if (!(id in pos)) {          // escono dal lato verso cui scorre la sequenza
    const el = st.carte[id]; delete st.carte[id];
    const p = seq && ord(id) >= 0 && ord(seq.centro) >= 0 ? (ord(id) < ord(seq.centro) ? -3 : 3) : (+el.dataset.pos < 0 ? -3 : 3);
    if (el.classList.contains('centro')) { el.classList.remove('centro'); riempiLato(el, id); }
    colloca(el, p, G); el.classList.add('esce'); if (st.ro) st.ro.unobserve(el); setTimeout(() => el.remove(), 600);
  }
  for (const id of Object.keys(pos)) {
    const p = pos[id]; let el = st.carte[id];
    if (!el) {                                                          // entra da fuori, dal lato giusto
      el = st.carte[id] = document.createElement('article'); el.className = 'art-c esce'; el.dataset.id = id;
      colloca(el, p < 0 ? -3 : p > 0 ? 3 : 0, G); palco.append(el); void el.offsetWidth; el.classList.remove('esce');
      if (p !== 0) riempiLato(el, id);
      if (st.ro) st.ro.observe(el);
    }
    if (p === 0 && !el.classList.contains('centro')) {
      const t = el.querySelector('.art-testo'), gia = t && !t.querySelector('.hint') ? t.innerHTML : '';
      el.classList.add('centro'); el.removeAttribute('aria-label'); el.innerHTML = cartaCentro(gia);
    } else if (p !== 0 && el.classList.contains('centro')) { el.classList.remove('centro'); riempiLato(el, id); }
    colloca(el, p, G);
    const d = el.querySelector('.a-dir'); if (d) d.textContent = p === -1 ? '‹ Precedente' : p === 1 ? 'Successivo ›' : '';
  }
  const cv = $('card-vers'); if (cv) { cv.style.width = G.C + 'px'; cv.style.marginLeft = G.x0 + 'px'; }
  altezzaPalco();
}
function altezzaPalco() {
  const st = S.cod, palco = $('palco'); if (!palco || !st || !st.carte) return;
  const c = st.seq && st.carte[st.seq.centro], h = Math.max(c ? c.offsetHeight : 0, 420);
  palco.style.height = (h + 16) + 'px'; palco.style.setProperty('--h', h + 'px');
}
async function cercaVersioni(c, a, st, tok) {
  $('vers-stato').textContent = 'Ricerca delle versioni precedenti…';
  for (let guard = 0; guard < 60; guard++) {
    const ult = st.vers[st.vers.length - 1], d = dataNT(ult.dal); if (!d) break;
    const prima = new Date(d.getTime() - 864e5); if (prima.getUTCFullYear() < 1860) break;
    let v; try { v = await chiamaNormattiva(urnArt(c, a, iso(prima))); } catch (err) { if (st.token === tok && S.cod === st) { $('vers-stato').innerHTML = `Ricerca interrotta: ${esc(err.message)}. <button type="button" class="btn b-link b-sm" id="vers-riprova">Riprova</button>`; $('vers-riprova').onclick = () => { st.token = {}; cercaVersioni(c, a, st, st.token); }; } return; }
    if (st.token !== tok || S.cod !== st) return;
    if (!v || !dataNT(v.dal) || /NON ANCORA ESISTENTE/i.test(v.html) || v.dal === ult.dal) break;
    st.vers.push(Object.assign(v, analizzaArticolo(v.html))); disegnaVersioni();
  }
  if (st.token !== tok || S.cod !== st) return;
  st.completo = true; $('vers-stato').textContent = st.vers.length > 1 ? 'Dalla più recente al testo originario.' : 'L’articolo non ha versioni precedenti.'; disegnaVersioni();
  if (st.evid === 'conf') mostraVersione();
}
const periodoVers = v => { const d1 = dataNT(v.dal), d2 = dataNT(v.al); return d2 ? `dal ${fS(d1)} al ${fS(d2)}` : `in vigore dal ${fS(d1)}`; };
function disegnaVersioni() {
  const st = S.cod; if (!$('vers')) return;
  $('vers-n').textContent = st.vers.length + (st.completo ? '' : '…');
  $('vers').innerHTML = st.vers.map((v, i) => `<li><button type="button" data-vers="${i}" aria-pressed="${i === st.sel}"><b>${i === 0 && !dataNT(v.al) ? 'Testo vigente' : i === st.vers.length - 1 && st.completo ? 'Testo originario' : 'Versione ' + (st.vers.length - i)}</b><span>${esc(periodoVers(v))}</span></button></li>`).join('');
}
/* testo vigente pulito: senza i segni (( )) di Normattiva e senza i rimandi alle parti soppresse ((...)) */
const pulisciArt = r => r.replace(/<\/?mark>/g, '').replace(/\(\(\s*(\.\s*){3}\s*\)\)/g, '').replace(/\(\(\s*\d{1,3}\s*\)\)/g, '')
  .replace(/\(\(\s?/g, '').replace(/\s?\)\)/g, '').replace(/\s?\(\d{1,3}\)(?=[\s.;,:]|$)/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([.;,:])/g, '$1').trim();
/* righe del testo pulito: le parti inserite nel tempo, che Normattiva mette su righe a sé, tornano nella frase */
function righePulite(righe) {
  const out = [];
  righe.map(pulisciArt).filter(Boolean).forEach(r => {
    const prec = out[out.length - 1], testoR = r.replace(/<[^>]+>/g, '');
    if (prec && /^[.;,:]$/.test(testoR)) out[out.length - 1] = prec + r;          // punto rimasto da solo dopo una parte inserita
    else if (prec && !/[.;:!?]$/.test(prec.replace(/<[^>]+>/g, '')) && /^[a-zà-ù(,]/.test(testoR) && out.length > 2) out[out.length - 1] = prec + ' ' + r;
    else out.push(r);
  });
  return out;
}
/* anteprima degli articoli vicini: due prima e due dopo, compresi i bis, ter… (Normattiva non dà l'indice: si provano i numeri in ordine) */
const sufIdx = suf => suf ? LATINI.indexOf(suf) + 1 : 0;                 // 0 = articolo base, 1 = bis, 2 = ter…
const idArt = (n, k) => String(n) + (k ? LATINI[k - 1] : '');
const etArt = (n, k) => String(n) + (k ? '-' + LATINI[k - 1] : '');
async function provaArt(c, n, k) {
  const v = await chiamaNormattiva(urnArt(c, { id: idArt(n, k) })).catch(() => 'errore');
  if (v === 'errore') { (S.cod || {}).viciniIncerti = true; return null; }   // Normattiva non risponde: si considera assente e lo si segnala
  if (!v || (/NON ANCORA ESISTENTE/i.test(v.html) && !dataNT(v.dal))) return null;
  return { stato: 'ok', v };
}
async function cercaVicini(c, a, verso, quanti) {
  const out = []; let n = a.n, k = sufIdx(a.suf), vuoti = 0;
  while (out.length < quanti && vuoti < 4) {
    if (verso > 0) {
      const r = await provaArt(c, n, k + 1);                                 // prima i bis, ter… dello stesso numero
      if (r) { k++; out.push({ n, k, r }); continue; }
      n++; k = 0; if (n > 9999) break;
      const b = await provaArt(c, n, 0);
      if (b) { vuoti = 0; out.push({ n, k: 0, r: b }); } else vuoti++;     // numero mancante: si passa al successivo
    } else {
      if (k > 0) { k--; const r = await provaArt(c, n, k); if (r) out.push({ n, k, r }); continue; }
      n--; if (n < 1) break;
      let ultimo = 0; while (ultimo < LATINI.length && await provaArt(c, n, ultimo + 1)) ultimo++;   // ultimo bis, ter… del numero precedente
      k = ultimo + 1;
      if (ultimo === 0 && !(await provaArt(c, n, 0))) { vuoti++; k = 0; continue; }
      vuoti = 0;
    }
  }
  return out;
}
/* numerazioni che potrebbero seguire l'articolo: 2043 → 2043-bis; 2043-bis → 2043-ter; 473-bis.72 → 473-bis.73 */
function prossimeNumerazioni(a) {
  const out = [];
  if (a.sub) out.push(a.n + a.suf + '.' + (a.sub + 1));
  else if (a.suf) { const i = LATINI.indexOf(a.suf); if (i >= 0 && i + 1 < LATINI.length) out.push(a.n + LATINI[i + 1]); }
  else out.push(a.n + 'bis');
  return out;
}
async function provaId(c, id) {
  const v = await chiamaNormattiva(urnArt(c, { id })).catch(() => null);
  return !!(v && !(/NON ANCORA ESISTENTE/i.test(v.html) && !dataNT(v.dal)));
}
/* sequenza degli articoli attorno al centro: dall'indice del codice o, se manca, provando i numeri in ordine */
function articoliVicini() {
  const st = S.cod; if (!st || !st.art || !$('palco')) return;
  const c = CODICE(st.k), a = st.art, chiave = st.k + ':' + a.id;
  if (st.vicini && st.vicini.chiave === chiave) return;
  st.vicini = { chiave }; st.viciniIncerti = false; notaVicini();
  const I = indiceCodici(); if (I === null) return;                      // l'indice si sta caricando: si riparte al termine
  const fatto = () => S.cod === st && st.vicini && st.vicini.chiave === chiave && st.seq && st.seq.centro === a.id;
  const L = I[st.k], pos = L ? L.indexOf(a.id) : -1;
  if (pos >= 0) {                                                         // sequenza esatta del codice, comprese numerazioni come 473-bis.1
    if (st.seq && st.seq.centro === a.id) { st.seq.prima = L.slice(Math.max(0, pos - 2), pos); st.seq.dopo = L.slice(pos + 1, pos + 3); disponi(); }
    // un articolo inserito da una legge recente (es. un nuovo bis) potrebbe non essere ancora nell'indice:
    // si chiede a Normattiva la numerazione che verrebbe subito dopo e, se esiste, la si aggiunge
    const succ = prossimeNumerazioni(a).filter(id => !L.includes(id));
    Promise.all(succ.map(id => provaId(c, id))).then(ok => {
      const nuovi = succ.filter((id, i) => ok[i]);
      if (nuovi.length && fatto()) { L.splice(pos + 1, 0, ...nuovi); if (S.aggiornaSottonumeri) S.aggiornaSottonumeri(); st.seq.dopo = L.slice(pos + 1, pos + 3); disponi(); }
    });
    return;
  }
  cercaVicini(c, a, -1, 2).then(l => { if (fatto()) { st.seq.prima = l.map(x => idArt(x.n, x.k)).reverse(); disponi(); notaVicini(); } });
  cercaVicini(c, a, 1, 2).then(l => { if (fatto()) { st.seq.dopo = l.map(x => idArt(x.n, x.k)); disponi(); notaVicini(); } });
}
function notaVicini() {
  const n = $('vic-nota'); if (!n) return;
  n.hidden = !S.cod.viciniIncerti;
  n.textContent = 'Normattiva non ha risposto ad alcune richieste: potrebbe mancare qualche articolo accanto. Riapri l’articolo per riprovare.';
}
/* titolo dell'articolo in grassetto: «Art. 93.» e la rubrica che segue, tra parentesi «(Distrazione delle spese).»
   o senza parentesi e senza punto finale («Azione di annullamento»); se la seconda riga è già il testo
   (per esempio nella Costituzione) resta normale */
function segnaTitolo(el) {
  if (!el) return;
  const P = [...el.querySelectorAll(':scope > p')].filter(p => !p.classList.contains('hint') && !p.classList.contains('errore'));
  if (!P.length || !/^\(*\s*Art\.?\s*\d/i.test(P[0].textContent.trim())) return;
  P[0].classList.add('art-tit');
  const r = P[1] && P[1].textContent.trim(); if (!r) return;
  if (/^\(.*\)\.?$/.test(r) || (r.length < 150 && !/[.;:]$/.test(r) && !/^\d/.test(r) && P.length > 2)) P[1].classList.add('art-tit');
}
function mostraVersione() {
  const st = S.cod, c = CODICE(st.k), v = st.vers[st.sel]; if (!v || !$('art-testo')) return;
  const prec = st.vers[st.sel + 1];
  $('art-tit').textContent = `Art. ${st.art.label} ${c.sigla}`;
  $('art-meta').innerHTML = `<span class="badge ${dataNT(v.al) ? 'bg-g' : 'bg-s'}">${dataNT(v.al) ? 'Versione non più vigente' : 'Testo vigente'}</span> <span>${esc(periodoVers(v))}</span> · <a href="${esc(linkNormattiva(c, st.art, iso(dataNT(v.dal))))}" target="_blank" rel="noopener">questa versione su Normattiva</a>`;
  if (st.evid === 'conf' && prec) {
    const pul = t => t.join('\n').replace(/\(\(\s*|\s*\)\)/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n'), dd = diffParole(pul(prec.testo), pul(v.testo));
    $('art-testo').innerHTML = dd ? `<p class="hint">Confronto con la versione ${esc(periodoVers(prec))}: <ins>testo aggiunto</ins> · <del>testo eliminato</del></p>` + dd.split('\n').map(r => `<p>${r}</p>`).join('') : '<p class="hint">Testo troppo lungo per il confronto.</p>' + v.righe.map(r => `<p>${pulisciArt(r)}</p>`).join('');
  } else if (st.evid === 'mod') $('art-testo').innerHTML = (v.righe.some(r => r.includes('<mark>')) ? '<p class="hint">Le parti tra (( )) sono quelle modificate nel tempo, come le segna Normattiva.</p>' : '<p class="hint">Normattiva non segna parti modificate in questo testo.</p>') + v.righe.map(r => `<p>${r}</p>`).join('');
  else $('art-testo').innerHTML = (st.evid === 'conf' && !prec ? '<p class="hint">Non c’è una versione precedente da confrontare.</p>' : '') + righePulite(v.righe).map(r => `<p>${r}</p>`).join('');
  segnaTitolo($('art-testo'));
  articoliVicini();
  $('art-agg').innerHTML = v.agg.length ? `<details class="art-agg"><summary>Note di aggiornamento (${v.agg.length})</summary>${v.agg.map(x => `<p><b>${esc(x.titolo)}</b> ${esc(x.testo)}</p>`).join('')}</details>` : '';
  disegnaVersioni();
}
function docArticolo() {
  const st = S.cod; if (!st || !st.vers.length) return null; const c = CODICE(st.k), v = st.vers[st.sel];
  const sez = [{ titolo: `Testo (${periodoVers(v)})`, col: [{ l: 'Testo' }], righe: (st.evid === 'mod' ? v.testo : righePulite(v.testo)).map(r => [r]) }];
  sez.push({ titolo: 'Versioni dell’articolo', col: [{ l: 'Versione' }, { l: 'Inizio vigenza' }, { l: 'Fine vigenza' }], righe: st.vers.map((x, i) => [i === 0 && !dataNT(x.al) ? 'Testo vigente' : i === st.vers.length - 1 && st.completo ? 'Testo originario' : 'Versione ' + (st.vers.length - i), fS(dataNT(x.dal)), dataNT(x.al) ? fS(dataNT(x.al)) : 'in vigore']) });
  if (v.agg.length) sez.push({ titolo: 'Note di aggiornamento', col: [{ l: 'Nota' }, { l: 'Testo' }], righe: v.agg.map(x => [x.titolo, x.testo]) });
  return { titolo: `Art. ${st.art.label} ${c.titolo.toLowerCase()}`, sottotitolo: `${c.atto} · fonte: Normattiva, ${fS(oggi())}`, info: [], sezioni: sez, note: ['Testo tratto da Normattiva (www.normattiva.it). Fa fede la Gazzetta Ufficiale.'] };
}
function vistaHome() {
  $('vista').innerHTML = `<div class="home4" style="--n:${CATS.length + 1}">${CATS.map(([k, l]) => `<section class="card"><div class="card-h"><h2>${esc(l)}</h2><span class="badge bg-i">${TOOLS.filter(t => t.cat === k).length}</span></div>
    <ul class="tl">${TOOLS.filter(t => t.cat === k).map(t => `<li><a href="#t-${t.id}">${icoTool(t)}<span class="tx">${esc(t.titolo)}<small>${esc(t.descr || t.norma)}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join('')}</ul></section>`).join('')}

    <section class="card"><div class="card-h"><h2>Codici</h2><span class="badge bg-i">${PRINCIPALI.length}</span></div>
    <ul class="tl">${PRINCIPALI.map((c, i) => `<li${i === N_MAGGIORI ? ' class="sep-sopra"' : ''}><a href="#c-${c.k}"><span class="ico">${svg('ic-codice')}</span><span class="tx">${esc(c.titolo)}<small>${esc(c.atto)}</small></span><span class="go" aria-hidden="true">›</span></a></li>`).join('')}</ul></section></div>`;
}
window.addEventListener('hashchange', () => { if (S.tab) vai(location.hash.slice(1)); });
function mostra() {
  const v = S.vista; S.ultimo = null;
  if (v.tipo === 'home') vistaHome();
  else if (v.tipo === 'codice') vistaCodice(v.k, v.art);
  else if (v.tipo === 'tool') vistaTool(TOOL(v.id));
  else if (v.tipo === 'pannelli') vistaPannelli();
  else if (v.tipo === 'riepilogo') vistaRiepilogo();
  else if (v.tipo === 'registro') vistaRegistro();
  else vistaTabella(v.id);
}
function ridisegna() { aggiornaAvvisi(); if (S.vista && S.vista.tipo === 'pannelli') vistaPannelli(); document.querySelectorAll('#pills [data-h^="tab-"]').forEach(b => { const w = statoTab(b.dataset.h.slice(4)).warn; const has = b.querySelector('.warn'); if (w && !has) b.insertAdjacentHTML('beforeend', '<span class="warn" title="Da verificare"></span>'); if (!w && has) has.remove(); }); }

/* ======================= vista strumento ======================= */
function valoriIniziali(t) { const v = {}; t.campi.forEach(c => { v[c.id] = c.tipo === 'checks' ? null : (typeof c.val === 'function' ? c.val() : c.val); if (c.tipo === 'onval' || c.tipo === 'onsel') v[c.id + '_on'] = !!c.on; }); return v; }
function lab(c, v) { return typeof c.l === 'function' ? c.l(v) : c.l; }
function opzioni(c, v) { return typeof c.opz === 'function' ? c.opz(v) : c.opz; }
function campoHTML(c, v) {
  if (c.mostra && !c.mostra(v)) return '';
  const id = 'c-' + c.id, dis = c.disab && c.disab(v) ? ' disabled' : '', L = esc(lab(c, v)), hint = c.hint ? `<span class="hint">${esc(typeof c.hint === 'function' ? c.hint(v) : c.hint)}</span>` : '';
  if (c.tipo === 'check') return `<label class="check"${dis ? ' style="opacity:.55"' : ''}><input type="checkbox" id="${id}"${v[c.id] ? ' checked' : ''}${dis}> ${L}</label>`;
  if (c.tipo === 'checks') { const o = opzioni(c, v); return `<div class="f larga" data-campo="${c.id}"><span class="lbl">${L}</span><div class="checks">${o.map(([k, l]) => `<label class="check"><input type="checkbox" data-fase="${esc(k)}"${!v[c.id] || v[c.id].has(k) ? ' checked' : ''}> ${esc(l)}</label>`).join('') || '<span class="hint">Nessuna fase prevista per questa scelta.</span>'}</div></div>`; }
  const wrap = x => `<div class="f${c.larga ? ' larga' : ''}">${c.tipo === 'seg' ? `<span class="lbl" id="${id}-l">${L}</span>` : `<label for="${id}">${L}</label>`}${x}${hint}</div>`;
  if (c.tipo === 'lista') {
    const rows = v[c.id] || [];
    const cella = (k, x, i) => k.tipo === 'select' ? `<select class="cell-in" data-k="${k.k}" aria-label="${esc(k.l)}" style="width:auto">${k.opz.map(([o, l]) => `<option value="${esc(o)}"${String(x) === o ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`
      : k.tipo === 'data' ? campoData(`class="cell-in" data-k="${k.k}" aria-label="${esc(k.l)}" style="width:120px"`, x)
      : `<input class="cell-in${k.tipo === 'euro' ? ' n' : ''}" type="text" data-k="${k.k}" aria-label="${esc(k.l)}" value="${esc(x || '')}"${k.tipo === 'euro' ? ' inputmode="decimal"' : ' style="width:200px"'}>`;
    return `<div class="f larga" data-lista="${c.id}"><span class="lbl">${L}</span><div class="tbl"><table><thead><tr>${c.col.map(k => `<th>${esc(k.l)}</th>`).join('')}<th></th></tr></thead><tbody>${rows.map((r, i) => `<tr>${c.col.map(k => `<td>${cella(k, r[k.k], i)}</td>`).join('')}<td class="n"><button type="button" class="ic" data-lista-del="${c.id}" data-i="${i}" aria-label="Rimuovi la riga">${svg('i-del')}</button></td></tr>`).join('') || `<tr><td colspan="${c.col.length + 1}" class="vuoto">Nessuna riga.</td></tr>`}</tbody></table></div><div><button type="button" class="btn b-light b-sm" data-lista-add="${c.id}">+ Aggiungi riga</button></div></div>`;
  }
  if (c.tipo === 'fasiLiv') {
    const o = opzioni(c, v), m = v[c.id] || {}, intm = !!v[c.id + '__int'];
    const btn = (k, mode, l, x) => `<button type="button" data-fl-mode="${mode}" data-k="${esc(k)}" aria-pressed="${x.mode === mode}"${x.on ? '' : ' disabled'}>${l}</button>`;
    const tutti = mode => !intm && o.length && o.every(([k]) => !m[k] || m[k].mode === mode);
    return `<div class="f larga" data-fasiliv="${c.id}"><span class="lbl">${L}</span>
      <div class="fasi-tutte">${o.length > 1 ? '<span class="hint">Tutte le fasi:</span>' : ''}<div class="seg seg-tutte${o.length > 1 ? '' : ' singola'}" role="group" aria-label="Valore">${o.length > 1 ? [['min', 'Minimo'], ['med', 'Medio'], ['max', 'Massimo']].map(([q, l]) => `<button type="button" data-fl-tutte="${q}" aria-pressed="${tutti(q)}">${l}</button>`).join('') : ''}<button type="button" data-fl-int aria-pressed="${intm}">Intermedio a scelta</button></div></div>
      ${o.map(([k, l, med]) => { const x = m[k] || { on: true, mode: 'med', val: med }, val = valoreFase(med, x); return `<div class="fase${x.on ? '' : ' spenta'}" data-fase-k="${esc(k)}">
        <div class="fase-top">${o.length > 1 ? `<label class="check"><input type="checkbox" data-fl-on="${esc(k)}"${x.on ? ' checked' : ''}> ${esc(l)}</label>` : `<span class="fase-nome">${esc(l)}</span>`}<span class="fase-dx">${intm && x.on ? `<span class="fase-pct" data-fl-pct="${esc(k)}">${pctFase(med, val)}</span>` : ''}<b class="fase-val" data-fl-out="${esc(k)}">${x.on ? (intm ? fmtE0(val) : fmtE(val)) : '—'}</b></span></div>
        ${intm ? `<div class="fase-scorri"><span class="estremo">${fmtE0(limitiInt(med)[0])}<small>−50%</small></span><input type="range" min="${limitiInt(med)[0]}" max="${limitiInt(med)[1]}" step="1" value="${Math.round(val)}" data-fl-range="${esc(k)}" list="medio-${esc(c.id)}-${esc(k)}" aria-label="Valore per ${esc(l)}, da ${fmtE0(limitiInt(med)[0])} a ${fmtE0(limitiInt(med)[1])}"${x.on ? '' : ' disabled'}><datalist id="medio-${esc(c.id)}-${esc(k)}"><option value="${Math.round(med)}"></option></datalist><span class="estremo">${fmtE0(limitiInt(med)[1])}<small>+50%</small></span></div>`
          : `<div class="seg seg-fase" role="group" aria-label="Valore per ${esc(l)}">${btn(k, 'min', 'Minimo<small>' + fmtE(med * .5) + '</small>', x)}${btn(k, 'med', 'Medio<small>' + fmtE(med) + '</small>', x)}${btn(k, 'max', 'Massimo<small>' + fmtE(med * 1.5) + '</small>', x)}</div>`}</div>`; }).join('') || '<div class="vuoto">Nessuna fase prevista.</div>'}</div>`;
  }
  if (c.tipo === 'fasiPerc') {
    const o = opzioni(c, v), m = v[c.id] || {};
    return `<div class="f larga" data-fasiperc="${c.id}"><span class="lbl">${L}</span><div class="tbl"><table><thead><tr><th>Fase</th><th class="n">Variazione sul medio (%)</th><th class="n">Rapido</th></tr></thead><tbody>${o.map(([k, l]) => { const x = m[k] || { on: true, p: 0 }; return `<tr><td><label class="check"><input type="checkbox" data-fp-on="${esc(k)}"${x.on ? ' checked' : ''}> ${esc(l)}</label></td><td class="n"><input class="cell-in n" data-fp-p="${esc(k)}" inputmode="decimal" value="${esc(String(x.p).replace('.', ','))}" aria-label="Variazione per ${esc(l)}" style="width:80px"></td><td class="n"><button type="button" class="btn b-link b-sm" data-fp-set="${esc(k)}" data-p="-50">min</button><button type="button" class="btn b-link b-sm" data-fp-set="${esc(k)}" data-p="0">medio</button><button type="button" class="btn b-link b-sm" data-fp-set="${esc(k)}" data-p="50">max</button></td></tr>`; }).join('') || '<tr><td colspan="3" class="vuoto">Nessuna fase prevista.</td></tr>'}</tbody></table></div>
      <div class="checks" style="align-items:center"><span class="hint">Da −50% (minimo) a +50% (massimo). Tutte le fasi:</span><button type="button" class="btn b-light b-sm" data-fp-tutte="-50">Minimo</button><button type="button" class="btn b-light b-sm" data-fp-tutte="0">Medio</button><button type="button" class="btn b-light b-sm" data-fp-tutte="50">Massimo</button></div></div>`;
  }
  if (c.tipo === 'onsel') {
    const on = !!v[c.id + '_on'];
    return `<div class="voce-fisc${on ? '' : ' off'}"><label class="check"><input type="checkbox" id="${id}_on"${on ? ' checked' : ''}> ${L}</label><span class="vf-val"><select class="cell-in" id="${id}" aria-label="${L}"${on ? '' : ' disabled'} style="width:auto">${opzioni(c, v).map(([k, l]) => `<option value="${esc(k)}"${String(v[c.id]) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></span><span class="hint">${on ? 'Togli la spunta per non applicare imposte e accessori' : 'Il prospetto riporta il solo compenso'}</span></div>`;
  }
  if (c.tipo === 'onval') {
    const on = !!v[c.id + '_on'], spenta = !on || !!dis;
    return `<div class="voce-fisc${spenta ? ' off' : ''}"><label class="check"><input type="checkbox" id="${id}_on"${on ? ' checked' : ''}${dis}> ${L}</label><span class="vf-val"><input type="text" class="cell-in n" id="${id}" inputmode="decimal" value="${esc(v[c.id])}" aria-label="${L} (${esc(c.unita)})"${spenta ? ' disabled' : ''}><span class="vf-u">${esc(c.unita)}</span></span>${c.hint ? `<span class="hint">${esc(typeof c.hint === 'function' ? c.hint(v) : c.hint)}</span>` : ''}</div>`;
  }
  if (c.tipo === 'testo') return wrap(`<input type="text" id="${id}" value="${esc(v[c.id])}"${c.lista ? ` list="${c.lista}" autocomplete="off"` : ''}${dis}>`);
  if (c.tipo === 'data') return wrap(campoData(`id="${id}"`, v[c.id], dis));
  if (c.tipo === 'select') return wrap(`<select id="${id}"${dis}>${opzioni(c, v).map(([k, l]) => `<option value="${esc(k)}"${String(v[c.id]) === String(k) ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`);
  if (c.tipo === 'seg') return wrap(`<div class="seg" role="group" aria-labelledby="${id}-l" id="${id}">${opzioni(c, v).map(([k, l]) => `<button type="button" data-v="${esc(k)}" aria-pressed="${String(v[c.id]) === String(k)}">${esc(l)}</button>`).join('')}</div>`);
  return wrap(`<input type="text" id="${id}" inputmode="${c.tipo === 'int' ? 'numeric' : 'decimal'}" value="${esc(v[c.id])}"${dis}>`);
}
function leggi(t, v) {
  t.campi.forEach(c => {
    const el = $('c-' + c.id);
    if (c.tipo === 'fasiLiv') { const box = document.querySelector(`[data-fasiliv="${c.id}"]`); if (box) { const m = v[c.id] || {}; box.querySelectorAll('[data-fase-k]').forEach(el => { const k = el.dataset.faseK, x = m[k] || (m[k] = { on: true, mode: 'med', val: 0 }); const ck = el.querySelector('[data-fl-on]'); if (ck) x.on = ck.checked; const rg = el.querySelector('[data-fl-range]'); if (rg && x.mode === 'int') { const y = +rg.value, lo = +rg.min, hi = +rg.max; if (isFinite(y)) x.val = Math.min(hi, Math.max(lo, Math.round(y))); } }); v[c.id] = m; } return; }
    if (c.tipo === 'fasiPerc') { const box = document.querySelector(`[data-fasiperc="${c.id}"]`); if (box) { const m = {}; box.querySelectorAll('[data-fp-on]').forEach(i => { const k = i.dataset.fpOn, pi = box.querySelector(`[data-fp-p="${CSS.escape(k)}"]`); m[k] = { on: i.checked, p: pi ? (num(pi.value) || 0) : 0 }; }); v[c.id] = m; } return; }
    if (c.tipo === 'lista') { const box = document.querySelector(`[data-lista="${c.id}"]`); if (box) v[c.id] = [...box.querySelectorAll('tbody tr')].filter(tr => tr.querySelector('[data-k]')).map(tr => { const o = {}; tr.querySelectorAll('[data-k]').forEach(i => { const col = c.col.find(q => q.k === i.dataset.k); o[i.dataset.k] = col && col.tipo === 'data' ? (itIso(i.value) || '') : i.value; }); return o; }); return; }
    if (c.tipo === 'checks') { const box = document.querySelector(`[data-campo="${c.id}"]`); if (box) { const s = new Set(); box.querySelectorAll('input[data-fase]').forEach(i => { if (i.checked) s.add(i.dataset.fase); }); v[c.id] = s; } }
    else if (!el) return;
    else if (c.tipo === 'check') v[c.id] = el.checked;
    else if (c.tipo === 'seg') { const b = el.querySelector('[aria-pressed="true"]'); if (b) v[c.id] = b.dataset.v; }
    else if (c.tipo === 'onval' || c.tipo === 'onsel') { v[c.id] = el.value; const ck = $('c-' + c.id + '_on'); if (ck) v[c.id + '_on'] = ck.checked; }
    else if (c.tipo === 'data') { const x = itIso(el.value); v[c.id] = x || ''; }
    else v[c.id] = el.value;
  });
}
function disegnaCampi(t, v) {
  t.campi.forEach(c => {
    if (c.tipo === 'checks' && !v[c.id]) v[c.id] = new Set(opzioni(c, v).map(o => o[0]));
    if ((c.tipo === 'select' || c.tipo === 'seg') && typeof c.opz === 'function') { const o = opzioni(c, v); if (o.length && !o.some(q => String(q[0]) === String(v[c.id]))) v[c.id] = o[0][0]; }
    if (c.tipo === 'fasiLiv') { const m = v[c.id] || {}, nm = {}; opzioni(c, v).forEach(([k, , med]) => { const x = m[k]; nm[k] = x ? Object.assign({}, x, { val: x.mode === 'int' ? valoreFase(med, x) : med }) : { on: true, mode: v[c.id + '__int'] ? 'int' : 'med', val: Math.round(med) }; }); v[c.id] = nm; }
    if (c.tipo === 'fasiPerc') { const m = v[c.id] || {}, nm = {}; opzioni(c, v).forEach(([k]) => { nm[k] = m[k] || { on: true, p: 0 }; }); v[c.id] = nm; }
  });
  const zona = z => { let html = '', grp = []; const chiudi = () => { if (grp.length) { html += `<div class="checks">${grp.join('')}</div>`; grp = []; } };
    t.campi.filter(c => (c.zona || 'dati') === z).forEach(c => { const h = campoHTML(c, v); if (!h) return; if (c.tipo === 'check') grp.push(h); else { chiudi(); html += h; } }); chiudi(); return html; };
  $('campi').innerHTML = zona('dati');
  if ($('campi-fisco')) $('campi-fisco').innerHTML = zona('fisco');
}
function aggiornaFasi(t, v) {
  t.campi.filter(c => c.tipo === 'fasiLiv').forEach(c => { const m = v[c.id] || {}; opzioni(c, v).forEach(([k, , med]) => { const o = document.querySelector(`[data-fl-out="${CSS.escape(k)}"]`); if (o && m[k]) o.textContent = m[k].on ? (m[k].mode === 'int' ? fmtE0(valoreFase(med, m[k])) : fmtE(valoreFase(med, m[k]))) : '—'; const pc = document.querySelector(`[data-fl-pct="${CSS.escape(k)}"]`); if (pc && m[k]) pc.textContent = pctFase(med, valoreFase(med, m[k])); }); });
}
const ESP_BTN = document.body.dataset.esportazioni === 'no' ? '' : `<button class="btn b-pdf b-sm" type="button" data-esporta="pdf" title="Esporta il calcolo in PDF">${svg('i-pdf')}PDF</button><button class="btn b-doc b-sm" type="button" data-esporta="docx" title="Esporta il calcolo in Word">${svg('i-doc')}DOCX</button><button class="btn b-xls b-sm" type="button" data-esporta="xlsx" title="Esporta il calcolo in Excel">${svg('i-xls')}XLSX</button>`;
function vistaTool(t) {
  const v = S.valori[t.id] || (S.valori[t.id] = valoriIniziali(t));
  $('vista').innerHTML = `
  <div class="grid2">
    <section class="card" id="card-dati"><div class="card-h"><h2>${svg('i-calc')}Dati</h2><span class="badge bg-i">${esc(t.norma)}</span>
      <span class="r"><button class="btn b-info b-sm" type="button" id="apri-rif">${svg('i-db')}Riferimenti</button>${chev()}</span><span class="refline" id="refline"></span></div>
      <div class="card-b"><div class="fields" id="campi"></div><div class="azione-sx" id="azione-sx" hidden></div></div></section>
    <div class="colonna-dx">
      <section class="card" id="card-ris"><div class="card-h"><h2>${svg('i-res')}Risultato</h2><span class="r"><span class="esporta-ris">${ESP_BTN}</span>${chev()}</span></div>
        <div class="card-b" id="risultato" aria-live="polite"></div></section>
      ${t.campi.some(c => c.zona === 'fisco') ? `<section class="card"><div class="card-h"><h2>${svg('i-tbl')}Regime fiscale e accessori</h2><span class="r">${chev()}</span></div><div class="card-b"><div class="fields fisco" id="campi-fisco"></div><p class="hint" style="margin:8px 0 0;color:var(--gray)">Le voci non spuntate non entrano nel prospetto.</p></div></section>` : ''}
    </div>
  </div>
  <section class="card" id="card-dett"><div class="card-h"><h2>${svg('i-tbl')}<span id="dett-tit">Dettaglio del calcolo</span> <span class="badge bg-i" id="dett-n"></span></h2><span class="r">${chev()}</span></div><div class="tbl" id="dettaglio"></div></section>`;
  disegnaCampi(t, v);
  const campi = $('campi');
  const ricalcola = (campoId) => {
    leggi(t, v);
    if (t.cambio && campoId) t.cambio(campoId, v);
    // ridisegna se cambiano campi dipendenti (etichette, visibilità, fasi, disabilitazioni)
    const firma = JSON.stringify(t.campi.map(c => [lab(c, v), c.mostra ? c.mostra(v) : 1, c.disab ? c.disab(v) : 0, (c.tipo === 'onval' || c.tipo === 'onsel') ? v[c.id + '_on'] : 0, (c.tipo === 'checks' || c.tipo === 'fasiPerc' || c.tipo === 'fasiLiv' || (c.tipo === 'select' && typeof c.opz === 'function')) ? opzioni(c, v).map(o => c.tipo === 'fasiLiv' ? o[0] + '|' + o[2] : o[0]) : 0]));
    if (firma !== campi.dataset.firma || (t.cambio && campoId === 'preset')) {
      t.campi.forEach(c => { if (c.tipo === 'checks') { const o = opzioni(c, v).map(x => x[0]); const prev = JSON.parse(campi.dataset['o' + c.id] || 'null'); if (JSON.stringify(o) !== JSON.stringify(prev)) v[c.id] = new Set(o); campi.dataset['o' + c.id] = JSON.stringify(o); } });
      const att = document.activeElement && document.activeElement.id; campi.dataset.firma = firma;
      try { disegnaCampi(t, v); if (att && $(att)) $(att).focus(); } catch (err) { setTimeout(() => { disegnaCampi(t, v); calcolaTool(t, v); }, 0); }
    }
    calcolaTool(t, v);
  };
  t.campi.forEach(c => { if (c.tipo === 'checks') campi.dataset['o' + c.id] = JSON.stringify(opzioni(c, v).map(x => x[0])); });
  campi.dataset.firma = '';
  const zone = [campi, $('campi-fisco')].filter(Boolean), ascolta = (ev, fn) => zone.forEach(z => z.addEventListener(ev, fn));
  ascolta('input', e => {
    const rg = e.target.dataset && e.target.dataset.flRange;
    if (rg !== undefined) { leggi(t, v); calcolaTool(t, v); aggiornaFasi(t, v); return; }
    if (e.target.dataset && e.target.dataset.flVal !== undefined) { leggi(t, v); calcolaTool(t, v); aggiornaFasi(t, v); return; }
    const id = (e.target.id || '').replace(/^c-/, ''); if (e.target.type === 'text') { leggi(t, v); calcolaTool(t, v); } else ricalcola(id || null); });
  ascolta('change', e => {
    if (e.target.dataset && (e.target.dataset.flVal !== undefined || e.target.dataset.flOn !== undefined)) { leggi(t, v); disegnaCampi(t, v); calcolaTool(t, v); return; }
    if (e.target.type !== 'text') return; ricalcola((e.target.id || '').replace(/^c-/, '')); });
  ascolta('click', e => {
    const lm = e.target.closest('[data-fl-mode]'), lt = e.target.closest('[data-fl-tutte]'), li = e.target.closest('[data-fl-int]');
    if (li) { leggi(t, v); const k = li.closest('[data-fasiliv]').dataset.fasiliv, c = t.campi.find(q => q.id === k), on = !v[k + '__int']; v[k + '__int'] = on;
      opzioni(c, v).forEach(([q, , med]) => { const x = v[k][q]; if (!x) return; if (on) { const [lo, hi] = limitiInt(med); x.val = Math.min(hi, Math.max(lo, Math.round(valoreFase(med, x)))); x.mode = 'int'; } else x.mode = 'med'; });
      disegnaCampi(t, v); calcolaTool(t, v); const b = campi.querySelector('[data-fl-int]'); if (b) b.focus(); return; }
    if (lm || lt) { leggi(t, v); const k = (lm || lt).closest('[data-fasiliv]').dataset.fasiliv, m = v[k];
      if (lt) { v[k + '__int'] = false; Object.values(m).forEach(x => { x.mode = lt.dataset.flTutte; }); }
      else { const x = m[lm.dataset.k]; x.mode = lm.dataset.flMode; }
      const att = lm ? lm.dataset.k : null; disegnaCampi(t, v); calcolaTool(t, v); if (lt) { const b = campi.querySelector(`[data-fl-tutte="${lt.dataset.flTutte}"]`); if (b) b.focus(); }
      if (att) { const b = campi.querySelector(`[data-fl-mode="${lm.dataset.flMode}"][data-k="${CSS.escape(att)}"]`); if (b) b.focus(); } return; }
    const ft = e.target.closest('[data-fp-tutte]'), fs = e.target.closest('[data-fp-set]');
    if (ft || fs) { leggi(t, v); const box = (ft || fs).closest('[data-fasiperc]'), k = box.dataset.fasiperc; Object.keys(v[k]).forEach(q => { if (ft || q === fs.dataset.fpSet) v[k][q].p = +(ft || fs).dataset[ft ? 'fpTutte' : 'p']; }); disegnaCampi(t, v); calcolaTool(t, v); return; }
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
  // tasto di avvio della ricerca (CAP, VIES, Agenzia delle Entrate): sotto i dati, a sinistra
  const az = $('azione-sx'); if (az) { az.innerHTML = R.azione || ''; az.hidden = !R.azione; }
  if (R.errore) { $('risultato').innerHTML = `<p class="errore">${esc(R.errore)}</p>`; $('dettaglio').innerHTML = ''; $('dett-n').textContent = ''; S.ultimo = null; return; }
  $('risultato').innerHTML = `<div class="big-k">${esc(R.k)}</div><div class="big">${esc(R.v)}</div>${R.sub ? `<div class="hint" style="color:var(--gray);margin-top:4px">${esc(R.sub)}</div>` : ''}
    <div class="kv${R.kvSx ? ' kv-sx' : ''}">${(R.kv || []).map(([k, x]) => `<div><span>${esc(k)}</span><b>${esc(x)}</b></div>`).join('')}</div>
    ${R.note && R.note.length ? `<ul class="note">${R.note.map(n => `<li class="${n.ok ? 'ok' : ''}">${esc(n.t)}</li>`).join('')}</ul>` : ''}${R.extra || ''}`;
  const D = R.dett;
  $('card-dett').hidden = !D;
  if (D) { $('dett-tit').textContent = D.titolo; $('dett-n').textContent = D.righe.length; $('dettaglio').innerHTML = `<table><thead><tr>${D.col.map(c => `<th${c.n ? ' class="n"' : ''}>${esc(c.l)}</th>`).join('')}</tr></thead><tbody>${D.righe.map((r, i) => `<tr class="${(D.cls && D.cls[i]) || ''}">${r.map((x, j) => `<td${D.col[j] && D.col[j].n ? ' class="n"' : ''}>${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table>`; }
  S.ultimo = { t, v, R };
}

/* ======================= tabelle di riferimento ======================= */
function fmtCella(c, x) {
  if (x === null || x === undefined || x === '') return '';
  switch (c.tipo) {
    case 'data': return fIso(x); case 'mese': return fMese(x); case 'gm': return gmIt(x); case 'perc': return fmtP(Number(x)); case 'euro': return fmtE(Number(x));
    case 'num1': return nf(Number(x), 1); case 'num2': return nf(Number(x), 2); case 'num3': return nf(Number(x), 3); case 'int': return String(x);
    case 'scelta': return (c.opzioni && c.opzioni[x]) || String(x); default: return String(x);
  }
}
const numerica = c => ['perc', 'euro', 'num1', 'num2', 'num3', 'int'].includes(c.tipo);
function inputCella(c, x, nuovo) {
  const id = 'e-' + c.k;
  if (c.tipo === 'scelta') return `<select class="cell-in" id="${id}" style="width:auto">${Object.entries(c.opzioni || {}).map(([k, l]) => `<option value="${esc(k)}"${String(x) === k ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  if (c.tipo === 'data') return campoData(`class="cell-in" id="${id}" style="width:120px"`, x);
  if (c.tipo === 'mese') return `<input class="cell-in" id="${id}" value="${esc(/^\d{4}-\d{2}$/.test(x || '') ? x.slice(5) + '/' + x.slice(0, 4) : '')}" placeholder="mm/aaaa" inputmode="numeric" style="width:100px">`;
  if (c.tipo === 'gm') return `<input class="cell-in" id="${id}" value="${esc(/^\d{2}-\d{2}$/.test(x || '') ? gmIt(x) : (x || ''))}" placeholder="gg/mm" style="width:110px">`;
  const v = x === undefined || x === null ? '' : (numerica(c) ? String(x).replace('.', ',') : String(x));
  return `<input class="cell-in${numerica(c) ? ' n' : ''}" id="${id}" value="${esc(v)}"${c.tipo === 'testo' ? ' style="width:200px"' : ''}>`;
}
function leggiCella(c, el) {
  const s = el.value.trim();
  if (c.tipo === 'data') { const x = itIso(s); return x || undefined; }
  if (c.tipo === 'mese') { const m = s.match(/^(\d{1,2})[\/.\-](\d{4})$/); return m && +m[1] >= 1 && +m[1] <= 12 ? m[2] + '-' + String(m[1]).padStart(2, '0') : undefined; }
  if (c.tipo === 'gm') { const x = itGm(s); return x || undefined; }
  if (c.tipo === 'int') { const n = parseInt(s, 10); return isFinite(n) ? n : undefined; }
  if (numerica(c)) { const n = num(s); return isFinite(n) ? n : undefined; }
  return s ? s : (c.facoltativo ? '' : undefined);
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
    const ro = !puoModificare();
    const t = T(id), s = statoTab(id), rows = filtrate(), vis = rows.slice(0, st.limite), auto = t.aggiornamento === 'automatico';
    const fc = t.filtro ? t.colonne.find(c => c.k === t.filtro) : null;
    const fopts = fc ? (fc.opzioni ? Object.entries(fc.opzioni).filter(([k]) => t.righe.some(r => String(r.v[fc.k]) === k)) : [...new Set(t.righe.map(r => r.v[fc.k]))].map(x => [x, x])) : [];
    const conflitti = t.righe.filter(r => r.conflitto);
    cont.innerHTML = `
      <div class="info"><span><b>Fonte:</b> ${esc(t.fonte)}</span><span class="src src-${auto ? 'automatico' : 'manuale'}">Aggiornamento ${auto ? 'automatico' : 'manuale'}</span>${auto ? '<span class="src src-iniziale">correggibile a mano</span>' : ''}<span><b>Frequenza:</b> ${esc(t.frequenza)}</span>
        ${ro ? '' : `<span class="r">${auto ? `<button class="btn b-ok b-sm" type="button" data-a="sync">${svg('i-sync')}Aggiorna ora</button>` : ''}<button class="btn b-ok b-sm" type="button" data-a="nuovo">+ Nuovo valore</button></span>`}</div>
      ${s.warn && ro ? `<div class="avviso"><span><b>${esc(s.testo)}.</b> Il gestore del software è stato avvisato nell’area di gestione.</span></div>` : ''}
      ${s.warn && !ro ? `<div class="avviso"><span><b>${esc(s.testo)}.</b> ${conflitti.length ? 'Il valore ufficiale è diverso da una correzione manuale: scegli quale tenere.' : (t.promemoria && id === 'tasso_legale' ? esc(t.promemoria.testo) : (auto ? 'Premi «Aggiorna ora» o correggi a mano il valore.' : 'Inserisci il valore con «+ Nuovo valore».'))}</span></div>` : ''}
      ${(fc || t.righe.length > 30) ? `<div class="filtri">${fc ? `<label>${esc(fc.l)} <select data-a="filtro"><option value="">Tutte</option>${fopts.map(([k, l]) => `<option value="${esc(k)}"${String(k) === st.filtro ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select></label>` : ''}<label>Cerca <input type="search" data-a="cerca" value="${esc(st.cerca)}" placeholder="valore, nota…"></label><span class="hint" style="color:var(--gray)">${fmtI(rows.length)} righe</span></div>` : ''}
      <div class="tbl"><table><thead><tr>${t.colonne.map(c => `<th${numerica(c) ? ' class="n"' : ''}>${esc(c.l)}</th>`).join('')}<th>Origine</th><th>Aggiornato il</th><th>Nota</th>${ro ? '' : '<th class="n">Azioni</th>'}</tr></thead>
      <tbody>${st.nuovo ? rigaEdit(t, null) : ''}${vis.map(r => st.edit === r.id ? rigaEdit(t, r) : st.del === r.id ? rigaDel(t, r) : rigaView(t, r)).join('') || (st.nuovo ? '' : `<tr><td colspan="${t.colonne.length + (ro ? 3 : 4)}" class="vuoto">Nessuna riga.</td></tr>`)}</tbody></table></div>
      ${rows.length > st.limite ? `<div class="altri">Mostrate ${fmtI(st.limite)} di ${fmtI(rows.length)} righe <button class="btn b-light b-sm" type="button" data-a="altri">Mostra altre</button></div>` : ''}`;
    const fo = cont.querySelector('[data-a="cerca"]'); if (fo && opt._focusCerca) { fo.focus(); fo.setSelectionRange(fo.value.length, fo.value.length); opt._focusCerca = false; }
    const first = cont.querySelector('tr.editing input, tr.editing select'); if (first && opt._focusEdit) { first.focus(); opt._focusEdit = false; }
  }
  function rigaView(t, r) {
    const c = r.conflitto;
    const azioni = puoModificare() ? `<td class="n">${c ? `<button class="btn b-ok b-sm" type="button" data-a="accetta" data-id="${esc(r.id)}">Usa ufficiale</button> <button class="btn b-light b-sm" type="button" data-a="mantieni" data-id="${esc(r.id)}">Mantieni</button> ` : ''}<button class="ic" type="button" data-a="edit" data-id="${esc(r.id)}" aria-label="Correggi" title="Correggi">${svg('i-pen')}</button><button class="ic" type="button" data-a="del" data-id="${esc(r.id)}" aria-label="Elimina" title="Elimina">${svg('i-del')}</button></td>` : '';
    return `<tr class="${c || r.origine === 'provvisorio' ? 'flag' : ''}">${t.colonne.map(col => `<td${numerica(col) ? ' class="n"' : ''}>${esc(fmtCella(col, r.v[col.k]))}</td>`).join('')}
      <td>${badgeOrigine(r)}${c && puoModificare() ? `<span class="who">Valore ufficiale del ${esc(fIso(c.data))}: <b>${esc(t.colonne.filter(x => !x.chiave).map(x => fmtCella(x, c.valore[x.k])).join(' · '))}</b></span>` : ''}</td>
      <td>${esc(fIso(r.data))}<span class="who">${esc(r.utente || '')}</span></td><td class="w">${r.nota ? esc(r.nota) : '<span class="who">—</span>'}</td>${azioni}</tr>`;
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
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-tbl')}${esc(t.titolo)} <span class="badge bg-i">${fmtI(t.righe.length)}</span></h2><span class="r"><span class="esporta-ris">${ESP_BTN}</span>${chev()}</span></div><div class="extra" id="tab-corpo"></div></section>
    <section class="card"><div class="card-h"><h2>${svg('i-log')}Registro modifiche di questa tabella</h2><span class="r">${chev()}</span></div><div class="extra" id="tab-log"></div></section>`;
  const disegnaLog = () => { $('tab-log').innerHTML = registroHTML(S.registro.filter(x => x.tabella === id).slice(0, 100)); };
  const comp = tabellaRif($('tab-corpo'), id, { dopo: disegnaLog });
  disegnaLog();
  S.esportaVista = () => $('tab-corpo')._esporta();
  void comp;
}
const GRUPPI_TAB = [['Tassi e indici', [['tasso_legale', 'ic-interessi'], ['bce', 'ic-moratori'], ['foi', 'ic-rivalutazione'], ['foi_raccordi', 'ic-raccordo']]],
  ['Compensi e spese', [['parametri_civili', 'ic-civile'], ['parametri_stragiudiziali', 'ic-stragiudiziale'], ['parametri_penali', 'ic-penale'], ['contributo_unificato', 'ic-contributo'], ['aliquote', 'ic-fattura']]],
  ['Termini e quote', [['festivita', 'ic-giorni'], ['sospensione_feriale', 'ic-sole'], ['termini_legge', 'ic-impugnazioni'], ['usufrutto_eta', 'ic-usufrutto']]],
  ['Verifiche su DB pubblici', [['codici_catastali', 'ic-cf'], ['competenza_integrazioni', 'ic-tribunale'], ['imposta_registro', 'ic-registro'], ['parametri', 'ic-cursori']]]];
function gruppoTab(id) { for (const [g, l] of GRUPPI_TAB) { const x = l.find(y => y[0] === id); if (x) return [g, x[1]]; } return ['Altre tabelle', 'ic-riep']; }
function vistaPannelli() {
  const ids = Object.keys(S.tab), gruppi = GRUPPI_TAB.map(([g]) => [g, ids.filter(id => gruppoTab(id)[0] === g)]);
  const altre = ids.filter(id => gruppoTab(id)[0] === 'Altre tabelle'); if (altre.length) gruppi.push(['Altre tabelle', altre]);
  const nw = ids.filter(i => statoTab(i).warn).length;
  $('vista').innerHTML = `<div class="barra-home"><button class="btn b-light b-sm" type="button" data-h="registro">${svg('ic-reg')}Registro modifiche</button><button class="btn b-light b-sm" type="button" data-h="elenco">${svg('ic-riep')}Riepilogo dettagliato</button>${nw ? `<span class="badge bg-w">${nw} da verificare</span>` : '<span class="badge bg-s">Tutte aggiornate</span>'}</div>
  <div class="home4 home-gest" style="--n:${gruppi.filter(g => g[1].length).length}">${gruppi.filter(g => g[1].length).map(([g, l]) => `<section class="card"><div class="card-h"><h2>${esc(g)}</h2><span class="badge bg-i">${l.length}</span></div>
    <ul class="tl">${l.map(id => { const t = T(id), u = ultimoAgg(id), s = statoTab(id); return `<li><a href="#tab-${id}"><span class="ico">${svg(gruppoTab(id)[1])}</span><span class="tx">${esc(t.titolo)}<small>${t.aggiornamento === 'automatico' ? 'Automatico' : 'Manuale'}${u ? ' · agg. ' + esc(fIso(u.data)) : ''}</small>${s.warn ? `<small class="avv">${esc(s.testo)}</small>` : ''}</span>${s.warn ? '<span class="badge bg-w" title="Da verificare">!</span>' : ''}<span class="go" aria-hidden="true">›</span></a></li>`; }).join('')}</ul></section>`).join('')}</div>`;
  $('vista').querySelectorAll('[data-h]').forEach(b => b.onclick = () => vai(b.dataset.h));
  if (S.modo === 'server') {
    const cf = document.createElement('section'); cf.className = 'card fonti-gest'; cf.id = 'fonti-gest';
    $('vista').querySelector('.barra-home').after(cf); statoFonti();
  }
  S.esportaVista = docRiepilogo;
}

/* gestione: pannello unico degli scaricamenti e degli aggiornamenti. Per ogni banca dati l'esito dell'ultimo tentativo e un
   tasto per scaricare o verificare subito; sopra, le tabelle da verificare (norme modificate e promemoria); sotto ogni riga
   automatica i dettagli che servono (giurisprudenza, comuni ISTAT). Un errore sparisce quando il tentativo successivo riesce. */
const dataOra = t => t ? `${fIso(String(t).slice(0, 10))} ${String(t).slice(11, 16)}` : '—';
const FONTI_AUTO = ['bce', 'foi', 'comuni', 'indice', 'norme', 'cassazione', 'costituzionale'];
async function statoFonti() {
  const el = $('fonti-gest'); if (!el) return;
  clearTimeout(statoFonti.t);
  let r, seg, giur, com;
  try {
    [r, seg, giur, com] = await Promise.all([api('GET', 'stato-fonti'), api('GET', 'segnalazioni').catch(() => ({ segnalazioni: [] })),
      api('GET', 'giurisprudenza-stato').catch(() => null), api('GET', 'comuni-aggiornamenti').catch(() => ({}))]);
  } catch (err) { el.innerHTML = `<div class="card-b"><p class="errore">Stato delle banche dati non disponibile: ${esc(err.message)}</p></div>`; return; }
  if (!$('fonti-gest')) return;
  const S2 = seg.segnalazioni || [], F = r.fonti, nErr = F.filter(f => f.stato === 'errore').length, gest = !!S.gestore;
  const inCorso = giur && giur.inCorso, fermo = inCorso && giur.fermo;
  const esito = f => f.stato === 'errore' ? '<span class="badge bg-d">Errore</span>' : f.stato === 'ok' ? '<span class="badge bg-s">Riuscito</span>' : '<span class="badge bg-g">Non ancora</span>';
  const tasto = (f, auto) => gest ? `<button type="button" class="btn b-light b-sm" data-fonte="${esc(f.chiave)}"${inCorso && !fermo && (f.chiave === 'cassazione' || f.chiave === 'costituzionale') ? ' disabled title="Scaricamento della giurisprudenza in corso"' : ''}>${fermo && (f.chiave === 'cassazione' || f.chiave === 'costituzionale') ? 'Riavvia' : auto && f.chiave !== 'norme' ? 'Scarica ora' : 'Verifica ora'}</button>` : '';
  const dettagli = f => {
    if (f.chiave === 'cassazione' && giur && !giur.disattivata) {
      const u = giur.ultimo, R = giur.rassegne || [];
      return `<div class="pf-det">${inCorso ? `<b>${fermo ? 'Scaricamento fermo da più di 10 minuti' : 'Scaricamento in corso'}${giur.minuti ? ` da ${fmtI(giur.minuti)} ${giur.minuti === 1 ? 'minuto' : 'minuti'}` : ''}${giur.fase ? ': ' + esc(giur.fase) : ''}${fermo ? '. Premi «Riavvia».' : '…'}</b><br>` : ''}${u ? `Archivio: ${fmtI(u.massimeCassazione || 0)} massime della Cassazione da ${fmtI(u.rassegne || 0)} rassegne, ${fmtI(u.massimeCorteCostituzionale || 0)} della Corte costituzionale, ${fmtI(u.articoli || 0)} articoli collegati.` : inCorso ? 'Prima arrivano le massime della Corte costituzionale (qualche minuto), poi le rassegne della Cassazione, una alla volta.' : 'Nessuna massima ancora scaricata: premi «Scarica ora».'}
        ${gest ? `<label class="btn b-link b-sm" title="Se il sito della Cassazione non è raggiungibile: PDF della Rassegna mensile scaricato a mano">Carica il PDF di una rassegna<input type="file" accept="application/pdf,.pdf" id="giur-pdf" hidden></label>` : ''}
        ${R.length ? `<details><summary>Rassegne in archivio (${R.length})</summary><ul>${R.map(x => `<li>${esc(x.titolo)} · ${fmtI(x.massime)} massime${x.caricata ? ' · caricata a mano' : ''}</li>`).join('')}</ul></details>` : ''}</div>`;
    }
    if (f.chiave === 'comuni' && com && com.aggiornato) {
      const n = (com.nuovi || []).length, m = (com.modificati || []).length, s = (com.soppressi || []).length, sc = com.senzaCap || [];
      if (!n && !m && !s) return '<div class="pf-det">L’elenco dei comuni della pagina è allineato all’ISTAT.</div>';
      return `<div class="pf-det">Rispetto ai dati della pagina: ${fmtI(n)} comuni nuovi${n ? ` (${esc(com.nuovi.map(x => `${x.n} (${x.p})`).join(', '))})` : ''}, ${fmtI(m)} rinominati o cambiati di provincia, ${fmtI(s)} soppressi. Sono già usati da codice fiscale e competenza territoriale.${sc.length ? `<br><b>Comuni nuovi senza CAP</b> (vanno aggiunti con la nuova edizione dell’elenco CAP): ${esc(sc.join(', '))}` : ''}</div>`;
    }
    return '';
  };
  const riga = (f, auto) => `<tr class="${f.stato === 'errore' ? 'pf-err' : ''}"><td><b>${esc(f.nome.replace(/\s*\(.*\)$/, ''))}</b><span class="pf-sito">${esc((f.nome.match(/\(([^)]*)\)$/) || [, ''])[1])}</span>
      ${f.stato === 'errore' ? `<span class="pf-msg">${esc(f.messaggio || '')}</span><span class="pf-dal">In errore dal ${esc(dataOra(f.erroreDal))} · tentativi non riusciti: ${fmtI(f.tentativiFalliti || 1)}${f.ultimoOk ? ` · ultimo riuscito ${esc(dataOra(f.ultimoOk))}` : ''}</span>` : ''}${dettagli(f)}</td>
    <td class="pf-uso">${esc(f.uso)}</td><td class="pf-ora">${esc(dataOra(f.ultimoTentativo))}</td><td>${esito(f)}</td><td class="n">${tasto(f, auto)}</td></tr>`;
  const tab = (tit, L, auto) => `<h3 class="pf-h">${tit}</h3><div class="tbl pf-tab"><table><thead><tr><th>Banca dati</th><th>Quando</th><th>Ultimo tentativo</th><th>Esito</th><th></th></tr></thead><tbody>${L.map(f => riga(f, auto)).join('')}</tbody></table></div>`;
  el.classList.toggle('con-errori', nErr > 0);
  el.innerHTML = `<div class="card-h"><h2>${svg('i-sync')}Scaricamenti e aggiornamenti</h2>${nErr ? `<span class="badge bg-d">${nErr} ${nErr === 1 ? 'errore' : 'errori'}</span>` : ''}${S2.length ? `<span class="badge bg-w">${S2.length} da verificare</span>` : ''}${!nErr && !S2.length ? '<span class="badge bg-s">Tutto in ordine</span>' : ''}</div>
    <div class="card-b">
    ${S2.length ? `<h3 class="pf-h">Tabelle da verificare</h3><ul class="pf-seg">${S2.map(x => `<li class="${x.programma ? 'ps-prog' : ''}"><div class="ps-t"><b>${esc(x.tabella)}</b> · ${esc(x.titolo)}</div><ul>${x.dettagli.map((d, i) => `<li>${esc(d)}${x.link && x.link[i] ? ` <a href="${esc(x.link[i])}" target="_blank" rel="noopener">apri su Normattiva</a>` : ''}</li>`).join('')}</ul>
        ${gest ? `<div class="ps-az"><button type="button" class="btn b-ok b-sm" data-conferma="${esc(x.chiave)}">${esc(x.conferma)}</button>${x.altra ? `<button type="button" class="btn b-light b-sm" data-conferma="${esc(x.chiave)}" data-esito="nuovo">${esc(x.altra)}</button>` : ''}</div>` : ''}</li>`).join('')}</ul>` : ''}
    ${tab('Aggiornamenti automatici del server', F.filter(f => FONTI_AUTO.includes(f.chiave)), true)}
    ${tab('Servizi interrogati quando si usano gli strumenti', F.filter(f => !FONTI_AUTO.includes(f.chiave)), false)}
    <p class="hint">Un errore resta segnalato finché il tentativo successivo non riesce. «Scarica ora» e «Verifica ora» fanno subito il tentativo.</p></div>`;
  el.querySelectorAll('[data-fonte]').forEach(b => b.onclick = async () => {
    const k = b.dataset.fonte; el.querySelectorAll('[data-fonte]').forEach(x => { x.disabled = true; }); b.textContent = 'In corso…';
    try { const o = await api('POST', 'verifica-fonte', { chiave: k }); toast(o.esito, /^Non riusc/.test(o.esito)); if (k === 'indice') { S.indiceCod = null; caricamentoIndice = null; } }
    catch (err) { toast('Non riuscito: ' + err.message, true); }
    statoFonti();
  });
  el.querySelectorAll('[data-conferma]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await api('POST', 'conferma-segnalazione', { chiave: b.dataset.conferma, esito: b.dataset.esito || null }); toast('Segnalazione chiusa'); }
    catch (err) { toast('Non riuscito: ' + err.message, true); }
    statoFonti();
  });
  if ($('giur-pdf')) $('giur-pdf').onchange = async e => {
    const f = e.target.files[0]; if (!f) return;
    try {
      const x = await fetch(API + '/carica-rassegna', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/pdf', 'Accept': 'application/json' }, body: f });
      let j = null; try { j = await x.json(); } catch (z) { /* risposta non JSON */ }
      if (!x.ok || !j) throw new Error((j && j.errore) || 'errore del server (' + x.status + ')');
      toast(`Rassegna ${j.settore} di ${j.mese}: ${j.massime} massime. L’archivio si aggiorna in qualche minuto.`);
    } catch (err) { toast('PDF non caricato: ' + err.message, true); }
    statoFonti();
  };
  // si rinfresca da solo: ogni 5 secondi mentre la giurisprudenza si scarica, altrimenti ogni minuto
  statoFonti.t = setTimeout(() => { if ($('fonti-gest')) statoFonti(); }, inCorso ? 5000 : 60000);
}

function vistaRiepilogo() {
  const ids = Object.keys(S.tab);
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-db')}Riepilogo dettagliato <span class="badge bg-i">${ids.length}</span></h2>${ids.some(i => statoTab(i).warn) ? `<span class="badge bg-w">${ids.filter(i => statoTab(i).warn).length} da verificare</span>` : ''}<span class="r"><span class="esporta-ris">${ESP_BTN}</span>${chev()}</span></div>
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
  $('vista').innerHTML = `<section class="card"><div class="card-h"><h2>${svg('i-log')}Registro modifiche <span class="badge bg-i">${fmtI(S.registro.length)}</span></h2><span class="r"><span class="esporta-ris">${ESP_BTN}</span>${chev()}</span></div><div class="extra">${registroHTML(S.registro.slice(0, 500))}</div></section>`;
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
if (MODO === 'utente') $('m-tutte').hidden = true;
$('m-tutte').onclick = () => { const id = rifCtx.attiva; chiudiRif(); vai('tab-' + id); };

/* ======================= esportazione ======================= */
/* documento generico: { titolo, sottotitolo, info:[[k,v]], sezioni:[{titolo, col:[{l,n}], righe:[[testo]], grezzi:[[valore]]}], note:[] } */
function docTool() {
  const u = S.ultimo; if (!u) return null; const { t, v, R } = u;
  const info = t.campi.filter(c => !(c.mostra && !c.mostra(v))).map(c => {
    let x = v[c.id];
    if (c.tipo === 'check') x = x ? 'Sì' : 'No';
    else if (CAMPI_PREV.has(c.id)) return null;
    else if (c.tipo === 'fasiLiv') x = opzioni(c, v).filter(o => x && x[o[0]] && x[o[0]].on).map(o => `${o[1]}: ${etichettaFase(o[2], x[o[0]])} ${fmtE(valoreFase(o[2], x[o[0]]))}`).join('; ');
    else if (c.tipo === 'fasiPerc') x = opzioni(c, v).filter(o => x && x[o[0]] && x[o[0]].on).map(o => `${o[1]} (${x[o[0]].p > 0 ? '+' : ''}${nf(x[o[0]].p, 0)}%)`).join(', ');
    else if (c.tipo === 'onsel') x = v[c.id + '_on'] ? ((opzioni(c, v).find(o => o[0] === x) || [0, x])[1]) : 'non applicato';
    else if (c.tipo === 'onval') x = v[c.id + '_on'] && !(c.disab && c.disab(v)) ? (c.unita === '%' ? `${v[c.id]}%` : `€ ${v[c.id]}`) : 'esclusa';
    else if (c.tipo === 'lista') x = (x || []).map(r => c.col.map(k => k.tipo === 'data' ? fIso(r[k.k]) : k.opz ? ((k.opz.find(o => o[0] === r[k.k]) || [0, r[k.k]])[1]) : (r[k.k] || '')).filter(Boolean).join(' ')).join('; ');
    else if (c.tipo === 'checks') x = opzioni(c, v).filter(o => x && x.has(o[0])).map(o => o[1]).join(', ');
    else if (c.tipo === 'select' && x === '') return null;
    else if (c.tipo === 'select' || c.tipo === 'seg') { const o = opzioni(c, v).find(o => String(o[0]) === String(x)); x = o ? o[1] : x; }
    else if (c.tipo === 'data') x = fIso(x);
    return [lab(c, v), String(x == null ? '' : x)];
  }).filter(r => r && r[1] !== '' && r[0] !== 'Termini ricorrenti');
  const sez = [{ titolo: 'Risultato', col: [{ l: 'Voce' }, R.kvSx ? { l: 'Valore' } : { l: 'Valore', n: 1 }], righe: [[R.k, R.v]].concat(R.sub ? [['', R.sub]] : []).concat(R.kv || []) }];
  if (R.dett) sez.push({ titolo: R.dett.titolo, col: R.dett.col, righe: R.dett.righe });
  if (t.tabelle.length) sez.push({ titolo: 'Tabelle di riferimento usate', col: [{ l: 'Tabella' }, { l: 'Fonte' }, { l: 'Ultimo aggiornamento' }, { l: 'Stato' }], righe: t.tabelle.map(id => { const u2 = ultimoAgg(id); return [T(id).titolo, T(id).fonte, u2 ? fIso(u2.data) + ' (' + (u2.utente || '') + ')' : '', statoTab(id).testo]; }) });
  return { titolo: R.doc ? R.doc.titolo : t.titolo, sottotitolo: R.doc ? t.titolo + ' · ' + t.norma : t.norma, info: R.doc ? R.doc.info.concat(info) : info, sezioni: sez, note: (R.note || []).map(n => n.t) };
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
function carica(src) { return LIB[src] || (LIB[src] = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = (window.LIB_URL && window.LIB_URL[src]) || src; s.onload = ok; s.onerror = () => { delete LIB[src]; ko(new Error('Libreria non trovata: ' + src)); }; document.head.appendChild(s); })); }
const nomeFile = (d, ext) => d.titolo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '_' + iso(oggi()) + '.' + ext;
async function scarica(blob, nome) {
  // dentro claude.ai il file passa dalla funzione di salvataggio della pagina; altrove da un normale download
  const d = window.claude && window.claude.use ? await window.claude.use('downloads').catch(() => null) : null;
  if (d) { try { await d.save({ filename: nome, data: blob }); return; } catch (e) { throw new Error(e && e.code === 'declined' ? 'salvataggio annullato' : (e && e.message) || 'salvataggio non riuscito'); } }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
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
  await scarica(pdf.output('blob'), nomeFile(d, 'pdf'));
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
  await scarica(await X.Packer.toBlob(doc), nomeFile(d, 'docx'));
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
  await scarica(new Blob([out], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }), nomeFile(d, 'xlsx'));
}
if (document.body.dataset.esportazioni === 'no') { document.querySelectorAll('[data-esporta]').forEach(b => { b.hidden = true; }); const n = document.createElement('span'); n.className = 'hint'; n.style.color = 'var(--gray)'; n.textContent = 'Esportazione PDF, Word ed Excel disponibile nella versione installata.'; document.querySelector('.azioni').prepend(n); }
document.querySelectorAll('.azioni [data-esporta]').forEach(b => b.remove());
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-esporta]'); if (!b || b.disabled) return;
  let d = null;
  if (b.closest('#ov')) d = $('m-corpo')._esporta && $('m-corpo')._esporta();
  else if (S.vista && S.vista.tipo === 'tool') d = docTool();
  else if (S.esportaVista) { try { d = await S.esportaVista(); } catch (err) { toast('Esportazione non riuscita: ' + err.message, true); return; } }
  if (!d) { toast('Niente da esportare: completa prima il calcolo', true); return; }
  const f = b.dataset.esporta; b.disabled = true;
  try { if (f === 'pdf') await esportaPDF(d); else if (f === 'docx') await esportaDOCX(d); else await esportaXLSX(d); toast('File ' + f.toUpperCase() + ' creato'); }
  catch (err) { toast('Esportazione non riuscita: ' + err.message, true); }
  finally { b.disabled = false; }
});

/* ======================= avvio ======================= */
avvia().catch(err => { $('vista').innerHTML = `<div class="card"><div class="card-b"><p class="errore">Impossibile caricare le tabelle di riferimento.</p><p>${esc(err.message)}</p></div></div>`; });

/* per i test automatici */
window.__strumenti = { S, TOOLS, applica, statoTab, foi };
})();
