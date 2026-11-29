"""Genera web/strumenti/competenza-territoriale.json (e .js) dai testi di legge e dai dati ISTAT.

Fonti (tutte pubbliche e riutilizzabili):
- Normattiva: R.D. 30 gennaio 1941 n. 12, Tabella A (tribunali e comuni), testo vigente;
- D.M. 10 novembre 2014, allegato 4 (Tabella A della L. 374/1991), e decreti successivi elencati in gdp/modifiche.json;
- Normattiva: L. 21 novembre 1991 n. 374, Tabella A, solo per confronto;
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
        luogo = luogo[:1] + re.sub(r"(?<=\s)(A(?=\s)|D'|De'(?=\s))", lambda q: q.group(1).lower(), luogo[1:])
        return f"{m.group(1)} {m.group(2).lower()} {luogo}"
    return s

GDP = os.path.join(QUI, 'gdp')

def accenti(s):
    """CITTA' -> Città: nei testi ufficiali in maiuscolo l'accento finale è reso con l'apostrofo."""
    return re.sub(r"(?<=[A-Za-z]{2})([aeiouAEIOU])['’](?=\s|,|$)", lambda m: {'a': 'à', 'e': 'è', 'i': 'ì', 'o': 'ò', 'u': 'ù'}[m.group(1).lower()], s)

def leggi_tabella_gdp(nome):
    """Legge un elenco «GIUDICE DI PACE DI X» seguito dai comuni (anche su più righe). Restituisce {luogo: [comuni]}."""
    uffici = {}; cur = None; testo = []
    def chiudi():
        if cur is not None:
            uffici[cur] = [x.strip().strip('.').strip() for x in ''.join(testo).split(',') if x.strip().strip('.').strip()]
    for l in open(os.path.join(GDP, nome), encoding='utf-8'):
        l = l.strip()
        if not l or l.startswith('#') or re.match(r'^(CORTE DI APPELLO|CIRCONDARIO|SEZION\w* DISTACCATA) ', l): continue
        m = re.match(r'^GIUDICE DI PACE DI (.+)$', l)
        if m:
            chiudi(); cur = nome_ufficio('GIUDICE DI PACE DI ' + accenti(m.group(1))).replace('Giudice di pace di ', ''); testo = []; continue
        testo.append(l if l.endswith('-') else l + ' ')
    chiudi()
    return uffici

def chiave_gdp(c):
    return norm(re.sub(r'\s*\(.*\)$', '', c)) + re.sub(r'^[^(]*', '', c)

