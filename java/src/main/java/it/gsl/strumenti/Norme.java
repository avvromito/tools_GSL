package it.gsl.strumenti;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Calendar;
import java.util.Date;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TimeZone;
import java.util.logging.Level;
import java.util.logging.Logger;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Segnalazioni per le tabelle che si correggono a mano:
 *  - sorveglianza delle norme: ogni settimana si chiede a Normattiva la data di vigenza dell'ultima versione degli articoli su
 *    cui si basa la tabella (anche se futura); se è successiva all'ultima verifica della tabella, si segnala;
 *  - promemoria: ogni anno per i valori che cambiano con il decreto annuale; per i parametri forensi, nuovo decreto ogni due
 *    anni (art. 11, comma 5, D.Lgs. 216/2026).
 * Una segnalazione sparisce quando il gestore conferma di aver verificato la tabella. Stato in norme-stato.json.
 */
final class Norme {
    private static final Logger LOG = Logger.getLogger(Norme.class.getName());
    /** tabella -> titolo, data dell'ultima verifica fatta nel preparare i dati (AAAAMMGG), articoli {etichetta, urn} */
    static final Object[][] TABELLE = {
        { "contributo_unificato", "Contributo unificato", "20261128", new String[][] {
            { "art. 9 D.P.R. 115/2002", "decreto.del.presidente.della.repubblica:2002-05-30;115~art9" },
            { "art. 13 D.P.R. 115/2002", "decreto.del.presidente.della.repubblica:2002-05-30;115~art13" },
            { "art. 30 D.P.R. 115/2002", "decreto.del.presidente.della.repubblica:2002-05-30;115~art30" } } },
        { "imposta_registro", "Imposta di registro", "20270101", new String[][] {
            { "art. 8 Tariffa parte I D.P.R. 131/1986", "decreto.del.presidente.della.repubblica:1986-04-26;131:1~art8" },
            { "art. 37 D.P.R. 131/1986", "decreto.del.presidente.della.repubblica:1986-04-26;131~art37" } } },
        { "sospensione_feriale", "Sospensione feriale dei termini", "20261128", new String[][] {
            { "art. 1 L. 742/1969", "legge:1969-10-07;742~art1" } } },
        { "festivita", "Festività nazionali", "20261128", new String[][] {
            { "art. 2 L. 260/1949", "legge:1949-05-27;260~art2" } } },
        { "termini_legge", "Termini di legge", "20261128", new String[][] {
            { "art. 325 c.p.c.", "regio.decreto:1940-10-28;1443:1~art325" },
            { "art. 327 c.p.c.", "regio.decreto:1940-10-28;1443:1~art327" },
            { "art. 92 c.p.a.", "decreto.legislativo:2010-07-02;104:2~art92" },
            { "art. 87 D.Lgs. 175/2024 (termine lungo tributario)", "decreto.legislativo:2024-11-14;175:1~art87" },
            { "art. 105 D.Lgs. 175/2024 (termini d'impugnazione tributari)", "decreto.legislativo:2024-11-14;175:1~art105" },
            { "art. 116 D.Lgs. 175/2024 (ricorso per cassazione tributario)", "decreto.legislativo:2024-11-14;175:1~art116" } } },
        { "aliquote", "Aliquote fattura", "20261128", new String[][] {
            { "art. 34 D.Lgs. 10/2026 (IVA)", "decreto.legislativo:2026-01-19;10:1~art34" },
            { "art. 38 D.Lgs. 33/2025 (ritenuta d'acconto)", "decreto.legislativo:2025-03-24;33:1~art38" },
            { "art. 11 L. 576/1980 (contributo integrativo)", "legge:1980-09-20;576~art11" } } },
        { "usufrutto_eta", "Usufrutto vitalizio per età", "20261128", new String[][] {
            { "art. 50 D.Lgs. 123/2025", "decreto.legislativo:2025-08-01;123:1~art50" } } },
        { "parametri", "Parametri vari (interessi moratori, gratuito patrocinio)", "20261201", new String[][] {
            { "art. 5 D.Lgs. 231/2002 (maggiorazione)", "decreto.legislativo:2002-10-09;231~art5" },
            { "art. 6 D.Lgs. 231/2002 (risarcimento forfettario)", "decreto.legislativo:2002-10-09;231~art6" },
            { "art. 106-bis D.P.R. 115/2002", "decreto.del.presidente.della.repubblica:2002-05-30;115~art106bis" } } },
        { "parametri_forensi", "Parametri forensi (civili, stragiudiziali, penali)", "20261128", new String[][] {
            { "art. 11 D.Lgs. 216/2026", "decreto.legislativo:2026-11-25;216~art11" },
            { "art. 93 D.Lgs. 216/2026", "decreto.legislativo:2026-11-25;216~art93" } } },
    };
    /** Regole scritte nel programma (non in tabella): se la norma cambia serve lo sviluppatore. */
    static final Object[][] REGOLE = {
        { "quote_ereditarie", "Quote ereditarie (strumento «Quote di eredità»)", "20261201", new String[][] {
            { "art. 536 c.c.", "regio.decreto:1942-03-16;262:2~art536" }, { "art. 537 c.c.", "regio.decreto:1942-03-16;262:2~art537" },
            { "art. 538 c.c.", "regio.decreto:1942-03-16;262:2~art538" }, { "art. 540 c.c.", "regio.decreto:1942-03-16;262:2~art540" },
            { "art. 542 c.c.", "regio.decreto:1942-03-16;262:2~art542" }, { "art. 544 c.c.", "regio.decreto:1942-03-16;262:2~art544" },
            { "art. 565 c.c.", "regio.decreto:1942-03-16;262:2~art565" }, { "art. 566 c.c.", "regio.decreto:1942-03-16;262:2~art566" },
            { "art. 569 c.c.", "regio.decreto:1942-03-16;262:2~art569" }, { "art. 570 c.c.", "regio.decreto:1942-03-16;262:2~art570" },
            { "art. 571 c.c.", "regio.decreto:1942-03-16;262:2~art571" }, { "art. 581 c.c.", "regio.decreto:1942-03-16;262:2~art581" },
            { "art. 582 c.c.", "regio.decreto:1942-03-16;262:2~art582" }, { "art. 583 c.c.", "regio.decreto:1942-03-16;262:2~art583" } } },
        { "scadenze", "Scadenza nel sabato o nel giorno festivo (strumenti dei termini)", "20261201", new String[][] {
            { "art. 155 c.p.c.", "regio.decreto:1940-10-28;1443:1~art155" } } },
    };
    private static final String NORMATTIVA = "https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:";
    private static Path file;
    private static Map<String, Object> stato = new LinkedHashMap<String, Object>();

