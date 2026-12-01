package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.lang.reflect.Method;
import java.net.URI;
import java.util.LinkedHashMap;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;
import javax.servlet.http.HttpServlet;
import javax.servlet.http.HttpServletRequest;
import javax.servlet.http.HttpServletResponse;
import javax.servlet.http.HttpSession;

/**
 * Servizi usati dalla pagina degli strumenti (tutte le risposte sono JSON):
 *   GET  tabelle                       tutte le tabelle e il nome dell'utente
 *   GET  registro?tabella=&limite=     voci del registro, dalla più recente
 *   POST tabelle/{id}/righe            modifica manuale: {azione, id, v, nota}
 *   POST aggiorna/{id}                 aggiornamento immediato di una tabella automatica (bce, foi)
 *   GET  vies?paese=&numero=           verifica di una partita IVA nell'archivio europeo VIES
 *   GET  cap?indirizzo=                CAP di un indirizzo con Openapi Geocoding (entro il limite mensile gratuito)
 *   GET  civico?comune=&nome=&via=&civico=&esponente=   posizione del civico (ANNCSU) e CAP del tratto di via (OpenStreetMap)
 *   GET  osm?q=                        ricerca di un indirizzo su OpenStreetMap (Nominatim)
 *   GET  normattiva?urn=               testo di un articolo da Normattiva (sezione Codici)
 *   GET  gleif?percorso=               dati della banca dati pubblica dei codici LEI (GLEIF)
 *   GET  tassazione?azione=uffici|estremi|atto&…   importi liquidati dall'Agenzia delle Entrate per un atto giudiziario
 *   GET  indice                         indice degli articoli dei codici aggiornato dal server ({} se non c'è ancora)
 *   POST aggiorna-indice               rifà subito l'indice dei codici da Normattiva (solo gestore)
 *   GET  giurisprudenza?k=&art=[&fonte=cass|cost&cerca=&filtro=&da=&n=]   massime sull'articolo (senza fonte: solo i totali)
 *   GET  giurisprudenza-stato          stato dell'ultimo aggiornamento della giurisprudenza
 *   GET  stato-fonti                   esito dell'ultimo tentativo per ogni banca dati esterna (errori ancora aperti)
 *   GET  comuni-aggiornamenti          comuni ISTAT nuovi, rinominati o soppressi rispetto ai file della pagina
 *   GET  segnalazioni                  norme modificate e promemoria per le tabelle che si aggiornano a mano
 *   POST verifica-fonte                {chiave}: scaricamento o verifica immediata di una banca dati (solo gestore)
 *   POST conferma-segnalazione         {chiave, esito}: tabella verificata, la segnalazione sparisce (solo gestore)
 *   POST aggiorna-giurisprudenza       scarica le rassegne e le massime nuove e rifà l'indice (solo gestore, in background)
 *   POST carica-rassegna               PDF di una Rassegna mensile (Content-Type application/pdf), se il sito non è raggiungibile (solo gestore)
 */
public class StrumentiServlet extends HttpServlet {
    private static final long serialVersionUID = 1L;
    private static final Logger LOG = Logger.getLogger(StrumentiServlet.class.getName());
    private static final int MAX_CORPO = 1 << 20;

    private Archivio archivio() { return (Archivio) getServletContext().getAttribute(Avvio.ARCHIVIO); }
    private Aggiornatore aggiornatore() { return (Aggiornatore) getServletContext().getAttribute(Avvio.AGGIORNATORE); }
    private volatile Geocoding geocoding;
    private Geocoding geocoding() {
        if (geocoding == null) { Configurazione c = cfg(); geocoding = new Geocoding(c.openapiFileToken, c.cartellaDati.resolve("openapi-conteggio.json"), c.openapiLimite, Math.min(c.timeoutSecondi, 20)); }
        return geocoding;
    }
    private Comuni comuni() { return (Comuni) getServletContext().getAttribute(Avvio.COMUNI); }
    private Giurisprudenza giur() { return (Giurisprudenza) getServletContext().getAttribute(Avvio.GIURISPRUDENZA); }
    private Configurazione cfg() { return (Configurazione) getServletContext().getAttribute(Avvio.CONFIG); }

