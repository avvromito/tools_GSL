"""Genera web/strumenti/codici-indice.json (e .js): l'elenco ordinato degli articoli di ogni codice.

Normattiva non offre l'indice tramite il servizio open data: lo si ricava dall'elenco degli articoli che il sito
mostra a lato dell'atto (www.normattiva.it/uri-res/N2Ls?<urn>), nella sequenza del codice, comprese le
numerazioni particolari (bis, ter…, 473-bis.1, 473-bis.2…). Gli identificativi sono nella forma usata dal
servizio open data dopo «~art» (es. 2043, 2645bis, 473bis.1).
Uso: python3 genera_indici_codici.py   (serve www.normattiva.it)
"""
import datetime, html, json, os, re, subprocess
from collections import Counter

QUI = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(QUI, '..', 'web', 'strumenti')
CK = os.path.join(QUI, '.cookie-normattiva.txt')
CODICI = {   # stessa lista di IndiceCodici.TESTI nel servizio Java
    'cc': 'regio.decreto:1942-03-16;262:2',
    'ccprel': 'regio.decreto:1942-03-16;262:1',
    'ccatt': 'regio.decreto:1942-03-30;318:1',
    'cpc': 'regio.decreto:1940-10-28;1443:1',
    'cpcatt': 'regio.decreto:1941-12-18;1368:1',
    'cp': 'regio.decreto:1930-10-19;1398:1',
    'cpcoord': 'regio.decreto:1931-05-28;601',
    'cpp': 'decreto.del.presidente.della.repubblica:1988-09-22;447',
    'cppatt': 'decreto.legislativo:1989-07-28;271:1',
    'appalti': 'decreto.legislativo:2023-03-31;36',
    'strada': 'decreto.legislativo:1992-04-30;285',
    'cdsreg': 'decreto.del.presidente.della.repubblica:1992-12-16;495',
    'consumo': 'decreto.legislativo:2005-09-06;206',
    'cost': 'costituzione:1947-12-27',
    'cpa': 'decreto.legislativo:2010-07-02;104:2',
    'cpaatt': 'decreto.legislativo:2010-07-02;104:3',
    'cpatrans': 'decreto.legislativo:2010-07-02;104:4',
    'crisi': 'decreto.legislativo:2019-01-12;14',
    'nav': 'regio.decreto:1942-03-30;327:1',
    'navreg': 'decreto.del.presidente.della.repubblica:1952-02-15;328:1',
    'privacy': 'decreto.legislativo:2003-06-30;196',
    'assic': 'decreto.legislativo:2005-09-07;209',
}

def curl(url):
    r = subprocess.run(['curl', '-sL', '--max-time', '300', '-A', 'strumenti-forensi', '-b', CK, '-c', CK, url], capture_output=True)
    if r.returncode: raise SystemExit('Download non riuscito: ' + url)
    return r.stdout.decode('utf-8', 'replace')

def id_articolo(etichetta):
    """«art. 473 bis.1» -> «473bis.1»; «art. 2645-bis» -> «2645bis»; None per «orig.», «agg.N» e simili."""
    m = re.match(r'^(?:art\.\s*)?(\d+)\s*[- ]?\s*([a-z]*)\s*(?:\.\s*(\d+))?\s*$', etichetta.strip().lower())
    if not m: return None
    return m.group(1) + m.group(2) + ('.' + m.group(3) if m.group(3) else '')

def main():
    indice = {}
    for k, urn in CODICI.items():
        s = curl('https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:' + urn)
        voci = [(html.unescape(u), html.unescape(a)) for u, a in re.findall(r"showArticle\('([^']+)', this\);\" class=\"numero_articolo\">([^<]+)<", s)]
        tipo_di = lambda u: (re.search(r'art\.flagTipoArticolo=(-?\d+)', u) or [None, ''])[1]
        # il corpo del codice è la parte con più articoli: si escludono il decreto di approvazione, le
        # disposizioni preliminari (codice civile) e gli allegati, che hanno una numerazione propria
        conta = Counter(tipo_di(u) for u, e in voci if id_articolo(e) and not re.search(r'art\.idGruppo=0&', u))
        parte = re.search(r':(\d+)$', urn)                        # «:N» = allegato N dell'atto
        tipo = parte.group(1) if parte else (conta.most_common(1)[0][0] if conta else None)
        ids = []
        for u, e in voci:
            i = id_articolo(e)
            if i and tipo_di(u) == tipo and not re.search(r'art\.idGruppo=0&', u) and i not in ids: ids.append(i)
        if len(ids) < 2: raise SystemExit(f'Indice di {k} troppo corto ({len(ids)} articoli): pagina di Normattiva cambiata?')
        indice[k] = ids
        print(f'{k}: {len(ids)} articoli, da {ids[0]} a {ids[-1]}')
    dati = {'aggiornato': datetime.date.today().isoformat(), 'fonte': 'Normattiva, elenco degli articoli di ciascun atto', 'codici': indice}
    s = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'codici-indice.json'), 'w', encoding='utf-8').write(s)
    open(os.path.join(OUT, 'codici-indice.js'), 'w', encoding='utf-8').write('window.CODICI_INDICE = ' + s + ';\n')

if __name__ == '__main__':
    main()