def giudici_di_pace():
    """Circoscrizioni dei giudici di pace: base del D.M. 10/11/2014 (allegato 4) con le modifiche successive applicate in ordine di data."""
    U = leggi_tabella_gdp('dm2014-allegato4.txt')
    M = json.load(open(os.path.join(GDP, 'modifiche.json'), encoding='utf-8'))['modifiche']
    chiave = chiave_gdp
    def trova(nome):
        k = [u for u in U if norm(u) == norm(nome)]
        if len(k) != 1: raise SystemExit(f'Giudice di pace «{nome}» non trovato ({k})')
        return k[0]
    storia = defaultdict(list)       # comune (chiave) -> [(da, a, atto)]
    confluito = {}                    # ufficio cessato -> ufficio che ne ha preso le competenze
    precedente = {}                   # ufficio ripristinato -> {comune: ufficio precedente}
    atti = []
    for x in sorted(M, key=lambda x: x['data']):
        t = x['tipo']; atti.append(x['atto'])
        if t == 'nota': continue
        if t == 'cessa':
            u, a = trova(x['ufficio']), trova(x['a'])
            for c in U[u]: storia[chiave(c)].append((u, a, x['atto']))
            U[a] = U[a] + [c for c in U[u] if chiave(c) not in {chiave(y) for y in U[a]}]
            if x.get('comuni') and {norm(c) for c in x['comuni']} != {norm(c) for c in U[a]}:
                raise SystemExit(f"{x['atto']}: comuni di {a} diversi da quelli del decreto")
            del U[u]; confluito[u] = a
        elif t == 'ripristino':
            R = leggi_tabella_gdp(x['file']) if 'file' in x else x['uffici']
            for r, comuni in R.items():
                precedente[r] = {}
                for c in comuni:
                    da = [u for u in U if any(chiave(y) == chiave(c) for y in U[u])]
                    if len(da) != 1: raise SystemExit(f'Ripristino {r}: comune «{c}» in {da}')
                    if da[0] == r: precedente[r][c] = r; continue   # ufficio già presente nella base con lo stesso comune
                    U[da[0]] = [y for y in U[da[0]] if chiave(y) != chiave(c)]; precedente[r][c] = da[0]
                    storia[chiave(c)].append((da[0], r, x['atto']))
                    if not U[da[0]]: raise SystemExit(f'Ripristino {r}: ufficio {da[0]} senza comuni')
                if r in U and len(U[r]) != len(comuni): print('  ripristino: ufficio già presente', r, U[r], comuni)
                U[r] = comuni
        elif t == 'escluso':
            r = trova(x['ufficio'])
            for c in U[r]:
                d = precedente[r][c]
                if d == r: raise SystemExit(f'Esclusione {r}: ufficio già presente nella base')
                while d not in U: d = confluito[d]
                U[d] = U[d] + [c]; storia[chiave(c)].append((r, d, x['atto']))
            del U[r]; confluito[r] = None
        elif t == 'sposta':
            da, a = trova(x['da']), trova(x['a'])
            for c in x['comuni']:
                y = [y for y in U[da] if norm(y) == norm(c)]
                if len(y) != 1: raise SystemExit(f"{x['atto']}: «{c}» non trovato in {da}")
                U[da].remove(y[0]); U[a].append(y[0]); storia[chiave(y[0])].append((da, a, x['atto']))
        elif t == 'rinomina':
            u = trova(x['ufficio']); U = {(x['nuovo'] if k == u else k): v for k, v in U.items()}
            for k, v in storia.items(): storia[k] = [(x['nuovo'] if d == u else d, x['nuovo'] if a == u else a, at) for d, a, at in v]
        else: raise SystemExit('Tipo di modifica sconosciuto: ' + t)
    gruppi = [('Giudice di pace di ' + u, list(c)) for u, c in sorted(U.items())]
    # per ogni comune, l'ultima modifica che lo riguarda
    ultima = {k: v[-1] for k, v in storia.items()}
    return gruppi, ultima, atti

UFF = os.path.join(QUI, 'uffici')

def citta(nome_ufficio):
    """«Corte d'appello di Lecce, sezione distaccata di Taranto» -> Taranto; «Tribunale di Bolzano/Bozen» -> Bolzano/Bozen."""
    m = re.search(r'sezione distaccata di (.+)$', nome_ufficio)
    return m.group(1) if m else re.sub(r"^(Corte d'appello|Tribunale|Giudice di pace) di ", '', nome_ufficio)

def dividi_nomi(testo, noti):
    """Divide «MESSINA BARCELLONA POZZO DI GOTTO PATTI» nei nomi noti (confronto senza accenti né spazi)."""
    w = testo.split(); out = []; i = 0
    while i < len(w):
        for j in range(len(w), i, -1):
            k = norm(' '.join(w[i:j]))
            if k in noti: out.append(noti[k]); i = j; break
        else: raise SystemExit(f'Nome non riconosciuto in «{testo}»: {w[i]}')
    return out