    @Override
    protected void doGet(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            Archivio a = pronto();
            String p = percorso(req);
            if (p.equals("tabelle")) {
                String utente = utente(req);
                if (utente == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto: accedi al software e riprova"); return; }
                StringBuilder b = new StringBuilder("{\"utente\":").append(Json.scrivi(utente == null ? "" : utente)).append(",\"gestore\":").append(gestore(req)).append(",\"versione\":").append(a.versione()).append(",\"tabelle\":").append(a.tabelleJson()).append('}');
                invia(res, 200, b.toString());
            } else if (p.equals("versione")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                invia(res, 200, "{\"versione\":" + a.versione() + "}");
            } else if (p.equals("registro")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                int limite = 200;
                try { limite = Math.max(1, Math.min(5000, Integer.parseInt(req.getParameter("limite")))); } catch (Exception e) { /* valore predefinito */ }
                Map<String, Object> o = new LinkedHashMap<String, Object>();
                o.put("voci", a.registro(req.getParameter("tabella"), limite));
                invia(res, 200, Json.scrivi(o));
            } else if (p.equals("vies")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String paese = String.valueOf(req.getParameter("paese")).trim().toUpperCase();
                String numero = String.valueOf(req.getParameter("numero")).trim().toUpperCase().replaceAll("[\\s.\\-]", "");
                if (!paese.matches("[A-Z]{2}") || !numero.matches("[A-Z0-9+*]{2,14}")) { errore(res, 400, "Paese o numero non validi"); return; }
                Map<String, Object> vr = Vies.verifica(paese, numero, cfg().timeoutSecondi);
                if (vr.get("errore") != null) StatoFonti.errore("vies", String.valueOf(vr.get("errore"))); else StatoFonti.ok("vies");
                invia(res, 200, Json.scrivi(vr));
            } else if (p.equals("civico")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String com = String.valueOf(req.getParameter("comune")).trim().toUpperCase(), via = String.valueOf(req.getParameter("via")).trim();
                String civ = String.valueOf(req.getParameter("civico")).trim(), esp = req.getParameter("esponente") == null ? "" : req.getParameter("esponente").trim();
                if (!com.matches("[A-Z]\\d{3}") || via.length() < 2 || via.length() > 200 || !civ.matches("\\d{1,5}") || esp.length() > 10) { errore(res, 400, "Dati non validi"); return; }
                String nome = String.valueOf(req.getParameter("nome")).trim();
                try {
                    int to = Math.min(cfg().timeoutSecondi, 20);
                    Map<String, Object> o = Anncsu.cerca(com, via, civ, esp, to);
                    StatoFonti.ok("anncsu");
                    if ("ok".equals(o.get("stato")) && o.get("lat") instanceof Double && nome.length() > 1 && nome.length() < 100) {
                        try {
                            Map<String, Object> c = Osm.capDaPosizione(String.valueOf(o.get("strada")), nome, (Double) o.get("lat"), (Double) o.get("lon"), to);
                            if (c != null) o.putAll(c);
                            StatoFonti.ok("osm");
                        } catch (IOException e) { StatoFonti.errore("osm", e.getMessage()); o.put("osm", "OpenStreetMap non raggiungibile: " + e.getMessage()); }
                    }
                    invia(res, 200, Json.scrivi(o));
                }
                catch (IOException e) { StatoFonti.errore("anncsu", e.getMessage()); LOG.log(Level.INFO, "Strumenti forensi: ANNCSU non raggiungibile", e); invia(res, 200, "{\"stato\":\"errore\",\"messaggio\":" + Json.scrivi(e.getMessage()) + "}"); }
            } else if (p.equals("normattiva")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String urn = String.valueOf(req.getParameter("urn")).trim();
                if (urn.length() > 300 || !urn.matches("urn:nir:[A-Za-z0-9.:;~!=@_\\-]+")) { errore(res, 400, "Riferimento non valido"); return; }
                try { String r = Remoto.normattiva(urn, Math.min(cfg().timeoutSecondi, 30)); StatoFonti.ok("normattiva"); invia(res, 200, r); }
                catch (IOException e) { StatoFonti.errore("normattiva", e.getMessage()); LOG.log(Level.INFO, "Strumenti forensi: Normattiva non raggiungibile", e); errore(res, 502, "Normattiva non raggiungibile: " + e.getMessage()); }
            } else if (p.equals("gleif")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String per = String.valueOf(req.getParameter("percorso")).trim();
                if (per.length() > 400 || !per.matches("/(lei-records|entity-legal-forms)[A-Za-z0-9/_.,:%&=?\\[\\]\\-]*")) { errore(res, 400, "Richiesta non valida"); return; }
                try { String r = Remoto.gleif(per, Math.min(cfg().timeoutSecondi, 20)); StatoFonti.ok("gleif"); invia(res, 200, r == null ? "{\"nontrovato\":true}" : r); }
                catch (IOException e) { StatoFonti.errore("gleif", e.getMessage()); LOG.log(Level.INFO, "Strumenti forensi: GLEIF non raggiungibile", e); errore(res, 502, "Banca dati LEI non raggiungibile: " + e.getMessage()); }
            } else if (p.equals("indice")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String j = IndiceCodici.leggi(cfg().cartellaDati.resolve("codici-indice.json"));
                invia(res, 200, j == null ? "{}" : j);
            } else if (p.equals("giurisprudenza")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                Giurisprudenza g = giur();
                if (g == null) { invia(res, 200, "{\"pronto\":false,\"tot\":{\"cass\":0,\"cost\":0}}"); return; }
                String k = String.valueOf(req.getParameter("k")), art = String.valueOf(req.getParameter("art"));
                if (!k.matches("[a-z]{1,12}") || !art.matches("[0-9a-z.]{1,24}")) { errore(res, 400, "Richiesta non valida"); return; }
                String fonte = req.getParameter("fonte"), cerca = req.getParameter("cerca"), filtro = req.getParameter("filtro");
                if (cerca != null && cerca.length() > 200) cerca = cerca.substring(0, 200);
                int da = intero(req.getParameter("da"), 0, 0, 100000), n = intero(req.getParameter("n"), 30, 1, 2000);
                invia(res, 200, Json.scrivi(g.cerca(k, art, fonte, cerca, filtro, da, n)));
            } else if (p.equals("comuni-aggiornamenti")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String j = comuni() == null ? null : comuni().leggi();
                invia(res, 200, j == null ? "{}" : j);
            } else if (p.equals("segnalazioni")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                Map<String, Object> o = new LinkedHashMap<String, Object>(); o.put("segnalazioni", Norme.segnalazioni());
                invia(res, 200, Json.scrivi(o));
            } else if (p.equals("stato-fonti")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                invia(res, 200, Json.scrivi(StatoFonti.elenco()));
            } else if (p.equals("giurisprudenza-stato")) {
                Giurisprudenza g = giur();
                invia(res, 200, g == null ? "{\"disattivata\":true}" : Json.scrivi(g.stato()));
            } else if (p.equals("tassazione")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String az = String.valueOf(req.getParameter("azione")), uff = String.valueOf(req.getParameter("ufficio")).trim().toUpperCase();
                int to = Math.min(cfg().timeoutSecondi, 30);
                try {
                    Map<String, Object> o = new LinkedHashMap<String, Object>();
                    if (az.equals("uffici")) { o.put("stato", "ok"); o.put("uffici", Tassazione.uffici(to)); }
                    else if (az.equals("estremi")) {
                        if (!uff.matches("[A-Z0-9]{3}")) { errore(res, 400, "Ufficio non valido"); return; }
                        o.put("stato", "ok"); o.putAll(Tassazione.estremi(uff, to));
                    } else if (az.equals("atto")) {
                        String ente = String.valueOf(req.getParameter("ente")).trim(), anno = String.valueOf(req.getParameter("anno")).trim();
                        String nat = String.valueOf(req.getParameter("natura")).trim().toUpperCase(), num = String.valueOf(req.getParameter("numero")).trim();
                        String sub = req.getParameter("sub") == null ? "" : req.getParameter("sub").trim();
                        if (!uff.matches("[A-Z0-9]{3}") || !ente.matches("\\d{3}") || !anno.matches("\\d{4}") || !nat.matches("[A-Z]{2}") || !num.matches("\\d{1,9}") || !sub.matches("[A-Za-z0-9]?")) { errore(res, 400, "Estremi del provvedimento non validi"); return; }
                        o = Tassazione.atto(uff, ente, anno, nat, num, sub, to);
                    } else { errore(res, 400, "Azione non valida"); return; }
                    if ("errore".equals(o.get("stato"))) StatoFonti.errore("ade", String.valueOf(o.get("messaggio"))); else StatoFonti.ok("ade");
                    invia(res, 200, Json.scrivi(o));
                } catch (IOException e) { StatoFonti.errore("ade", e.getMessage()); LOG.log(Level.INFO, "Strumenti forensi: servizio AdE tassazione atti giudiziari non raggiungibile", e); invia(res, 200, "{\"stato\":\"errore\",\"messaggio\":" + Json.scrivi(e.getMessage()) + "}"); }
            } else if (p.equals("osm")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String q = String.valueOf(req.getParameter("q")).replaceAll("[\\p{Cntrl}]", " ").trim();
                if (q.length() < 3 || q.length() > 300) { errore(res, 400, "Indirizzo non valido"); return; }
                try { Map<String, Object> o = new LinkedHashMap<String, Object>(); o.put("stato", "ok"); o.put("risultati", Osm.indirizzi(q, Math.min(cfg().timeoutSecondi, 20))); StatoFonti.ok("osm"); invia(res, 200, Json.scrivi(o)); }
                catch (IOException e) { StatoFonti.errore("osm", e.getMessage()); invia(res, 200, "{\"stato\":\"errore\",\"messaggio\":" + Json.scrivi(e.getMessage()) + "}"); }
            } else if (p.equals("cap")) {
                if (utente(req) == null && cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto"); return; }
                String ind = String.valueOf(req.getParameter("indirizzo")).replaceAll("[\\p{Cntrl}]", " ").trim();
                if (ind.length() < 3 || ind.length() > 300) { errore(res, 400, "Indirizzo non valido"); return; }
                try {
                    Map<String, Object> o = geocoding().cerca(ind);
                    Object st = o.get("stato");
                    if ("ok".equals(st) || "non_trovato".equals(st)) StatoFonti.ok("openapi");
                    else if ("errore".equals(st) || "non_autorizzato".equals(st)) StatoFonti.errore("openapi", "non_autorizzato".equals(st) ? "token non autorizzato" : String.valueOf(o.get("messaggio")));
                    invia(res, 200, Json.scrivi(o));
                }
                catch (IOException e) { StatoFonti.errore("openapi", e.getMessage()); LOG.log(Level.INFO, "Strumenti forensi: Openapi Geocoding non raggiungibile", e); invia(res, 200, "{\"stato\":\"errore\",\"messaggio\":" + Json.scrivi(e.getMessage()) + "}"); }
            } else errore(res, 404, "Servizio inesistente");
        } catch (IllegalStateException e) {
            errore(res, 503, e.getMessage());
        } catch (IOException e) {
            StatoFonti.errore("vies", e.getMessage());
            LOG.log(Level.INFO, "Strumenti forensi: VIES non raggiungibile", e);
            errore(res, 502, "Archivio VIES non raggiungibile: " + e.getMessage());
        } catch (Exception e) {
            LOG.log(Level.WARNING, "Strumenti forensi: errore", e);
            errore(res, 500, "Errore interno: " + e.getMessage());
        }
    }

    @Override
    protected void doPost(HttpServletRequest req, HttpServletResponse res) throws IOException {
        try {
            Archivio a = pronto();
            if (!stessaOrigine(req)) { errore(res, 403, "Richiesta da un'origine non ammessa"); return; }
            String ct = req.getContentType();
            boolean pdf = percorso(req).equals("carica-rassegna") && ct != null && ct.toLowerCase().startsWith("application/pdf");
            if (!pdf && (ct == null || !ct.toLowerCase().startsWith("application/json"))) { errore(res, 415, "Formato della richiesta non valido"); return; }
            String utente = utente(req);
            if (utente == null) {
                if (cfg().richiediUtente) { errore(res, 401, "Utente non riconosciuto: le modifiche richiedono l'accesso al software"); return; }
                utente = "utente sconosciuto";
            }
            if (!gestore(req)) { errore(res, 403, "Solo il gestore del software può modificare le tabelle di riferimento"); return; }
            String[] p = percorso(req).split("/");
            if (p.length == 3 && p[0].equals("tabelle") && p[2].equals("righe")) {
                Map<String, Object> corpo = Json.oggetto(leggiCorpo(req));
                Map<String, Object> voce = a.modifica(p[1], corpo, utente);
                invia(res, 200, "{\"tabella\":" + a.tabellaJson(p[1]) + ",\"voce\":" + Json.scrivi(voce) + "}");
            } else if (p.length == 1 && p[0].equals("verifica-fonte")) {
                String k = String.valueOf(Json.oggetto(leggiCorpo(req)).get("chiave"));
                Map<String, Object> o = new LinkedHashMap<String, Object>();
                o.put("esito", verificaFonte(k));
                o.putAll(StatoFonti.elenco());
                invia(res, 200, Json.scrivi(o));
            } else if (p.length == 1 && p[0].equals("conferma-segnalazione")) {
                Map<String, Object> c = Json.oggetto(leggiCorpo(req));
                Norme.conferma(String.valueOf(c.get("chiave")), c.get("esito") == null ? null : String.valueOf(c.get("esito")));
                Map<String, Object> o = new LinkedHashMap<String, Object>(); o.put("segnalazioni", Norme.segnalazioni());
                invia(res, 200, Json.scrivi(o));
            } else if (p.length == 1 && p[0].equals("aggiorna-giurisprudenza")) {
                Giurisprudenza g = giur();
                if (g == null) { errore(res, 400, "La giurisprudenza è disattivata (strumenti.giurisprudenza)"); return; }
                g.avvia(true);
                invia(res, 200, Json.scrivi(g.stato()));
            } else if (p.length == 1 && p[0].equals("carica-rassegna")) {
                Giurisprudenza g = giur();
                if (g == null) { errore(res, 400, "La giurisprudenza è disattivata (strumenti.giurisprudenza)"); return; }
                if (!pdf) { errore(res, 415, "Serve un file PDF"); return; }
                java.io.ByteArrayOutputStream b = new java.io.ByteArrayOutputStream();
                try (java.io.InputStream in = req.getInputStream()) { byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) { b.write(buf, 0, n); if (b.size() > (80 << 20)) { errore(res, 413, "PDF troppo grande"); return; } } }
                invia(res, 200, Json.scrivi(g.carica(b.toByteArray())));
            } else if (p.length == 1 && p[0].equals("aggiorna-indice")) {
                invia(res, 200, Json.scrivi(IndiceCodici.aggiorna(a.cartella().resolve("codici-indice.json"), cfg().timeoutSecondi)));
            } else if (p.length == 2 && p[0].equals("aggiorna")) {
                Aggiornatore ag = aggiornatore();
                if (!ag.automatica(p[1])) { errore(res, 400, "Questa tabella si aggiorna solo a mano"); return; }
                Archivio.Esito es = ag.aggiorna(p[1]);
                Map<String, Object> o = new LinkedHashMap<String, Object>();
                o.put("esito", es.testo()); o.put("voci", es.voci);
                invia(res, 200, "{\"tabella\":" + a.tabellaJson(p[1]) + "," + Json.scrivi(o).substring(1));
            } else errore(res, 404, "Servizio inesistente");
        } catch (IllegalArgumentException e) {
            errore(res, 400, e.getMessage());
        } catch (IllegalStateException e) {
            errore(res, 503, e.getMessage());
        } catch (IOException e) {
            LOG.log(Level.WARNING, "Strumenti forensi: errore", e);
            errore(res, 502, "Operazione non riuscita: " + e.getMessage());
        } catch (Exception e) {
            LOG.log(Level.WARNING, "Strumenti forensi: errore", e);
            errore(res, 500, "Errore interno: " + e.getMessage());
        }
    }

