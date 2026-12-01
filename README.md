# Strumenti forensi per GSL

Pagina con 21 calcolatori e la consultazione di 12 codici e della Costituzione, con la giurisprudenza collegata agli articoli per lo studio legale. Si integra nel software GSL, che gira su Tomcat 9 sotto `/webapp`.

Ci sono due pagine:

- **`strumenti/index.html`** è per tutti gli utenti. Si apre su una pagina iniziale con cinque pannelli affiancati (Termini, Interessi e rivalutazione, Compensi e spese, Verifiche, Codici) e un'icona per ogni strumento. Dentro lo strumento c'è il pulsante «‹ Strumenti» per tornare alla pagina iniziale. I pulsanti PDF, DOCX e XLSX stanno nella finestra **Risultato**. Le tabelle di riferimento si consultano dal pulsante **Riferimenti**, in sola lettura, e si esportano dalla finestra che si apre. Sul telefono pannelli e finestre sono sempre uno sotto l'altro.
- **`strumenti/gestione.html`** è per il **gestore** del software. Si apre su quattro pannelli per argomento (Tassi e indici, Compensi e spese, Termini e calendario, Verifiche). Ogni tabella ha la sua icona, il tipo e la data dell'ultimo aggiornamento e l'avviso se qualcosa va verificato. Dentro la tabella c'è «‹ Tabelle» per tornare. Dai pulsanti in alto si aprono il registro delle modifiche e il riepilogo dettagliato. I pulsanti PDF, DOCX e XLSX stanno nella barra di ogni tabella, del riepilogo e del registro.

Quando il gestore modifica una tabella, le pagine degli utenti già aperte si aggiornano da sole: controllano ogni 3 minuti e quando si torna sulla scheda del browser.

| Categoria | Strumenti |
|---|---|
| Termini e quote | Termini processuali, giorni tra due date (anche liberi), impugnazioni civili, amministrative e tributarie, quote ereditarie (legittima e riserva), usufrutto e nuda proprietà |
| Interessi e rivalutazione | Interessi legali (anche con acconti, art. 1194 c.c.), interessi moratori, rivalutazione ISTAT con interessi, devalutazione, aggiornamento ISTAT di canoni e assegni |
| Compensi e spese | Giudiziale civile, stragiudiziale e penale (minimo, medio o massimo per fase, oppure intermedio a scelta con barra; parti e controparti; regime fiscale e accessori in un pannello separato, ciascuno disattivabile; dati del cliente per preventivo), proforma di fattura, contributo unificato civile, amministrativo e tributario |
| Codici | Codice civile, di procedura civile, penale, di procedura penale (in testa, separati da una linea); poi codice dei contratti pubblici, del consumo, del processo amministrativo, della crisi d'impresa e dell'insolvenza, della navigazione, della privacy, della strada, delle assicurazioni private e Costituzione; con i testi collegati (preleggi, disposizioni di attuazione e di coordinamento, norme di attuazione e transitorie del processo amministrativo, regolamenti del Codice della strada e della navigazione marittima): testo vigente di ogni articolo, elenco delle versioni con le date di vigenza, testo di ogni versione precedente, confronto con la versione precedente, note di aggiornamento |
| Verifiche su DB pubblici | Uffici giudiziari competenti per comune (tribunale, giudice di pace, corte d'appello, procure, minorenni, sorveglianza, corte d'assise, UNEP, sezione imprese, TAR, giustizia tributaria, usi civici), CAP per indirizzo, codice fiscale (calcolo e decodifica, anche con omocodia e per i nati all'estero), verifica della partita IVA (controllo formale e archivio europeo VIES; se la partita IVA è corretta e l'impresa è nella banca dati pubblica dei codici LEI di GLEIF, ne mostra anche i dati), verifica dell'IBAN (controllo formale, CIN, ABI e CAB), imposta di registro: se si conoscono gli estremi dell'atto giudiziario, verifica dell'importo liquidato dall'Agenzia delle Entrate (dentro GSL, con ufficio, ufficio giudiziario, tipo e anno da menu a tendina); altrimenti calcolo per sentenze, compravendite e locazioni |

## Contenuto del repository

