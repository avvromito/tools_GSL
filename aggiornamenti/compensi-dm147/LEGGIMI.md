# Correzione dei parametri forensi (compensi civili e penali)

Le tabelle dei compensi civili avevano i valori attribuiti a procedimenti sbagliati (per esempio il procedimento monitorio usava i valori a fasi dell'istruzione preventiva). Sono state ricostruite sul testo ufficiale del D.M. 147/2022 (G.U. n. 236 dell'8 ottobre 2022). Nel penale sono stati corretti i valori del GIP/GUP ed è stata aggiunta la convalida dell'arresto.

Le modifiche sono due e non richiedono di sostituire file interi:

| # | File | Cosa cambia |
|---|---|---|
| 1 | `strumenti/app.js` | 3 righe nello strumento «Compenso giudiziale civile» |
| 2 | `strumenti/dati-iniziali.json` e `strumenti/dati-iniziali.js` | solo le tabelle `parametri_civili` e `parametri_penali`; tutto il resto del file resta com'è |

Nessuna modifica al codice Java né al `.jar`.

---

## 1. `strumenti/app.js`

Nello strumento con `id: 'civile'`, dentro `calcola(v)`, cercare la riga che inizia con:

```js
      const ph = civMap()[v.comp + '|' + sc] || [], FA = colOpz('parametri_civili', 'fase'), lines = []; let base = 0;
```

**Subito dopo** questa riga aggiungere queste due righe:

```js
      if (!colOpz('parametri_civili', 'competenza')[v.comp]) return { errore: 'Scegli la competenza.' };
      if (!ph.length) return { errore: 'La tabella di questa competenza non prevede valori per questo scaglione (il giudice di pace arriva a € 26.000).' };
```

Nella riga che segue (inizia con `ph.forEach(([c, med]) =>`) cercare:

```js
const dec = c === 40 || c === 80;
```

e sostituirlo con:

```js
const dec = c === 40;
```

Tutto il resto della riga resta uguale.

## 2. Tabelle in `dati-iniziali.json` e `dati-iniziali.js`

Vanno sostituite solo le due tabelle `parametri_civili` e `parametri_penali`, con il contenuto dei file di questa cartella:

- `parametri_civili.json`
- `parametri_penali.json`

**Modo consigliato.** Si lancia il comando (serve Python 3), indicando la cartella che contiene `dati-iniziali.json`:

```
python3 sostituisci_tabelle.py /percorso/webapp/strumenti
```

Il comando:
- sostituisce solo le due tabelle e lascia invariate tutte le altre;
- aggiorna anche `dati-iniziali.js`;
- prima di scrivere salva una copia `.bak` di ciascun file.

**A mano.** In `dati-iniziali.json` il valore della chiave `"parametri_civili"`, cioè l'oggetto `{ "id":"parametri_civili", … }`, va sostituito con il contenuto di `parametri_civili.json`. Il valore di `"parametri_penali"` va sostituito con il contenuto di `parametri_penali.json`. Poi va fatta la stessa sostituzione in `dati-iniziali.js`, che contiene lo stesso testo dopo `window.DATI_INIZIALI = `.

## 3. Dopo le modifiche

1. Riavviare l'applicazione. All'avvio il servizio allinea da sé l'archivio delle tabelle:
   - le righe di default sono aggiornate;
   - quelle non più previste sono tolte;
   - le righe corrette a mano restano.
2. In Gestione → Tabelle → «Parametri forensi giudiziali civili» controllare se ci sono righe con origine «manuale». Sono correzioni fatte prima di questa modifica: vanno verificate o cancellate.
3. Prove nella pagina degli strumenti:

| Strumento | Dati | Atteso |
|---|---|---|
| Compenso giudiziale civile | «Procedimenti monitori (tab. 8)», valore € 20.000 | una sola voce «Compenso» € 567,00 |
| Compenso giudiziale civile | «Atto di precetto (tab. 6)», valore € 3.000 | una sola voce «Compenso» € 142,00 |
| Compenso giudiziale civile | «Giudizi di cognizione innanzi al tribunale…», valore € 30.000 | fasi € 1.701 · 1.204 · 1.806 · 2.905 |
| Compenso giudiziale civile | «Giudice di pace (tab. 1)», valore € 30.000 | messaggio: la tabella non prevede questo scaglione |
| Compenso penale | «GIP / GUP, riti speciali» | fasi € 851 · 756 · 1.040 · 1.418 |
| Compenso penale | «Convalida dell'arresto» | fasi € 378 · 473 · 709 |

## Cosa cambia per chi usa lo strumento

- Sono a compenso unico: monitorio, precetto, volontaria giurisdizione non contenziosa, iscrizione ipotecaria, dichiarazione di fallimento, arbitrato.
- Nuove voci: cause di lavoro, cause di previdenza, convalida locatizia, esecuzioni mobiliari, esecuzioni presso terzi / per consegna e rilascio / in forma specifica, esecuzioni immobiliari, accertamento del passivo.
- Voci tolte perché il decreto non ha una tabella per loro: contrattualistica pubblica e privata, ricorso per ingiunzione al TAR, consulenza stragiudiziale (resta lo strumento «Compenso stragiudiziale»). Tolti anche i doppioni.
- L'opposizione a decreto ingiuntivo rientra nella voce del tribunale (tab. 2).
- Ogni voce riporta il numero della tabella del D.M. 55/2014.
