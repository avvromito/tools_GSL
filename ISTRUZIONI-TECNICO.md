# Strumenti forensi – istruzioni per il tecnico

GSL su Tomcat 9, Java 8 o superiore. Aggiornato al 01/12/2026.

## 1. File

| File | Destinazione |
|---|---|
| `web/strumenti/` (tutto, compresi `lib/` e i file `.json`/`.js`) | radice dell'applicazione → `/webapp/strumenti/` |
| `java/dist/strumenti-forensi-1.0.0.jar` | `WEB-INF/lib/` |
| `java/dist/librerie/` (`pdfbox-2.0.32`, `fontbox-2.0.32`, `commons-logging-1.2`) | `WEB-INF/lib/` (se c'è già un `commons-logging` ≥ 1.1, non copiarlo) |

A ogni aggiornamento si ricopiano tutti i file.

## 2. `WEB-INF/web.xml`

Da `java/web.xml.esempio`: listener `it.gsl.strumenti.Avvio`, servlet `it.gsl.strumenti.StrumentiServlet` su `/strumenti/api/*`, i `context-param` necessari.
Pagine e `/strumenti/api/*` vanno protette dal controllo di accesso di GSL.

## 3. Parametri

| Parametro | Predefinito | Note |
|---|---|---|
| `strumenti.cartellaDati` | `${catalina.base}/dati/strumenti-forensi` | fuori dall'applicazione |
| `strumenti.attributoUtente` | vuoto | attributo di sessione con il nome utente (es. `utente.username`); vuoto = utente del container |
| `strumenti.gestore.ruolo` / `.attributo` + `.valore` / `.utenti` | — | **obbligatorio almeno uno**: chi modifica le tabelle |
| `strumenti.richiediUtente` | `true` | |
| `strumenti.aggiornamentoAutomatico` | `true` | BCE e FOI ogni giorno; indice dei codici e giurisprudenza ogni settimana |
| `strumenti.oraAggiornamento` | `6` | |
| `strumenti.giurisprudenza` | `true` | `false` la disattiva |
| `strumenti.giurisprudenza.rassegne` | `24` | rassegne della Cassazione per settore |
| `strumenti.openapi.fileToken` | `openapi-token.txt` nella cartella dati | |
| `strumenti.openapi.limiteMensile` | `1000` | ricerche CAP gratuite al mese |

Token Openapi (facoltativo, ricerca CAP): autorizzazione `POST:geocoding.openapi.it/geocode`, nella variabile d'ambiente `STRUMENTI_OPENAPI_TOKEN` oppure nel file `openapi-token.txt` della cartella dati. Mai nel `web.xml` o in un repository.

## 4. Rete in uscita dal server (HTTPS 443)

| Host | Uso |
|---|---|
| `data-api.ecb.europa.eu`, `esploradati.istat.it` | tassi BCE, indice FOI |
| `ec.europa.eu`, `api.gleif.org` | verifica partita IVA |
| `anncsu.open.agenziaentrate.gov.it`, `nominatim.openstreetmap.org`, `geocoding.openapi.it` | ricerca CAP |
| `api.normattiva.it`, `www.normattiva.it` | codici: testi e indice degli articoli |
| `www.cortedicassazione.it`, `dati.cortecostituzionale.it` | giurisprudenza |
| `www1.agenziaentrate.gov.it` | imposta di registro: importi liquidati |

Proxy: `-Dhttps.proxyHost=… -Dhttps.proxyPort=…` nella JVM.
I PC degli utenti devono raggiungere **solo GSL**.

## 5. Menù di GSL

- Per tutti: `/webapp/strumenti/`
- Solo amministrazione: `/webapp/strumenti/gestione.html`
- In un `<iframe sandbox>` servono `allow-scripts allow-same-origin allow-downloads`.

## 6. Spazio

Circa 160 MB nella cartella dati per la giurisprudenza, più 100 MB temporanei durante l'aggiornamento settimanale.

## 7. Verifiche

| Prova | Atteso |
|---|---|
| Log all'avvio | `Strumenti forensi: archivio in …` |
| Log dopo circa 30 minuti | `indice dei codici aggiornato (22 testi, …)` e `giurisprudenza aggiornata {…, errori=[]}` |
| `/webapp/strumenti/api/tabelle` | JSON che inizia con `{"utente":"<nome>"` |
| Pagina, in alto a destra | «Dati del server» |
| CAP: Napoli, Via Domenico Fontana 22 | 80128 |
| Partita IVA 00484960588 | dati di ENI S.p.A. (banca dati LEI) |
| Imposta di registro, «Conosco gli estremi»: Napoli 3 UT DPNA2, Tribunale di Napoli, sentenza civile 5384/2022 | € 462,75 |
| Codici → c.c. art. 2043 | testo e versioni precedenti |
| Codici → c.p.c. art. 91 | tasto «Giurisprudenza» con il numero di massime |
| Gestione → riquadro «Giurisprudenza collegata ai codici» | data e numeri dell'ultimo aggiornamento |

## 8. Servizi `/webapp/strumenti/api/…`

| Servizio | Uso |
|---|---|
| `GET tabelle`, `versione`, `registro` | tabelle e registro |
| `POST tabelle/{id}/righe`, `aggiorna/{id}` | modifiche (gestore) |
| `GET vies`, `gleif` | partita IVA |
| `GET civico`, `cap`, `osm` | CAP |
| `GET normattiva`, `indice`; `POST aggiorna-indice` (gestore) | codici |
| `GET giurisprudenza`, `giurisprudenza-stato`; `POST aggiorna-giurisprudenza`, `carica-rassegna` (gestore, PDF) | giurisprudenza |
| `GET tassazione` | imposta di registro |

I `POST` richiedono la stessa origine e `Content-Type: application/json`; fa eccezione `carica-rassegna`, che vuole `application/pdf`.

## 9. Prova senza GSL

Il pacchetto `strumenti-forensi-prova` avvia tutto su un Tomcat locale (vedi `LEGGIMI-PROVA.txt`). Il suo `web.xml` non va copiato in GSL.