    private Norme() { }

    @SuppressWarnings("unchecked")
    static synchronized void inizia(Path cartellaDati) {
        file = cartellaDati.resolve("norme-stato.json");
        try { if (Files.isRegularFile(file)) stato = Json.oggetto(new String(Files.readAllBytes(file), StandardCharsets.UTF_8)); }
        catch (Exception e) { LOG.log(Level.WARNING, "Strumenti forensi: stato delle norme illeggibile, si riparte da zero", e); }
        stato.computeIfAbsent("verificate", k -> new LinkedHashMap<String, Object>());
        stato.computeIfAbsent("articoli", k -> new LinkedHashMap<String, Object>());
        stato.computeIfAbsent("promemoria", k -> new LinkedHashMap<String, Object>());
    }

    /** Chiede a Normattiva la data di vigenza dell'ultima versione di ogni articolo sorvegliato. */
    @SuppressWarnings("unchecked")
    static Map<String, Object> verifica(int timeout) {
        List<String> errori = new ArrayList<String>();
        Map<String, Object> nuovi = new LinkedHashMap<String, Object>();
        List<Object[]> tutte = new ArrayList<Object[]>(java.util.Arrays.asList(TABELLE)); tutte.addAll(java.util.Arrays.asList(REGOLE));
        for (Object[] t : tutte) for (String[] a : (String[][]) t[3]) {
            try {
                String r = Remoto.normattiva("urn:nir:stato:" + a[1], timeout);
                Map<String, Object> d = Json.oggetto(r), dd = d.get("data") instanceof Map ? (Map<String, Object>) d.get("data") : null;
                Map<String, Object> at = dd != null && dd.get("atto") instanceof Map ? (Map<String, Object>) dd.get("atto") : null;
                if (at == null) { errori.add(a[0] + ": non trovato su Normattiva"); continue; }
                Map<String, Object> o = new LinkedHashMap<String, Object>();
                o.put("dal", String.valueOf(at.get("articoloDataInizioVigenza")));
                o.put("estratto", estratto(String.valueOf(at.get("articoloHtml"))));
                nuovi.put(a[1], o);
            } catch (Exception e) { errori.add(a[0] + ": " + e.getMessage()); }
        }
        synchronized (Norme.class) { ((Map<String, Object>) stato.get("articoli")).putAll(nuovi); salva(); }
        if (errori.isEmpty()) StatoFonti.ok("norme"); else StatoFonti.errore("norme", String.join("; ", errori));
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("articoli", nuovi.size()); o.put("errori", errori);
        LOG.info("Strumenti forensi: verifica delle norme " + o);
        return o;
    }