```
web/strumenti/            la pagina, da copiare nella radice dell'applicazione (→ /webapp/strumenti/)
  index.html, stile.css, app.js
  dati-iniziali.json      tabelle di partenza, usate al primo avvio
  codici-catastali.json   codici dei comuni (attuali e soppressi) e degli Stati esteri, per il codice fiscale
  competenza-territoriale.json   tribunale, giudice di pace e corte d'appello per ogni comune
  cap-comuni.json         CAP di ogni comune e città con CAP per zona
  codici-indice.json      sequenza degli articoli di ciascun codice (per articoli vicini e ‹ ›)
strumenti-dati/genera_competenza.py   rigenera competenza-territoriale.json dai testi di legge e dai dati ISTAT
strumenti-dati/genera_indici_codici.py rigenera codici-indice.json da Normattiva
strumenti-dati/genera_cap.py          rigenera cap-comuni.json da un file CSV dei CAP (o da Wikidata)
strumenti-dati/gdp/                   D.M. 10/11/2014 (allegato 4), D.M. 27/05/2016 (allegato 2) ed elenco dei decreti successivi sui giudici di pace
  lib/                    librerie per l'esportazione e carattere Nunito (nessun servizio esterno)
java/                     servizi per Tomcat 9 (Java 8 o superiore, javax.servlet, nessuna libreria esterna)
  src/…                   sorgenti
  dist/strumenti-forensi-1.0.0.jar   jar già compilato
  web.xml.esempio         blocchi da aggiungere al web.xml
  pom.xml                 per ricompilare: mvn package
anteprime/                bozze grafiche discusse durante la progettazione
```

## Provare la pagina sul proprio computer

Si può provare senza server, aprendo con un doppio clic (Chrome, Edge o Firefox):

- `web/strumenti/index.html`: la pagina degli utenti, con le tabelle in sola lettura;
- `web/strumenti/gestione.html`: la pagina del gestore, con le tabelle modificabili.

Senza server la pagina lavora in **modalità dimostrativa**:

- usa le tabelle di `dati-iniziali.js`, una copia di `dati-iniziali.json` leggibile anche da file;
- conserva le modifiche del gestore solo in quel browser. Con le due pagine aperte nello stesso browser, la pagina degli utenti si aggiorna appena il gestore salva;
- non fa aggiornamenti automatici.

Senza server la verifica nell'archivio VIES non è disponibile: la pagina offre il collegamento al sito della Commissione europea.

Se si modifica `dati-iniziali.json`, va rigenerato anche `dati-iniziali.js`, che contiene lo stesso JSON preceduto da `window.DATI_INIZIALI = `.

## Prova locale completa, senza server