    /** Scaricamento o verifica immediata di una banca dati dal pannello di gestione; l'esito finisce in StatoFonti. */
    private String verificaFonte(String k) {
        int to = Math.min(cfg().timeoutSecondi, 30);
        try {
            switch (k) {
                case "bce": case "foi": return aggiornatore().aggiorna(k).testo();
                case "indice": { Map<String, Object> r = IndiceCodici.aggiorna(cfg().cartellaDati.resolve("codici-indice.json"), cfg().timeoutSecondi); return "Indice aggiornato: " + r.get("testi") + " testi, " + r.get("articoliNuovi") + " articoli nuovi"; }
                case "comuni": { Map<String, Object> r = comuni().aggiorna(); return r.containsKey("errore") ? "Non riuscito: " + r.get("errore") : "Comuni ISTAT: " + r.get("comuni") + "; nuovi " + r.get("nuovi") + ", rinominati o cambiati di provincia " + r.get("modificati") + ", soppressi " + r.get("soppressi"); }
                case "norme": { Map<String, Object> r = Norme.verifica(to); return "Articoli controllati su Normattiva: " + r.get("articoli") + (((java.util.List<?>) r.get("errori")).isEmpty() ? "" : "; errori: " + r.get("errori")); }
                case "cassazione": case "costituzionale": { Giurisprudenza g = giur(); if (g == null) return "La giurisprudenza è disattivata"; return g.avvia(true) ? "Scaricamento della giurisprudenza avviato" : "Scaricamento della giurisprudenza già in corso"; }
                case "normattiva": { long n = 1 + (System.currentTimeMillis() / 60000) % 2900; Remoto.normattiva("urn:nir:stato:regio.decreto:1942-03-16;262:2~art" + n, to); StatoFonti.ok(k); return "Normattiva risponde"; }
                case "vies": { Map<String, Object> r = Vies.verifica("IT", "00484960588", to); if (r.get("errore") != null) { StatoFonti.errore(k, String.valueOf(r.get("errore"))); return "Non riuscita: " + r.get("errore"); } StatoFonti.ok(k); return "VIES risponde"; }
                case "gleif": { Remoto.gleif("/lei-records?filter%5Bentity.registeredAs%5D=00484960588&page%5Bsize%5D=1", to); StatoFonti.ok(k); return "Banca dati LEI risponde"; }
                case "anncsu": { Anncsu.cerca("F839", "Via Domenico Fontana", "22", "", to); StatoFonti.ok(k); return "ANNCSU risponde"; }
                case "osm": { Osm.indirizzi("Via Domenico Fontana 22, Napoli", to); StatoFonti.ok(k); return "OpenStreetMap risponde"; }
                case "openapi": {
                    if (!geocoding().configurato()) return "Token Openapi non installato: la ricerca CAP usa le altre fonti";
                    Map<String, Object> r = geocoding().cerca("Via Domenico Fontana 22, Napoli"); Object st = r.get("stato");
                    if ("ok".equals(st) || "non_trovato".equals(st)) { StatoFonti.ok(k); return "Openapi risponde (una ricerca usata dalla quota gratuita)"; }
                    if ("esaurito".equals(st)) return "Quota gratuita del mese esaurita";
                    StatoFonti.errore(k, String.valueOf(r.get("messaggio") != null ? r.get("messaggio") : st)); return "Non riuscita: " + st;
                }
                case "ade": { Tassazione.uffici(to); StatoFonti.ok(k); return "Agenzia delle Entrate risponde"; }
                default: throw new IllegalArgumentException("Banca dati sconosciuta: " + k);
            }
        } catch (IOException e) {
            if (!k.equals("bce") && !k.equals("foi") && !k.equals("indice")) StatoFonti.errore(k, e.getMessage());
            return "Non riuscita: " + e.getMessage();
        }
    }

