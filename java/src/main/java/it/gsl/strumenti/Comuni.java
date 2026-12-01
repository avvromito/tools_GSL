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
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.logging.Logger;

/**
 * Comuni nuovi, rinominati o soppressi dopo la preparazione dei file della pagina (codici-catastali.json, cap-comuni.json),
 * ricavati dall'elenco ISTAT dei comuni e dalle variazioni amministrative (SITUAS). Il risultato, comuni-aggiornamenti.json
 * nella cartella dei dati, si aggiunge ai file della pagina: codice fiscale e ricerche per comune vedono i comuni nuovi, la
 * competenza territoriale di un comune nuovo è quella del comune d'origine, e si segnalano i comuni nuovi senza CAP.
 */
final class Comuni {
    private static final Logger LOG = Logger.getLogger(Comuni.class.getName());
    static final String ELENCO = "https://www.istat.it/storage/codici-unita-amministrative/Elenco-comuni-italiani.csv";
    static final String SITUAS = "https://situas-servizi.istat.it/publish/reportspooljson?pfun=%d&pdata=01/01/2026&pdatada=01/01/1991&pdataa=%s";
    private final Path file;
    private final byte[] baseCodici, baseCap;
    private final int timeout;

    Comuni(Path cartellaDati, byte[] baseCodici, byte[] baseCap, int timeout) {
        this.file = cartellaDati.resolve("comuni-aggiornamenti.json"); this.baseCodici = baseCodici; this.baseCap = baseCap; this.timeout = timeout;
    }

    String leggi() { try { return Files.isRegularFile(file) ? new String(Files.readAllBytes(file), StandardCharsets.UTF_8) : null; } catch (IOException e) { return null; } }

    boolean daAggiornare() {
        try { return !Files.isRegularFile(file) || System.currentTimeMillis() - Files.getLastModifiedTime(file).toMillis() > 6L * 24 * 3600 * 1000; }
        catch (IOException e) { return true; }
    }

