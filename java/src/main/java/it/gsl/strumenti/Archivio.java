package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.io.Writer;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.nio.file.StandardOpenOption;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.Iterator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Conserva le tabelle di riferimento in un file JSON e il registro delle modifiche in un file a righe (una voce JSON per riga).
 * Le regole di modifica sono le stesse della pagina (app.js, funzione applica).
 */
@SuppressWarnings("unchecked")
public class Archivio {
    private static final Logger LOG = Logger.getLogger(Archivio.class.getName());
    private static final int BACKUP_DA_TENERE = 30;

    private final Path cartella, fileTabelle, fileRegistro, cartellaBackup;
    private Map<String, Object> dati;
    private long versione = System.currentTimeMillis();

    public Archivio(Path cartella, InputStream datiIniziali) throws IOException {
        this.cartella = cartella;
        this.fileTabelle = cartella.resolve("tabelle.json");
        this.fileRegistro = cartella.resolve("registro.jsonl");
        this.cartellaBackup = cartella.resolve("backup");
        Files.createDirectories(cartellaBackup);
        Map<String, Object> iniziali = datiIniziali == null ? null : Json.oggetto(leggiTutto(datiIniziali));
        if (Files.exists(fileTabelle)) {
            dati = Json.oggetto(new String(Files.readAllBytes(fileTabelle), StandardCharsets.UTF_8));
            if (iniziali != null && allinea((Map<String, Object>) iniziali.get("tabelle"))) salva();
        } else {
            if (iniziali == null) throw new IOException("Manca il file dei dati iniziali");
            dati = iniziali;
            salva();
            LOG.info("Strumenti forensi: creato l'archivio delle tabelle in " + fileTabelle);
        }
    }

    /**
     * Allinea l'archivio a una versione nuova della pagina: aggiunge le tabelle e le righe nuove, aggiorna la struttura
     * (titolo, fonte, colonne…) e rimuove le tabelle non più usate. I valori e le correzioni delle righe esistenti restano.
     */
    private boolean allinea(Map<String, Object> nuove) {
        Map<String, Object> mie = tabelle();
        boolean cambiato = false;
        for (Iterator<String> it = mie.keySet().iterator(); it.hasNext(); ) {
            String id = it.next();
            if (!nuove.containsKey(id)) { it.remove(); cambiato = true; LOG.info("Strumenti forensi: rimossa la tabella non piu' usata " + id); }
        }
        for (Map.Entry<String, Object> e : nuove.entrySet()) {
            Map<String, Object> n = (Map<String, Object>) e.getValue(), m = (Map<String, Object>) mie.get(e.getKey());
            if (m == null) { mie.put(e.getKey(), n); cambiato = true; continue; }
            for (Map.Entry<String, Object> k : n.entrySet()) {
                if (k.getKey().equals("righe")) continue;
                if (!Json.scrivi(k.getValue()).equals(Json.scrivi(m.get(k.getKey())))) { m.put(k.getKey(), k.getValue()); cambiato = true; }
            }
            List<Map<String, Object>> righe = (List<Map<String, Object>>) m.get("righe");
            java.util.Set<String> previste = new java.util.HashSet<String>();
            for (Map<String, Object> r : (List<Map<String, Object>>) n.get("righe")) previste.add(String.valueOf(r.get("id")));
            // righe di partenza non più previste: rimosse; quelle aggiunte o corrette a mano restano
            for (Iterator<Map<String, Object>> it = righe.iterator(); it.hasNext(); ) {
                Map<String, Object> r = it.next();
                if ("iniziale".equals(r.get("origine")) && !previste.contains(String.valueOf(r.get("id")))) { it.remove(); cambiato = true; }
            }
            for (Map<String, Object> r : (List<Map<String, Object>>) n.get("righe")) {
                Map<String, Object> mia = trova(righe, String.valueOf(r.get("id")));
                if (mia == null) { righe.add(r); cambiato = true; }
                // riga di default mai modificata: si aggiorna alla versione nuova dei dati di default
                else if ("iniziale".equals(mia.get("origine")) && !Json.scrivi(mia).equals(Json.scrivi(r))) { mia.clear(); mia.putAll(r); cambiato = true; }
            }
        }
        return cambiato;
    }