def altri_uffici(attuali, soppr, out, uffici, idx, corte_di, legge, attuale):
    """Uffici ricavati dal tribunale, dal distretto, dalla provincia o dalla regione di ogni comune."""
    A = json.load(open(os.path.join(UFF, 'altri.json'), encoding='utf-8'))
    AS = json.load(open(os.path.join(UFF, 'assise.json'), encoding='utf-8'))
    trib = {norm(citta(u)): idx[u] for u in corte_di}           # città -> indice del tribunale
    for u in corte_di:                                            # «Napoli Nord in Aversa» anche come «Napoli Nord»
        m = re.match(r'^(.+) in [A-Z].*$', citta(u))
        if m: trib.setdefault(norm(m.group(1)), idx[u])
    problemi = []
    # --- uffici e tribunale di sorveglianza: Tabella A della L. 354/1975 (testo vigente su Normattiva)
    t = tabelle('urn:nir:stato:legge:1975-07-26;354', 'Tabelle')
    t = t[t.index('Tabella A'):]; t = t[:t.index('TABELLA B')]
    sorv, tsorv = {}, {}
    gruppi = [[]]
    for l in t.split('\n'):
        l = l.strip()
        if re.match(r'^\+[-=+]+\+?$', l): gruppi.append([]); continue
        if l.startswith('|') and l.count('|') >= 2 and 'Distretto' not in l and 'Sorveglianza' not in l: gruppi[-1].append(l)
    for g in gruppi:
        if not g: continue
        celle = [(x + '||').split('|') for x in g]
        nome_d = ' '.join(' '.join(c[1].strip() for c in celle).split())
        sotto = [[]]
        for c in celle:
            if c[2].strip().startswith('-'): sotto.append([]); continue
            if not nome_d: break
            sotto[-1].append(c)
        for sb in sotto:
            if not sb: continue
            sede = ' '.join(' '.join(c[2].strip() for c in sb).split()); tt = ' '.join(' '.join(c[3].strip() for c in sb).split())
            nomi = dividi_nomi(tt, {k: v for k, v in trib.items()}) if tt else []
            st = trib.get(norm(sede))
            if st is not None and st not in nomi: nomi.append(st)
            nd = next((citta(c) for c in set(corte_di.values()) if norm(citta(c)) == norm(nome_d)), titolo(nome_d))
            ns = citta(uffici[st]) if st is not None else titolo(sede)
            for i in nomi: sorv[i] = 'Ufficio di sorveglianza di ' + ns; tsorv[i] = 'Tribunale di sorveglianza di ' + nd
    for u_, i in idx.items():
        if u_ in corte_di and i not in sorv and not any(u_ == f'Tribunale di {p}' for p in ('Avezzano', 'Lanciano', 'Sulmona', 'Vasto')):
            problemi.append(f'Sorveglianza: {u_} non indicato nella tabella')
    # --- corti d'assise: Tabella N del D.P.R. 757/1951 (trascritta in uffici/assise.json)
    assise = {}
    for sede, tt in AS['corti'].items():
        for n in tt:
            if norm(n) not in trib: raise SystemExit(f'Assise: tribunale «{n}» non trovato')
            assise[trib[norm(n)]] = "Corte d'assise di " + (citta(uffici[trib[norm(sede)]]) if norm(sede) in trib else sede)
    for u_, i in idx.items():
        if u_ in corte_di and i not in assise and not any(u_ == f'Tribunale di {p}' for p in ('Avezzano', 'Lanciano', 'Sulmona', 'Vasto')):
            problemi.append(f'Corte d\'assise: {u_} non indicato nella tabella N')
    # --- province storiche (103 province, 1995-2005): sedi delle corti di giustizia tributaria (tabella A del D.Lgs. 175/2024)
    tt = tabelle('urn:nir:stato:decreto.legislativo:2024-11-14;175', 'Tabelle')
    tt = tt[tt.index('Tabella A'):]; tt = tt[:tt.index('Tabella B')]
    cgt = []
    for l in tt.split('\n'):
        l = l.strip()
        if l.startswith('Totali'): break
        m = re.match(r"^(.+?) \(?\d.*?\)? ?\d+ (.+?) \d+ \d+$", l) or re.match(r"^(.+?) (\d+) (.+?) (\d+) (\d+)$", l)
        m2 = re.match(r"^([A-Z][^\d]+?) (\d+)$", l)
        if re.match(r"^(.+?) (\d+) (.+?) (\d+) (\d+)$", l):
            cgt.append(re.match(r"^(.+?) (\d+) (.+?) (\d+) (\d+)$", l).group(3).strip())
        elif re.match(r"^(Trento|Bolzano) \(2", l):
            cgt.append(re.match(r"^(Trento|Bolzano)", l).group(1))
        elif m2 and not l.startswith(('CORTI', 'Organi', 'Articolo')): cgt.append(m2.group(1).strip())
    cgt = list(dict.fromkeys(cgt))
    ALIAS = {"reggionellemilia": "reggioemilia", "reggiodicalabria": "reggiocalabria"}
    capo = defaultdict(list)
    for c, v in attuali.items():
        if v['capo']: capo[v['hp']].append(v['nome'])
    hp_reg = {}
    for c, v in attuali.items(): hp_reg.setdefault(v['hp'], Counter())[v['reg']] += 1
    hprov = {}
    for hp, nomi in capo.items():
        cand = [ALIAS.get(norm(n), norm(n)) for n in nomi]
        trovati = [g for g in cgt if any(norm(g) == k or norm(g).startswith(k) or k.startswith(norm(g)) for k in cand)]
        hprov[hp] = {'n': nomi}
        if len(trovati) == 1: hprov[hp]['cgt'] = trovati[0]
    for hp, v in hprov.items():
        if 'cgt' not in v and hp_reg.get(hp):
            # provincia storica senza capoluogo proprio nell'elenco (non dovrebbe accadere)
            problemi.append(f"Giustizia tributaria: provincia storica {hp} ({', '.join(v['n'])}) senza corte di primo grado")
    usate = {v.get('cgt') for v in hprov.values()}
    for g in cgt:
        if g not in usate: problemi.append(f'Giustizia tributaria: corte di {g} non collegata a una provincia')
    # --- TAR: sezioni staccate per provincia (nome della provincia storica)
    tar_sez = {norm(p): sede for sede, pp in A['tar']['sezioni'].items() for p in pp}
    for hp, v in hprov.items():
        k = [ALIAS.get(norm(n), norm(n)) for n in v['n']]
        s = [tar_sez[x] for x in k if x in tar_sez]
        if s: v['tar'] = s[0]
        if any(x.startswith('bolzano') for x in k): v['tar'] = 'Bolzano'
        v['r'] = hp_reg[hp].most_common(1)[0][0]
        v['n'] = v['n'][0]
    # provincia storica predefinita per sigla attuale, con eccezioni per comune
    per_sigla = defaultdict(Counter)
    for c, v in attuali.items(): per_sigla[v['prov']][v['hp']] += 1
    hp_def = {s: cc.most_common(1)[0][0] for s, cc in per_sigla.items()}
    reg_sigla = {}
    for c, v in attuali.items(): reg_sigla[v['prov']] = v['reg']
    for c, v in attuali.items():
        if c in out:
            if v['hp'] != hp_def[v['prov']]: out[c]['h'] = v['hp']
            if v['reg'] != hprov[v['hp']]['r']: out[c]['rg'] = v['reg']
    for c, v in soppr.items():
        d = attuale(c)
        if c in out and d in attuali:
            out[c]['h'] = attuali[d]['hp']; out[c]['ps'] = attuali[d]['prov']
    # --- distretti: tribunale per i minorenni, corte d'assise d'appello, sezioni per le imprese
    distretti = sorted(set(corte_di.values()))
    dist = {}
    for c in distretti:
        cc = citta(c).split('/')[0]
        e = [s for s, dd in A['imprese']['estere'].items() if any(norm(x) == norm(cc) for x in dd)]
        a = [s for s, dd in A['imprese']['antitrust'].items() if any(norm(x) == norm(cc) for x in dd)]
        if len(e) != 1 or len(a) != 1: problemi.append(f'Imprese: distretto {c} senza sezione per società estere o antitrust')
        dist[str(idx[c])] = {'c': citta(c), 'imp': cc if cc in A['imprese']['distretti_propri'] else '', 'e': e[0] if e else '', 'a': a[0] if a else ''}
    usi = {r: sede for sede, rr in A['usi_civici']['sedi'].items() for r in rr}
    # regione della sede di ogni tribunale (per le sezioni specializzate in materia di impresa)
    per_nome = defaultdict(list)
    for c, v in attuali.items(): per_nome[norm(v['nome'])].append(v['reg'])
    treg = {}
    for u_ in corte_di:
        k = norm(re.sub(r' in [A-Z].*$', '', citta(u_)))
        k = {'reggioemilia': 'reggionellemilia', 'reggiocalabria': 'reggiodicalabria'}.get(k, k)
        r = per_nome.get(k) or per_nome.get(norm(citta(u_).split(' in ')[-1]))
        if k == 'napolinord': r = ['Campania']
        if r and len(set(r)) == 1: treg[str(idx[u_])] = r[0]
        else: problemi.append(f'Regione del {u_} non determinata')
    return {'sorv': {str(k): v for k, v in sorv.items()}, 'tsorv': {str(k): v for k, v in tsorv.items()}, 'assise': {str(k): v for k, v in assise.items()},
            'hprov': {str(k): v for k, v in hprov.items()}, 'hp': hp_def, 'reg': reg_sigla, 'dist': dist,
            'capoluoghi': A['capoluoghi'], 'usi': usi, 'treg': treg,
            'fonti': {'sorv': 'L. 26/07/1975 n. 354, art. 68, art. 70 e Tabella A (testo vigente su Normattiva)', 'assise': AS['fonte'],
                      'cgt': 'D.Lgs. 14/11/2024 n. 175 (Testo unico della giustizia tributaria), art. 1 e tabella A; province come nel 2008',
                      'tar': A['tar']['fonte'], 'imprese': A['imprese']['fonte'], 'usi': A['usi_civici']['fonte'],
                      'minori': 'R.D.L. 20/07/1934 n. 1404 (tribunale per i minorenni in ogni sede di corte d\'appello o sezione distaccata); D.Lgs. 149/2022: dal 18/10/2027 tribunale per le persone, per i minorenni e per le famiglie'}}, problemi

