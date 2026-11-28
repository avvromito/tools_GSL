# Strumenti forensi per GSL

Pagina con 34 calcolatori per lo studio legale. Si integra nel software GSL, che gira su Tomcat 9 sotto `/webapp`.

Ogni strumento ha il pulsante **Riferimenti**, che apre una finestra per correggere le sole tabelle usate da quello strumento. La scheda **Tabelle di riferimento** raccoglie tutte le tabelle, con stato, registro delle modifiche ed esportazione in PDF, DOCX e XLSX.

| Categoria | Strumenti |
|---|---|
| Termini | Termini processuali, giorni tra due date, impugnazioni (civile, amministrativo, tributario), memorie e udienze (rito ordinario, decisione, semplificato, famiglia, appello, vecchio rito), termini delle esecuzioni, termini della CTU, prescrizione dei diritti |
| Interessi e rivalutazione | Interessi legali, moratori, in corso di causa (art. 1284 c. 4), con acconti (art. 1194); rivalutazione e devalutazione ISTAT; aggiornamento del canone di locazione; assegni periodici rivalutati |
| Compensi | Giudiziale civile, stragiudiziale, penale, preventivo scritto, fattura, spese di trasferta, CTU, curatore, delegato alle vendite |
| Spese e atti | Fattura avvocato, contributo unificato, pignorabilità di stipendi e pensioni, requisito di reddito per il gratuito patrocinio |
| Successioni | Quote ereditarie (legittima e riserva), usufrutto e nuda proprietà, imposte di successione, grado di parentela |
| Penale | Prescrizione del reato, aumenti e riduzioni di pena, ragguaglio tra pene |

## Contenuto del repository

```
web/strumenti/            la pagina, da copiare nella radice dell'applicazione (→ /webapp/strumenti/)
  index.html, stile.css, app.js
  dati-iniziali.json      tabelle di partenza, usate al primo avvio
  lib/                    librerie per l'esportazione e carattere Nunito (nessun servizio esterno)
java/                     servizi per Tomcat 9 (Java 8 o superiore, javax.servlet, nessuna libreria esterna)
  src/…                   sorgenti
  dist/strumenti-forensi-1.0.0.jar   jar già compilato
  web.xml.esempio         blocchi da aggiungere al web.xml
  pom.xml                 per ricompilare: mvn package
anteprime/                bozze grafiche discusse durante la progettazione
```

## Provare la pagina sul proprio computer

Si può provare senza server: basta aprire `web/strumenti/index.html` con un doppio clic (Chrome, Edge o Firefox). La pagina lavora in **modalità dimostrativa**:

- usa le tabelle di `dati-iniziali.js`, una copia di `dati-iniziali.json` leggibile anche da file;
- conserva le correzioni solo in quel browser;
- non fa aggiornamenti automatici.

Se si modifica `dati-iniziali.json`, va rigenerato anche `dati-iniziali.js`, che contiene lo stesso JSON preceduto da `window.DATI_INIZIALI = `.

## Installazione (per lo sviluppatore)

1. Copiare `web/strumenti/` nella radice dell'applicazione. La pagina sarà su `/webapp/strumenti/`.
2. Copiare `java/dist/strumenti-forensi-1.0.0.jar` in `WEB-INF/lib/`.
3. Aggiungere a `WEB-INF/web.xml` i blocchi di `java/web.xml.esempio`: listener, servlet su `/strumenti/api/*` ed eventuali parametri.
4. **Utente collegato.** Indicare in `strumenti.attributoUtente` dove il software tiene il nome dell'utente in sessione, per esempio `utente.username`. È il nome che finisce nel registro delle modifiche. Se il software usa l'autenticazione del container basta lasciarlo vuoto.
5. Riavviare l'applicazione. Nel log di Tomcat deve comparire `Strumenti forensi: archivio in …`.
6. Aggiungere al menù del software una voce che apra `/webapp/strumenti/`.
   - Se la pagina è dentro un `<iframe>` con l'attributo `sandbox`, servono almeno `allow-scripts allow-same-origin allow-downloads`, altrimenti le esportazioni non partono.
   - La pagina e i servizi devono essere protetti dallo stesso controllo di accesso del resto del software, per esempio dal filtro di login.

**Verifica.** Da collegati, `/webapp/strumenti/api/tabelle` deve restituire un JSON che inizia con `{"utente":"<nome>"`. In alto a destra la pagina deve mostrare «Dati del server». Se mostra «Modalità dimostrativa», i servizi non rispondono: le correzioni resterebbero solo nel browser.

### Rete

L'aggiornamento automatico richiede che il server possa uscire in HTTPS verso:

- `data-api.ecb.europa.eu` (tassi BCE)
- `esploradati.istat.it` (indice FOI)

