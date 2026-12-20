/* Ricerca normativa: leggi, decreti e codici dalla banca dati pubblica Normattiva (api.normattiva.it, dati aperti).
   La pagina interroga Normattiva direttamente dal browser: non serve alcun servizio sul server.
   Tre funzioni: ricerca per parole in tutti gli atti, apertura di un atto per estremi, lettura degli articoli
   (articolo al centro con i vicini, versioni nel tempo, confronto, esportazione) e ricerca di parole dentro l'atto. */
'use strict';
const $ = id => document.getElementById(id);
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const iso = d => d.toISOString().slice(0, 10);
const oggi = () => { const n = new Date(); return new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate())); };
const fS = d => d.toLocaleDateString('it-IT', { day: '2-digit', month: '2-digit', year: 'numeric', timeZone: 'UTC' });
const fI = n => Number(n).toLocaleString('it-IT');
const svg = id => `<svg aria-hidden="true"><use href="#${id}"/></svg>`;
const pad = x => String(x).padStart(2, '0');
function toast(msg, err) { const t = document.createElement('div'); t.className = 'toast' + (err ? ' err' : ''); t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), err ? 5000 : 2600); }

const API = 'https://api.normattiva.it/t/normattiva.api/bff-opendata/v1/api/v1/';
/* tipi di atto: codice usato dalla ricerca di Normattiva, nome, tipo nell'identificativo URN, sigla */
const TIPI = [
  ['PLE', 'Legge', 'legge', 'L.'],
  ['PLL', 'Decreto legislativo', 'decreto.legislativo', 'D.Lgs.'],
  ['PDL', 'Decreto-legge', 'decreto.legge', 'D.L.'],
  ['PPR', 'Decreto del Presidente della Repubblica', 'decreto.del.presidente.della.repubblica', 'D.P.R.'],
  ['PCM_DPC', 'Decreto del Presidente del Consiglio dei ministri', 'decreto.del.presidente.del.consiglio.dei.ministri', 'D.P.C.M.'],
  ['PRD', 'Regio decreto', 'regio.decreto', 'R.D.'],
  ['PRL', 'Regio decreto-legge', 'regio.decreto.legge', 'R.D.L.'],
  ['PLG', 'Decreto legislativo luogotenenziale', 'decreto.legislativo.luogotenenziale', 'D.Lgs.Lgt.'],
  ['DLL', 'Decreto-legge luogotenenziale', 'decreto.legge.luogotenenziale', 'D.L.Lgt.'],
  ['DCS', 'Decreto legislativo del Capo provvisorio dello Stato', 'decreto.legislativo.del.capo.provvisorio.dello.stato', 'D.Lgs.C.P.S.'],
  ['PDM', 'Decreto ministeriale', null, 'D.M.'],
  ['DCT', 'Decreto', null, 'D.M.']];
const TIPO_URN = u => TIPI.find(t => t[2] === u);
const TIPO_DENOM = d => TIPI.find(t => t[1].toUpperCase() === String(d || '').trim().toUpperCase());
/* codici e testi unici: gli articoli stanno nell'allegato indicato, non nel decreto che li approva */
const NOTI = {
  'regio.decreto:1942-03-16;262': [':2', 'c.c.', 'Codice civile'],
  'regio.decreto:1940-10-28;1443': [':1', 'c.p.c.', 'Codice di procedura civile'],
  'regio.decreto:1930-10-19;1398': [':1', 'c.p.', 'Codice penale'],
  'decreto.del.presidente.della.repubblica:1988-09-22;447': ['', 'c.p.p.', 'Codice di procedura penale'],
  'regio.decreto:1942-03-30;327': [':1', 'c. nav.', 'Codice della navigazione'],
  'regio.decreto:1942-03-30;318': [':1', 'disp. att. c.c.', 'Disposizioni di attuazione del codice civile'],
  'regio.decreto:1941-12-18;1368': [':1', 'disp. att. c.p.c.', 'Disposizioni di attuazione del codice di procedura civile'],
  'decreto.legislativo:2010-07-02;104': [':2', 'c.p.a.', 'Codice del processo amministrativo'],
  'decreto.legislativo:1989-07-28;271': [':1', 'disp. att. c.p.p.', 'Norme di attuazione del codice di procedura penale'],
  'decreto.legislativo:2005-09-06;206': ['', 'cod. cons.', 'Codice del consumo'],
  'decreto.legislativo:1992-04-30;285': ['', 'C.d.S.', 'Codice della strada'],
  'decreto.legislativo:2019-01-12;14': ['', 'CCII', 'Codice della crisi d’impresa e dell’insolvenza'],
  'decreto.legislativo:2024-11-14;175': [':1', 'T.U. giustizia tributaria', 'Testo unico della giustizia tributaria'],
  'decreto.legislativo:2025-08-01;123': [':1', 'T.U. registro', 'Testo unico delle imposte di registro e altri tributi indiretti'],
  'decreto.legislativo:2026-01-19;10': [':1', 'T.U. IVA', 'Testo unico IVA'],
  'decreto.legislativo:2025-03-24;33': [':1', 'T.U. versamenti e riscossione', 'Testo unico versamenti e riscossione'] };
const COSTITUZIONE = 'costituzione:1947-12-27';
const LATINI = ['bis', 'ter', 'quater', 'quinquies', 'sexies', 'septies', 'octies', 'novies', 'decies', 'undecies', 'duodecies', 'terdecies', 'quaterdecies', 'quinquiesdecies', 'sexiesdecies', 'septiesdecies', 'octiesdecies'];
function normArt(s) {
  const m = String(s || '').toLowerCase().replace(/^art(icolo)?\.?\s*/, '').match(/^(\d{1,4})\s*[-\s]?\s*([a-z]*)\s*(?:[.\s]\s*(\d{1,3}))?$/);
  if (!m) return null;
  return { id: m[1] + m[2] + (m[3] ? '.' + m[3] : ''), label: m[1] + (m[2] ? '-' + m[2] : '') + (m[3] ? '.' + m[3] : ''), n: +m[1], suf: m[2], sub: m[3] ? +m[3] : 0 };
}
const etichettaId = id => { const a = normArt(id); return a ? a.label : id; };

const S = { vista: null, atto: null, cod: null, ric: null, dentro: null, modo: 'parole' };

/* ===================== chiamate a Normattiva ===================== */
const cacheNT = new Map();
function chiamaPost(percorso, corpo, chiave) {
  if (cacheNT.has(chiave)) return cacheNT.get(chiave);
  const prova = async n => {
    const r = await fetch(API + percorso, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
    if (r.status === 404) return { data: {} };                                       // articolo inesistente
    if (r.status >= 500 && n < 3) { await new Promise(ok => setTimeout(ok, 1200 * (n + 1))); return prova(n + 1); }
    if (!r.ok) throw new Error('Normattiva ha risposto ' + r.status); return r.json();
  };
  const p = prova(0).then(j => { const D = j.data || {}; const a = D.atto || (D.lista || [])[0]; if (!a || !a.articoloHtml) return null; return { html: a.articoloHtml, dal: a.articoloDataInizioVigenza, al: a.articoloDataFineVigenza, atto: a }; });
  cacheNT.set(chiave, p); p.catch(() => cacheNT.delete(chiave));
  return p;
}
/* atti con identificativo URN (leggi, decreti legislativi, codici…) */
const chiamaNT = urn => chiamaPost('atto/dettaglio-atto-urn', { urn }, urn);
/* atti senza URN (decreti ministeriali e simili): data della Gazzetta + codice redazionale */
function chiamaDett(cr, id) {
  const a = normArt(id); if (!a || a.sub || (a.suf && LATINI.indexOf(a.suf) < 0)) return Promise.resolve(null);
  return chiamaPost('atto/dettaglio-atto', { dataGU: cr.dataGU, codiceRedazionale: cr.codiceRedazionale, idArticolo: a.n, sottoArticolo: a.suf ? LATINI.indexOf(a.suf) + 2 : 1 },
    'gu|' + cr.dataGU + '|' + cr.codiceRedazionale + '|' + a.id);
}
const chiamaArt = (c, a, vig) => c.cr ? chiamaDett(c.cr, a.id) : chiamaNT(urnArt(c, a, vig));
async function cercaAtti(q, tipo, anno, pagina, ord) {
  const filtri = {}; if (tipo) filtri.codice_tipo_provvedimento = tipo; if (anno) filtri.anno_provvedimento = anno;
  const corpo = { testoRicerca: q, orderType: ord || 'rilevanza', paginazione: { paginaCorrente: pagina || 1, numeroElementiPerPagina: 10 } };
  if (Object.keys(filtri).length) corpo.filtriMap = filtri;
  const r = await fetch(API + 'ricerca/semplice', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(corpo) });
  if (!r.ok) throw new Error('Normattiva ha risposto ' + r.status);
  return r.json();
}
const dataNT = s => (!s || s === '0' || s === '99999999' || s.length !== 8) ? null : new Date(Date.UTC(+s.slice(0, 4), +s.slice(4, 6) - 1, +s.slice(6, 8)));
const inesistente = v => !v || (/NON ANCORA ESISTENTE/i.test(v.html) && !dataNT(v.dal));