def main():
    oggi = datetime.date.today().isoformat()
    # --- ISTAT: comuni attuali
    raw = curl('https://www.istat.it/storage/codici-unita-amministrative/Elenco-comuni-italiani.csv', True).decode('latin1')
    rr = list(csv.reader(io.StringIO(raw), delimiter=';'))[1:]
    attuali = {}
    for x in rr:
        if len(x) > 19 and re.match(r'^[A-Z]\d{3}$', x[19].strip()):
            attuali[x[19].strip()] = {'nome': (x[6] or x[5]).strip(), 'prov': x[14].strip(), 'alt': x[5].strip(), 'reg': x[10].strip(),
                                      'hp': int(x[18].strip() or x[15].strip()) // 1000, 'capo': x[13].strip() == '1'}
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
    NOTA_GDP = ('Circoscrizioni dei giudici di pace ricostruite dal D.M. 10/11/2014 e dai decreti successivi (ultimo considerato: '
                'D.M. 16/07/2024). Eventuali decreti più recenti vanno inseriti nella tabella «Competenza territoriale: integrazioni».')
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
    # --- Giudici di pace: D.M. 10/11/2014 (allegato 4) e modifiche successive in ordine di data
    g_gruppi, storia_g, atti_g = giudici_di_pace()
    # controllo: confronto con la Tabella A su Normattiva (che non recepisce i decreti ministeriali)
    tG = tabelle('urn:nir:stato:legge:1991-11-21;374', 'Tabella A')
    n_gruppi = []
    for tipo, v in righe_tabella(tG):
        if tipo == 'GIUDICE DI PACE': n_gruppi.append((nome_ufficio(v), []))
        elif tipo == 'COMUNI' and n_gruppi: n_gruppi[-1][1].extend(v)
    da_storia = [(u, n, storia_g[k]) for u, nomi in g_gruppi for n in nomi for k in [chiave_gdp(n)] if k in storia_g]
    mg, pg = risolvi(g_gruppi)
    # zone dei comuni divisi tra più giudici di pace: quartieri compresi
    ZONE = {'municipalità VI': 'municipalità VI: Barra, Ponticelli, San Giovanni a Teduccio',
            'esclusa municipalità VI': 'tutto il resto del comune, esclusa la municipalità VI',
            'Municipio X': 'Municipio X: Ostia, Acilia, Infernetto, Casal Palocco e il resto del litorale',
            'escluso Municipio X': 'tutto il resto del comune, escluso il Municipio X'}
    for k, v in list(note_uff.items()):
        if v in ZONE: note_uff[k] = ZONE[v]
    mod_g = {}   # codice catastale -> testo della modifica che ha attribuito il comune all'ufficio attuale
    for u, n, (da, a, atto) in da_storia:
        for c in indice.get(norm(re.sub(r'\s*\(.*\)$', '', n)), []):
            if u in mg.get(c, ()): mod_g[(c, u)] = f'già Giudice di pace di {da}; {atto}'
    note_n = dict(note_uff); mn, _ = risolvi(n_gruppi); note_uff.clear(); note_uff.update(note_n)
    diff_n = sorted(f"{(attuali.get(c) or soppr.get(c))['nome']}: {', '.join(sorted(mg.get(c, ())))} / Normattiva {', '.join(sorted(mn.get(c, ())))}" for c in set(mg) | set(mn) if c in attuali and set(mg.get(c, ())) != set(mn.get(c, ())))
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
        mm = {'g%d' % idx[g]: t for (cc, g), t in mod_g.items() if cc in orig and g in G}
        if mm: rec['m'] = mm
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
    altri, pa = altri_uffici(attuali, soppr, out, uffici, idx, corte_di, legge, attuale)
    dati = {'aggiornato': oggi, 'altri': altri, 'fonti': [
        'Normattiva: R.D. 30 gennaio 1941 n. 12 (Ordinamento giudiziario), Tabella A, testo vigente al ' + oggi,
        'D.M. 10 novembre 2014 (G.U. n. 279/2014), allegato 4: Tabella A della L. 374/1991 (giudici di pace e comuni)',
        'Decreti ministeriali e leggi successivi sui giudici di pace, applicati in ordine di data: ' + '; '.join(dict.fromkeys(atti_g)),
        'ISTAT: elenco dei comuni e comuni soppressi (SITUAS), licenza CC-BY 4.0'],
        'uffici': uffici, 'corte': {str(idx[t]): idx[c] for t, c in corte_di.items()}, 'comuni': out,
        'nota_proroga': NOTA_PROROGA, 'nota_gdp': NOTA_GDP, 'gdp_aggiornato': max(x['data'] for x in json.load(open(os.path.join(GDP, 'modifiche.json'), encoding='utf-8'))['modifiche']), 'problemi': pt + pg + pa, 'senza': senza}
    s = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'competenza-territoriale.json'), 'w', encoding='utf-8').write(s)
    open(os.path.join(OUT, 'competenza-territoriale.js'), 'w', encoding='utf-8').write('window.COMPETENZA_TERRITORIALE = ' + s + ';\n')
    print(f'Tribunali {len(corte_di)}, giudici di pace {len(g_gruppi)}, comuni attuali con dati {len(out)}/{len(attuali)}')
    print(f'Problemi: {len(pt)} tribunali, {len(pg)} giudici di pace; comuni senza dati: {len(senza)}')
    for p in (pt + pg + pa)[:80]: print('  ', p)
    print(f'Differenze rispetto alla Tabella A su Normattiva (attese: decreti ministeriali non recepiti): {len(diff_n)}')
    for d in diff_n: print('  ', d)
    print('Senza dati:', senza[:40])

if __name__ == '__main__':
    main()