Se serve un proxy, si imposta nella JVM di Tomcat con `-Dhttps.proxyHost=… -Dhttps.proxyPort=…`. Senza rete la pagina funziona lo stesso: le tabelle automatiche si correggono a mano.

### Parametri (`context-param`, tutti facoltativi)

| Parametro | Predefinito | Significato |
|---|---|---|
| `strumenti.cartellaDati` | `${catalina.base}/dati/strumenti-forensi` | Cartella di tabelle, registro e backup. Deve stare fuori dall'applicazione. |
| `strumenti.attributoUtente` | vuoto | Attributo di sessione con il nome utente; accetta `oggetto.proprieta` |
| `strumenti.richiediUtente` | `true` | Senza utente riconosciuto i servizi rispondono 401 |
| `strumenti.aggiornamentoAutomatico` | `true` | Aggiornamento giornaliero di BCE e FOI, più uno 5 minuti dopo l'avvio |
| `strumenti.oraAggiornamento` | `6` | Ora dell'aggiornamento (fuso Europe/Rome) |
| `strumenti.istat.flusso` / `.chiave` / `.base` | `169_748_DF_DCSP_FOI1B2025_1` / `M.IT.101.4.00ST` / `2025` | Da cambiare quando l'ISTAT pubblica una nuova base (circa ogni 10 anni). Va aggiunto anche il coefficiente di raccordo nella tabella «Coefficienti di raccordo FOI». |
| `strumenti.bce.serie` | `D.U2.EUR.4F.KR.MRR_FR.LEV` | Serie BCE del tasso di rifinanziamento principale |

## Dati e aggiornamenti

| Tabella | Aggiornamento | Fonte |
|---|---|---|
| Tasso BCE | Automatico (semestrale), correggibile | BCE Data Portal. Vale il tasso in vigore il 1° gennaio e il 1° luglio. |
| Indice FOI senza tabacchi | Automatico (mensile), correggibile | ISTAT, servizio SDMX |
| Coefficienti di raccordo FOI | Manuale | ISTAT (1,373 · 1,071 · 1,214) |
| Tasso legale | Manuale; a dicembre la pagina ricorda di inserire il nuovo tasso | D.M. MEF |
| Parametri forensi civili, stragiudiziali e penali | Manuale | D.M. 55/2014 agg. D.M. 147/2022 |
| Contributo unificato, aliquote fattura, festività, sospensione feriale | Manuale | Norme indicate in ciascuna tabella |
| Termini di legge, prescrizioni, parametri vari (assegno sociale, CTU, curatore, delegati, pene, usufrutto, successioni), soglie del gratuito patrocinio, scaglioni del curatore, compensi dei delegati, aliquote di successione, usufrutto per età | Manuale; l'assegno sociale va aggiornato ogni gennaio | Norme indicate in ciascuna tabella |

Regole:

- Ogni modifica richiede una nota (motivo o fonte) e registra data, ora e utente.
- Tutti gli utenti collegati possono modificare.
- **L'aggiornamento automatico non sovrascrive mai una correzione manuale.** Se il valore ufficiale è diverso, la riga diventa «da verificare» e l'utente sceglie «Usa ufficiale» o «Mantieni».

File nella cartella dei dati:

- `tabelle.json`: stato corrente;
- `registro.jsonl`: una modifica per riga, mai riscritto;
- `backup/tabelle-AAAAMMGG.json`: una copia al giorno, al primo salvataggio, conservata per 30 giorni.

Al primo avvio `tabelle.json` viene creato da `dati-iniziali.json`. Se una versione successiva della pagina aggiunge tabelle nuove, vengono aggiunte senza toccare quelle esistenti.

## Servizi (`/webapp/strumenti/api/…`, JSON)

| Metodo e percorso | Uso |
|---|---|
| `GET tabelle` | Tutte le tabelle e il nome dell'utente |
| `GET registro?tabella=&limite=` | Voci del registro, dalla più recente |
| `POST tabelle/{id}/righe` | `{azione: modifica, nuova, elimina, accetta o mantieni, id, v, nota}` |
| `POST aggiorna/{id}` | Aggiornamento immediato di `bce` o `foi` |

Le richieste `POST` devono avere `Content-Type: application/json` e provenire dalla stessa origine della pagina.

## Licenze delle librerie incluse

- jsPDF 2.5.1 e jsPDF-AutoTable 3.8.2: MIT
- docx 8.5.0: MIT
- SheetJS (xlsx) 0.18.5: Apache 2.0
- Carattere Nunito: SIL Open Font License 1.1 (`lib/font/OFL.txt`)

## Avvertenza

Gli strumenti sono un supporto al calcolo. I risultati vanno verificati sul caso concreto: norme speciali, rito del lavoro, termini non soggetti a sospensione, festività del santo patrono.
