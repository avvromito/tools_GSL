"""Sostituisce in dati-iniziali.json (e dati-iniziali.js, se c'è) solo le tabelle parametri_civili e parametri_penali.
Uso:  python3 sostituisci_tabelle.py <cartella che contiene dati-iniziali.json>
Tutte le altre tabelle e le altre chiavi del file restano come sono. Prima di scrivere fa una copia .bak."""
import json, os, shutil, sys

qui = os.path.dirname(os.path.abspath(__file__))
cartella = sys.argv[1] if len(sys.argv) > 1 else '.'
pj = os.path.join(cartella, 'dati-iniziali.json')
dati = json.load(open(pj, encoding='utf-8'))
for k in ('parametri_civili', 'parametri_penali'):
    nuova = json.load(open(os.path.join(qui, k + '.json'), encoding='utf-8'))
    if k not in dati['tabelle']:
        sys.exit(f'In {pj} non c\'è la tabella {k}: nessuna modifica.')
    dati['tabelle'][k] = nuova
testo = json.dumps(dati, ensure_ascii=False, separators=(',', ':'))
shutil.copy(pj, pj + '.bak')
open(pj, 'w', encoding='utf-8').write(testo)
print('aggiornato', pj, '(copia in .bak)')
pjs = os.path.join(cartella, 'dati-iniziali.js')
if os.path.exists(pjs):
    vecchio = open(pjs, encoding='utf-8').read()
    if vecchio.lstrip().startswith('window.DATI_INIZIALI'):
        shutil.copy(pjs, pjs + '.bak')
        open(pjs, 'w', encoding='utf-8').write('window.DATI_INIZIALI = ' + testo + ';\n')
        print('aggiornato', pjs, '(copia in .bak)')
    else:
        print('ATTENZIONE:', pjs, 'non inizia con window.DATI_INIZIALI: non modificato, aggiornarlo a mano')