/* ===================== navigazione (indirizzo dopo #) =====================
   #cerca?q=…&tipo=…&anno=…&p=…&ord=…   risultati della ricerca
   #atto/<urn>/<articolo>              lettura di un atto (es. #atto/legge:1969-10-07;742/3)
   #atto/gu:<data GU>;<codice>/<art.>  atto senza URN, come i decreti ministeriali (es. #atto/gu:2014-04-02;14G00067/2) */
function vai(h, sostituisci) {
  if (location.hash.slice(1) !== h) { if (sostituisci) history.replaceState(null, '', '#' + h); else history.pushState(null, '', '#' + h); }
  mostra();
}
window.addEventListener('popstate', mostra);
function mostra() {
  const h = decodeURIComponent(location.hash.slice(1));
  const ma = h.match(/^atto\/([^/]+)(?:\/([0-9a-z.\-]+))?$/i);
  if (ma) { vistaAtto(ma[1], ma[2] || ''); return; }
  if (h.startsWith('cerca?')) { const q = new URLSearchParams(h.slice(6)); vistaRicerca({ q: q.get('q') || '', tipo: q.get('tipo') || '', anno: q.get('anno') || '', p: +q.get('p') || 1, ord: q.get('ord') || 'rilevanza' }); return; }
  vistaRicerca(null);
}

/* ===================== atti consultati di recente (solo in questo browser) ===================== */
function recenti() { try { return JSON.parse(localStorage.getItem('nt-recenti') || '[]'); } catch (e) { return []; } }
function ricorda(atto) {
  try { const l = recenti().filter(x => x.urn !== atto.urn); l.unshift({ urn: atto.urn, sigla: atto.sigla, titolo: atto.titolo }); localStorage.setItem('nt-recenti', JSON.stringify(l.slice(0, 8))); } catch (e) { /* senza memoria del browser non si ricorda */ }
}
function recentiHTML() {
  const l = recenti(); if (!l.length) return '';
  return `<div class="recenti">Consultati di recente: ${l.map(x => `<button type="button" data-urn="${esc(x.urn)}" title="${esc(x.titolo)}">${esc(x.sigla)}</button>`).join('')}<button type="button" class="tolgo" data-tolgo>svuota</button></div>`;
}

/* ===================== modulo di ricerca (in cima a ogni vista) ===================== */
function moduloHTML(r, compatto) {
  if (compatto) return `<section class="card" id="card-cerca"><div class="card-b nt-compatto">${r ? '<button type="button" class="btn b-light b-sm" data-indietro>‹ Torna ai risultati</button>' : ''}<button type="button" class="btn b-light b-sm" data-espandi>${svg('i-cerca')} Nuova ricerca</button>${recentiHTML()}</div></section>`;
  const parole = S.modo === 'parole';
  const tipiE = TIPI.filter(t => t[2]);
  return `<section class="card" id="card-cerca"><div class="card-b">
    <div class="nt-modi" role="group" aria-label="Modo di ricerca"><button type="button" data-modo="parole" aria-pressed="${parole}">${svg('i-cerca')} Cerca per parole</button><button type="button" data-modo="estremi" aria-pressed="${!parole}">${svg('i-atto')} Apri per estremi</button></div>
    ${parole ? `<form class="nt-form" id="f-parole">
      <div class="f f-q"><label for="q">Parole del titolo o del testo</label><input type="text" id="q" value="${esc(r ? r.q : '')}" placeholder="es. sospensione termini periodo feriale" autocomplete="off"></div>
      <div class="f mezzo"><label for="q-tipo">Tipo di atto</label><select id="q-tipo"><option value="">Tutti</option>${TIPI.map(t => `<option value="${t[0]}"${r && r.tipo === t[0] ? ' selected' : ''}>${esc(t[1])}</option>`).join('')}</select></div>
      <div class="f mezzo"><label for="q-anno">Anno</label><input type="text" id="q-anno" class="corto" inputmode="numeric" maxlength="4" placeholder="tutti" value="${esc(r ? r.anno : '')}"></div>
      <div class="f"><button type="submit" class="btn b-doc b-sm">Cerca</button></div>
      <p class="hint">Cerca in tutte le leggi, i decreti e i codici pubblicati in Gazzetta Ufficiale, dal 1861 a oggi.</p></form>`
    : `<form class="nt-form" id="f-estremi">
      <div class="f"><label for="e-tipo">Tipo di atto</label><select id="e-tipo">${tipiE.map(t => `<option value="${t[2]}">${esc(t[1])}</option>`).join('')}<option value="costituzione">Costituzione</option></select></div>
      <div class="f mezzo"><label for="e-num">Numero</label><input type="text" id="e-num" class="corto" inputmode="numeric" placeholder="es. 742"></div>
      <div class="f mezzo"><label for="e-anno">Anno</label><input type="text" id="e-anno" class="corto" inputmode="numeric" maxlength="4" placeholder="es. 1969"></div>
      <div class="f mezzo"><label for="e-art">Articolo</label><input type="text" id="e-art" class="corto" placeholder="1" autocomplete="off"></div>
      <div class="f"><button type="submit" class="btn b-doc b-sm">Apri</button></div>
      <p class="hint">Basta l’anno: la data esatta la trova Normattiva. Per i codici si apre direttamente il testo del codice.</p></form>`}
    ${recentiHTML()}</div></section>`;
}
function legaModulo() {
  const esp = document.querySelector('[data-espandi]'); if (esp) esp.onclick = () => { $('card-cerca').outerHTML = moduloHTML(S.ric); legaModulo(); const q = $('q') || $('e-num'); if (q) q.focus(); };
  const ind = document.querySelector('[data-indietro]'); if (ind) ind.onclick = () => vai('cerca?' + new URLSearchParams({ q: S.ric.q, tipo: S.ric.tipo, anno: S.ric.anno, p: S.ric.p, ord: S.ric.ord }));
  document.querySelectorAll('[data-modo]').forEach(b => b.onclick = () => { if (S.modo === b.dataset.modo) return; S.modo = b.dataset.modo; const c = $('card-cerca'); c.outerHTML = moduloHTML(S.ric); legaModulo(); });
  const fp = $('f-parole');
  if (fp) fp.onsubmit = e => {
    e.preventDefault(); const q = $('q').value.trim(), anno = $('q-anno').value.trim();
    if (q.length < 2) { toast('Scrivi almeno una parola', true); return; }
    if (anno && !/^\d{4}$/.test(anno)) { toast('Anno non valido (es. 1969)', true); return; }
    vai('cerca?' + new URLSearchParams({ q, tipo: $('q-tipo').value, anno, p: 1, ord: (S.ric && S.ric.ord) || 'rilevanza' }));
  };
  const fe = $('f-estremi');
  if (fe) {
    const agg = () => { const cost = $('e-tipo').value === 'costituzione'; $('e-num').disabled = cost; $('e-anno').disabled = cost; };
    $('e-tipo').onchange = agg; agg();
    fe.onsubmit = e => {
      e.preventDefault(); const t = $('e-tipo').value, n = $('e-num').value.trim().replace(/^n\.?\s*/i, ''), a = $('e-anno').value.trim(), art = $('e-art').value.trim() || '1';
      const x = normArt(art); if (!x) { toast('Numero di articolo non valido (es. 3 o 2-bis)', true); return; }
      if (t === 'costituzione') { vai('atto/' + COSTITUZIONE + '/' + x.id); return; }
      if (!/^\d{1,5}$/.test(n)) { toast('Numero dell’atto non valido', true); return; }
      if (!/^\d{4}$/.test(a)) { toast('Anno non valido (es. 1969)', true); return; }
      vai('atto/' + t + ':' + a + ';' + n + '/' + x.id);
    };
  }
  document.querySelectorAll('.recenti [data-urn]').forEach(b => b.onclick = () => vai('atto/' + b.dataset.urn));
  const tg = document.querySelector('.recenti [data-tolgo]'); if (tg) tg.onclick = () => { try { localStorage.removeItem('nt-recenti'); } catch (e) { /* niente */ } tg.parentNode.remove(); };
}

