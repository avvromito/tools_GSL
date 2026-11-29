"""Genera web/strumenti/competenza-territoriale.json (e .js) dai testi di legge e dai dati ISTAT.

Fonti (tutte pubbliche e riutilizzabili):
- Normattiva: R.D. 30 gennaio 1941 n. 12, Tabella A (tribunali e comuni), testo vigente;
- Normattiva: L. 21 novembre 1991 n. 374, Tabella A (giudici di pace e comuni), testo vigente;
- ISTAT: elenco dei comuni (codici catastali), licenza CC-BY 4.0;
- ISTAT SITUAS: comuni soppressi e comune in cui sono confluiti, licenza CC-BY 4.0.
Uso: python3 genera_competenza.py  (serve accesso a www.normattiva.it, www.istat.it, situas-servizi.istat.it)
"""
import csv, html, io, json, re, subprocess, sys, unicodedata, datetime, os
from collections import Counter, defaultdict

QUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(QUI, '..', 'web', 'strumenti')
CK = os.path.join(QUI, '.cookie-normattiva.txt')

def curl(url, binario=False):
    r = subprocess.run(['curl', '-sL', '--max-time', '180', '-A', 'strumenti-forensi', '-b', CK, '-c', CK, url], capture_output=True)
    if r.returncode: raise SystemExit('Download non riuscito: ' + url)
    return r.stdout if binario else r.stdout.decode('utf-8', 'replace')

def testo_articolo(path):
    r = curl('https://www.normattiva.it' + path)
    r = re.sub(r'<script.*?</script>|<style.*?</style>', '', r, flags=re.S)
    t = html.unescape(re.sub(r'<br\s*/?>', '\n', r)); t = re.sub(r'<[^>]+>', '', t); t = re.sub(r'[ \t]+', ' ', t)
    k = t.find('-->'); return t[k + 3:] if k > 0 else t

def tabelle(urn, prefisso):
    s = curl('https://www.normattiva.it/uri-res/N2Ls?' + urn)
    arts = [(html.unescape(u), a) for u, a in re.findall(r"showArticle\('([^']+)', this\);\" class=\"numero_articolo\">([^<]+)<", s) if 'imUpdate' not in u]
    return '\n'.join(testo_articolo(u) for u, a in arts if a.startswith(prefisso))

def norm(x):
    x = x.split('/')[0]
    x = unicodedata.normalize('NFD', x.lower()).encode('ascii', 'ignore').decode()
    return re.sub(r'[^a-z]', '', x)

def righe_tabella(t):
    """Restituisce (tipo, testo) per le intestazioni e le liste di comuni, fermandosi alle note di aggiornamento."""
    out = []
    for l in t.split('\n'):
        l = re.sub(r'\(+\d+\)+', '', l).strip().strip('.').strip()
        l = re.sub(r'(\S)\(', r'\1 (', l)
        if not l: continue
        if l.startswith('-----') or l.startswith('AGGIORNAMENTO'): break
        if re.match(r'^(Tabella|SEDI DEI|E LORO|aggiornamenti|\(|0 &&|Articolo|Tabella A)', l, re.I): continue
        pezzi = re.split(r'\s+(?=(?:TRIBUNALE|GIUDICE DI PACE|CIRCONDARIO) )', l) if l.isupper() else [l]
        if len(pezzi) > 1:
            for p in pezzi:
                m = re.match(r'^(CORTE DI APPELLO|SEZIONE DI CORTE DI APPELLO|SEZIONE DISTACCATA|TRIBUNALE|CIRCONDARIO|GIUDICE DI PACE)\b', p)
                if m: out.append((m.group(1), p))
            continue
        m = re.match(r'^(CORTE DI APPELLO|SEZIONE DI CORTE DI APPELLO|SEZIONE DISTACCATA|TRIBUNALE|CIRCONDARIO|GIUDICE DI PACE)\b(.*)$', l)
        if m: out.append((m.group(1), l)); continue
        if l.isupper() and len(l) > 3: continue
        out.append(('COMUNI', [x.strip() for x in l.split(',') if x.strip()]))
    return out

def titolo(s):
    s = s.strip(); w = s.split(' ', 2)
    return s[0] + s[1:].lower() if not s.isupper() else ' '.join(p.capitalize() if len(p) > 2 or i == 0 else p.lower() for i, p in enumerate(s.lower().split(' ')))

