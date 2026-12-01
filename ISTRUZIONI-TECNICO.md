# Strumenti forensi – istruzioni per il tecnico

Promemoria di tutto ciò che va installato, configurato e verificato in GSL (Tomcat 9, Java 8 o superiore).
Aggiornato al 01/12/2026. Ogni nuova versione del pacchetto aggiorna questo file: le voci nuove sono segnate con **[nuovo]**.

---

## 0. Prova prima dell'installazione **[nuovo]**

Il pacchetto `strumenti-forensi-prova` (cartella `prova-locale/` del repository, preparata con `prepara.sh`) avvia gli strumenti su un Tomcat 9 locale, con la stessa servlet: serve solo Java. Utile per provare tutto prima di toccare GSL. Istruzioni in `LEGGIMI-PROVA.txt`. Il suo `web.xml` usa utenti di prova con autenticazione BASIC: **non** va copiato in GSL.

## 1. File da copiare

| Cosa | Dove |
|---|---|
| Cartella `web/strumenti/` (tutto il contenuto, compresa `lib/`) | radice dell'applicazione, così la pagina risponde su `/webapp/strumenti/` |
| `java/dist/strumenti-forensi-1.0.0.jar` | `WEB-INF/lib/` (sostituire la versione precedente) |
| `java/dist/librerie/*.jar` (`pdfbox-2.0.32.jar`, `fontbox-2.0.32.jar`, `commons-logging-1.2.jar`) **[nuovo]** | `WEB-INF/lib/`, accanto al jar. Servono a leggere i PDF del Massimario. Se `WEB-INF/lib` contiene già un `commons-logging` di versione 1.1 o successiva, quello va bene e non si copia il secondo |

I file di dati della cartella `web/strumenti/` (`*.json` e le copie `*.js`) vanno copiati tutti a ogni aggiornamento:

- `dati-iniziali.json`: tabelle di partenza (usate solo al primo avvio);
- `codici-catastali.json`: comuni e Stati per il codice fiscale;
- `comuni-storici.json` **[nuovo]**: nomi e province dei comuni nel tempo, per il codice fiscale;
- `competenza-territoriale.json` **[aggiornato]**: tribunali, giudici di pace (ricostruiti dal D.M. 10/11/2014 e dai decreti successivi) e tutti gli altri uffici competenti;
- `cap-comuni.json` **[aggiornato]**: CAP dei comuni;
- `giurisprudenza-esempio.json` **[nuovo]**: esempio usato solo fuori da GSL (anteprima);
- `codici-indice.json` **[aggiornato]**: sequenza degli articoli di ciascun codice (ora 22 testi, con i nuovi codici delle assicurazioni, del processo amministrativo, della navigazione, della crisi d'impresa e della privacy), per gli articoli vicini e i pulsanti ‹ ›.

## 2. `WEB-INF/web.xml`

Aggiungere i blocchi di `java/web.xml.esempio`:

- il listener `it.gsl.strumenti.Avvio`;
- la servlet `it.gsl.strumenti.StrumentiServlet` mappata su `/strumenti/api/*`;
- i `context-param` che servono (tabella al punto 3).

La pagina e i servizi `/strumenti/api/*` devono essere protetti dallo stesso controllo di accesso del resto di GSL (filtro di login).

## 3. Parametri (`context-param`)

| Parametro | Da impostare? | Significato |
|---|---|---|
| `strumenti.cartellaDati` | consigliato | Cartella di tabelle, registro, backup, contatore Openapi e token. **Fuori dall'applicazione**, per non perderla agli aggiornamenti. Predefinita: `${catalina.base}/dati/strumenti-forensi` |
| `strumenti.attributoUtente` | sì, se GSL non usa l'autenticazione del container | Attributo di sessione con il nome dell'utente; accetta `oggetto.proprieta` (es. `utente.username`) |
| `strumenti.gestore.ruolo` / `.attributo` + `.valore` / `.utenti` | sì, almeno uno | Chi può modificare le tabelle dalla pagina di gestione |
| `strumenti.richiediUtente` | no | Predefinito `true` |
| `strumenti.aggiornamentoAutomatico`, `strumenti.oraAggiornamento` | no | Aggiornamento giornaliero di tassi BCE e indice FOI (predefinito alle 6) e settimanale dell'indice dei codici **[nuovo]** |
| `strumenti.openapi.fileToken` **[nuovo]** | no | File con il token Openapi. Predefinito: `openapi-token.txt` nella cartella dei dati |
| `strumenti.giurisprudenza` **[nuovo]** | no | `true` (predefinito): giurisprudenza collegata ai codici; `false` la spegne |
| `strumenti.giurisprudenza.rassegne` **[nuovo]** | no | Rassegne mensili della Cassazione da tenere per settore (predefinito 24, circa due anni) |
| `strumenti.openapi.limiteMensile` **[nuovo]** | no | Ricerche CAP con Openapi al mese (predefinito 1000, la quota gratuita). Abbassarlo se lo stesso account Openapi è usato anche da altri programmi |

## 4. Token Openapi (ricerca CAP) **[nuovo]**

1. Sulla console Openapi creare un token con l'autorizzazione `POST:geocoding.openapi.it/geocode`.
2. Metterlo **in uno solo** di questi posti:
   - variabile d'ambiente `STRUMENTI_OPENAPI_TOKEN` di Tomcat (per esempio in `setenv.sh` / `setenv.bat`), oppure
   - file `openapi-token.txt` nella cartella dei dati (solo il token, su una riga).
3. **Mai** nel `web.xml`, nella pagina o in un repository.

Senza token la ricerca funziona lo stesso con le altre fonti. Il server conta le richieste del mese in `openapi-conteggio.json` (cartella dei dati) e si ferma al limite, così non si paga nulla oltre la quota gratuita.

## 5. Rete

### Il server di GSL deve poter uscire in HTTPS (porta 443) verso:

| Indirizzo | Uso | Quando |
|---|---|---|
| `data-api.ecb.europa.eu` | tassi BCE | ogni giorno, automatico |
| `esploradati.istat.it` | indice FOI | ogni giorno, automatico |
| `ec.europa.eu` | verifica partita IVA (VIES) | su richiesta dell'utente |
| `anncsu.open.agenziaentrate.gov.it` **[nuovo]** | posizione dei numeri civici (archivio ANNCSU, gratuito, senza chiave) | ricerca CAP |
| `nominatim.openstreetmap.org` **[nuovo]** | tratti di strada e indirizzi (OpenStreetMap) | ricerca CAP |
| `geocoding.openapi.it` **[nuovo]** | ricerca CAP con Openapi | solo se è installato il token |
| `api.normattiva.it` **[nuovo]** | sezione «Codici»: testo degli articoli e versioni precedenti | quando l'utente apre un articolo |
| `www.cortedicassazione.it` **[nuovo]** | giurisprudenza: elenco e PDF della Rassegna mensile del Massimario (civile e penale) | ogni settimana, automatico (circa 50 PDF da 2 MB la prima volta, poi uno o due al mese) |
| `dati.cortecostituzionale.it` **[nuovo]** | giurisprudenza: massime della Corte costituzionale (dati aperti, licenza CC BY-SA 3.0) | ogni settimana, automatico (circa 12 MB; gli archivi storici, circa 12 MB, solo la prima volta) |
| `www.normattiva.it` **[nuovo]** | sezione «Codici»: elenco aggiornato degli articoli di ogni codice (per i nuovi «bis», «ter»…) | ogni settimana, automatico, e quando il gestore preme «Aggiorna l'indice dei codici» |
| `api.gleif.org` **[nuovo]** | dati dell'impresa nella verifica della partita IVA (banca dati LEI) | quando l'utente verifica una partita IVA |
| `www1.agenziaentrate.gov.it` **[nuovo]** | importo liquidato per la registrazione di un atto giudiziario (servizio pubblico «Calcolo degli importi per la tassazione degli atti giudiziari», senza credenziali) | quando l'utente lo chiede nello strumento «Imposta di registro» |

Se il server esce tramite proxy: nella JVM di Tomcat `-Dhttps.proxyHost=… -Dhttps.proxyPort=…`.
Le ricerche su OpenStreetMap partono dal server al massimo una al secondo (regola d'uso del servizio) e i risultati restano in memoria: non servono altre impostazioni.

### I computer degli utenti (browser) devono poter raggiungere:

**Solo GSL.** **[nuovo]** Tutte le richieste verso siti esterni (CAP, Codici, banca dati LEI, importi liquidati dall'Agenzia delle Entrate) partono dal server: i PC degli utenti non devono raggiungere nessun altro indirizzo. I testi degli articoli e i dati LEI restano in memoria sul server per 6 ore, così gli articoli già consultati si aprono subito.

(Solo fuori da GSL, cioè nell'anteprima o su GitHub Pages, il browser contatta direttamente Normattiva, GLEIF e OpenStreetMap.)

## 6. Menù di GSL

- Voce **per tutti**: `/webapp/strumenti/`.
- Voce **solo per l'amministrazione** («Tabelle di riferimento»): `/webapp/strumenti/gestione.html`, protetta dal controllo di accesso.
- Se le pagine sono in un `<iframe>` con `sandbox`, servono almeno `allow-scripts allow-same-origin allow-downloads` (altrimenti non partono le esportazioni PDF, Word ed Excel).

## 7. Verifiche dopo l'installazione

| Prova | Risultato atteso |
|---|---|
| Log di Tomcat all'avvio | `Strumenti forensi: archivio in …` |
| `/webapp/strumenti/api/tabelle` (da collegati) | JSON che inizia con `{"utente":"<nome>"` |
| Pagina, in alto a destra | «Dati del server» (non «Modalità dimostrativa») |
| Trova CAP: Napoli, `Via Domenico Fontana 22` | 80128, con nota che cita l'archivio ANNCSU **[nuovo]** |
| Trova CAP con il token installato, un indirizzo non presente nell'ANNCSU | nota «Ricerche gratuite usate questo mese: n di 1000» **[nuovo]** |
| Ufficio giudiziario competente: Napoli | Giudice di pace di Barra (municipalità VI) e di Napoli, procure, sorveglianza, TAR, giustizia tributaria… **[nuovo]** |
| Codice fiscale: Abano Terme, nata il 01/01/1922 | «Alla data di nascita: Abano (PD)» **[nuovo]** |
| Verifica partita IVA, pulsante VIES | risposta dell'archivio europeo |
| Verifica partita IVA 00484960588 | compaiono i dati dell'impresa (ENI S.p.A.) dalla banca dati LEI **[nuovo: passa dal server]** |
| Imposta di registro → «Conosco gli estremi»: dai menu ufficio Napoli 3 UT DPNA2, Tribunale di Napoli, sentenza civile, 2022, numero 5384 | totale liquidato € 462,75 (imposta di registro € 454,00 e notifica € 8,75) **[nuovo]** |
| Codici → Codice civile, art. 2043 | testo dell'articolo e, con «Versioni precedenti», le versioni storiche **[nuovo: passa dal server]** |
| Codici → Codice civile, art. 2044, poi clic sull'articolo a destra | gli articoli scorrono e l'art. 2045 passa al centro, con i pulsanti PDF, DOCX, XLSX **[nuovo]** |
| Codici → Codice del processo amministrativo, casella «Testo»: Norme di attuazione, art. 1 | testo dell'art. 1 (Registro generale dei ricorsi) **[nuovo]** |
| Codici → Codice civile, casella «Testo»: Disposizioni di attuazione, art. 79 | testo dell'art. 79 disp. att. c.c. **[nuovo]** |
| Codici → Codice di procedura civile, art. 473, menu dei sottonumeri: bis.12 | si apre l'art. 473-bis.12 **[nuovo]** |
| Log di Tomcat qualche minuto dopo il primo avvio | `Strumenti forensi: indice dei codici aggiornato (22 testi, …)` e file `codici-indice.json` nella cartella dei dati **[nuovo]** |
| Log di Tomcat circa mezz'ora dopo il primo avvio | `Strumenti forensi: giurisprudenza aggiornata {rassegne=…, massimeCassazione=…, massimeCorteCostituzionale=…, articoli=…, errori=[]}` (la prima volta circa 3 minuti) **[nuovo]** |
| Codici → Codice di procedura civile, art. 91 | nell'intestazione dell'articolo il tasto «Giurisprudenza» con il numero di massime; si apre la finestra con Cassazione e Corte costituzionale **[nuovo]** |
| Codici → Codice di procedura civile, art. 90 (abrogato) | il tasto «Giurisprudenza» non c'è **[nuovo]** |
| Pagina di gestione, riquadro «Giurisprudenza collegata ai codici» | data dell'ultimo aggiornamento, numero di massime e rassegne; «Aggiorna ora» lo riavvia **[nuovo]** |
| Pagina di gestione → «Aggiorna l'indice dei codici» | messaggio «Indice dei codici aggiornato: 22 testi, n articoli nuovi» **[nuovo]** |

## 8. Servizi esposti dalla servlet (`/webapp/strumenti/api/…`, JSON)

| Metodo e percorso | Uso |
|---|---|
| `GET tabelle`, `GET versione`, `GET registro` | tabelle e registro delle modifiche |
| `POST tabelle/{id}/righe`, `POST aggiorna/{id}` | modifiche (solo gestore) |
| `GET vies?paese=&numero=` | verifica partita IVA |
| `GET civico?comune=&nome=&via=&civico=&esponente=` **[nuovo]** | civico nell'ANNCSU e CAP del tratto di via |
| `GET cap?indirizzo=` **[nuovo]** | CAP con Openapi, entro il limite mensile |
| `GET osm?q=` **[nuovo]** | ricerca indirizzo su OpenStreetMap |
| `GET normattiva?urn=` **[nuovo]** | testo di un articolo da Normattiva (sezione Codici) |
| `GET gleif?percorso=` **[nuovo]** | dati della banca dati LEI (verifica partita IVA) |
| `GET giurisprudenza?k=&art=[&fonte=&cerca=&filtro=&da=&n=]` **[nuovo]** | massime collegate a un articolo |
| `GET giurisprudenza-stato` **[nuovo]** | stato dell'ultimo aggiornamento della giurisprudenza |
| `POST aggiorna-giurisprudenza` **[nuovo]** | avvia subito l'aggiornamento della giurisprudenza (solo gestore) |
| `POST carica-rassegna` **[nuovo]** | PDF di una rassegna caricato dal gestore (`Content-Type: application/pdf`, fino a 80 MB) |
| `GET indice` **[nuovo]** | indice degli articoli dei codici salvato dal server (`{}` se non c'è ancora) |
| `POST aggiorna-indice` **[nuovo]** | rifà subito l'indice dei codici da Normattiva (solo gestore) |
| `GET tassazione?azione=uffici` / `azione=estremi&ufficio=` / `azione=atto&ufficio=&ente=&anno=&natura=&numero=` **[nuovo]** | uffici dell'Agenzia, uffici giudiziari collegati e importi liquidati per un atto giudiziario |

Le richieste `POST` devono avere `Content-Type: application/json` (tranne `carica-rassegna`, che riceve il PDF) e venire dalla stessa origine della pagina.

## 9. Aggiornamento dei dati (quando serve)

Gli script sono in `strumenti-dati/` (Python 3, nessuna libreria esterna). Dopo averli eseguiti si ricopiano i file di `web/strumenti/` sul server.

| Script | Rigenera | Quando |
|---|---|---|
| `genera_competenza.py` | `competenza-territoriale.json` | nuova legge sulle circoscrizioni o nuovo decreto sui giudici di pace (da aggiungere prima in `strumenti-dati/gdp/modifiche.json`) |
| `genera_cap.py --file <csv>` | `cap-comuni.json` | nuovo elenco dei CAP (colonne `codice_belfiore;cap`) |
| `genera_storico.py --file <csv>` | `comuni-storici.json` | nuovo elenco storico dei comuni |
| `genera_indici_codici.py` **[nuovo]** | `codici-indice.json` | facoltativo: il server rifà da solo l'indice ogni settimana (nella cartella dei dati); lo script aggiorna la copia di partenza della pagina (serve www.normattiva.it) |

Correzioni puntuali senza rigenerare: tabelle «Competenza territoriale: integrazioni» e «Codici catastali: integrazioni» nella pagina di gestione.

## 10. Spazio su disco e memoria **[nuovo]**

La giurisprudenza occupa circa 160 MB nella cartella dei dati (`giurisprudenza/`): archivi della Corte costituzionale, rassegne della Cassazione già divise in massime e indice. Durante l'aggiornamento settimanale il nuovo indice si costruisce accanto a quello in uso (per qualche minuto servono altri 100 MB circa), poi il vecchio si cancella. In memoria il server tiene solo l'elenco delle posizioni delle massime per articolo (qualche decina di MB); le massime si leggono dal disco a ogni richiesta.

Se il sito della Cassazione non è raggiungibile dal server, il gestore può scaricare il PDF della Rassegna mensile da un altro computer e caricarlo dalla pagina di gestione («Carica il PDF di una rassegna»).