    /** Segnalazioni aperte: norme modificate dopo l'ultima verifica e promemoria scaduti. */
    @SuppressWarnings("unchecked")
    static synchronized List<Map<String, Object>> segnalazioni() {
        List<Map<String, Object>> l = new ArrayList<Map<String, Object>>();
        Map<String, Object> ver = (Map<String, Object>) stato.get("verificate"), art = (Map<String, Object>) stato.get("articoli");
        for (Object[] t : TABELLE) {
            String verificata = ver.containsKey(t[0]) ? String.valueOf(ver.get(t[0])) : (String) t[2];
            List<String> cambi = new ArrayList<String>(), link = new ArrayList<String>(); String piuRecente = "";
            for (String[] a : (String[][]) t[3]) {
                Map<String, Object> x = (Map<String, Object>) art.get(a[1]);
                if (x == null) continue;
                String dal = String.valueOf(x.get("dal"));
                if (dal.matches("\\d{8}") && dal.compareTo(verificata) > 0) {
                    cambi.add(a[0] + ": nuova versione in vigore dal " + gg(dal) + (String.valueOf(x.get("estratto")).isEmpty() ? "" : " («" + x.get("estratto") + "»)"));
                    link.add(NORMATTIVA + a[1]);
                    if (dal.compareTo(piuRecente) > 0) piuRecente = dal;
                }
            }
            if (!cambi.isEmpty()) { Map<String, Object> v = voce("norma:" + t[0], (String) t[1], "Norma modificata dopo l'ultima verifica della tabella", cambi, "Tabella verificata"); v.put("link", link); l.add(v); }
        }
        for (Object[] t : REGOLE) {
            String verificata = ver.containsKey("regola:" + t[0]) ? String.valueOf(ver.get("regola:" + t[0])) : (String) t[2];
            List<String> cambi = new ArrayList<String>(), link = new ArrayList<String>();
            for (String[] a : (String[][]) t[3]) {
                Map<String, Object> x = (Map<String, Object>) art.get(a[1]);
                if (x == null) continue;
                String dal = String.valueOf(x.get("dal"));
                if (dal.matches("\\d{8}") && dal.compareTo(verificata) > 0) { cambi.add(a[0] + ": nuova versione in vigore dal " + gg(dal) + (String.valueOf(x.get("estratto")).isEmpty() ? "" : " («" + x.get("estratto") + "»)")); link.add(NORMATTIVA + a[1]); }
            }
            if (!cambi.isEmpty()) { Map<String, Object> v = voce("regola:" + t[0], (String) t[1], "Norma modificata: la regola è scritta nel programma, avvisare lo sviluppatore", cambi, "Sviluppatore avvisato"); v.put("programma", true); v.put("link", link); l.add(v); }
        }
        // promemoria annuali: dal 1° gennaio, finché la tabella non è confermata per l'anno in corso
        Map<String, Object> pm = (Map<String, Object>) stato.get("promemoria");
        String anno = new SimpleDateFormat("yyyy").format(new Date());
        for (String[] p : new String[][] {
                { "usufrutto_eta", "Usufrutto vitalizio per età", "Coefficienti dell'anno: si aggiornano con il decreto annuale sul tasso di interesse legale" },
                { "parametri", "Parametri vari", "Saggio dell'usufrutto: si aggiorna con il decreto annuale sul tasso di interesse legale" } }) {
            String fatto = pm.containsKey(p[0]) ? String.valueOf(pm.get(p[0])) : "2026";
            if (fatto.compareTo(anno) < 0) { Map<String, Object> v = voce("anno:" + p[0], p[1], "Promemoria annuale (" + anno + ")", java.util.Collections.singletonList(p[2]), "Aggiornata per il " + anno); v.put("link", java.util.Collections.singletonList(NORMATTIVA + "regio.decreto:1942-03-16;262:2~art1284")); l.add(v); }
        }
        // parametri forensi: nuovo decreto ogni due anni (art. 11, comma 5, D.Lgs. 216/2026)
        String prossimo = pm.containsKey("parametri_forensi") ? String.valueOf(pm.get("parametri_forensi")) : "20261201";
        if (oggi().compareTo(prossimo) >= 0) {
            Map<String, Object> v = voce("biennio:parametri_forensi", "Parametri forensi (civili, stragiudiziali, penali)", "Verificare se è stato adottato il nuovo decreto sui parametri",
                java.util.Collections.singletonList("L'art. 11, comma 5, del D.Lgs. 216/2026 prevede un decreto del Ministro della giustizia ogni due anni; fino ad allora restano in vigore i parametri del D.M. 55/2014 aggiornati dal D.M. 147/2022 (art. 93)."), "Nessun nuovo decreto");
            v.put("altra", "Nuovo decreto inserito");
            v.put("link", java.util.Collections.singletonList(NORMATTIVA + "decreto.legislativo:2026-11-25;216~art11"));
            l.add(v);
        }
        return l;
    }