La cartella `prova-locale/` prepara un pacchetto che avvia sul proprio computer un piccolo Tomcat 9 con la stessa servlet di GSL, per provare **tutto**, anche le funzioni che passano dal server (CAP per civico, importo liquidato dall'Agenzia, codici, VIES, banca dati LEI), senza toccare GSL. Serve solo Java 8 o successivo.

- Preparazione (sviluppatore, serve Maven): `prova-locale/prepara.sh` crea `prova-locale/dist/strumenti-forensi-prova`.
- Uso: doppio clic su `avvia-windows.bat` (o `avvia-mac.command`), si apre il browser su `http://localhost:8080/strumenti/`. Utenti di prova: `prova`/`prova` (gestore) e `lettore`/`lettore`. Istruzioni e prove da fare in `LEGGIMI-PROVA.txt`.
- Il server di prova ascolta solo sul computer locale; i dati stanno nella cartella `lavoro` accanto al programma.

## Provarla online con GitHub Pages

Con GitHub Pages attivo sul repository, l'indirizzo principale apre direttamente la pagina degli strumenti (`index.html` nella cartella principale rimanda a `web/strumenti/`). La pagina del gestore è in `web/strumenti/gestione.html`. Online la pagina lavora in modalità dimostrativa, come aperta dal proprio computer.

## Installazione (per lo sviluppatore)

1. Copiare `web/strumenti/` nella radice dell'applicazione. La pagina sarà su `/webapp/strumenti/`.
2. Copiare `java/dist/strumenti-forensi-1.0.0.jar` e le librerie di `java/dist/librerie/` (PDFBox, FontBox, commons-logging: servono a leggere i PDF del Massimario) in `WEB-INF/lib/`.
3. Aggiungere a `WEB-INF/web.xml` i blocchi di `java/web.xml.esempio`: listener, servlet su `/strumenti/api/*` ed eventuali parametri.
4. **Utente collegato.** Indicare in `strumenti.attributoUtente` dove il software tiene il nome dell'utente in sessione, per esempio `utente.username`. È il nome che finisce nel registro delle modifiche. Se il software usa l'autenticazione del container basta lasciarlo vuoto.
5. Riavviare l'applicazione. Nel log di Tomcat deve comparire `Strumenti forensi: archivio in …`.
6. **Gestore.** Indicare chi può modificare le tabelle con uno dei parametri `strumenti.gestore.*` (vedi `java/web.xml.esempio`):
   - un ruolo di Tomcat;
   - un attributo della sessione con i valori ammessi;
   - un elenco di nomi utente.

   Se nessuno è impostato, le tabelle restano in sola lettura per tutti e il log di Tomcat lo segnala. I servizi di modifica rispondono **403** a chi non è gestore, anche se chiamati direttamente.
7. Aggiungere al menù del software una voce **per tutti** che apra `/webapp/strumenti/`.
8. Aggiungere al **solo menù di amministrazione** una voce «Tabelle di riferimento» che apra `/webapp/strumenti/gestione.html`, e proteggere quella pagina con il controllo di accesso del software.
   - Se la pagina è dentro un `<iframe>` con l'attributo `sandbox`, servono almeno `allow-scripts allow-same-origin allow-downloads`, altrimenti le esportazioni non partono.
   - La pagina e i servizi devono essere protetti dallo stesso controllo di accesso del resto del software, per esempio dal filtro di login.

**Verifica.** Da collegati, `/webapp/strumenti/api/tabelle` deve restituire un JSON che inizia con `{"utente":"<nome>"`. In alto a destra la pagina deve mostrare «Dati del server». Se mostra «Modalità dimostrativa», i servizi non rispondono: le correzioni resterebbero solo nel browser.

### Rete

L'aggiornamento automatico richiede che il server possa uscire in HTTPS verso:

- `data-api.ecb.europa.eu` (tassi BCE)
- `esploradati.istat.it` (indice FOI)
- `ec.europa.eu` (verifica delle partite IVA nell'archivio VIES, solo quando l'utente la chiede)
- `anncsu.open.agenziaentrate.gov.it` e `nominatim.openstreetmap.org` (ricerca del CAP per indirizzo)
- `geocoding.openapi.it` (ricerca del CAP con Openapi, solo se è installato il token)

- `api.normattiva.it` (sezione Codici) e `api.gleif.org` (dati LEI nella verifica della partita IVA)
- `www1.agenziaentrate.gov.it` (importo liquidato per la registrazione di un atto giudiziario, solo su richiesta)
- `www.cortedicassazione.it` e `dati.cortecostituzionale.it` (giurisprudenza collegata agli articoli dei codici, ogni settimana)
- `www.istat.it` e `situas-servizi.istat.it` (comuni nuovi, rinominati o soppressi, ogni settimana)

Dentro GSL tutte le richieste a siti esterni partono dal server: i browser degli utenti devono raggiungere solo GSL. Fuori da GSL (anteprima, GitHub Pages) il browser contatta direttamente Normattiva, GLEIF e OpenStreetMap. L'elenco completo di installazione, parametri, rete e verifiche è in `ISTRUZIONI-TECNICO.md`.

Le connessioni del servizio usano le radici di certificazione di Java più quelle di `java/src/main/resources/it/gsl/strumenti/radici-aggiuntive.pem` (HARICA 2021 per l'ISTAT, Sectigo 2021 per la BCE, GlobalSign R46 e Actalis per Normattiva, USERTrust per la Corte costituzionale, DigiCert G2 per la Cassazione, dall'elenco di Mozilla): senza, i Java non recenti rifiutano quei siti con «PKIX path building failed». Valgono solo per gli strumenti, non per il resto di GSL.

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
| `strumenti.giurisprudenza` | `true` | Giurisprudenza collegata agli articoli dei codici (`false` la spegne) |
| `strumenti.giurisprudenza.rassegne` | `24` | Quante Rassegne mensili della Cassazione tenere per ciascun settore (civile e penale), dalla più recente |

## Dati e aggiornamenti

| Tabella | Aggiornamento | Fonte |
|---|---|---|
| Tasso BCE | Automatico (semestrale), correggibile | BCE Data Portal. Vale il tasso in vigore il 1° gennaio e il 1° luglio. |
| Indice FOI senza tabacchi | Automatico (mensile), correggibile | ISTAT, servizio SDMX |
| Coefficienti di raccordo FOI | Manuale | ISTAT (1,373 · 1,071 · 1,214) |
| Tasso legale | Manuale; a dicembre la pagina ricorda di inserire il nuovo tasso | D.M. MEF |
| Parametri forensi civili, stragiudiziali e penali | Manuale | D.M. 55/2014 agg. D.M. 147/2022 |
| Contributo unificato, aliquote fattura, festività, sospensione feriale | Manuale | Norme indicate in ciascuna tabella |
| Termini di impugnazione, usufrutto per età e saggio | Manuale | Norme indicate in ciascuna tabella |
| Imposta di registro | Manuale | Normattiva: D.P.R. 131/1986 (fino al 31/12/2026) e D.Lgs. 123/2025 (dal 1° gennaio 2027) |
| Codici catastali: integrazioni | Manuale | Si aggiungono qui i comuni nuovi o i codici mancanti; l'elenco di base è nel file `codici-catastali.json` |

Regole:

- Ogni modifica richiede una nota (motivo o fonte) e registra data, ora e utente.
- Tutti gli utenti collegati possono modificare.
- **L'aggiornamento automatico non sovrascrive mai una correzione manuale.** Se il valore ufficiale è diverso, la riga diventa «da verificare» e l'utente sceglie «Usa ufficiale» o «Mantieni».

File nella cartella dei dati:

- `tabelle.json`: stato corrente;
- `registro.jsonl`: una modifica per riga, mai riscritto;
- `backup/tabelle-AAAAMMGG.json`: una copia al giorno, al primo salvataggio, conservata per 30 giorni.

Al primo avvio `tabelle.json` viene creato da `dati-iniziali.json`. A ogni avvio l'archivio si allinea alla versione della pagina installata:

- aggiunge le tabelle e le righe nuove e aggiorna la struttura delle tabelle (titoli, fonti, colonne);
- toglie le tabelle non più usate e le righe di partenza non più previste;
- conserva sempre i valori modificati, le righe aggiunte a mano e il registro.

## Pannello degli scaricamenti e degli aggiornamenti

In cima alla pagina di gestione un unico riquadro, «Scaricamenti e aggiornamenti», raccoglie tutto ciò che il software scarica o controlla. Per ogni banca dati: frequenza, ultimo tentativo, esito e un tasto per farlo subito.
- **Tabelle da verificare** (in alto): norme modificate dopo l'ultima verifica di una tabella e promemoria, ciascuna con il link all'articolo su Normattiva; si chiudono con il tasto di conferma («Tabella verificata», «Aggiornata per il …», «Nessun nuovo decreto» o «Nuovo decreto inserito»).
  - *Sorveglianza delle norme:* ogni settimana il server chiede a Normattiva la data di vigenza dell'ultima versione (anche futura) degli articoli su cui si basano contributo unificato, imposta di registro, sospensione feriale, festività, termini di legge, aliquote della fattura, usufrutto e parametri forensi; se è successiva all'ultima verifica della tabella, la segnala con l'estratto («ARTICOLO ABROGATO DAL …»).
  - *Regole scritte nel programma:* quote ereditarie (artt. 536-583 c.c.) e scadenza nel sabato o nel giorno festivo (art. 155 c.p.c.) non stanno in tabella; le loro norme sono sorvegliate allo stesso modo e, se cambiano, compare un avviso distinto («la regola è scritta nel programma, avvisare lo sviluppatore»), che si chiude con «Sviluppatore avvisato».
  - *Promemoria:* ogni anno, dal 1° gennaio, per usufrutto e «Parametri vari»; per i parametri forensi, il decreto del Ministro della giustizia previsto ogni due anni dall'art. 11, comma 5, del D.Lgs. 216/2026 (fino ad allora restano in vigore i parametri del D.M. 55/2014 aggiornati dal D.M. 147/2022, art. 93): promemoria ogni tre mesi finché non esce il nuovo decreto, poi due anni dopo.
- **Aggiornamenti automatici del server** («Scarica ora»): tassi BCE, indice FOI, comuni ISTAT, indice degli articoli dei codici, norme delle tabelle manuali («Verifica ora»), Rassegna mensile della Cassazione e massime della Corte costituzionale (con l'archivio della giurisprudenza, l'elenco delle rassegne e «Carica il PDF di una rassegna»).
  - *Comuni ISTAT:* ogni settimana il server confronta l'elenco dei comuni dell'ISTAT e le variazioni amministrative (SITUAS) con i file della pagina. Comuni nuovi, rinominati o soppressi si aggiungono da soli a codice fiscale e ricerche per comune; un comune nuovo prende gli uffici giudiziari del comune d'origine; i comuni nuovi senza CAP sono elencati, perché il CAP va aggiunto con la nuova edizione dell'elenco CAP.
- **Servizi interrogati quando si usano gli strumenti** («Verifica ora», con una richiesta di prova): Normattiva, VIES, banca dati LEI, ANNCSU, OpenStreetMap, Openapi (solo se c'è il token; la prova usa una ricerca della quota gratuita), Agenzia delle Entrate.
- Un errore resta segnalato (riga in rosso, con messaggio e data del primo errore) finché un tentativo successivo non riesce. Il riquadro si rinfresca da solo ogni minuto, ogni 5 secondi mentre si scarica la giurisprudenza.

## Valori di legge nella tabella «Parametri vari»

I numeri di legge usati dai calcoli stanno in tabella, così il gestore li corregge senza modificare il programma (se una riga manca, vale il valore di legge attuale):
- interessi moratori: maggiorazione sul tasso BCE (8 punti; 7 per i contratti anteriori al 2013) e risarcimento forfettario di € 40 (artt. 5 e 6 D.Lgs. 231/2002);
- compensi (D.M. 55/2014): aumento e riduzione massimi sul valore medio (50%), aumenti per più parti nel civile (30% e 10%) e nel penale (20% e 5%), aumento per la conciliazione (25%);
- gratuito patrocinio: riduzione di un terzo (art. 106-bis D.P.R. 115/2002).

Le norme di questi valori sono tra quelle sorvegliate su Normattiva (il D.M. 55/2014 non è su Normattiva: per i compensi vale il promemoria biennale).

## Codici

I testi non sono salvati nella pagina: si chiedono al momento al servizio ufficiale di Normattiva (portale open data, `api.normattiva.it`), che non richiede credenziali. Dentro GSL la richiesta parte dal server (`GET api/normattiva`); fuori da GSL dal browser. Per ogni articolo la pagina mostra il testo vigente e risale una versione alla volta fino al testo originario, usando le date di inizio vigenza.

- **Testo pulito:** l'articolo si apre senza i segni (( )) di Normattiva, senza i numeri delle note di aggiornamento e senza i rimandi alle parti soppresse; le parti inserite nel tempo tornano dentro la frase.
- **Due evidenziazioni alternative** (attivarne una spegne l'altra): «Evidenzia le modifiche rispetto alla versione precedente» (aggiunte in verde, eliminazioni barrate) ed «Evidenzia le parti modificate nel tempo» (le parti tra (( )) come le segna Normattiva).
- **Barra di ricerca:** casella «Codice» (per esempio Codice civile), casella «Testo» con il codice e i testi collegati (preleggi, disposizioni di attuazione; per il codice penale le disposizioni di coordinamento; per il Codice della strada il regolamento), poi il numero dell'articolo e il menu dei sottonumeri (bis, ter…, bis.1, bis.2…), che si riempie da solo appena si scrive il numero con i soli sottonumeri esistenti per quell'articolo.
- **Articoli a scorrimento:** l'articolo cercato sta al centro, a larghezza fissa, con i due precedenti a sinistra e i due successivi a destra, in caratteri più piccoli e grigi ma leggibili per intero. Cliccando un articolo laterale, con ‹ › o con le frecce della tastiera (sul telefono trascinando col dito) gli articoli scorrono e quello scelto passa al centro. Se lo schermo è stretto si toglie prima un articolo per lato, poi l'altro (sul telefono si vede solo il bordo dei vicini), mentre l'articolo centrale mantiene la sua larghezza. Pulsanti di esportazione e caselle di evidenziazione sono solo sull'articolo al centro; le versioni sono nella finestra sotto, larga quanto l'articolo centrale.
- **Articoli vicini e pulsanti ‹ ›:** seguono la sequenza esatta del codice, comprese le numerazioni particolari (bis, ter… fino a viciessemel, e forme come 473-bis.1 o 2409-duodecies.1). L'indice ordinato si ricava dall'elenco degli articoli che Normattiva mostra per ciascun atto (esclusi decreto di approvazione e allegati non richiesti):
  - dentro GSL il server lo rifà **ogni settimana** e quando il gestore preme «Scarica ora» sulla riga dell'indice nel pannello di gestione (`GET api/indice`, `POST api/aggiorna-indice`; serve www.normattiva.it); il file è `codici-indice.json` nella cartella dei dati;
  - la pagina ha anche una copia di partenza, `web/strumenti/codici-indice.json` (`python3 strumenti-dati/genera_indici_codici.py`);
  - in più, quando si apre un articolo, la pagina prova il numero immediatamente successivo non ancora nell'indice (per esempio dopo 2645-bis il 2645-ter, dopo 473-bis.72 il 473-bis.73): un articolo appena inserito da una legge compare subito tra i vicini.
- Nell'art. 1 dei testi approvati con decreto (disposizioni di coordinamento, regolamento del Codice della strada) la pagina toglie la formula di promulgazione del decreto.
- Le esportazioni riportano il testo pulito, o quello con le (( )) se è attiva la seconda evidenziazione.
- **Giurisprudenza:** se ci sono massime sull'articolo al centro, nella sua intestazione compare il tasto «Giurisprudenza» con il loro numero (se non ce ne sono il tasto non c'è). Il tasto apre una finestra con due schede:
  - **Corte di cassazione:** massime della Rassegna mensile della giurisprudenza civile e penale dell'Ufficio del Massimario, collegate all'articolo tramite i «Riferimenti normativi» di ciascuna massima. Per ogni massima: estremi e Rv., classificazione, testo, esito, voci, riferimenti normativi (l'articolo aperto è evidenziato, gli altri articoli dei codici si aprono con un clic), massime precedenti e rassegna di provenienza. Non si riportano i nomi delle parti e dei difensori.
  - **Corte costituzionale:** massime dai dati aperti della Corte (dati.cortecostituzionale.it, licenza CC BY-SA 3.0, dal 1956), con le norme impugnate e i parametri come dati strutturati: per ogni massima l'esito, se l'articolo era la norma impugnata o il parametro, e il collegamento alla pronuncia.
  - In entrambe: una sola casella di ricerca libera (una o più parole, senza distinguere maiuscole e accenti); le parole cercate sono evidenziate nei testi trovati e l'anteprima della massima parte dal punto in cui compaiono. Massime dalla più recente, 30 alla volta («Mostra altre massime»), esportazione PDF, Word ed Excel delle massime trovate.
  - **Server:** ogni settimana (e la prima volta 2 minuti dopo l'avvio) scarica le rassegne nuove dal sito della Cassazione (elenco «Rassegna mensile» → scheda → PDF, letto con PDFBox) e gli archivi della Corte costituzionale, poi rifà l'indice «articolo → massime» nella cartella dei dati (`giurisprudenza/`, circa 160 MB). Nel pannello di gestione il gestore vede l'archivio, può avviare subito lo scaricamento («Scarica ora») e, se il sito della Cassazione non è raggiungibile, caricare a mano il PDF di una rassegna.
  - Ordine dello scaricamento: prima la Corte costituzionale (pochi minuti, poi le sue massime sono subito consultabili), poi le rassegne della Cassazione una alla volta. Il pannello mostra la fase e l'avanzamento («rassegna civile luglio 2026, 3 di 48»); se lo scaricamento non fa passi avanti per 10 minuti, il tasto diventa «Riavvia». Ogni file ha un tempo massimo di scaricamento.
  - Fuori da GSL (anteprima) c'è solo l'esempio dell'art. 91 c.p.c. (`giurisprudenza-esempio.json`).
  - Le rassegne escono alcuni mesi dopo il mese a cui si riferiscono: le massime più recenti arrivano con quel ritardo.
- Se Normattiva non risponde, la pagina offre il collegamento all'articolo sul sito di Normattiva. Fa fede il testo pubblicato in Gazzetta Ufficiale.

## Competenza territoriale

`competenza-territoriale.json` è costruito solo da fonti pubbliche, senza usare i dati di Giustizia Map:

- Tabella A del R.D. 12/1941 (tribunali), nel testo vigente su Normattiva;
- per i giudici di pace, la Tabella A della L. 374/1991 come risulta dall'allegato 4 del D.M. 10/11/2014, con tutti i decreti successivi applicati in ordine di data (ripristini del D.M. 27/05/2016, esclusioni, chiusure e accorpamenti fino al D.M. 16/07/2024). La Tabella A su Normattiva non recepisce questi decreti ministeriali, perciò non viene usata direttamente. I testi sono in `strumenti-dati/gdp/` e l'elenco dei decreti in `strumenti-dati/gdp/modifiche.json`. I comuni divisi tra due uffici sono indicati con le zone: Napoli (municipalità VI al giudice di pace di Barra, il resto a Napoli) e Roma (Municipio X a Ostia, il resto a Roma). I testi di legge e degli atti ufficiali non sono protetti dal diritto d'autore;
- elenco dei comuni, comuni soppressi, cambi di nome e comuni costituiti dell'ISTAT (SITUAS), con licenza CC-BY 4.0.

Gli altri uffici si ricavano dal circondario, dal distretto, dalla provincia o dalla regione del comune (file in `strumenti-dati/uffici/`):

| Ufficio | Fonte |
|---|---|
| Procura della Repubblica, UNEP | stesso circondario del tribunale |
| Procura generale, Tribunale e Procura per i minorenni, Corte d'assise d'appello | sede della corte d'appello o della sezione distaccata (Bolzano, Sassari, Taranto) |
| Tribunale e Ufficio di sorveglianza | L. 354/1975, art. 68, art. 70 e Tabella A (Normattiva) |
| Corte d'assise | Tabella N del D.P.R. 757/1951 come sostituita dal D.Lgs. 155/2012 (G.U. 213/2012, S.O. 185, tabella in immagine trascritta in `uffici/assise.json`) e modifiche per Napoli del 2017 e 2018. Rieti e Urbino non compaiono nella tabella: lo strumento chiede di verificare |
| Sezione specializzata in materia di impresa | D.Lgs. 168/2003, artt. 1 e 4, comprese le regole per società estere e antitrust |
| TAR | L. 1034/1971 e D.P.R. 277/1975 (sezioni staccate), più Latina; TRGA di Trento e sezione autonoma di Bolzano |
| Corti di giustizia tributaria | D.Lgs. 175/2024, art. 1 e tabella A (Normattiva); per le province nate dopo il 2005 (BAT, Monza, Fermo, province sarde) vale la provincia di provenienza del comune (codici ISTAT 1995-2005) |
| Commissario per gli usi civici | elenco dei 14 commissariati (Ministero della giustizia) |

I comuni nati da fusioni o scorpori dopo la riforma prendono la competenza dei comuni di origine, che la legge lascia invariata. Se questi erano in circondari diversi, lo strumento lo segnala. I tribunali di Avezzano, Lanciano, Sulmona e Vasto, soppressi dal D.Lgs. 155/2012 ma ancora operativi per il rinvio della soppressione, sono indicati come competenti con la circoscrizione precedente e con un avviso; accanto è indicato anche il tribunale previsto dalla tabella di legge (L'Aquila o Chieti).

Per rigenerare il file (per esempio dopo una nuova legge): `python3 strumenti-dati/genera_competenza.py`; servono www.normattiva.it, www.istat.it e situas-servizi.istat.it. Un nuovo decreto sui giudici di pace si aggiunge in fondo a `strumenti-dati/gdp/modifiche.json` (tipo `cessa`, `escluso`, `sposta` o `rinomina`) e poi si rigenera il file. Correzioni puntuali e decreti successivi si possono anche inserire nella tabella «Competenza territoriale: integrazioni» della pagina del gestore.

## CAP

`cap-comuni.json` contiene il CAP di ogni comune. Per rigenerarlo da un file CSV con le colonne `codice_belfiore` e `cap` (separatore `;`): `python3 strumenti-dati/genera_cap.py --file comuni_cap.csv`. I comuni assenti dal file conservano i dati precedenti. Senza `--file` lo script usa Wikidata (licenza CC0, serve query.wikidata.org).

- Per i comuni con un solo CAP, come Casal Velino, lo strumento «Trova CAP» lo mostra subito, senza chiedere l'indirizzo.
- Per i comuni con più CAP per le frazioni li mostra tutti.
- Solo per le 40 città con CAP diversi per zona (Roma, Milano, Napoli, Torino…) compare il campo «Via e numero civico», e la ricerca parte solo su richiesta:
  - dentro GSL la pagina cerca prima la posizione del numero civico nell'**Archivio nazionale dei numeri civici (ANNCSU)** di Agenzia delle Entrate e Istat (dati aperti, licenza CC BY 4.0), tramite il server (`GET api/civico`), perché l'archivio non accetta richieste dirette dal browser. Il CAP è quello del tratto della stessa via più vicino al civico su OpenStreetMap. Se il civico non è nell'archivio si usa il più vicino dello stesso lato della strada; se il civico è a meno di 30 metri dal punto in cui la via cambia CAP, il risultato è incerto e si passa alla fonte successiva. Il server deve poter raggiungere `anncsu.open.agenziaentrate.gov.it` e `nominatim.openstreetmap.org`; non serve alcuna chiave e non ci sono limiti di interrogazioni;
  - poi la pagina chiede al server (`GET api/cap`), che interroga **Openapi Geocoding** (dati HERE, Google Maps o OpenStreetMap). Il piano gratuito comprende 1.000 richieste al mese (verificato sul listino Openapi: oltre il limite costano da 0,001 a 0,01 € l'una). Il server conta le richieste del mese in `openapi-conteggio.json` nella cartella dei dati e si ferma al limite impostato (`strumenti.openapi.limiteMensile`, predefinito 1000), così non si paga nulla;
  - raggiunto il limite, senza token o se Openapi non risponde, si usa OpenStreetMap (servizio Nominatim) e il risultato lo segnala. Dentro GSL anche OpenStreetMap si interroga dal server (`GET api/osm`, e per i tratti di via `GET api/civico`), al massimo una volta al secondo per tutto il server e con i risultati tenuti in memoria: i computer degli utenti non devono raggiungere siti esterni. Fuori da GSL (anteprima, GitHub Pages) lo fa il browser. Dati © OpenStreetMap contributors (licenza ODbL).
- Il token Openapi (con l'autorizzazione `POST:geocoding.openapi.it/geocode`) non va mai scritto nella pagina né in `web.xml`: si mette nella variabile d'ambiente `STRUMENTI_OPENAPI_TOKEN` di Tomcat oppure nel file `openapi-token.txt` nella cartella dei dati. Il server deve poter raggiungere `geocoding.openapi.it`. Il contatore conta anche le richieste non andate a buon fine; le richieste fatte dalla console di Openapi o da altri programmi con lo stesso account non sono contate: in quel caso conviene abbassare il limite.

## Elenco dei codici catastali

`codici-catastali.json` contiene 7.896 comuni attuali (ISTAT), 316 comuni soppressi (Agenzia delle Entrate, tabella T4) e 240 Stati esteri (Agenzia delle Entrate). `codici-catastali.js` è la stessa copia, leggibile anche da file. Il file si carica solo quando si apre il codice fiscale. Per i comuni nati dopo la sua creazione basta aggiungere una riga nella tabella «Codici catastali: integrazioni» dalla pagina del gestore.

## Servizi (`/webapp/strumenti/api/…`, JSON)

| Metodo e percorso | Uso |
|---|---|
| `GET tabelle` | Tutte le tabelle, il nome dell'utente, se è gestore e il numero di versione |
| `GET versione` | Numero di versione delle tabelle: cambia a ogni modifica |
| `GET registro?tabella=&limite=` | Voci del registro, dalla più recente |
| `POST tabelle/{id}/righe` (solo gestore) | `{azione: modifica, nuova, elimina, accetta o mantieni, id, v, nota}` |
| `POST aggiorna/{id}` (solo gestore) | Aggiornamento immediato di `bce` o `foi` |
| `GET vies?paese=&numero=` | Verifica di una partita IVA nell'archivio VIES della Commissione europea |
| `GET civico?comune=&nome=&via=&civico=&esponente=` | Posizione del numero civico nell'archivio ANNCSU e CAP del tratto di via su OpenStreetMap: `{stato: ok o non_trovato, strada, civico, lat, lon, metodo, vicino, cap, alt, distanza, zona}` (`vicino`: civico usato al posto di quello indicato, se assente; `alt`: altri CAP possibili vicino al cambio di CAP) |
| `GET normattiva?urn=` | Testo di un articolo da Normattiva, come lo restituisce il servizio open data (risposte in memoria per 6 ore) |
| `GET gleif?percorso=` | Dati della banca dati LEI (GLEIF) per il percorso indicato (`/lei-records…` o `/entity-legal-forms…`); `{nontrovato: true}` se assenti |
| `GET tassazione?azione=uffici`, `…azione=estremi&ufficio=`, `…azione=atto&ufficio=&ente=&anno=&natura=&numero=&sub=` | Consultazione del servizio pubblico dell'Agenzia delle Entrate «Calcolo degli importi per la tassazione degli atti giudiziari»: elenco degli uffici, uffici giudiziari, anni e tipi di provvedimento collegati, importi liquidati (`{stato: ok, non_trovato o errore, dati, tributi, totale}`) |
| `GET osm?q=` | Ricerca di un indirizzo su OpenStreetMap fatta dal server: `{stato, risultati: [{cap, via, civico, zona, comune, prov, indirizzo}]}` |
| `GET cap?indirizzo=` | CAP di un indirizzo con Openapi Geocoding, entro il limite mensile; risposta `{stato: ok, esaurito, non_configurato, non_trovato, non_autorizzato o errore, cap, via, civico, comune, prov, usate, limite}` |
| `GET indice` / `POST aggiorna-indice` (solo gestore) | Indice degli articoli dei codici salvato dal server / aggiornamento immediato da Normattiva |
| `GET giurisprudenza?k=&art=` | Numero di massime sull'articolo: `{pronto, tot: {cass, cost}}` |
| `GET giurisprudenza?k=&art=&fonte=cass\|cost&cerca=&filtro=&da=&n=` | Massime sull'articolo, dalla più recente: `{tot, fonte, trovate, da, voci, filtri: [{v, n}]}` (`n` fino a 2000) |
| `GET stato-fonti` | Esito dell'ultimo tentativo per ogni banca dati esterna: `{errori, fonti: [{chiave, nome, uso, stato: ok, errore o mai, messaggio, erroreDal, tentativiFalliti, ultimoTentativo, ultimoOk}]}`; un errore resta finché un tentativo successivo non riesce (file `stato-fonti.json` nella cartella dei dati) |
| `GET comuni-aggiornamenti` | Comuni ISTAT nuovi (con i comuni d'origine), rinominati o soppressi rispetto ai file della pagina, e comuni nuovi senza CAP |
| `GET segnalazioni` | Tabelle da verificare: norme modificate e promemoria |
| `POST verifica-fonte` (solo gestore) | `{chiave}`: scaricamento o verifica immediata di una banca dati; risponde con l'esito e lo stato di tutte |
| `POST conferma-segnalazione` (solo gestore) | `{chiave, esito}`: chiude una segnalazione |
| `GET giurisprudenza-stato` | Esito dell'ultimo aggiornamento e rassegne in archivio |
| `POST aggiorna-giurisprudenza` (solo gestore) | Avvia subito l'aggiornamento della giurisprudenza (in background) |
| `POST carica-rassegna` (solo gestore, `Content-Type: application/pdf`) | PDF di una Rassegna mensile caricato a mano: `{settore, mese, massime}` |

Le richieste `POST` devono avere `Content-Type: application/json` (tranne `carica-rassegna`, che riceve il PDF) e provenire dalla stessa origine della pagina.

## Licenze delle librerie incluse

- jsPDF 2.5.1 e jsPDF-AutoTable 3.8.2: MIT
- docx 8.5.0: MIT
- SheetJS (xlsx) 0.18.5: Apache 2.0
- Carattere Nunito: SIL Open Font License 1.1 (`lib/font/OFL.txt`)
- Apache PDFBox e FontBox 2.0.32, Apache Commons Logging 1.2 (servizio Java): Apache 2.0
- Massime della Corte costituzionale: dati.cortecostituzionale.it, CC BY-SA 3.0

## Avvertenza

Gli strumenti sono un supporto al calcolo. I risultati vanno verificati sul caso concreto: norme speciali, rito del lavoro, termini non soggetti a sospensione, festività del santo patrono.
