# Strumenti forensi – istruzioni per il tecnico

GSL su Tomcat 9, Java 8 o superiore.

## 1. Installazione

1. Copiare:
   - `web/strumenti/` (tutto) nella radice dell'applicazione → `/webapp/strumenti/`;
   - `java/dist/strumenti-forensi-1.0.0.jar` e `java/dist/librerie/*.jar` in `WEB-INF/lib/` (se c'è già un `commons-logging` ≥ 1.1, non copiare il secondo).
2. In `WEB-INF/web.xml` aggiungere i blocchi di `java/web.xml.esempio`: listener `it.gsl.strumenti.Avvio`, servlet `it.gsl.strumenti.StrumentiServlet` su `/strumenti/api/*`, parametri (punto 2).
3. Proteggere `/strumenti/` e `/strumenti/api/*` con il controllo di accesso di GSL.
4. Menù: `/webapp/strumenti/` per tutti; `/webapp/strumenti/gestione.html` solo per l'amministrazione. In un `<iframe sandbox>` servono `allow-scripts allow-same-origin allow-downloads`.
5. Riavviare.

Agli aggiornamenti successivi si ripetono i punti 1 e 5.
Per provare tutto prima, senza toccare GSL: pacchetto `strumenti-forensi-prova` (`LEGGIMI-PROVA.txt`; il suo `web.xml` non va usato in GSL).

## 2. Parametri (`context-param`)

| Parametro | Predefinito | Note |
|---|---|---|
| `strumenti.gestore.ruolo` / `.attributo` + `.valore` / `.utenti` | — | **almeno uno obbligatorio**: chi modifica le tabelle |
| `strumenti.attributoUtente` | vuoto | attributo di sessione con il nome utente (es. `utente.username`); vuoto = utente del container |
| `strumenti.cartellaDati` | `${catalina.base}/dati/strumenti-forensi` | fuori dall'applicazione; circa 300 MB liberi |
| `strumenti.richiediUtente` | `true` | |
| `strumenti.aggiornamentoAutomatico`, `strumenti.oraAggiornamento` | `true`, `6` | aggiornamenti automatici dei dati |
| `strumenti.giurisprudenza`, `strumenti.giurisprudenza.rassegne` | `true`, `24` | giurisprudenza sì/no; rassegne della Cassazione per settore |

## 3. Rete

Il server deve uscire in HTTPS (443) verso:

`data-api.ecb.europa.eu`, `esploradati.istat.it`, `ec.europa.eu`, `api.gleif.org`, `anncsu.open.agenziaentrate.gov.it`, `nominatim.openstreetmap.org`, `api.normattiva.it`, `www.normattiva.it`, `www.cortedicassazione.it`, `dati.cortecostituzionale.it`, `www.istat.it`, `situas-servizi.istat.it`, `www1.agenziaentrate.gov.it`.

Proxy: `-Dhttps.proxyHost=… -Dhttps.proxyPort=…` nella JVM. I PC degli utenti devono raggiungere solo GSL.
Certificati: il servizio aggiunge da sé le radici che i Java non recenti non hanno (HARICA 2021 per l'ISTAT, Sectigo 2021 per la BCE, GlobalSign R46 e Actalis per Normattiva, USERTrust per la Corte costituzionale, DigiCert G2 per la Cassazione); non serve importarle in Java (nel log: `connessioni HTTPS con 8 radici di certificazione aggiuntive`). Se tra Tomcat e Internet c'è un proxy che ispeziona l'HTTPS, il suo certificato va invece importato nel `cacerts` del Java di Tomcat.

## 4. Verifiche

| Prova | Atteso |
|---|---|
| Log di Tomcat | all'avvio `archivio in …`; entro 5 minuti `giurisprudenza aggiornata {…, errori=[]}`, entro 20 `indice dei codici aggiornato (22 testi, …)` |
| `/webapp/strumenti/api/tabelle` e pagina | JSON che inizia con `{"utente":"<nome>"`; in alto a destra «Dati del server» |
| CAP: Napoli, Via Domenico Fontana 22 · Partita IVA 00484960588 | 80128 · ENI S.p.A. |
| Imposta di registro, «Conosco gli estremi»: Napoli 3 UT DPNA2, Tribunale di Napoli, sentenza civile 5384/2022 | € 462,75 |
| Compenso giudiziale civile: «Procedimenti monitori (tab. 8)», € 20.000 · Compenso penale: «GIP / GUP» | una sola voce «Compenso» € 567,00 · fasi € 851, 756, 1.040, 1.418 |
| Gestione → Tabelle → Parametri forensi civili | nessuna riga con origine «manuale» precedente all’aggiornamento: le tabelle sono state rifatte sul testo della G.U. n. 236/2022 e il servizio sostituisce da sé le righe di default, ma conserva quelle corrette a mano, che vanno ricontrollate |
| Codici → c.p.c. art. 91 | testo, versioni, tasto «Giurisprudenza» con il numero di massime |
| Gestione → riquadro «Scaricamenti e aggiornamenti» | tutte le righe «Riuscito» (o «Non ancora» per i servizi mai usati); «Scarica ora» e «Verifica ora» rifanno subito il tentativo |

## 5. Servizi `/webapp/strumenti/api/…`

| Area | Servizi |
|---|---|
| Tabelle | `GET tabelle`, `versione`, `registro`; `POST tabelle/{id}/righe`, `aggiorna/{id}` |
| Scaricamenti e segnalazioni | `GET stato-fonti`, `segnalazioni`, `comuni-aggiornamenti`; `POST verifica-fonte`, `conferma-segnalazione` |
| Partita IVA, CAP | `GET vies`, `gleif`, `civico`, `osm` |
| Codici | `GET normattiva`, `indice`, `giurisprudenza`, `giurisprudenza-stato`; `POST aggiorna-indice`, `aggiorna-giurisprudenza`, `carica-rassegna` |
| Imposta di registro | `GET tassazione` |

I `POST` sono riservati al gestore, dalla stessa origine, con `Content-Type: application/json` (`carica-rassegna`: `application/pdf`).

## 6. Pagina «Ricerca normativa» (`web/normattiva/`)

Pagina autonoma, senza servizi Java: il browser interroga direttamente `api.normattiva.it` (dati aperti, CORS consentito). Basta pubblicare la cartella così com'è (contiene già `lib/` e `stile.css`) e collegarla dal menu; deve poter raggiungere `https://api.normattiva.it`.

| Funzione | Come funziona |
|---|---|
| Cerca per parole | `POST ricerca/semplice`; per ogni atto trovato la pagina legge gli articoli (fino a 80, tre atti alla volta) ed elenca, una riga per articolo, quelli che contengono le parole; il clic apre direttamente l'articolo con le parole evidenziate |
| Apertura degli atti | leggi, decreti legislativi, codici ecc. con l'URN (`atto/dettaglio-atto-urn`, versioni comprese); decreti ministeriali e altri atti senza URN con data della Gazzetta e codice redazionale (`atto/dettaglio-atto`, solo testo vigente) |
| Apri per estremi, ricerca nell'atto, PDF/DOCX | tutto nel browser; gli atti recenti restano nella memoria del browser |

Verifica: cercare «parametri compensi avvocati», anno 2014 → «DECRETO 10 marzo 2014, n. 55» ha «Apri» e la riga «D.M. 55/2014, art. 1»; cercare «sospensione termini periodo feriale», tipo Legge, anno 1969 → la L. 742/1969 propone l'art. 2 e il clic apre l'art. 2.