    @SuppressWarnings("unchecked")
    synchronized Map<String, Object> aggiorna() {
        try {
            if (baseCodici == null) throw new IOException("file codici-catastali.json della pagina non trovato");
            // elenco ISTAT dei comuni attuali (CSV con separatore «;», codifica ISO-8859-1)
            String csv = new String(Massimario.scarica(ELENCO, timeout, 30 << 20), StandardCharsets.ISO_8859_1);
            Map<String, String[]> attuali = new LinkedHashMap<String, String[]>();
            List<List<String>> righe = csv(csv);
            for (int i = 1; i < righe.size(); i++) {
                List<String> x = righe.get(i);
                if (x.size() < 20 || !x.get(19).trim().matches("[A-Z]\\d{3}")) continue;
                String nome = x.get(6).trim().isEmpty() ? x.get(5).trim() : x.get(6).trim();
                attuali.put(x.get(19).trim(), new String[] { nome, x.get(14).trim() });
            }
            if (attuali.size() < 7000) throw new IOException("elenco ISTAT incompleto (" + attuali.size() + " comuni)");
            String oggi = new SimpleDateFormat("dd/MM/yyyy").format(new Date());
            Map<String, String> confluiti = new LinkedHashMap<String, String>();
            Map<String, Set<String>> origini = new LinkedHashMap<String, Set<String>>();
            for (Object o : situas(98, oggi)) { Map<String, Object> r = (Map<String, Object>) o; String c = s(r.get("COD_CATASTO")), in = s(r.get("COD_CATASTO_REL")); confluiti.put(c, in); origini.computeIfAbsent(in, z -> new LinkedHashSet<String>()).add(c); }
            for (Object o : situas(100, oggi)) { Map<String, Object> r = (Map<String, Object>) o; origini.computeIfAbsent(s(r.get("COD_CATASTO")), z -> new LinkedHashSet<String>()).add(s(r.get("COD_CATASTO_REL"))); }
            // confronto con i file della pagina
            Map<String, Object[]> base = new LinkedHashMap<String, Object[]>();
            for (Object o : (List<Object>) Json.oggetto(new String(baseCodici, StandardCharsets.UTF_8)).get("comuni")) { List<Object> c = (List<Object>) o; base.put(s(c.get(0)), new Object[] { s(c.get(1)), s(c.get(2)), ((Number) c.get(3)).intValue() }); }
            Map<String, Object> cap = baseCap == null ? new LinkedHashMap<String, Object>() : (Map<String, Object>) Json.oggetto(new String(baseCap, StandardCharsets.UTF_8)).get("comuni");
            List<Object> nuovi = new ArrayList<Object>(), modificati = new ArrayList<Object>(), soppressi = new ArrayList<Object>(), senzaCap = new ArrayList<Object>();
            for (Map.Entry<String, String[]> e : attuali.entrySet()) {
                Object[] b = base.get(e.getKey());
                String c = e.getKey(), n = e.getValue()[0], p = e.getValue()[1];
                if (b == null || ((Integer) b[2]) != 0) {
                    Map<String, Object> v = new LinkedHashMap<String, Object>();
                    List<String> da = new ArrayList<String>(); for (String x : origini.getOrDefault(c, new LinkedHashSet<String>())) if (!x.equals(c)) da.add(x);
                    v.put("c", c); v.put("n", n); v.put("p", p); v.put("da", da);
                    nuovi.add(v);
                    if (!cap.containsKey(c)) senzaCap.add(c + " " + n + " (" + p + ")");
                } else if (!uguale(n, (String) b[0]) || !p.equals(b[1])) {
                    Map<String, Object> v = new LinkedHashMap<String, Object>(); v.put("c", c); v.put("n", n); v.put("p", p); v.put("prima", b[0] + " (" + b[1] + ")");
                    modificati.add(v);
                }
            }
            for (Map.Entry<String, Object[]> e : base.entrySet()) {
                if (((Integer) e.getValue()[2]) != 0 || attuali.containsKey(e.getKey())) continue;
                Map<String, Object> v = new LinkedHashMap<String, Object>(); v.put("c", e.getKey()); v.put("n", e.getValue()[0]); v.put("in", confluiti.getOrDefault(e.getKey(), ""));
                soppressi.add(v);
            }
            Map<String, Object> out = new LinkedHashMap<String, Object>();
            SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome"));
            out.put("aggiornato", f.format(new Date())); out.put("fonte", "ISTAT, Elenco dei comuni italiani e variazioni amministrative (SITUAS), licenza CC BY 4.0");
            out.put("nuovi", nuovi); out.put("modificati", modificati); out.put("soppressi", soppressi); out.put("senzaCap", senzaCap);
            Files.createDirectories(file.getParent());
            Path tmp = file.resolveSibling(file.getFileName() + ".tmp");
            Files.write(tmp, Json.scrivi(out).getBytes(StandardCharsets.UTF_8));
            Files.move(tmp, file, StandardCopyOption.REPLACE_EXISTING);
            StatoFonti.ok("comuni");
            Map<String, Object> esito = new LinkedHashMap<String, Object>();
            esito.put("comuni", attuali.size()); esito.put("nuovi", nuovi.size()); esito.put("modificati", modificati.size()); esito.put("soppressi", soppressi.size()); esito.put("senzaCap", senzaCap.size());
            LOG.info("Strumenti forensi: comuni ISTAT " + esito);
            return esito;
        } catch (Exception e) {
            StatoFonti.errore("comuni", e.getMessage());
            Map<String, Object> esito = new LinkedHashMap<String, Object>(); esito.put("errore", e.getMessage());
            return esito;
        }
    }

    @SuppressWarnings("unchecked")
    private List<Object> situas(int pfun, String oggi) throws IOException {
        Object r = Json.oggetto(new String(Massimario.scarica(String.format(SITUAS, pfun, oggi), timeout, 20 << 20), StandardCharsets.UTF_8)).get("resultset");
        if (!(r instanceof List)) throw new IOException("risposta ISTAT SITUAS non valida");
        return (List<Object>) r;
    }

    private static String s(Object o) { return o == null ? "" : String.valueOf(o).trim(); }
    private static boolean uguale(String a, String b) { return a.replaceAll("[^\\p{L}]", "").equalsIgnoreCase(b.replaceAll("[^\\p{L}]", "")); }

    /** CSV con separatore «;» e campi tra virgolette (anche su più righe). */
    static List<List<String>> csv(String t) {
        List<List<String>> out = new ArrayList<List<String>>(); List<String> r = new ArrayList<String>(); StringBuilder c = new StringBuilder(); boolean q = false;
        for (int i = 0; i < t.length(); i++) {
            char ch = t.charAt(i);
            if (q) { if (ch == '"') { if (i + 1 < t.length() && t.charAt(i + 1) == '"') { c.append('"'); i++; } else q = false; } else c.append(ch); }
            else if (ch == '"') q = true;
            else if (ch == ';') { r.add(c.toString()); c.setLength(0); }
            else if (ch == '\n' || ch == '\r') { if (ch == '\r' && i + 1 < t.length() && t.charAt(i + 1) == '\n') i++; r.add(c.toString()); c.setLength(0); out.add(r); r = new ArrayList<String>(); }
            else c.append(ch);
        }
        if (c.length() > 0 || !r.isEmpty()) { r.add(c.toString()); out.add(r); }
        return out;
    }
}
