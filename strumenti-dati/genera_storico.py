"""Genera web/strumenti/comuni-storici.json (e .js): denominazioni e province dei comuni nel tempo, per il codice fiscale.

Legge un file CSV (separatore «;») con le colonne sigla_provincia, denominazione_ita, codice_belfiore,
data_inizio_validita e data_fine_validita (date gg/mm/aaaa, vuota se ancora valida).
Registra solo i codici con più denominazioni o province, quelli non più validi e quelli assenti
da codici-catastali.json.
Uso: python3 genera_storico.py --file comuni_storici.csv
"""
import csv, json, os, re, sys, datetime
from collections import defaultdict
QUI = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(QUI, '..', 'web', 'strumenti')
MINUSCOLE = {'di', 'del', 'della', 'dei', 'delle', 'degli', 'dello', 'de', 'in', 'sul', 'sulla', 'sui', 'al', 'alla', 'ai', 'e', 'ed', 'a', 'da', 'dal', 'con', 'sotto', 'sopra', 'presso', 'nel', 'nella', 'la', 'le', 'lo', 'il', 'sull', 'dell', 'nell', 'd', 'all'}

def titolo(s):
    s = s.strip().lower()
    out = []
    for i, w in enumerate(re.split(r'(\s+|-|/)', s)):
        if not w or re.fullmatch(r'\s+|-|/', w): out.append(w); continue
        parti = re.split(r"(['’])", w)                      # d'Adda, sull'Oglio, Sant'Angelo
        nuovo = ''
        for j, p in enumerate(parti):
            if p in ("'", '’'): nuovo += p; continue
            if not p: continue
            piccola = p in MINUSCOLE and (i > 0 or j > 0) and not (j == 0 and i == 0)
            nuovo += p if piccola else p[:1].upper() + p[1:]
        out.append(nuovo)
    r = ''.join(out)
    return r[:1].upper() + r[1:]

def iso(d):
    d = d.strip()
    if not d: return ''
    g, m, a = d.split('/'); return f'{a}-{m}-{g}'

def main():
    f = sys.argv[sys.argv.index('--file') + 1]
    cc = json.load(open(os.path.join(OUT, 'codici-catastali.json'), encoding='utf-8'))
    noti = {c[0] for c in cc['comuni']} | {e[0] for e in cc['esteri']}
    per = defaultdict(list)
    for r in csv.DictReader(open(f, encoding='utf-8-sig'), delimiter=';'):
        cod = r['codice_belfiore'].strip().upper()
        if not re.fullmatch(r'[A-Z]\d{3}', cod): continue
        per[cod].append([titolo(r['denominazione_ita']), r['sigla_provincia'].strip().upper().replace('EE', ''), iso(r['data_inizio_validita']), iso(r['data_fine_validita'])])
    out = {}
    for cod, vv in per.items():
        vv.sort(key=lambda x: x[2] or '0000')
        uniti = []                                   # periodi consecutivi con stesso nome e provincia
        for v in vv:
            if uniti and uniti[-1][0] == v[0] and uniti[-1][1] == v[1]: uniti[-1][3] = v[3]
            else: uniti.append(v)
        vv = uniti
        if len(vv) > 1 or vv[-1][3] or cod not in noti or vv[0][2] > '1925': out[cod] = vv   # anche i comuni istituiti dopo il 1925
    dati = {'aggiornato': datetime.date.today().isoformat(), 'comuni': out}
    s = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
    open(os.path.join(OUT, 'comuni-storici.json'), 'w', encoding='utf-8').write(s)
    open(os.path.join(OUT, 'comuni-storici.js'), 'w', encoding='utf-8').write('window.COMUNI_STORICI = ' + s + ';\n')
    print(f'Codici registrati: {len(out)} (di cui non presenti nell\'elenco attuale: {sum(1 for c in out if c not in noti)}); dimensione {len(s) // 1024} KB')

if __name__ == '__main__':
    main()