    private static int intero(String v, int predefinito, int min, int max) {
        try { return Math.max(min, Math.min(max, Integer.parseInt(v.trim()))); } catch (Exception e) { return predefinito; }
    }

    private Archivio pronto() {
        Archivio a = archivio();
        if (a == null) throw new IllegalStateException("Archivio non disponibile: controlla il log di Tomcat (Strumenti forensi)");
        return a;
    }

    private static String percorso(HttpServletRequest req) {
        String p = req.getPathInfo();
        if (p == null) return "";
        while (p.startsWith("/")) p = p.substring(1);
        while (p.endsWith("/")) p = p.substring(0, p.length() - 1);
        return p;
    }

    /** Nome dell'utente collegato: attributo di sessione configurato (anche «oggetto.proprieta»), poi l'utente del container. */
    String utente(HttpServletRequest req) {
        String attr = cfg().attributoUtente;
        if (!attr.isEmpty()) {
            HttpSession s = req.getSession(false);
            if (s != null) {
                String[] parti = attr.split("\\.");
                Object o = s.getAttribute(parti[0]);
                for (int k = 1; k < parti.length && o != null; k++) o = proprieta(o, parti[k]);
                if (o != null && !o.toString().trim().isEmpty()) return o.toString().trim();
            }
        }
        if (req.getRemoteUser() != null) return req.getRemoteUser();
        if (req.getUserPrincipal() != null) return req.getUserPrincipal().getName();
        return null;
    }