def nome_ufficio(intest):
    s = re.sub(r'\s+', ' ', intest).strip()
    s = re.sub(r'^CORTE DI APPELLO', "Corte d'appello", s); s = re.sub(r'^TRIBUNALE', 'Tribunale', s); s = re.sub(r'^GIUDICE DI PACE', 'Giudice di pace', s)
    s = re.sub(r'^SEZIONE DISTACCATA', 'sezione distaccata', s)
    m = re.match(r"^(Corte d'appello|Tribunale|Giudice di pace|sezione distaccata) (DI|DEL|DELLA|DEI) (.+)$", s)
    if m:
        luogo = ' '.join(p if p in ('/',) else p.capitalize() for p in m.group(3).lower().split(' '))
        luogo = re.sub(r"\b(Di|Del|Della|Dei|In|Sul|Sulla|Al|E)\b", lambda q: q.group(1).lower(), luogo)
        luogo = re.sub(r"([’'/])(\w)", lambda q: q.group(1) + q.group(2).upper(), luogo)
        return f"{m.group(1)} {m.group(2).lower()} {luogo}"
    return s

def main():
    oggi = datetime.date.today().isoformat()
    # --- ISTAT: comuni attuali
    raw = curl('https://www.istat.it/storage/codici-unita-amministrative/Elenco-comuni-italiani.csv', True).decode('latin1')
    rr = list(csv.reader(io.StringIO(raw), delimiter=';'))[1:]
    attuali = {}
    for x in rr:
        if len(x) > 19 and re.match(r'^[A-Z]\d{3}$', x[19].strip()):
            attuali[x[19].strip()] = {'nome': (x[6] or x[5]).strip(), 'prov': x[14].strip(), 'alt': x[5].strip()}
    # --- ISTAT SITUAS: soppressi -> confluiti in
    sit = json.loads(curl('https://situas-servizi.istat.it/publish/reportspooljson?pfun=98&pdata=01/01/2026&pdatada=01/01/1991&pdataa=' + datetime.date.today().strftime('%d/%m/%Y')))['resultset']
    soppr = {}
    for r in sit:
        soppr[r['COD_CATASTO']] = {'nome': r['COMUNE'], 'prov': r['SIGLA_UTS'], 'in': r['COD_CATASTO_REL'], 'data': r['DATA_INIZIO_AMMINISTRATIVA'][:10]}
    per_istat = {x[4].strip(): x[19].strip() for x in rr if len(x) > 19}
    oggi_it = datetime.date.today().strftime('%d/%m/%Y')
    ren = json.loads(curl('https://situas-servizi.istat.it/publish/reportspooljson?pfun=104&pdata=01/01/2026&pdatada=01/01/1991&pdataa=' + oggi_it))['resultset']
    vecchi_nomi = [(r['COMUNE'], per_istat.get(r['PRO_COM_T_REL'])) for r in ren if per_istat.get(r['PRO_COM_T_REL'])]
    cos = json.loads(curl('https://situas-servizi.istat.it/publish/reportspooljson?pfun=100&pdata=01/01/2026&pdatada=01/01/1991&pdataa=' + oggi_it))['resultset']
    scorporo = defaultdict(list)
    for r in cos: scorporo[r['COD_CATASTO']].append(r['COD_CATASTO_REL'])
    def attuale(cod, passi=0):
        while cod in soppr and passi < 10: cod = soppr[cod]['in']; passi += 1
        return cod if cod in attuali else None
    indice = defaultdict(list)
    for c, v in attuali.items():
        indice[norm(v['nome'])].append(c); 
        if v['alt'] and norm(v['alt']) != norm(v['nome']): indice[norm(v['alt'])].append(c)
    for c, v in soppr.items(): indice[norm(v['nome'])].append(c)
    # varianti di grafia tra il testo di legge e l'elenco ISTAT
    VARIANTI = {'Puegnago sul Garda': 'Puegnago del Garda', 'Montebello Ionico': 'Montebello Jonico'}
    for vecchio, nuovo in VARIANTI.items():
        for c in list(indice.get(norm(nuovo), [])): indice[norm(vecchio)].append(c)
    for n, c in vecchi_nomi:
        if c not in indice[norm(n)]: indice[norm(n)].append(c)
    prov_di = lambda c: (attuali.get(c) or soppr.get(c) or {}).get('prov')

    note_uff = {}
    def risolvi(gruppi):
        """gruppi: lista di (ufficio, [nomi comuni]); restituisce mappa codice catastale -> set uffici e problemi."""
        mappa = defaultdict(set); problemi = []
        for uff, nomi in gruppi:
            note = {}
            for i, n in enumerate(nomi):
                m = re.match(r'^(.*?)\s*\(([^)]*[A-Za-z][^)]*)\)\s*$', n)
                if m: nomi[i] = m.group(1); note[m.group(1)] = m.group(2)
            cand = [(n, indice.get(norm(n), [])) for n in nomi]
            prov = Counter(prov_di(cs[0]) for n, cs in cand if len(set(map(prov_di, cs))) == 1 and cs)
            for n, cs in cand:
                cs = list(dict.fromkeys(cs))
                if len(cs) > 1:
                    pp = [c for c in cs if prov_di(c) in prov] or cs
                    if len(pp) > 1: pp = [c for c in pp if c in attuali] or pp
                    cs = pp[:1] if len(set(map(prov_di, pp))) == 1 or len(pp) == 1 else cs
                if not cs: problemi.append(f'{uff}: «{n}» non trovato'); continue
                if len(cs) > 1: problemi.append(f'{uff}: «{n}» ambiguo {cs}'); continue
                mappa[cs[0]].add(uff)
                if n in note: note_uff[(cs[0], uff)] = note[n]
        return mappa, problemi

    # --- Tribunali
    tA = tabelle('urn:nir:stato:regio.decreto:1941-01-30;12', 'Tabella A')
    corte = None; trib = None; gruppi = []; corte_di = {}
    for tipo, v in righe_tabella(tA):
        if tipo == 'CORTE DI APPELLO':
            corte = nome_ufficio(v)
            # sezioni distaccate di corte d'appello, elencate nella tabella come corti autonome
            corte = {"Corte d'appello di Bolzano/Bozen": "Corte d'appello di Trento, sezione distaccata di Bolzano/Bozen",
                     "Corte d'appello di Sassari": "Corte d'appello di Cagliari, sezione distaccata di Sassari",
                     "Corte d'appello di Taranto": "Corte d'appello di Lecce, sezione distaccata di Taranto"}.get(corte, corte)
        elif tipo in ('SEZIONE DI CORTE DI APPELLO',): corte = corte
        elif tipo == 'SEZIONE DISTACCATA': corte = corte.split(',')[0] + ', ' + nome_ufficio(v)
        elif tipo == 'TRIBUNALE': trib = nome_ufficio(v); corte_di[trib] = corte; gruppi.append((trib, []))
        elif tipo == 'COMUNI' and gruppi: gruppi[-1][1].extend(v)
    mt, pt = risolvi(gruppi)
    # --- Tribunali la cui soppressione (D.Lgs. 155/2012) è stata rinviata: restano operativi con la circoscrizione precedente
    PROROGATI = ['Avezzano', 'Lanciano', 'Sulmona', 'Vasto']
    NOTA_PROROGA = ('Tribunale soppresso dal D.Lgs. 155/2012 ma ancora operativo per il rinvio della soppressione '
                    '(art. 11 D.Lgs. 155/2012; D.L. 117/2025, fino al 31/12/2026). Verificare la normativa successiva.')
    s12 = curl('https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:regio.decreto:1941-01-30;12!vig=2012-09-01')
    a12 = [(html.unescape(u), a) for u, a in re.findall(r"showArticle\('([^']+)', this\);\" class=\"numero_articolo\">([^<]+)<", s12) if 'imUpdate' not in u]
    t12 = testo_articolo([u for u, a in a12 if a == 'Tabella A'][0])
    prorogati = {}; legge = {}
    for nome in PROROGATI:
        m = re.search(r'Tribunale di ' + nome + r':(.*?)(?=\n\s*(?:Tribunale di [^:\n]+\n|Corte di Appello))', t12, re.S)
        if not m: raise SystemExit('Tribunale di ' + nome + ' non trovato nella tabella del 2012')
        corpo = re.sub(r'Sezione di [^:]+:', ',', m.group(1))
        nomi = [x.strip().strip('.') for x in re.split(r'[,\n]', corpo) if x.strip().strip('.')]
        uff = 'Tribunale di ' + nome
        mp, pp = risolvi([(uff, nomi)])
        pt += pp; corte_di[uff] = "Corte d'appello di L'Aquila"
        for c in mp: legge[c] = set(mt.get(c, ())); mt[c] = {uff}; prorogati[c] = uff
    # --- Giudici di pace
    tG = tabelle('urn:nir:stato:legge:1991-11-21;374', 'Tabella A')
    g_gruppi = []; circ = None
    for tipo, v in righe_tabella(tG):
        if tipo == 'GIUDICE DI PACE': g_gruppi.append((nome_ufficio(v), []))
        elif tipo == 'COMUNI' and g_gruppi: g_gruppi[-1][1].extend(v)
    mg, pg = risolvi(g_gruppi)
    # --- Risultato per comune attuale (anche tramite comuni soppressi confluiti)
    uffici = sorted(set(corte_di.values()) | set(corte_di) | {g for g, _ in g_gruppi})
    idx = {u: i for i, u in enumerate(uffici)}
    out = {}; senza = []
    for c, v in attuali.items():
        orig = [c] + [s for s in soppr if attuale(s) == c]
        if not any(o in mt or o in mg for o in orig) and c in scorporo: orig += [o for o in scorporo[c] if o != c]
        T = defaultdict(list); G = defaultdict(list)
        for o in orig:
            for t in mt.get(o, ()): T[t].append(o)
            for g in mg.get(o, ()): G[g].append(o)
        if not T and not G: senza.append(f"{v['nome']} ({v['prov']})"); continue
        rec = {'t': [idx[t] for t in T], 'g': [idx[g] for g in G]}
        nt = {('t%d' % idx[t] if t in T else 'g%d' % idx[t]): nota for (cc, t), nota in note_uff.items() if cc in orig and (t in T or t in G)}
        if nt: rec['n'] = nt
        if c in scorporo and any(o in scorporo[c] for o in orig): rec['s'] = 1
        if any(o in prorogati for o in orig):
            rec['p'] = 1
            rec['l'] = sorted({idx[t] for o in orig for t in legge.get(o, ())})
        if len(T) > 1 or len(G) > 1:
            rec['o'] = {('t%d' % idx[t]): [ (attuali.get(o) or soppr.get(o))['nome'] for o in os_ ] for t, os_ in T.items()}
            rec['o'].update({('g%d' % idx[g]): [ (attuali.get(o) or soppr.get(o))['nome'] for o in os_ ] for g, os_ in G.items()})
        out[c] = rec
    # comuni soppressi: uffici propri (se elencati nelle tabelle) o del comune in cui sono confluiti
    for c, v in soppr.items():
        T = mt.get(c) or set(); G = mg.get(c) or set(); dest = attuale(c)
        if (T or G):
            rec = {'t': [idx[t] for t in T], 'g': [idx[g] for g in G], 'v': dest or ''}
            if c in prorogati: rec['p'] = 1; rec['l'] = sorted(idx[t] for t in legge.get(c, ()))
            out[c] = rec
        elif dest and dest in out:
            out[c] = dict(out[dest], v=dest)
    dati = {'aggiornato': oggi, 'fonti': [
        'Normattiva: R.D. 30 gennaio 1941 n. 12 (Ordinamento giudiziario), Tabella A, testo vigente al ' + oggi,
        'Normattiva: L. 21 novembre 1991 n. 374, Tabella A, testo vigente al ' + oggi,
        'ISTAT: elenco dei comuni e comuni soppressi (SITUAS), licenza CC-BY 4.0'],
        'uffici': uffici, 'corte': {str(idx[t]): idx[c] for t, c in corte_di.items()}, 'comuni': out,
        'nota_proroga': NOTA_PROROGA, 'problemi': pt + pg, 'senza': senza}
    s = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'competenza-territoriale.json'), 'w', encoding='utf-8').write(s)
    open(os.path.join(OUT, 'competenza-territoriale.js'), 'w', encoding='utf-8').write('window.COMPETENZA_TERRITORIALE = ' + s + ';\n')
    print(f'Tribunali {len(corte_di)}, giudici di pace {len(g_gruppi)}, comuni attuali con dati {len(out)}/{len(attuali)}')
    print(f'Problemi: {len(pt)} tribunali, {len(pg)} giudici di pace; comuni senza dati: {len(senza)}')
    for p in (pt + pg)[:60]: print('  ', p)
    print('Senza dati:', senza[:40])

if __name__ == '__main__':
    main()