    private static String leggiTutto(InputStream in) throws IOException {
        try (BufferedReader r = new BufferedReader(new InputStreamReader(in, StandardCharsets.UTF_8))) {
            StringBuilder b = new StringBuilder(); char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) b.append(buf, 0, n);
            return b.toString();
        }
    }

    public Path cartella() { return cartella; }
    /** Cambia a ogni salvataggio: le pagine aperte lo confrontano per sapere se ricaricare le tabelle. */
    public synchronized long versione() { return versione; }
    public synchronized Map<String, Object> tabelle() { return (Map<String, Object>) dati.get("tabelle"); }
    public synchronized Map<String, Object> tabella(String id) { return (Map<String, Object>) tabelle().get(id); }
    public synchronized String tabelleJson() { return Json.scrivi(tabelle()); }
    public synchronized String tabellaJson(String id) { return Json.scrivi(tabella(id)); }

    /* ---------------- modifiche manuali ---------------- */

    /** Applica una modifica richiesta dalla pagina e restituisce la voce di registro. */
    public synchronized Map<String, Object> modifica(String tabId, Map<String, Object> req, String utente) throws IOException {
        Map<String, Object> tab = tabella(tabId);
        if (tab == null) throw new IllegalArgumentException("Tabella inesistente: " + tabId);
        String nota = req.get("nota") == null ? "" : req.get("nota").toString().trim();
        if (nota.isEmpty()) throw new IllegalArgumentException("La nota è obbligatoria");
        if (nota.length() > 1000) nota = nota.substring(0, 1000);
        String azione = String.valueOf(req.get("azione"));
        String quando = adesso(), data = quando.substring(0, 10);
        List<Map<String, Object>> righe = (List<Map<String, Object>>) tab.get("righe");
        List<Map<String, Object>> colonne = (List<Map<String, Object>>) tab.get("colonne");
        Map<String, Object> voce = new LinkedHashMap<String, Object>();
        voce.put("quando", quando); voce.put("utente", utente); voce.put("tabella", tabId); voce.put("azione", azione); voce.put("nota", nota);

        if ("nuova".equals(azione)) {
            Map<String, Object> v = valoriPuliti(colonne, (Map<String, Object>) req.get("v"), true);
            String id = chiave(colonne, v);
            if (trova(righe, id) != null) throw new IllegalArgumentException("Esiste già una riga con questi valori chiave");
            Map<String, Object> r = riga(id, v, "manuale", data, utente, nota);
            righe.add(r);
            voce.put("id", id); voce.put("prima", null); voce.put("dopo", v);
        } else {
            String id = String.valueOf(req.get("id"));
            Map<String, Object> r = trova(righe, id);
            if (r == null) throw new IllegalArgumentException("Riga non trovata");
            voce.put("id", id);
            Map<String, Object> prima = new LinkedHashMap<String, Object>((Map<String, Object>) r.get("v"));
            voce.put("prima", prima);
            if ("modifica".equals(azione)) {
                Map<String, Object> nuovi = valoriPuliti(colonne, (Map<String, Object>) req.get("v"), false);
                Map<String, Object> v = new LinkedHashMap<String, Object>(prima);
                v.putAll(nuovi);
                r.put("v", v); r.put("origine", "manuale"); r.put("data", data); r.put("utente", utente); r.put("nota", nota); r.remove("conflitto");
                voce.put("dopo", v);
            } else if ("elimina".equals(azione)) {
                righe.remove(r);
                voce.put("dopo", null);
            } else if ("accetta".equals(azione)) {
                Map<String, Object> c = (Map<String, Object>) r.get("conflitto");
                if (c == null) throw new IllegalArgumentException("Nessun valore ufficiale da accettare");
                r.put("v", c.get("valore")); r.put("origine", "automatico"); r.put("data", data); r.put("utente", utente); r.put("nota", nota); r.remove("conflitto");
                voce.put("dopo", r.get("v"));
            } else if ("mantieni".equals(azione)) {
                r.remove("conflitto"); r.put("data", data); r.put("utente", utente); r.put("nota", nota);
                voce.put("dopo", r.get("v"));
            } else throw new IllegalArgumentException("Azione non valida");
        }
        salva();
        registra(voce);
        return voce;
    }

    /** Accetta solo le colonne previste, con il tipo giusto; le colonne chiave solo per le righe nuove. */
    private static Map<String, Object> valoriPuliti(List<Map<String, Object>> colonne, Map<String, Object> v, boolean nuova) {
        if (v == null) throw new IllegalArgumentException("Valori mancanti");
        Map<String, Object> out = new LinkedHashMap<String, Object>();
        for (Map<String, Object> c : colonne) {
            String k = (String) c.get("k");
            boolean chiave = Boolean.TRUE.equals(c.get("chiave"));
            if (chiave && !nuova) continue;
            if (!v.containsKey(k)) { if (nuova) throw new IllegalArgumentException("Manca il valore di «" + c.get("l") + "»"); continue; }
            Object x = v.get(k);
            String tipo = String.valueOf(c.get("tipo"));
            if (tipo.equals("perc") || tipo.equals("euro") || tipo.startsWith("num") || tipo.equals("int")) {
                if (!(x instanceof Number)) throw new IllegalArgumentException("Valore numerico non valido per «" + c.get("l") + "»");
            } else {
                if (x == null || x.toString().trim().isEmpty()) {
                    if (Boolean.TRUE.equals(c.get("facoltativo"))) { out.put(k, ""); continue; }
                    throw new IllegalArgumentException("Valore mancante per «" + c.get("l") + "»");
                }
                String t = x.toString().trim();
                if (tipo.equals("data") && !t.matches("\\d{4}-\\d{2}-\\d{2}")) throw new IllegalArgumentException("Data non valida");
                if (tipo.equals("mese") && !t.matches("\\d{4}-(0[1-9]|1[0-2])")) throw new IllegalArgumentException("Mese non valido");
                if (t.length() > 300) t = t.substring(0, 300);
                x = t;
            }
            out.put(k, x);
        }
        return out;
    }

    /* ---------------- aggiornamenti automatici ---------------- */

    /**
     * Fonde i valori ufficiali scaricati. Regole: righe nuove aggiunte; righe automatiche o iniziali aggiornate se diverse;
     * righe corrette a mano mai sovrascritte: se il valore ufficiale è diverso, la riga viene segnalata «da verificare».
     */
    public synchronized Esito fondiUfficiali(String tabId, List<Map<String, Object>> ufficiali, String utente, String fonte) throws IOException {
        Map<String, Object> tab = tabella(tabId);
        if (tab == null) throw new IllegalArgumentException("Tabella inesistente: " + tabId);
        List<Map<String, Object>> righe = (List<Map<String, Object>>) tab.get("righe");
        List<Map<String, Object>> colonne = (List<Map<String, Object>>) tab.get("colonne");
        String quando = adesso(), data = quando.substring(0, 10);
        Esito es = new Esito();
        for (Map<String, Object> v : ufficiali) {
            String id = chiave(colonne, v);
            Map<String, Object> r = trova(righe, id);
            if (r == null) {
                righe.add(riga(id, v, "automatico", data, utente, fonte));
                es.voci.add(voce(quando, utente, tabId, id, "automatico", null, v, fonte)); es.nuovi++;
                continue;
            }
            Map<String, Object> att = (Map<String, Object>) r.get("v");
            boolean uguali = uguali(colonne, att, v);
            if ("manuale".equals(r.get("origine"))) {
                Map<String, Object> c = (Map<String, Object>) r.get("conflitto");
                if (uguali) { if (c != null) { r.remove("conflitto"); es.modificato = true; } continue; }
                if (c != null && uguali(colonne, (Map<String, Object>) c.get("valore"), v)) continue;
                Map<String, Object> conf = new LinkedHashMap<String, Object>();
                conf.put("valore", v); conf.put("data", data); conf.put("fonte", fonte);
                r.put("conflitto", conf);
                es.voci.add(voce(quando, utente, tabId, id, "conflitto", att, v, fonte)); es.conflitti++;
            } else if (!uguali || "provvisorio".equals(r.get("origine"))) {
                r.put("v", v); r.put("origine", "automatico"); r.put("data", data); r.put("utente", utente); r.put("nota", fonte);
                es.voci.add(voce(quando, utente, tabId, id, "automatico", att, v, fonte)); es.aggiornati++;
            }
        }
        if (es.nuovi + es.aggiornati + es.conflitti > 0 || es.modificato) {
            ordina(righe, colonne);
            salva();
            for (Map<String, Object> x : es.voci) registra(x);
        }
        return es;
    }

    public static class Esito {
        public int nuovi, aggiornati, conflitti;
        boolean modificato;
        public final List<Map<String, Object>> voci = new ArrayList<Map<String, Object>>();
        public String testo() {
            if (nuovi + aggiornati + conflitti == 0) return "Nessun nuovo dato: la tabella è già aggiornata";
            List<String> p = new ArrayList<String>();
            if (nuovi > 0) p.add(nuovi == 1 ? "1 nuovo valore" : nuovi + " nuovi valori");
            if (aggiornati > 0) p.add(aggiornati == 1 ? "1 valore aggiornato" : aggiornati + " valori aggiornati");
            if (conflitti > 0) p.add(conflitti == 1 ? "1 valore da verificare" : conflitti + " valori da verificare");
            return join(p, ", ");
        }
    }

    /* ---------------- registro ---------------- */

    public synchronized List<Object> registro(String tabella, int limite) throws IOException {
        List<Object> out = new ArrayList<Object>();
        if (!Files.exists(fileRegistro)) return out;
        List<String> righe = Files.readAllLines(fileRegistro, StandardCharsets.UTF_8);
        for (int k = righe.size() - 1; k >= 0 && out.size() < limite; k--) {
            String l = righe.get(k).trim();
            if (l.isEmpty()) continue;
            try {
                Map<String, Object> v = Json.oggetto(l);
                if (tabella == null || tabella.equals(v.get("tabella"))) out.add(v);
            } catch (IllegalArgumentException e) { /* riga danneggiata: ignorata */ }
        }
        return out;
    }

    private void registra(Map<String, Object> voce) throws IOException {
        try (Writer w = Files.newBufferedWriter(fileRegistro, StandardCharsets.UTF_8, StandardOpenOption.CREATE, StandardOpenOption.APPEND)) {
            w.write(Json.scrivi(voce)); w.write('\n');
        }
    }

    /* ---------------- salvataggio ---------------- */

    private void salva() throws IOException {
        versione = Math.max(versione + 1, System.currentTimeMillis());
        String oggi = new SimpleDateFormat("yyyyMMdd").format(new Date());
        Path bk = cartellaBackup.resolve("tabelle-" + oggi + ".json");
        if (Files.exists(fileTabelle) && !Files.exists(bk)) { Files.copy(fileTabelle, bk); potaBackup(); }
        Path tmp = cartella.resolve("tabelle.json.tmp");
        Files.write(tmp, Json.scrivi(dati).getBytes(StandardCharsets.UTF_8));
        try { Files.move(tmp, fileTabelle, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE); }
        catch (IOException e) { Files.move(tmp, fileTabelle, StandardCopyOption.REPLACE_EXISTING); }
    }

    private void potaBackup() {
        List<Path> l = new ArrayList<Path>();
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(cartellaBackup, "tabelle-*.json")) { for (Path p : ds) l.add(p); }
        catch (IOException e) { return; }
        Collections.sort(l);
        for (int k = 0; k < l.size() - BACKUP_DA_TENERE; k++) {
            try { Files.deleteIfExists(l.get(k)); } catch (IOException e) { LOG.log(Level.FINE, "backup non eliminato", e); }
        }
    }

    /* ---------------- utilità ---------------- */

    static String chiave(List<Map<String, Object>> colonne, Map<String, Object> v) {
        List<String> p = new ArrayList<String>();
        for (Map<String, Object> c : colonne) if (Boolean.TRUE.equals(c.get("chiave"))) p.add(testo(v.get(c.get("k"))));
        return join(p, "|");
    }

    private static String testo(Object o) {
        if (o instanceof Number) { double d = ((Number) o).doubleValue(); if (d == Math.rint(d)) return String.valueOf((long) d); }
        return String.valueOf(o);
    }

    private static boolean uguali(List<Map<String, Object>> colonne, Map<String, Object> a, Map<String, Object> b) {
        for (Map<String, Object> c : colonne) {
            if (Boolean.TRUE.equals(c.get("chiave"))) continue;
            Object x = a.get(c.get("k")), y = b.get(c.get("k"));
            if (x instanceof Number && y instanceof Number) { if (Math.abs(((Number) x).doubleValue() - ((Number) y).doubleValue()) > 1e-9) return false; }
            else if (x == null ? y != null : !testo(x).equals(testo(y))) return false;
        }
        return true;
    }

    private static Map<String, Object> trova(List<Map<String, Object>> righe, String id) {
        for (Map<String, Object> r : righe) if (id.equals(r.get("id"))) return r;
        return null;
    }

    private static Map<String, Object> riga(String id, Map<String, Object> v, String origine, String data, String utente, String nota) {
        Map<String, Object> r = new LinkedHashMap<String, Object>();
        r.put("id", id); r.put("v", v); r.put("origine", origine); r.put("data", data); r.put("utente", utente); r.put("nota", nota);
        return r;
    }

    private static Map<String, Object> voce(String quando, String utente, String tab, String id, String azione, Object prima, Object dopo, String nota) {
        Map<String, Object> v = new LinkedHashMap<String, Object>();
        v.put("quando", quando); v.put("utente", utente); v.put("tabella", tab); v.put("id", id); v.put("azione", azione); v.put("prima", prima); v.put("dopo", dopo); v.put("nota", nota);
        return v;
    }

    private static void ordina(List<Map<String, Object>> righe, final List<Map<String, Object>> colonne) {
        final String k0 = (String) colonne.get(0).get("k");
        final String t0 = String.valueOf(colonne.get(0).get("tipo"));
        if (!t0.equals("data") && !t0.equals("mese")) return;
        Collections.sort(righe, (a, b) -> testo(((Map<String, Object>) a.get("v")).get(k0)).compareTo(testo(((Map<String, Object>) b.get("v")).get(k0))));
    }

    static String adesso() { return new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss").format(new Date()); }

    static String join(List<String> p, String sep) {
        StringBuilder b = new StringBuilder();
        for (Iterator<String> it = p.iterator(); it.hasNext(); ) { b.append(it.next()); if (it.hasNext()) b.append(sep); }
        return b.toString();
    }
}
