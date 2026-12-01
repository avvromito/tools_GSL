package it.gsl.strumenti;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Esito dell'ultimo tentativo di scaricamento o aggiornamento per ciascuna banca dati esterna.
 * Un errore resta segnalato finché un tentativo successivo non va a buon fine. Salvato in stato-fonti.json.
 */
final class StatoFonti {
    private static final Logger LOG = Logger.getLogger(StatoFonti.class.getName());
    /** chiave -> {nome, quando si usa} */
    static final String[][] FONTI = {
        { "bce", "Tassi BCE (data-api.ecb.europa.eu)", "ogni giorno" },
        { "foi", "Indice FOI ISTAT (esploradati.istat.it)", "ogni giorno" },
        { "comuni", "Comuni ISTAT: nuovi, rinominati, soppressi (www.istat.it, situas-servizi.istat.it)", "ogni settimana" },
        { "indice", "Indice degli articoli dei codici (www.normattiva.it)", "ogni settimana" },
        { "norme", "Norme delle tabelle da aggiornare a mano (api.normattiva.it)", "ogni settimana" },
        { "cassazione", "Rassegna mensile della Cassazione (www.cortedicassazione.it)", "ogni settimana" },
        { "costituzionale", "Massime della Corte costituzionale (dati.cortecostituzionale.it)", "ogni settimana" },
        { "normattiva", "Testi dei codici (api.normattiva.it)", "quando si apre un articolo" },
        { "vies", "Archivio VIES delle partite IVA (ec.europa.eu)", "quando si verifica una partita IVA" },
        { "gleif", "Banca dati LEI delle imprese (api.gleif.org)", "quando si verifica una partita IVA" },
        { "anncsu", "Numeri civici ANNCSU (anncsu.open.agenziaentrate.gov.it)", "quando si cerca un CAP" },
        { "osm", "OpenStreetMap (nominatim.openstreetmap.org)", "quando si cerca un CAP" },
        { "openapi", "Openapi Geocoding (geocoding.openapi.it)", "quando si cerca un CAP, se c'è il token" },
        { "ade", "Agenzia delle Entrate, tassazione degli atti giudiziari (www1.agenziaentrate.gov.it)", "quando si verifica l'imposta di registro" },
    };
    private static Path file;
    private static final Map<String, Map<String, Object>> STATO = new LinkedHashMap<String, Map<String, Object>>();
    private static long ultimoSalvataggio;

    private StatoFonti() { }

    @SuppressWarnings("unchecked")
    static synchronized void inizia(Path cartellaDati) {
        file = cartellaDati.resolve("stato-fonti.json");
        try {
            if (Files.isRegularFile(file)) for (Map.Entry<String, Object> e : Json.oggetto(new String(Files.readAllBytes(file), StandardCharsets.UTF_8)).entrySet())
                if (e.getValue() instanceof Map) STATO.put(e.getKey(), (Map<String, Object>) e.getValue());
        } catch (Exception e) { LOG.log(Level.WARNING, "Strumenti forensi: stato delle banche dati illeggibile, si riparte da zero", e); }
    }

    /** Tentativo riuscito: l'eventuale segnalazione di errore si toglie. */
    static synchronized void ok(String chiave) {
        Map<String, Object> s = voce(chiave);
        boolean cambia = !"ok".equals(s.get("stato"));
        String ora = adesso();
        s.put("stato", "ok"); s.put("ultimoTentativo", ora); s.put("ultimoOk", ora);
        s.remove("messaggio"); s.remove("erroreDal"); s.remove("tentativiFalliti");
        salva(cambia);
    }

    /** Tentativo non riuscito: resta segnalato fino al prossimo tentativo riuscito. */
    static synchronized void errore(String chiave, String messaggio) {
        Map<String, Object> s = voce(chiave);
        String ora = adesso();
        if (!"errore".equals(s.get("stato"))) { s.put("erroreDal", ora); s.put("tentativiFalliti", 0); }
        s.put("stato", "errore"); s.put("ultimoTentativo", ora);
        s.put("messaggio", messaggio == null || messaggio.trim().isEmpty() ? "errore sconosciuto" : messaggio.trim());
        Object n = s.get("tentativiFalliti"); s.put("tentativiFalliti", (n instanceof Number ? ((Number) n).intValue() : 0) + 1);
        salva(true);
    }

    /** Tutte le banche dati, nell'ordine dell'elenco, con l'esito dell'ultimo tentativo. */
    static synchronized Map<String, Object> elenco() {
        List<Object> l = new ArrayList<Object>();
        int errori = 0;
        for (String[] f : FONTI) {
            Map<String, Object> o = new LinkedHashMap<String, Object>();
            o.put("chiave", f[0]); o.put("nome", f[1]); o.put("uso", f[2]);
            Map<String, Object> s = STATO.get(f[0]);
            if (s != null) o.putAll(s); else o.put("stato", "mai");
            if ("errore".equals(o.get("stato"))) errori++;
            l.add(o);
        }
        Map<String, Object> r = new LinkedHashMap<String, Object>();
        r.put("errori", errori); r.put("fonti", l);
        return r;
    }

    private static Map<String, Object> voce(String chiave) { return STATO.computeIfAbsent(chiave, k -> new LinkedHashMap<String, Object>()); }

    /** Salva subito se lo stato cambia, altrimenti al massimo ogni dieci minuti (le richieste degli utenti sono frequenti). */
    private static void salva(boolean subito) {
        if (file == null || (!subito && System.currentTimeMillis() - ultimoSalvataggio < 600000)) return;
        try {
            Files.createDirectories(file.getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            Files.write(tmp, Json.scrivi(STATO).getBytes(StandardCharsets.UTF_8));
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            ultimoSalvataggio = System.currentTimeMillis();
        } catch (IOException e) { LOG.log(Level.WARNING, "Strumenti forensi: stato delle banche dati non salvato", e); }
    }

    private static String adesso() { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome")); return f.format(new Date()); }
}
