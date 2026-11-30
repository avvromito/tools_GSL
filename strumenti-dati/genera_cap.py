"""Genera web/strumenti/cap-comuni.json (e .js): CAP di ogni comune.

Fonte principale: un file CSV (separatore «;») con le colonne codice_belfiore e cap, indicato con
--file; per i comuni che il file non contiene restano i dati già presenti (o, senza file, Wikidata, licenza CC0).

Per ogni comune (codice catastale) registra i CAP indicati su Wikidata e se il comune ha CAP
differenziati per zona (città con CAP del tipo xx1yy, es. Roma 00118–00199, Milano 20121–20162):
in quel caso serve l'indirizzo per trovare il CAP.
Uso: python3 genera_cap.py --file comuni_cap.csv   oppure   python3 genera_cap.py  (Wikidata, serve query.wikidata.org)
"""
import csv, io, json, os, re, subprocess, datetime, time, sys
QUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(QUI, '..', 'web', 'strumenti')
Q = 'SELECT ?cat ?cap WHERE { ?c wdt:P806 ?cat . OPTIONAL { ?c wdt:P281 ?cap } }'

def scarica():
    for _ in range(4):
        r = subprocess.run(['curl', '-s', '--max-time', '240', '-A', 'strumenti-forensi/1.0', '-H', 'Accept: text/csv',
                            '--data-urlencode', 'query=' + Q, 'https://query.wikidata.org/sparql'], capture_output=True, text=True).stdout
        if r.startswith('cat,cap'): return r
        time.sleep(20)
    raise SystemExit('Wikidata non risponde')

VECCHIO = re.compile(r'\((?:gi[àa]|ex|precedentemente)[^)]*\)', re.I)
def codici(v):
    v = VECCHIO.sub('', v)
    out = []
    for a, b in re.findall(r'(\d{5})\s*(?:[–\-]\s*(\d{5}))?', v):
        out.append(a);
        if b: out.append(b)
    return out

def urbano(c): return c[2] in '19' and int(c[3:]) >= 18

def zona(cs):
    # città con CAP differenziati per zona: almeno due CAP urbani distinti (anche come intervallo)
    return len({c for c in cs if urbano(c)}) >= 2

def main():
    cc = json.load(open(os.path.join(OUT, 'codici-catastali.json'), encoding='utf-8'))
    attuali = {c[0] for c in cc['comuni'] if not c[3]}
    val = {}
    if '--file' in sys.argv:
        f = sys.argv[sys.argv.index('--file') + 1]
        for r in csv.DictReader(open(f, encoding='utf-8-sig'), delimiter=';'):
            cat, cap = r['codice_belfiore'].strip(), r['cap'].strip()
            if cat in attuali and re.fullmatch(r'\d{5}', cap): val.setdefault(cat, []).append(cap)
        fonte = 'Base dati dei comuni italiani'
    else:
        for r in csv.DictReader(io.StringIO(scarica())):
            if r['cat'] in attuali and r['cap']: val.setdefault(r['cat'], []).append(r['cap'].strip())
        fonte = 'Wikidata (proprietà P281 «codice postale»), licenza CC0'
    out = {}
    for cat, vs in val.items():
        tutti = [c for v in vs for c in codici(v)]
        if not tutti: continue
        rec = {}
        if zona(tutti):
            rec['z'] = 1
            rec['c'] = sorted({v for v in vs if any(urbano(c) for c in codici(v))})
        else:
            pulite = sorted({VECCHIO.sub('', v).strip().strip(';').strip() for v in vs}, key=lambda x: codici(x)[0] if codici(x) else x)
            rec['c'] = [p for p in pulite if codici(p)]
        out[cat] = rec
    # comuni assenti dalla fonte: restano i dati già presenti
    try: prec = json.load(open(os.path.join(OUT, 'cap-comuni.json'), encoding='utf-8'))['comuni']
    except Exception: prec = {}
    mancanti = [c for c in attuali if c not in out and c in prec]
    for c in mancanti: out[c] = prec[c]
    dati = {'aggiornato': datetime.date.today().isoformat(), 'fonte': fonte, 'comuni': out}
    s = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'cap-comuni.json'), 'w', encoding='utf-8').write(s)
    open(os.path.join(OUT, 'cap-comuni.js'), 'w', encoding='utf-8').write('window.CAP_COMUNI = ' + s + ';\n')
    z = [k for k, v in out.items() if v.get('z')]
    print(f'Comuni ripresi dai dati precedenti: {len(mancanti)}')
    print(f'Comuni con CAP: {len(out)}/{len(attuali)}; con CAP per zona: {len(z)}; con più CAP (frazioni): {sum(1 for v in out.values() if not v.get("z") and len(v["c"]) > 1)}')

if __name__ == '__main__':
    main()