    /** Il gestore si riconosce dal ruolo del container, da un attributo di sessione o da un elenco di nomi utente. */
    boolean gestore(HttpServletRequest req) {
        Configurazione c = cfg();
        if (!c.ruoloGestore.isEmpty() && req.isUserInRole(c.ruoloGestore)) return true;
        if (!c.attributoGestore.isEmpty()) {
            HttpSession s = req.getSession(false);
            if (s != null) {
                String[] parti = c.attributoGestore.split("\\.");
                Object o = s.getAttribute(parti[0]);
                for (int k = 1; k < parti.length && o != null; k++) o = proprieta(o, parti[k]);
                if (o != null) {
                    String x = o.toString().trim().toLowerCase();
                    if (c.valoriGestore.isEmpty() ? (x.equals("true") || x.equals("1") || x.equals("si") || x.equals("sì")) : c.valoriGestore.contains(x)) return true;
                }
            }
        }
        String u = utente(req);
        return u != null && c.utentiGestori.contains(u.trim().toLowerCase());
    }

    @SuppressWarnings("rawtypes")
    private static Object proprieta(Object o, String nome) {
        if (o instanceof Map) return ((Map) o).get(nome);
        String n = Character.toUpperCase(nome.charAt(0)) + nome.substring(1);
        for (String m : new String[] { "get" + n, "is" + n, nome }) {
            try { Method mt = o.getClass().getMethod(m); return mt.invoke(o); } catch (Exception e) { /* provo il successivo */ }
        }
        return null;
    }