/* ===================== ricerca in tutta Normattiva ===================== */
const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/’/g, "'");
/* la parola cercata deve stare all'inizio di una parola del testo: «vizi» trova «vizi», «vizio», non «servizi» */
const LETTERA = /[\p{L}\d]/u;
function trova(n, p, da) { let i = n.indexOf(p, da); while (i > 0 && LETTERA.test(n[i - 1])) i = n.indexOf(p, i + 1); return i; }
function intervalli(t, parole) {
  let n = '', mappa = [];
  for (let i = 0; i < t.length; i++) { const c = norm(t[i]); for (let j = 0; j < c.length; j++) { n += c[j]; mappa.push(i); } }
  const r = [];
  parole.forEach(p => { let i = trova(n, p, 0); while (i >= 0) { let f = mappa[i + p.length - 1] + 1; while (f < t.length && /[\p{L}\d]/u.test(t[f])) f++; r.push([mappa[i], f]); i = trova(n, p, i + p.length); } });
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
/* evidenzia dentro un HTML già pulito (solo nel testo, non nei tag) */
function evidHTML(h, parole) {
  if (!parole.length) return h;
  return h.split(/(<[^>]+>)/).map(seg => {
    if (seg.startsWith('<') || !seg) return seg;
    let o = '', da = 0; intervalli(seg, parole).forEach(([a, b]) => { o += seg.slice(da, a) + '<mark class="g-ev">' + seg.slice(a, b) + '</mark>'; da = b; });
    return o + seg.slice(da);
  }).join('');
}
/* parole da cercare: le frasi tra virgolette restano esatte; le altre perdono articoli e preposizioni
   e l'ultima lettera, così «termine» trova anche «termini» */
const VUOTE = new Set('il lo la gli le un uno una di da in con su per tra fra ed del dello della dei degli delle dell al allo alla ai agli alle all dal dallo dalla dai dagli dalle dall nel nello nella nei negli nelle nell sul sullo sulla sui sugli sulle sull che non come art articolo legge'.split(' '));
const paroleDi = q => { const fr = [...String(q).matchAll(/"([^"]+)"/g)].map(m => norm(m[1]).trim()).filter(Boolean); return fr.concat(norm(String(q).replace(/"[^"]*"/g, ' ')).split(/[\s'.,;:()]+/).filter(p => p.length > 1 && !VUOTE.has(p)).map(p => p.length > 4 ? p.slice(0, -1) : p)); };
const testoArt = html => righePulite(analizzaArticolo(html).righe).map(x => x.replace(/<[^>]+>/g, '').replace(/&amp;/g, '&').replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>')).join(' ');

/* lettura degli articoli di un atto uno per volta, cercando quelli che contengono tutte le parole.
   Serve sia ai risultati della ricerca (un elenco di articoli per ogni atto trovato) sia alla ricerca dentro l'atto aperto.
   La lettura si sospende da sola quando la pagina che la mostra non è più visibile e riprende con avvia(). */
const SCAN = new Map();
function scansione(c, q, limite) {
  const chiave = c.urn + '|' + q;
  if (SCAN.has(chiave)) return SCAN.get(chiave);
  const d = { c, urn: c.urn, q, parole: paroleDi(q), trovati: [], letti: 0, n: 1, k: 0, vuoti: 0, limite, stop: false, fine: false, corre: false, tok: 0, t: 0, ris: null };
  SCAN.set(chiave, d); return d;
}
const viva = d => S.dentro === d || (S.vista === 'ricerca' && d.tok === tokRic);
function aggiornaScan(d, subito) {
  if (!subito && Date.now() - d.t < 350) return; d.t = Date.now();
  if (S.dentro === d) disegnaDentro();
  if (d.ris && S.vista === 'ricerca' && d.tok === tokRic) d.ris();
}
async function avvia(d) {
  if (d.corre || d.fine) return; d.corre = true; d.stop = false; aggiornaScan(d, true);
  try {
    while (!d.stop && viva(d) && d.vuoti < 6 && d.n <= 9999 && !(d.limite && d.letti >= d.limite)) {
      const r = await provaArt(d.c, d.n, d.k);
      if (d.stop || !viva(d)) break;                                        // l'articolo resta in memoria: alla ripresa si rilegge subito
      if (r) {
        d.vuoti = 0; d.letti++;
        const testo = testoArt(r.v.html), tn = norm(testo);
        if (d.parole.every(p => trova(tn, p, 0) >= 0)) d.trovati.push({ id: idArt(d.n, d.k), testo });
        d.k++;
      } else { if (d.k === 0) d.vuoti++; d.n++; d.k = 0; }
      aggiornaScan(d);
    }
    if (d.vuoti >= 6 || d.n > 9999) d.fine = true;
  } finally { d.corre = false; aggiornaScan(d, true); if (S.cod && S.dentro === d && S.cod.vers.length) mostraVersione(); }
}
function urnRisultato(a) {
  const t = TIPO_DENOM(a.denominazioneAtto); if (!t || !t[2] || !+a.numeroProvvedimento) return null;
  return `${t[2]}:${a.annoProvvedimento}-${pad(a.meseProvvedimento)}-${pad(a.giornoProvvedimento)};${a.numeroProvvedimento}`;
}
const linkAttoNT = a => `https://www.normattiva.it/atto/caricaDettaglioAtto?atto.dataPubblicazioneGazzetta=${encodeURIComponent(a.dataGU)}&atto.codiceRedazionale=${encodeURIComponent(a.codiceRedazionale)}`;
/* ogni atto trovato si apre: con l'URN se c'è (versioni nel tempo comprese), altrimenti con Gazzetta e codice redazionale */
function attoRisultato(a) {
  const u = urnRisultato(a), noto = u && NOTI[u], t = TIPO_DENOM(a.denominazioneAtto);
  if (u) return { base: u, c: { urn: u + (noto ? noto[0] : '') }, noto, sigla: noto ? noto[1] : siglaAtto(t[3], a.numeroProvvedimento, a.annoProvvedimento, a.meseProvvedimento, a.giornoProvvedimento) };
  const base = `gu:${a.dataGU};${a.codiceRedazionale}`;
  return { base, c: { urn: base, cr: { dataGU: a.dataGU, codiceRedazionale: a.codiceRedazionale } }, noto: null,
    sigla: siglaAtto(t ? t[3] : String(a.denominazioneAtto || 'Atto').toLowerCase().replace(/^./, x => x.toUpperCase()), a.numeroProvvedimento, a.annoProvvedimento, a.meseProvvedimento, a.giornoProvvedimento) };
}
const LIMITE_RIS = 80;                                                  // articoli letti per atto nei risultati; il resto aprendo l'atto
let tokRic = 0;
function apriDaRisultati(d, base, id) { S.daRic = d; d.limite = 0; vai('atto/' + base + '/' + (id || (d.trovati[0] && d.trovati[0].id) || '1')); window.scrollTo(0, 0); }
function righeArticoli(d, x, i) {
  const el = $('ra-' + i), st = $('rp-' + i); if (!el) return;
  const fatti = el.children.length;
  d.trovati.slice(fatti).forEach(t => {
    const li = document.createElement('li'); li.className = 'cliccabile'; li.dataset.id = t.id;
    li.innerHTML = `<div><b>${esc(x.sigla)}, art. ${esc(etichettaId(t.id))}</b><p>${anteprimaEv(t.testo, d.parole)}</p></div><button type="button" class="btn b-light b-sm">Apri art. ${esc(etichettaId(t.id))} ›</button>`;
    li.onclick = () => apriDaRisultati(d, x.base, t.id); el.append(li);
  });
  const n = d.trovati.length, pausa = !d.fine && !d.corre && d.limite && d.letti >= d.limite;
  st.innerHTML = d.corre ? `Cerco le parole negli articoli… ${fI(d.letti)} letti${n ? `, ${fI(n)} ${n === 1 ? 'trovato' : 'trovati'}` : ''}.`
    : pausa ? `Letti i primi ${fI(d.letti)} articoli${n ? '' : ' senza trovare le parole'}. <button type="button" class="btn b-link b-sm">Continua la ricerca nell’atto ›</button>`
    : d.fine && !n ? 'Le parole non compaiono tutte nello stesso articolo (probabilmente sono nel titolo): «Apri» mostra l’atto dall’art. 1.'
    : d.fine && n > 1 ? `Le parole compaiono in ${fI(n)} articoli: scegli quale aprire.` : '';
  const cont = st.querySelector('button'); if (cont) cont.onclick = () => apriDaRisultati(d, x.base);
}
async function vistaRicerca(r) {
  S.vista = 'ricerca'; S.ric = r; if (r) S.modo = 'parole';
  $('vista').innerHTML = moduloHTML(r) + (r ? '<section class="card" id="card-ris"><div class="card-b"><p class="hint">Ricerca su Normattiva…</p></div></section>' : '');
  legaModulo();
  document.title = r ? `«${r.q}» – Ricerca normativa` : 'Ricerca normativa';
  const tok = ++tokRic;
  if (!r) { $('q') && $('q').focus(); return; }
  let d; try { d = await cercaAtti(r.q, r.tipo, r.anno, r.p, r.ord); } catch (err) { if (tok === tokRic) $('card-ris').innerHTML = `<div class="card-b"><p class="errore">Normattiva non è raggiungibile (${esc(err.message)}).</p></div>`; return; }
  if (tok !== tokRic || !$('card-ris')) return;
  const L = d.listaAtti || [], N = d.numeroAttiTrovati || 0, pagine = d.numeroPagine || Math.ceil(N / 10), P = paroleDi(r.q);
  const X = L.map(attoRisultato);
  const ord = [['rilevanza', 'Più pertinenti'], ['recente', 'Più recenti'], ['vecchio', 'Più vecchi']];
  $('card-ris').innerHTML = `<div class="card-h"><h2>${N ? fI(N) + (N === 1 ? ' atto trovato' : ' atti trovati') : 'Nessun atto trovato'}</h2>
    ${N ? `<span class="r"><select id="ord" class="nt-ord" aria-label="Ordine">${ord.map(([k, l]) => `<option value="${k}"${r.ord === k ? ' selected' : ''}>${l}</option>`).join('')}</select></span>` : ''}</div>
    <div class="card-b">${N ? `<p class="hint">Sotto ogni atto compaiono gli articoli che contengono le parole cercate: si apre direttamente l’articolo scelto.</p><ul class="ris-l">${L.map((a, i) => {
      const x = X[i], tit = String(a.titoloAtto || '').replace(/^\[|\]$/g, '').replace(/\(\d{2}[A-Z]\d{5}\)\s*$/, '').replace(/\s+/g, ' ').trim();
      return `<li class="gruppo"><div class="g-testa cliccabile" data-i="${i}"><div><b>${esc(a.descrizioneAtto)}</b>${x.noto ? ` <span class="badge bg-i">${esc(x.noto[2])}</span>` : ''}<p>${evid(tit, P)}</p><small>Gazzetta Ufficiale n. ${esc(a.numeroGU)} del ${esc(String(a.dataGU).split('-').reverse().join('/'))}${esc(a.tipoSupplementoIt || '')}</small></div>
        <button type="button" class="btn b-light b-sm">Apri ›</button></div><ul class="ris-art" id="ra-${i}"></ul><p class="prog" id="rp-${i}"></p></li>`;
    }).join('')}</ul>
    ${pagine > 1 ? `<div class="pag">Pagina ${fI(r.p)} di ${fI(pagine)} <button type="button" class="btn b-light b-sm" data-p="${r.p - 1}"${r.p <= 1 ? ' disabled' : ''} aria-label="Pagina precedente">‹</button><button type="button" class="btn b-light b-sm" data-p="${r.p + 1}"${r.p >= pagine ? ' disabled' : ''} aria-label="Pagina successiva">›</button></div>` : ''}`
    : '<p class="hint">Prova con meno parole o senza filtri.</p>'}</div>`;
  const conPar = x => 'cerca?' + new URLSearchParams(Object.assign({ q: r.q, tipo: r.tipo, anno: r.anno, p: r.p, ord: r.ord }, x));
  if ($('ord')) $('ord').onchange = () => vai(conPar({ ord: $('ord').value, p: 1 }));
  document.querySelectorAll('.pag [data-p]').forEach(b => b.onclick = () => { vai(conPar({ p: +b.dataset.p })); window.scrollTo(0, 0); });
  // per ogni atto si leggono gli articoli e si elencano quelli che contengono le parole (due atti alla volta)
  const D = X.map((x, i) => { const s = scansione(x.c, r.q, LIMITE_RIS); s.tok = tok; s.ris = () => righeArticoli(s, x, i); if (!s.limite) s.limite = Math.max(LIMITE_RIS, s.letti); s.ris(); return s; });
  document.querySelectorAll('.g-testa[data-i]').forEach(el => el.onclick = e => { if (e.target.closest('a')) return; const i = +el.dataset.i; apriDaRisultati(D[i], X[i].base); });
  const coda = D.slice();
  const lavora = async () => { while (coda.length && tok === tokRic && S.vista === 'ricerca') await avvia(coda.shift()); };
  lavora(); lavora(); lavora();
}

/* ===================== atto: identificativo completo, titolo, sigla ===================== */
function scomponi(base) {
  if (base.startsWith('costituzione')) return { tipo: 'costituzione', data: '1947-12-27', num: '', all: '' };
  const m = base.match(/^([a-z.]+):(\d{4}(?:-\d{2}-\d{2})?);([0-9a-z]+)(:\d+)?$/i);
  return m ? { tipo: m[1], data: m[2], num: m[3], all: m[4] || '' } : null;
}
async function risolviAtto(base, id) {
  if (S.atto && (S.atto.urn === base || S.atto.chiavi.includes(base))) return S.atto;
  const x = scomponi(base); if (!x) throw new Error('Identificativo dell’atto non valido');
  if (x.tipo === 'gu') {
    const cr = { dataGU: x.data, codiceRedazionale: x.num };
    let v = await chiamaDett(cr, id || '1');
    if (!v && id) v = await chiamaDett(cr, '1');
    if (!v) throw new Error('Normattiva non trova questo atto');
    const a = v.atto, t = TIPI.find(t => t[0] === a.tipoProvvedimentoCodice);
    return { urn: base, cr, chiavi: [base], titolo: a.titolo, sotto: String(a.sottoTitolo || '').replace(/\s+/g, ' ').replace(/\(\d{2}[A-Z]\d{5}\)\s*$/, '').trim(),
      sigla: siglaAtto(t ? t[3] : 'Atto', a.numeroProvvedimento, a.annoProvvedimento, a.meseProvvedimento, a.giornoProvvedimento), nome: '' };
  }
  if (x.tipo === 'costituzione') return { urn: COSTITUZIONE, chiavi: [base], titolo: 'Costituzione della Repubblica italiana', sotto: '', sigla: 'Cost.', nome: 'Costituzione' };
  let v = await chiamaNT(`urn:nir:stato:${base}~art${id || '1'}`);
  if (!v && id) v = await chiamaNT(`urn:nir:stato:${base}~art1`);
  if (!v) throw new Error('Normattiva non trova questo atto: controlla tipo, numero e anno');
  const a = v.atto, intero = `${x.tipo}:${a.annoProvvedimento}-${pad(a.meseProvvedimento)}-${pad(a.giornoProvvedimento)};${a.numeroProvvedimento || x.num}`;
  const noto = NOTI[intero], all = x.all || (noto ? noto[0] : ''), t = TIPO_URN(x.tipo);
  return { urn: intero + all, chiavi: [base], titolo: a.titolo, sotto: String(a.sottoTitolo || '').replace(/\s+/g, ' ').replace(/\(\d{2}[A-Z]\d{5}\)\s*$/, '').trim(),
    sigla: noto ? noto[1] : `${t ? t[3] : x.tipo} ${a.numeroProvvedimento || x.num}/${a.annoProvvedimento}`, nome: noto ? noto[2] : '' };
}
const siglaAtto = (s, num, anno, mese, giorno) => +num ? `${s} ${num}/${anno}` : `${s} ${pad(giorno)}/${pad(mese)}/${anno}`;
const urnArt = (c, a, vig) => `urn:nir:stato:${c.urn}~art${a.id}${vig ? '!vig=' + vig : ''}`;
const linkNormattiva = (c, a, vig) => c.cr ? linkAttoNT(c.cr) : 'https://www.normattiva.it/uri-res/N2Ls?' + urnArt(c, a, vig);

/* ===================== lettura dell'atto ===================== */
async function vistaAtto(base, artIn) {
  S.vista = 'atto';
  const nuovo = !(S.atto && (S.atto.urn === base || S.atto.chiavi.includes(base)) && $('palco'));
  if (nuovo) { $('vista').innerHTML = moduloHTML(S.ric, true) + '<section class="card"><div class="card-b"><p class="hint">Apertura dell’atto da Normattiva…</p></div></section>'; legaModulo(); }
  let c; try { c = await risolviAtto(base, normArt(artIn) && normArt(artIn).id); } catch (err) { $('vista').lastElementChild.innerHTML = `<div class="card-b"><p class="errore">${esc(err.message)}.</p></div>`; return; }
  if (S.atto !== c) { S.atto = c; S.cod = null; S.dentro = null; }
  if (S.daRic) { if (S.daRic.urn === c.urn) { S.dentro = S.daRic; avvia(S.dentro); } S.daRic = null; }
  ricorda(c);
  const a = normArt(artIn || (S.cod && S.cod.art && S.cod.art.id) || '1');
  if (location.hash.slice(1) !== 'atto/' + c.urn + '/' + (a ? a.id : '1')) history.replaceState(null, '', '#atto/' + c.urn + '/' + (a ? a.id : '1'));
  document.title = (a ? `Art. ${a.label} ` : '') + c.sigla + ' – Ricerca normativa';
  vistaCodice(c, a);
}
function vistaCodice(c, a) {
  const st = S.cod || (S.cod = { art: null, vers: [], sel: 0, evid: '', carte: {}, seq: null, vicini: null });
  if (!($('palco') && $('palco').dataset.urn === c.urn)) {
    $('vista').innerHTML = moduloHTML(S.ric, true) + `
  <section class="card" id="card-atto"><div class="card-b">
    <div class="atto-testa"><h2>${esc(c.nome ? c.nome + ' — ' : '')}${esc(c.titolo)}</h2>${c.sotto ? `<span class="tit">${esc(c.sotto)}</span>` : ''}</div>
    <div class="nt-art"><div class="f"><label for="cod-art">Articolo</label><div class="art-nav"><button type="button" class="btn b-light b-sm" data-art-p="-1" aria-label="Articolo precedente">‹</button><input type="text" id="cod-art" value="${esc(a ? a.label : '')}" placeholder="es. 1 o 2-bis" autocomplete="off"><button type="button" class="btn b-light b-sm" data-art-p="1" aria-label="Articolo successivo">›</button><button type="button" class="btn b-doc b-sm" id="cod-vai">Mostra</button></div></div>
      <div class="hint" id="cod-link"></div></div>
    <form class="nt-dentro" id="f-dentro"><div class="f f-q"><label for="d-q">Cerca parole o frase in questo atto</label><input type="text" id="d-q" placeholder="es. custodia cautelare, oppure &quot;frase esatta&quot;" autocomplete="off" value="${esc(S.dentro ? S.dentro.q : '')}"></div>
      <div class="f"><button type="submit" class="btn b-doc b-sm">Cerca nell’atto</button></div></form>
  </div></section>
  <section class="card" id="card-dentro" hidden></section>
  <div class="palco" id="palco" data-urn="${esc(c.urn)}" aria-live="polite"></div>
  <section class="card vers-card" id="card-vers"><div class="card-h"><h2>${svg('i-log')}Versioni e aggiornamenti <span class="badge bg-i" id="vers-n"></span></h2></div>
    <div class="card-b"><ul class="vers" id="vers"></ul><p class="hint" id="vers-stato"></p></div></section>
  <p class="hint vic-nota" id="vic-nota" hidden></p>`;
    legaModulo();
    st.carte = {}; st.seq = null; st.vicini = null;
    const vai2 = () => { const x = normArt($('cod-art').value); if (!x) { toast('Numero di articolo non valido (es. 3 o 2-bis)', true); return; } apriArt(x.id); };
    $('cod-vai').onclick = vai2; $('cod-art').addEventListener('keydown', e => { if (e.key === 'Enter') vai2(); });
    document.querySelectorAll('[data-art-p]').forEach(b => b.onclick = () => spostaArt(+b.dataset.artP));
    $('f-dentro').onsubmit = e => { e.preventDefault(); cercaNellAtto($('d-q').value.trim()); };
    const palco = $('palco');
    palco.addEventListener('click', e => { const el = e.target.closest('.art-c'); if (!el || el.classList.contains('centro') || e.target.closest('a')) return; apriArt(el.dataset.id); });
    palco.addEventListener('keydown', e => { const el = e.target.closest('.art-c'); if (el && !el.classList.contains('centro') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); apriArt(el.dataset.id); } });
    palco.addEventListener('change', e => {
      const t = e.target; if (t.id !== 'ev-conf' && t.id !== 'ev-mod') return;
      st.evid = t.checked ? (t.id === 'ev-conf' ? 'conf' : 'mod') : '';
      const altra = $(t.id === 'ev-conf' ? 'ev-mod' : 'ev-conf'); if (altra) altra.checked = false;
      mostraVersione();
    });
    let x0 = null;
    palco.addEventListener('touchstart', e => { x0 = e.touches.length === 1 ? e.touches[0].clientX : null; }, { passive: true });
    palco.addEventListener('touchend', e => { if (x0 === null) return; const dx = e.changedTouches[0].clientX - x0; x0 = null; if (Math.abs(dx) > 60) spostaArt(dx < 0 ? 1 : -1); });
    if (window.ResizeObserver) st.ro = new ResizeObserver(() => altezzaPalco());
    $('vers').onclick = e => { const b = e.target.closest('[data-vers]'); if (!b) return; st.sel = +b.dataset.vers; mostraVersione(); };
    if (S.dentro) disegnaDentro();
  } else $('cod-art').value = a ? a.label : '';
  if (!a) return;
  if (!st.art || st.art.id !== a.id) { st.art = a; st.vers = []; st.sel = 0; st.completo = false; st.token = {}; disegnaVersioni(); $('vers-stato').textContent = ''; }
  centra(a.id);
  $('cod-link').innerHTML = `<a href="${esc(linkNormattiva(c, a))}" target="_blank" rel="noopener">apri l’articolo su Normattiva</a>`;
  if (st.vers.length) { mostraVersione(); disegnaVersioni(); if (!st.completo) { st.token = {}; cercaVersioni(c, a, st, st.token); } return; }
  const tok = st.token;
  chiamaArt(c, a).then(v => {
    if (st.token !== tok || S.cod !== st || !$('art-testo')) return;
    if (inesistente(v)) { $('art-testo').innerHTML = `<p class="errore">L’articolo ${esc(a.label)} non c’è in questo atto.</p>`; $('art-tit').textContent = 'Art. ' + a.label + ' ' + c.sigla; articoliVicini(); return; }
    st.vers = [Object.assign(v, analizzaArticolo(v.html))]; st.sel = 0; mostraVersione(); disegnaVersioni(); cercaVersioni(c, a, st, tok);
  }).catch(err => { if (st.token !== tok || S.cod !== st || !$('art-testo')) return; $('art-testo').innerHTML = `<p class="errore">Normattiva non è raggiungibile (${esc(err.message)}).</p><p><a href="${esc(linkNormattiva(c, a))}" target="_blank" rel="noopener">Apri l’articolo direttamente su Normattiva</a></p>`; articoliVicini(); });
}
function apriArt(id) { vai('atto/' + S.atto.urn + '/' + id); }
function spostaArt(d) {
  const st = S.cod; if (!st || !st.art) return;
  const x = st.art;
  const vic = st.seq && st.seq.centro === x.id ? (d < 0 ? st.seq.prima[st.seq.prima.length - 1] : st.seq.dopo[0]) : null;
  if (!vic && d < 0 && x.n <= 1 && !x.suf) return;
  apriArt(vic || Math.max(1, x.n + d));
}
document.addEventListener('keydown', e => {
  if (S.vista !== 'atto' || e.altKey || e.ctrlKey || e.metaKey || /^(INPUT|SELECT|TEXTAREA)$/.test(e.target.tagName) || e.target.isContentEditable) return;
  if (e.key === 'ArrowLeft') spostaArt(-1); else if (e.key === 'ArrowRight') spostaArt(1);
});
let attesaR; window.addEventListener('resize', () => { clearTimeout(attesaR); attesaR = setTimeout(() => { if (S.vista === 'atto') disponi(); }, 80); });

/* testo dell'articolo: solo testo, a capo e collegamenti a normattiva.it */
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
  // formula di promulgazione o di emanazione unita all'art. 1: la si toglie
  const iArt = righeH.slice(0, 12).findIndex(r => /^(<mark>)?(\(\()?\s*Art\.\s*\d/i.test(r.replace(/<\/?mark>/g, '').replace(/<[^>]+>/g, '').trim()));
  if (iArt > 0) righeH = righeH.slice(iArt);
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
const pulisciArt = r => r.replace(/<\/?mark>/g, '').replace(/\(\(\s*(\.\s*){3}\s*\)\)/g, '').replace(/\(\(\s*\d{1,3}\s*\)\)/g, '')
  .replace(/\(\(\s?/g, '').replace(/\s?\)\)/g, '').replace(/\s?\(\d{1,3}\)(?=[\s.;,:]|$)/g, '').replace(/\s{2,}/g, ' ').replace(/\s+([.;,:])/g, '$1').trim();
function righePulite(righe) {
  const out = [];
  righe.map(pulisciArt).filter(Boolean).forEach(r => {
    const prec = out[out.length - 1], testoR = r.replace(/<[^>]+>/g, '');
    if (/^-{5,}$/.test(testoR) || /^AGGIORNAMENTO \(\d+\)$/.test(testoR)) { out.push(null); return; }
    if (prec && /^[.;,:]$/.test(testoR)) out[out.length - 1] = prec + r;
    else if (prec && !/[.;:!?]$/.test(prec.replace(/<[^>]+>/g, '')) && /^[a-zà-ù(,]/.test(testoR) && out.length > 2) out[out.length - 1] = prec + ' ' + r;
    else out.push(r);
  });
  const fine = out.indexOf(null);                         // le note «AGGIORNAMENTO» dopo il testo vanno nelle note
  return (fine >= 0 ? out.slice(0, fine) : out).filter(Boolean);
}

/* ===================== articoli a scorrimento (come nei codici degli strumenti forensi) ===================== */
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
  if (st.seq && st.seq.centro !== id) {
    const v = [...st.seq.prima, st.seq.centro, ...st.seq.dopo], j = v.indexOf(id);
    st.seq = j >= 0 ? { centro: id, prima: v.slice(Math.max(0, j - 2), j), dopo: v.slice(j + 1, j + 3) } : { centro: id, prima: [], dopo: [] };
  } else if (!st.seq) st.seq = { centro: id, prima: [], dopo: [] };
  disponi();
}
const ESP_BTN = `<button class="btn b-pdf b-sm" type="button" data-esporta="pdf" title="Esporta l’articolo in PDF">${svg('i-pdf')}PDF</button><button class="btn b-doc b-sm" type="button" data-esporta="docx" title="Esporta l’articolo in Word">${svg('i-doc')}DOCX</button>`;
const cartaCentro = testo => `<div class="a-h"><h2 id="art-tit">Articolo</h2><span class="esporta-ris">${ESP_BTN}</span></div>
  <div class="a-b"><div class="art-meta" id="art-meta"></div>
    <div class="art-evid"><label class="check"><input type="checkbox" id="ev-conf"${S.cod.evid === 'conf' ? ' checked' : ''}> Evidenzia le modifiche rispetto alla versione precedente</label><label class="check"><input type="checkbox" id="ev-mod"${S.cod.evid === 'mod' ? ' checked' : ''}> Evidenzia le parti modificate nel tempo</label></div>
    <div class="art-testo" id="art-testo">${testo || '<p class="hint">Caricamento da Normattiva…</p>'}</div><div id="art-agg"></div></div>`;
function riempiLato(el, id) {
  const c = S.atto;
  el.innerHTML = `<div class="a-dir"></div><div class="art-testo"><p>Art. ${esc(etichettaId(id))}</p><p class="hint">Caricamento…</p></div>`;
  el.setAttribute('aria-label', `Art. ${etichettaId(id)} ${c.sigla}: porta al centro`);
  chiamaArt(c, { id }).then(v => {
    if (!el.isConnected || el.classList.contains('centro')) return;
    const t = el.querySelector('.art-testo');
    if (inesistente(v)) { t.innerHTML = `<p>Art. ${esc(etichettaId(id))}</p><p class="hint">Non disponibile.</p>`; return; }
    t.innerHTML = righePulite(analizzaArticolo(v.html).righe).map(r => `<p>${r}</p>`).join('');
    segnaTitolo(t); t.querySelectorAll('a').forEach(x => x.tabIndex = -1); altezzaPalco();
  }).catch(() => { if (el.isConnected && !el.classList.contains('centro')) el.querySelector('.art-testo').innerHTML = `<p>Art. ${esc(etichettaId(id))}</p><p class="hint">Normattiva non risponde.</p>`; });
}
function disponi() {
  const st = S.cod, palco = $('palco'); if (!palco || !st) return;
  const G = geometria(palco.clientWidth), pos = {}, seq = st.seq;
  if (seq) { pos[seq.centro] = 0; seq.prima.forEach((id, i) => { pos[id] = i - seq.prima.length; }); seq.dopo.forEach((id, i) => { pos[id] = i + 1; }); }
  const ord = id => { const a = normArt(id); return a ? a.n * 1000 + (a.suf ? LATINI.indexOf(a.suf) + 1 : 0) * 50 + a.sub : 0; };
  for (const id of Object.keys(st.carte)) if (!(id in pos)) {
    const el = st.carte[id]; delete st.carte[id];
    const p = seq ? (ord(id) < ord(seq.centro) ? -3 : 3) : (+el.dataset.pos < 0 ? -3 : 3);
    if (el.classList.contains('centro')) { el.classList.remove('centro'); riempiLato(el, id); }
    colloca(el, p, G); el.classList.add('esce'); if (st.ro) st.ro.unobserve(el); setTimeout(() => el.remove(), 600);
  }
  for (const id of Object.keys(pos)) {
    const p = pos[id]; let el = st.carte[id];
    if (!el) {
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
  const c = st.seq && st.carte[st.seq.centro], h = Math.max(c ? c.offsetHeight : 0, 300);
  palco.style.height = (h + 16) + 'px'; palco.style.setProperty('--h', h + 'px');
}
async function cercaVersioni(c, a, st, tok) {
  if (!$('vers-stato')) return;
  if (c.cr) { st.completo = true; disegnaVersioni(); $('vers-stato').innerHTML = `Qui è mostrato il testo vigente; le versioni precedenti di questo atto si consultano <a href="${esc(linkAttoNT(c.cr))}" target="_blank" rel="noopener">su Normattiva</a>.`; return; }
  $('vers-stato').textContent = 'Ricerca delle versioni precedenti…';
  for (let guardia = 0; guardia < 60; guardia++) {
    const ult = st.vers[st.vers.length - 1], d = dataNT(ult.dal); if (!d) break;
    const prima = new Date(d.getTime() - 864e5); if (prima.getUTCFullYear() < 1860) break;
    let v; try { v = await chiamaArt(c, a, iso(prima)); } catch (err) { if (st.token === tok && S.cod === st) { $('vers-stato').innerHTML = `Ricerca interrotta: ${esc(err.message)}. <button type="button" class="btn b-link b-sm" id="vers-riprova">Riprova</button>`; $('vers-riprova').onclick = () => { st.token = {}; cercaVersioni(c, a, st, st.token); }; } return; }
    if (st.token !== tok || S.cod !== st || !$('vers-stato')) return;
    if (!v || !dataNT(v.dal) || /NON ANCORA ESISTENTE/i.test(v.html) || v.dal === ult.dal) break;
    st.vers.push(Object.assign(v, analizzaArticolo(v.html))); disegnaVersioni();
  }
  if (st.token !== tok || S.cod !== st || !$('vers-stato')) return;
  st.completo = true; $('vers-stato').textContent = st.vers.length > 1 ? 'Dalla più recente al testo originario.' : 'L’articolo non ha versioni precedenti.'; disegnaVersioni();
  if (st.evid === 'conf') mostraVersione();
}
const periodoVers = v => { const d1 = dataNT(v.dal), d2 = dataNT(v.al); return d1 ? (d2 ? `dal ${fS(d1)} al ${fS(d2)}` : `in vigore dal ${fS(d1)}`) : ''; };
const nomeVers = (st, v, i) => i === 0 && !dataNT(v.al) ? 'Testo vigente' : i === st.vers.length - 1 && st.completo ? 'Testo originario' : 'Versione ' + (st.vers.length - i);
function disegnaVersioni() {
  const st = S.cod; if (!$('vers')) return;
  $('vers-n').textContent = st.vers.length + (st.completo ? '' : '…');
  $('vers').innerHTML = st.vers.map((v, i) => `<li><button type="button" data-vers="${i}" aria-pressed="${i === st.sel}"><b>${nomeVers(st, v, i)}</b><span>${esc(periodoVers(v))}</span></button></li>`).join('');
}
/* vicini: Normattiva non dà l'elenco degli articoli, quindi si provano i numeri in ordine (compresi bis, ter…) */
const sufIdx = suf => suf ? LATINI.indexOf(suf) + 1 : 0;
const idArt = (n, k) => String(n) + (k ? LATINI[k - 1] : '');
async function provaArt(c, n, k) {
  const v = await chiamaArt(c, { id: idArt(n, k) }).catch(() => 'errore');
  if (v === 'errore') { (S.cod || {}).viciniIncerti = true; return null; }
  return inesistente(v) ? null : { v };
}
async function cercaVicini(c, a, verso, quanti) {
  const out = []; let n = a.n, k = sufIdx(a.suf), vuoti = 0;
  while (out.length < quanti && vuoti < 4) {
    if (verso > 0) {
      const r = await provaArt(c, n, k + 1);
      if (r) { k++; out.push({ n, k }); continue; }
      n++; k = 0; if (n > 9999) break;
      const b = await provaArt(c, n, 0);
      if (b) { vuoti = 0; out.push({ n, k: 0 }); } else vuoti++;
    } else {
      if (k > 0) { k--; const r = await provaArt(c, n, k); if (r) out.push({ n, k }); continue; }
      n--; if (n < 1) break;
      let ultimo = 0; while (ultimo < LATINI.length && await provaArt(c, n, ultimo + 1)) ultimo++;
      k = ultimo + 1;
      if (ultimo === 0 && !(await provaArt(c, n, 0))) { vuoti++; k = 0; continue; }
      vuoti = 0;
    }
  }
  return out;
}
function articoliVicini() {
  const st = S.cod; if (!st || !st.art || !$('palco')) return;
  const c = S.atto, a = st.art, chiave = c.urn + ':' + a.id;
  if (st.vicini && st.vicini.chiave === chiave) return;
  st.vicini = { chiave }; st.viciniIncerti = false; notaVicini();
  const fatto = () => S.cod === st && st.vicini && st.vicini.chiave === chiave && st.seq && st.seq.centro === a.id;
  if (a.sub) return;                                                    // numerazioni come 473-bis.1: solo l'articolo
  cercaVicini(c, a, -1, 2).then(l => { if (fatto()) { st.seq.prima = l.map(x => idArt(x.n, x.k)).reverse(); disponi(); notaVicini(); } });
  cercaVicini(c, a, 1, 2).then(l => { if (fatto()) { st.seq.dopo = l.map(x => idArt(x.n, x.k)); disponi(); notaVicini(); } });
}
function notaVicini() {
  const n = $('vic-nota'); if (!n) return;
  n.hidden = !S.cod.viciniIncerti;
  n.textContent = 'Normattiva non ha risposto ad alcune richieste: potrebbe mancare qualche articolo accanto. Riapri l’articolo per riprovare.';
}
function segnaTitolo(el) {
  if (!el) return;
  const P = [...el.querySelectorAll(':scope > p')].filter(p => !p.classList.contains('hint') && !p.classList.contains('errore'));
  if (!P.length || !/^\(*\s*Art\.?\s*\d/i.test(P[0].textContent.trim())) return;
  P[0].classList.add('art-tit');
  const r = P[1] && P[1].textContent.trim(); if (!r) return;
  if (/^\(.*\)\.?$/.test(r) || (r.length < 150 && !/[.;:]$/.test(r) && !/^\d/.test(r) && P.length > 2)) P[1].classList.add('art-tit');
}
function mostraVersione() {
  const st = S.cod, c = S.atto, v = st.vers[st.sel]; if (!v || !$('art-testo')) return;
  const prec = st.vers[st.sel + 1], P = S.dentro ? S.dentro.parole : [];
  $('art-tit').textContent = `Art. ${st.art.label} ${c.sigla}`;
  $('art-meta').innerHTML = `<span class="badge ${dataNT(v.al) ? 'bg-g' : 'bg-s'}">${dataNT(v.al) ? 'Versione non più vigente' : 'Testo vigente'}</span> <span>${esc(periodoVers(v))}</span>${dataNT(v.dal) ? ` · <a href="${esc(linkNormattiva(c, st.art, iso(dataNT(v.dal))))}" target="_blank" rel="noopener">questa versione su Normattiva</a>` : ''}`;
  if (st.evid === 'conf' && prec) {
    const pul = t => t.join('\n').replace(/\(\(\s*|\s*\)\)/g, ' ').replace(/[ \t]+/g, ' ').replace(/ ?\n ?/g, '\n'), dd = diffParole(pul(prec.testo), pul(v.testo));
    $('art-testo').innerHTML = dd ? `<p class="hint">Confronto con la versione ${esc(periodoVers(prec))}: <ins>testo aggiunto</ins> · <del>testo eliminato</del></p>` + dd.split('\n').map(r => `<p>${r}</p>`).join('') : '<p class="hint">Testo troppo lungo per il confronto.</p>' + v.righe.map(r => `<p>${pulisciArt(r)}</p>`).join('');
  } else if (st.evid === 'mod') $('art-testo').innerHTML = (v.righe.some(r => r.includes('<mark>')) ? '<p class="hint">Le parti tra (( )) sono quelle modificate nel tempo, come le segna Normattiva.</p>' : '<p class="hint">Normattiva non segna parti modificate in questo testo.</p>') + v.righe.map(r => `<p>${r}</p>`).join('');
  else $('art-testo').innerHTML = (st.evid === 'conf' && !prec ? '<p class="hint">Non c’è una versione precedente da confrontare.</p>' : '') + righePulite(v.righe).map(r => `<p>${evidHTML(r, P)}</p>`).join('');
  segnaTitolo($('art-testo'));
  articoliVicini();
  const note = v.agg.length ? v.agg : [];
  $('art-agg').innerHTML = note.length ? `<details class="art-agg"><summary>Note di aggiornamento (${note.length})</summary>${note.map(x => `<p><b>${esc(x.titolo)}</b> ${esc(x.testo)}</p>`).join('')}</details>` : '';
  disegnaVersioni(); altezzaPalco();
}

/* ===================== ricerca di parole dentro l'atto aperto =====================
   Normattiva restituisce un articolo per volta: si leggono in ordine, mostrando i risultati man mano. */
function cercaNellAtto(q) {
  if (!paroleDi(q).length) { if (S.dentro) S.dentro.stop = true; S.dentro = null; disegnaDentro(); if (S.cod && S.cod.vers.length) mostraVersione(); return; }
  const d = scansione(S.atto, q, 0); d.limite = 0;
  if (S.dentro && S.dentro !== d) S.dentro.stop = true;
  S.dentro = d;
  disegnaDentro(); avvia(d);
}
function anteprimaEv(t, parole) {
  const iv = intervalli(t, parole);
  if (!iv.length || iv[0][0] < 120) return evid(t.length > 260 ? t.slice(0, 260).replace(/\s+\S*$/, '') + '…' : t, parole);
  let a = t.lastIndexOf(' ', iv[0][0] - 60); a = a < 0 ? 0 : a + 1;
  const pezzo = t.slice(a); return '…' + evid(pezzo.length > 260 ? pezzo.slice(0, 260).replace(/\s+\S*$/, '') + '…' : pezzo, parole);
}
function disegnaDentro() {
  const el = $('card-dentro'); if (!el) return;
  const d = S.dentro; el.hidden = !d; if (!d) { el.innerHTML = ''; return; }
  const att = S.cod && S.cod.art ? S.cod.art.id : '';
  el.innerHTML = `<div class="card-h"><h2>${svg('i-cerca')}«${esc(d.q)}» in ${esc(S.atto.sigla)}</h2><span class="badge bg-i">${fI(d.trovati.length)} ${d.trovati.length === 1 ? 'articolo' : 'articoli'}</span>
      <span class="r">${d.fine ? '' : d.corre ? '<button type="button" class="btn b-light b-sm" id="d-ferma">Ferma</button>' : '<button type="button" class="btn b-light b-sm" id="d-continua">Continua</button>'}<button type="button" class="btn b-light b-sm" id="d-chiudi" title="Chiudi i risultati">✕</button></span></div>
    <div class="card-b"><p class="prog">${d.fine ? `Letti tutti i ${fI(d.letti)} articoli dell’atto.` : !d.corre ? `Ricerca fermata dopo ${fI(d.letti)} articoli.` : `Lettura degli articoli da Normattiva… ${fI(d.letti)} letti finora.`}</p>
    ${d.trovati.length ? `<ul class="ris-l">${d.trovati.map(x => `<li class="cliccabile${x.id === att ? ' att' : ''}" data-id="${esc(x.id)}"><div><b>Art. ${esc(etichettaId(x.id))}</b><p>${anteprimaEv(x.testo, d.parole)}</p></div><button type="button" class="btn b-light b-sm">Apri ›</button></li>`).join('')}</ul>` : d.fine ? '<p class="hint">Nessun articolo contiene tutte le parole cercate.</p>' : ''}</div>`;
  el.querySelectorAll('li[data-id]').forEach(li => li.onclick = () => apriArt(li.dataset.id));
  if ($('d-ferma')) $('d-ferma').onclick = () => { d.stop = true; };
  if ($('d-continua')) $('d-continua').onclick = () => { d.limite = 0; avvia(d); };
  $('d-chiudi').onclick = () => { d.stop = true; S.dentro = null; $('d-q').value = ''; disegnaDentro(); if (S.cod && S.cod.vers.length) mostraVersione(); };
}

/* ===================== esportazione dell'articolo (PDF, Word) ===================== */
function docArticolo() {
  const st = S.cod; if (!st || !st.vers.length) return null; const c = S.atto, v = st.vers[st.sel];
  const sez = [{ titolo: `Testo (${periodoVers(v)})`, col: [{ l: 'Testo' }], righe: (st.evid === 'mod' ? v.testo : righePulite(v.testo)).map(r => [r]) }];
  sez.push({ titolo: 'Versioni dell’articolo', col: [{ l: 'Versione' }, { l: 'Inizio vigenza' }, { l: 'Fine vigenza' }], righe: st.vers.map((x, i) => [nomeVers(st, x, i), dataNT(x.dal) ? fS(dataNT(x.dal)) : '', dataNT(x.al) ? fS(dataNT(x.al)) : 'in vigore']) });
  if (v.agg.length) sez.push({ titolo: 'Note di aggiornamento', col: [{ l: 'Nota' }, { l: 'Testo' }], righe: v.agg.map(x => [x.titolo, x.testo]) });
  return { titolo: `Art. ${st.art.label} ${c.sigla}`, sottotitolo: `${c.titolo}${c.sotto ? ' – ' + c.sotto : ''} · fonte: Normattiva, ${fS(oggi())}`, info: [], sezioni: sez, note: ['Testo tratto da Normattiva (www.normattiva.it). Fa fede la Gazzetta Ufficiale.'] };
}
const LIB = {};
function carica(src) { return LIB[src] || (LIB[src] = new Promise((ok, ko) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => { delete LIB[src]; ko(new Error('Libreria non trovata: ' + src)); }; document.head.appendChild(s); })); }
const nomeFile = (d, ext) => d.titolo.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') + '_' + iso(oggi()) + '.' + ext;
function scarica(blob, nome) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nome; document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000); }
const piede = () => `Generato il ${new Date().toLocaleString('it-IT', { dateStyle: 'short', timeStyle: 'short' })} · Ricerca normativa`;
async function esportaPDF(d) {
  await carica('lib/jspdf.umd.min.js'); await carica('lib/jspdf.plugin.autotable.min.js');
  const pdf = new window.jspdf.jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
  const W = pdf.internal.pageSize.getWidth(), M = 40; let y = 50;
  pdf.setFont('helvetica', 'bold'); pdf.setFontSize(16); pdf.setTextColor(58, 59, 69); pdf.text(d.titolo, M, y); y += 16;
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(10); pdf.setTextColor(133, 135, 150); const st = pdf.splitTextToSize(d.sottotitolo, W - 2 * M); pdf.text(st, M, y); y += st.length * 12 + 4;
  d.sezioni.forEach(s => {
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(12); pdf.setTextColor(78, 115, 223);
    if (y > pdf.internal.pageSize.getHeight() - 80) { pdf.addPage(); y = 50; }
    pdf.text(s.titolo, M, y + 12);
    pdf.autoTable({ startY: y + 18, head: [s.col.map(c => c.l)], body: s.righe, styles: { fontSize: 9, cellPadding: 4, textColor: [58, 59, 69] }, headStyles: { fillColor: [78, 115, 223], textColor: 255 }, alternateRowStyles: { fillColor: [248, 249, 252] }, margin: { left: M, right: M } });
    y = pdf.lastAutoTable.finalY + 14;
  });
  pdf.setFont('helvetica', 'normal'); pdf.setFontSize(9); pdf.setTextColor(90, 92, 105); d.note.forEach(n => { const l = pdf.splitTextToSize('• ' + n, W - 2 * M); if (y + l.length * 11 > pdf.internal.pageSize.getHeight() - 40) { pdf.addPage(); y = 50; } pdf.text(l, M, y); y += l.length * 11 + 2; });
  const np = pdf.getNumberOfPages(); for (let i = 1; i <= np; i++) { pdf.setPage(i); pdf.setFontSize(8); pdf.setTextColor(133, 135, 150); pdf.text(piede(), M, pdf.internal.pageSize.getHeight() - 20); pdf.text(`Pagina ${i} di ${np}`, W - M, pdf.internal.pageSize.getHeight() - 20, { align: 'right' }); }
  scarica(pdf.output('blob'), nomeFile(d, 'pdf'));
}
async function esportaDOCX(d) {
  await carica('lib/docx.umd.js');
  const X = window.docx, blu = '4E73DF';
  const cella = (t, o) => new X.TableCell({ children: [new X.Paragraph({ children: [new X.TextRun({ text: String(t == null ? '' : t), bold: !!(o && o.b), color: o && o.h ? 'FFFFFF' : undefined, size: 20 })] })], shading: o && o.h ? { type: X.ShadingType.CLEAR, fill: blu, color: 'auto' } : undefined, margins: { top: 40, bottom: 40, left: 80, right: 80 } });
  const tabella = (col, righe) => new X.Table({ width: { size: 100, type: X.WidthType.PERCENTAGE }, rows: [new X.TableRow({ tableHeader: true, children: col.map(c => cella(c.l, { b: 1, h: 1 })) })].concat(righe.map(r => new X.TableRow({ children: r.map(x => cella(x)) }))) });
  const ch = [new X.Paragraph({ heading: X.HeadingLevel.HEADING_1, children: [new X.TextRun({ text: d.titolo, color: '3A3B45' })] }), new X.Paragraph({ children: [new X.TextRun({ text: d.sottotitolo, color: '858796' })] })];
  d.sezioni.forEach((s, i) => {
    ch.push(new X.Paragraph({ heading: X.HeadingLevel.HEADING_2, spacing: { before: 240 }, children: [new X.TextRun({ text: s.titolo, color: blu })] }));
    if (i === 0) s.righe.forEach(r => ch.push(new X.Paragraph({ spacing: { after: 120 }, children: [new X.TextRun(r[0])] }))); else ch.push(tabella(s.col, s.righe));
  });
  d.note.forEach(n => ch.push(new X.Paragraph({ spacing: { before: 240 }, children: [new X.TextRun({ text: n, color: '5A5C69', size: 18 })] })));
  ch.push(new X.Paragraph({ spacing: { before: 120 }, children: [new X.TextRun({ text: piede(), color: '858796', size: 16 })] }));
  const doc = new X.Document({ creator: 'Ricerca normativa', title: d.titolo, styles: { default: { document: { run: { font: 'Calibri', size: 22 } } } }, sections: [{ children: ch }] });
  scarica(await X.Packer.toBlob(doc), nomeFile(d, 'docx'));
}
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-esporta]'); if (!b || b.disabled) return;
  const d = docArticolo(); if (!d) { toast('Attendi il caricamento dell’articolo', true); return; }
  b.disabled = true;
  try { if (b.dataset.esporta === 'pdf') await esportaPDF(d); else await esportaDOCX(d); toast('File ' + b.dataset.esporta.toUpperCase() + ' creato'); }
  catch (err) { toast('Esportazione non riuscita: ' + err.message, true); }
  finally { b.disabled = false; }
});

mostra();