    /** Il gestore conferma: «norma:», «anno:» o «biennio:» seguito dalla tabella; per il biennio esito «nessuno» (rimanda di 3 mesi) o «nuovo» (di 2 anni). */
    @SuppressWarnings("unchecked")
    static synchronized void conferma(String chiave, String esito) {
        String[] k = chiave.split(":", 2);
        if (k.length != 2) throw new IllegalArgumentException("Segnalazione non valida");
        Map<String, Object> ver = (Map<String, Object>) stato.get("verificate"), art = (Map<String, Object>) stato.get("articoli"), pm = (Map<String, Object>) stato.get("promemoria");
        if (k[0].equals("norma")) {
            String max = oggi();
            for (Object[] t : TABELLE) if (t[0].equals(k[1])) for (String[] a : (String[][]) t[3]) {
                Map<String, Object> x = (Map<String, Object>) art.get(a[1]);
                if (x != null && String.valueOf(x.get("dal")).compareTo(max) > 0) max = String.valueOf(x.get("dal"));   // anche le versioni future già considerate
            }
            ver.put(k[1], max);
        } else if (k[0].equals("regola")) {
            String max = oggi();
            for (Object[] t : REGOLE) if (t[0].equals(k[1])) for (String[] a : (String[][]) t[3]) {
                Map<String, Object> x = (Map<String, Object>) art.get(a[1]);
                if (x != null && String.valueOf(x.get("dal")).compareTo(max) > 0) max = String.valueOf(x.get("dal"));
            }
            ver.put("regola:" + k[1], max);
        } else if (k[0].equals("anno")) pm.put(k[1], new SimpleDateFormat("yyyy").format(new Date()));
        else if (k[0].equals("biennio")) {
            Calendar c = Calendar.getInstance(TimeZone.getTimeZone("Europe/Rome"));
            c.add(Calendar.MONTH, "nuovo".equals(esito) ? 24 : 3);
            pm.put(k[1], new SimpleDateFormat("yyyyMMdd").format(c.getTime()));
        } else throw new IllegalArgumentException("Segnalazione non valida");
        salva();
    }

    private static Map<String, Object> voce(String chiave, String tabella, String titolo, List<String> dettagli, String conferma) {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("chiave", chiave); o.put("tabella", tabella); o.put("titolo", titolo); o.put("dettagli", dettagli); o.put("conferma", conferma);
        return o;
    }

    private static final Pattern TAG = Pattern.compile("<[^>]+>");
    /** Prime parole del testo dopo «Art. N» e la rubrica, per dire in breve cosa è cambiato (es. «ARTICOLO ABROGATO DAL …»). */
    private static String estratto(String html) {
        String t = TAG.matcher(html).replaceAll(" ").replace("&nbsp;", " ").replace("&egrave;", "è").replace("&agrave;", "à").replace("&ograve;", "ò").replace("&ugrave;", "ù").replace("&igrave;", "ì").replace("&#39;", "'").replaceAll("\\s+", " ").trim();
        Matcher m = Pattern.compile("\\(\\(\\s*((?:ARTICOLO|PROVVEDIMENTO) ABROGATO[^)]*)\\)\\)").matcher(t);
        if (m.find()) return m.group(1).trim();
        return "";
    }

    private static String gg(String d) { return d.substring(6, 8) + "/" + d.substring(4, 6) + "/" + d.substring(0, 4); }
    private static String oggi() { SimpleDateFormat f = new SimpleDateFormat("yyyyMMdd"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome")); return f.format(new Date()); }

    private static void salva() {
        if (file == null) return;
        try {
            Files.createDirectories(file.getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            Files.write(tmp, Json.scrivi(stato).getBytes(StandardCharsets.UTF_8));
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
        } catch (IOException e) { LOG.log(Level.WARNING, "Strumenti forensi: stato delle norme non salvato", e); }
    }
}