    private static boolean stessaOrigine(HttpServletRequest req) {
        String origin = req.getHeader("Origin");
        if (origin == null || origin.equals("null")) return origin == null;
        try {
            URI u = new URI(origin);
            String host = req.getHeader("Host");
            if (host == null) return true;
            String h = u.getHost() + (u.getPort() > 0 ? ":" + u.getPort() : "");
            return host.equalsIgnoreCase(h) || host.equalsIgnoreCase(u.getHost());
        } catch (Exception e) { return false; }
    }

    private static String leggiCorpo(HttpServletRequest req) throws IOException {
        req.setCharacterEncoding("UTF-8");
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = req.getReader()) {
            char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > MAX_CORPO) throw new IllegalArgumentException("Richiesta troppo grande"); }
        }
        return b.toString();
    }

    private static void invia(HttpServletResponse res, int stato, String json) throws IOException {
        res.setStatus(stato);
        res.setContentType("application/json;charset=UTF-8");
        res.setHeader("Cache-Control", "no-store");
        res.setHeader("X-Content-Type-Options", "nosniff");
        res.getWriter().write(json);
    }

    private static void errore(HttpServletResponse res, int stato, String msg) throws IOException {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("errore", msg);
        invia(res, stato, Json.scrivi(o));
    }
}
