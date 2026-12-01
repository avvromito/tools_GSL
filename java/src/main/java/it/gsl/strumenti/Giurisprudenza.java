package it.gsl.strumenti;

import java.io.BufferedOutputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.io.RandomAccessFile;
import java.nio.charset.StandardCharsets;
import java.nio.file.DirectoryStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.text.Normalizer;
import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Date;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.TreeMap;
import java.util.concurrent.atomic.AtomicBoolean;
import java.util.logging.Level;
import java.util.logging.Logger;

/**
 * Giurisprudenza collegata agli articoli dei codici: massime della Corte di cassazione (Rassegna mensile del
 * Massimario, PDF) e della Corte costituzionale (dati aperti). Il server scarica le fonti, costruisce l'indice
 * «articolo -> massime» nella cartella dei dati e risponde alle ricerche della pagina.
 *
 * Cartella «giurisprudenza»: cassazione/ (una rassegna per file, già divisa in massime), costituzionale/ (archivi
 * della Corte), indice-AAAAMMGGHHMMSS/ (cass.jsonl, cost.jsonl: una massima per riga; articoli.json: per ogni
 * articolo la posizione delle massime, dalla più recente), attuale.txt (nome della cartella dell'indice in uso),
 * stato.json (esito dell'ultimo aggiornamento).
 */
final class Giurisprudenza {
    private static final Logger LOG = Logger.getLogger(Giurisprudenza.class.getName());
    private final Path dir;
    private final int timeout, rassegne;
    private final AtomicBoolean inCorso = new AtomicBoolean();
    private volatile String fase = "";
    /** Inizio dell'aggiornamento, ultimo passo avanti e numero dell'aggiornamento (per riavviarne uno fermo). */
    private volatile long inizio, ultimoPasso;
    private volatile int generazione;
    private static final long FERMO = 10L * 60 * 1000;
    private volatile Indice indice;

    Giurisprudenza(Path cartellaDati, int timeout, int rassegne) { this.dir = cartellaDati.resolve("giurisprudenza"); this.timeout = timeout; this.rassegne = rassegne; }

    private Path cassazione() { return dir.resolve("cassazione"); }
    private Path costituzionale() { return dir.resolve("costituzionale"); }

    /* ============================ aggiornamento ============================ */

    /** true se l'ultimo aggiornamento manca o ha più di sei giorni. */
    boolean daAggiornare() {
        Path s = dir.resolve("stato.json");
        try { return !Files.isRegularFile(s) || System.currentTimeMillis() - Files.getLastModifiedTime(s).toMillis() > 6L * 24 * 3600 * 1000; }
        catch (IOException e) { return true; }
    }

    /** Avvia l'aggiornamento in un thread a parte (se non è già in corso). */
    /** true se l'aggiornamento in corso non fa passi avanti da più di 10 minuti. */
    boolean fermo() { return inCorso.get() && System.currentTimeMillis() - ultimoPasso > FERMO; }

    private void passo(String f) { fase = f; ultimoPasso = System.currentTimeMillis(); }

    /** Avvia l'aggiornamento in un thread a parte (se non è già in corso; se è fermo da più di 10 minuti lo riavvia). */
    synchronized boolean avvia(final boolean scaricare) {
        if (inCorso.get()) {
            if (!fermo()) return false;
            LOG.warning("Strumenti forensi: aggiornamento della giurisprudenza fermo da più di 10 minuti (" + fase + "): si riavvia");
            generazione++; inCorso.set(false);
        }
        Thread t = new Thread(() -> aggiorna(scaricare), "strumenti-giurisprudenza");
        t.setDaemon(true); t.start();
        return true;
    }

    /** Scarica le fonti nuove (se richiesto) e rifà l'indice: prima la Corte costituzionale (rapida), poi le rassegne della Cassazione. */
    Map<String, Object> aggiorna(boolean scaricare) {
        if (!inCorso.compareAndSet(false, true)) return stato();
        final int mia = ++generazione;
        long t0 = System.currentTimeMillis(); inizio = t0; ultimoPasso = t0;
        List<String> errori = new ArrayList<String>();
        Map<String, Object> esito = new LinkedHashMap<String, Object>();
        try {
            int nuove = 0;
            if (scaricare) {
                passo("massime della Corte costituzionale");
                List<String> ek = new ArrayList<String>();
                CorteCostituzionale.scarica(costituzionale(), timeout, ek);
                if (ek.isEmpty()) StatoFonti.ok("costituzionale"); else StatoFonti.errore("costituzionale", String.join("; ", ek));
                errori.addAll(ek);
                if (mia != generazione) return esito;
                passo("indice delle massime della Corte costituzionale");
                costruisci(new ArrayList<String>());                       // le massime della Corte sono subito consultabili
                if (mia != generazione) return esito;
                passo("elenco delle rassegne della Corte di cassazione");
                List<String> ec = new ArrayList<String>();
                nuove = scaricaRassegne(ec, mia);
                if (ec.isEmpty()) StatoFonti.ok("cassazione"); else StatoFonti.errore("cassazione", String.join("; ", ec));
                errori.addAll(ec);
                if (mia != generazione) return esito;
            }
            passo("indice degli articoli");
            esito.putAll(costruisci(errori));
            esito.put("rassegneNuove", nuove);
        } catch (Exception e) {
            LOG.log(Level.WARNING, "Strumenti forensi: aggiornamento della giurisprudenza non riuscito", e);
            errori.add(e.getMessage() == null ? e.toString() : e.getMessage());
        } finally {
            if (mia == generazione) {
                esito.put("data", adesso()); esito.put("secondi", (System.currentTimeMillis() - t0) / 1000); esito.put("errori", errori);
                try { Files.createDirectories(dir); Files.write(dir.resolve("stato.json"), Json.scrivi(esito).getBytes(StandardCharsets.UTF_8)); } catch (IOException e) { LOG.log(Level.WARNING, "Strumenti forensi: stato della giurisprudenza non salvato", e); }
                LOG.info("Strumenti forensi: giurisprudenza aggiornata " + esito);
                fase = ""; inCorso.set(false);
            }
        }
        return esito;
    }

    /** Le ultime «rassegne» Rassegne mensili di ciascun settore (civile e penale) non ancora scaricate. */
    private int scaricaRassegne(List<String> errori, int mia) throws IOException {
        Files.createDirectories(cassazione());
        // prima l'elenco (poche pagine), poi lo scaricamento delle sole rassegne mancanti, con l'avanzamento
        List<Massimario.Voce> mancanti = new ArrayList<Massimario.Voce>();
        for (String settore : new String[] { "civile", "penale" }) {
            int viste = 0;
            for (int pagina = 1; pagina <= 30 && viste < rassegne; pagina++) {
                passo("elenco delle rassegne " + (settore.equals("civile") ? "civili" : "penali") + ", pagina " + pagina);
                List<Massimario.Voce> l;
                try { l = Massimario.elenco(settore, pagina, timeout); } catch (IOException e) { errori.add("Cassazione, elenco delle rassegne (" + settore + "): " + e.getMessage()); break; }
                if (l.isEmpty()) break;
                for (Massimario.Voce v : l) {
                    if (viste++ >= rassegne) break;
                    if (!Files.isRegularFile(cassazione().resolve(v.id + ".json"))) mancanti.add(v);
                }
            }
        }
        int nuove = 0, i = 0;
        for (Massimario.Voce v : mancanti) {
            if (mia != generazione) return nuove;
            i++;
            try {
                passo("rassegna " + v.settore + " " + v.mese.toLowerCase(Locale.ITALIAN) + " (" + i + " di " + mancanti.size() + ")");
                String pdf = Massimario.pdfDellaScheda(v.scheda, timeout);
                Map<String, Object> r = Massimario.leggi(Massimario.testo(Massimario.scarica(pdf, timeout, 80 << 20)), v.settore);
                String mese = String.valueOf(r.get("mese")).isEmpty() ? v.mese : (String) r.get("mese");
                r.put("id", v.id); r.put("titolo", titolo(v.settore, mese)); r.put("url", pdf); r.put("aaaamm", v.aaaamm);
                scriviSicuro(cassazione().resolve(v.id + ".json"), Json.scrivi(r));
                nuove++;
                Thread.sleep(1500);                                      // una richiesta alla volta, senza fretta
            } catch (InterruptedException e) { Thread.currentThread().interrupt(); return nuove; }
            catch (Exception e) { errori.add("Cassazione, rassegna " + v.settore + " " + v.mese + ": " + e.getMessage()); }
        }
        return nuove;
    }

    private static String titolo(String settore, String mese) { return "Rassegna mensile della giurisprudenza " + settore + ", " + mese.toLowerCase(Locale.ITALIAN); }

    /** PDF di una rassegna caricato dal gestore (se il sito non è raggiungibile o la rassegna manca). */
    Map<String, Object> carica(byte[] pdf) throws IOException {
        if (pdf.length < 5 || pdf[0] != '%' || pdf[1] != 'P' || pdf[2] != 'D' || pdf[3] != 'F') throw new IllegalArgumentException("Il file non è un PDF");
        String testo = Massimario.testo(pdf);
        String settore = testo.substring(0, Math.min(testo.length(), 3000)).toLowerCase(Locale.ITALIAN).contains("giurisprudenza penale") ? "penale" : "civile";
        Map<String, Object> r = Massimario.leggi(testo, settore);
        int n = ((List<?>) r.get("massime")).size();
        if (n == 0) throw new IllegalArgumentException("Nel PDF non ci sono massime riconoscibili: è una Rassegna mensile del Massimario?");
        if (Files.isDirectory(cassazione())) try (DirectoryStream<Path> ds = Files.newDirectoryStream(cassazione(), "*.json")) {
            for (Path p : ds) {
                try {
                    Map<String, Object> g = Json.oggetto(new String(Files.readAllBytes(p), StandardCharsets.UTF_8));
                    if (settore.equals(g.get("settore")) && String.valueOf(r.get("mese")).equalsIgnoreCase(String.valueOf(g.get("mese")))) throw new IllegalArgumentException("La rassegna " + settore + " di " + String.valueOf(r.get("mese")).toLowerCase(Locale.ITALIAN) + " è già in archivio");
                } catch (IllegalArgumentException e) { if (e.getMessage() != null && e.getMessage().startsWith("La rassegna")) throw e; }
            }
        }
        String id = "manuale-" + hash(pdf);
        r.put("id", id); r.put("titolo", titolo(settore, (String) r.get("mese"))); r.put("url", ""); r.put("aaaamm", Massimario.aaaamm("– " + r.get("mese")));
        Files.createDirectories(cassazione());
        scriviSicuro(cassazione().resolve(id + ".json"), Json.scrivi(r));
        avvia(false);
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("settore", settore); o.put("mese", r.get("mese")); o.put("massime", n);
        return o;
    }

    /** Rifà l'indice da tutte le rassegne scaricate e dagli archivi della Corte costituzionale. */
    @SuppressWarnings("unchecked")
    private Map<String, Object> costruisci(List<String> errori) throws IOException {
        Files.createDirectories(dir);
        String nome = "indice-" + new SimpleDateFormat("yyyyMMddHHmmss").format(new Date());
        final Path nuovo = dir.resolve(nome);
        Files.createDirectories(nuovo);
        final Map<String, List<Object[]>> cass = new HashMap<String, List<Object[]>>(), cost = new HashMap<String, List<Object[]>>();
        final int[] conta = new int[2];
        // Cassazione: dalla rassegna più recente, senza ripetere la stessa massima (stesso Rv.)
        List<Path> rassegne = new ArrayList<Path>();
        if (Files.isDirectory(cassazione())) try (DirectoryStream<Path> ds = Files.newDirectoryStream(cassazione(), "*.json")) { for (Path p : ds) rassegne.add(p); }
        Set<String> visti = new HashSet<String>();
        try (Contatore out = new Contatore(Files.newOutputStream(nuovo.resolve("cass.jsonl")))) {
            for (Path p : rassegne) {
                Map<String, Object> r;
                try { r = Json.oggetto(new String(Files.readAllBytes(p), StandardCharsets.UTF_8)); } catch (Exception e) { errori.add("Rassegna illeggibile " + p.getFileName() + ": " + e.getMessage()); continue; }
                for (Object o : (List<Object>) r.get("massime")) {
                    Map<String, Object> m = (Map<String, Object>) o;
                    if (!visti.add(m.get("settore") + "|" + m.get("rv"))) continue;
                    m.put("fonte", r.get("titolo"));
                    long off = out.n, data = dataOrd((String) (m.containsKey("dep") ? m.get("dep") : m.get("data")));
                    out.write((Json.scrivi(m) + "\n").getBytes(StandardCharsets.UTF_8));
                    conta[0]++;
                    Set<String> fatti = new HashSet<String>();
                    for (Object x : (List<Object>) m.get("rif")) {
                        Map<String, Object> y = (Map<String, Object>) x;
                        if (y.get("k") == null) continue;
                        String k = y.get("k") + ":" + y.get("id");
                        if (fatti.add(k)) cass.computeIfAbsent(k, z -> new ArrayList<Object[]>()).add(new Object[] { data, off, m.get("settore") + "|" + m.get("sez") });
                    }
                }
            }
        }
        // Corte costituzionale: per ogni articolo, «norma» se è la norma impugnata, altrimenti «parametro»
        try (final Contatore out = new Contatore(Files.newOutputStream(nuovo.resolve("cost.jsonl")))) {
            final IOException[] guasto = new IOException[1];
            CorteCostituzionale.leggi(costituzionale(), m -> {
                if (guasto[0] != null) return;
                try {
                    long off = out.n, data = dataOrd((String) m.get("dep"));
                    out.write((Json.scrivi(m) + "\n").getBytes(StandardCharsets.UTF_8));
                    conta[1]++;
                    Map<String, String> ruolo = new LinkedHashMap<String, String>();
                    for (Object x : (List<Object>) m.get("norme")) { Map<String, Object> y = (Map<String, Object>) x; if (y.get("k") != null) ruolo.put(y.get("k") + ":" + y.get("id"), "norma"); }
                    for (Object x : (List<Object>) m.get("parametri")) { Map<String, Object> y = (Map<String, Object>) x; if (y.get("k") != null) ruolo.putIfAbsent(y.get("k") + ":" + y.get("id"), "parametro"); }
                    for (Map.Entry<String, String> e : ruolo.entrySet()) cost.computeIfAbsent(e.getKey(), z -> new ArrayList<Object[]>()).add(new Object[] { data, off, e.getValue() });
                } catch (IOException e) { guasto[0] = e; }
            }, errori);
            if (guasto[0] != null) throw guasto[0];
        }
        // per ogni articolo: posizioni delle massime dalla più recente
        Map<String, Object> art = new TreeMap<String, Object>();
        for (int f = 0; f < 2; f++) {
            for (Map.Entry<String, List<Object[]>> e : (f == 0 ? cass : cost).entrySet()) {
                List<Object[]> l = e.getValue();
                Collections.sort(l, (a, b) -> Long.compare((Long) b[0], (Long) a[0]));
                List<Object> v = new ArrayList<Object>();
                for (Object[] x : l) v.add(java.util.Arrays.asList(x[1], x[2]));
                Map<String, Object> o = (Map<String, Object>) art.computeIfAbsent(e.getKey(), z -> new LinkedHashMap<String, Object>());
                o.put(f == 0 ? "cass" : "cost", v);
            }
        }
        Files.write(nuovo.resolve("articoli.json"), Json.scrivi(art).getBytes(StandardCharsets.UTF_8));
        scriviSicuro(dir.resolve("attuale.txt"), nome);
        indice = null;
        // le cartelle d'indice precedenti si tolgono (se un file è ancora aperto si riprova la volta dopo)
        try (DirectoryStream<Path> ds = Files.newDirectoryStream(dir, "indice-*")) {
            for (Path p : ds) if (!p.getFileName().toString().equals(nome)) cancella(p);
        }
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("rassegne", rassegne.size()); o.put("massimeCassazione", conta[0]); o.put("massimeCorteCostituzionale", conta[1]); o.put("articoli", art.size());
        return o;
    }

    /* ============================ ricerca ============================ */

    private static final class Indice {
        final Path cartella; final Map<String, Object> articoli;
        Indice(Path c, Map<String, Object> a) { cartella = c; articoli = a; }
    }

    private Indice indice() {
        Indice x = indice;
        if (x != null) return x;
        synchronized (this) {
            if (indice != null) return indice;
            try {
                Path a = dir.resolve("attuale.txt");
                if (!Files.isRegularFile(a)) return null;
                Path c = dir.resolve(new String(Files.readAllBytes(a), StandardCharsets.UTF_8).trim());
                indice = new Indice(c, Json.oggetto(new String(Files.readAllBytes(c.resolve("articoli.json")), StandardCharsets.UTF_8)));
                return indice;
            } catch (Exception e) { LOG.log(Level.WARNING, "Strumenti forensi: indice della giurisprudenza illeggibile", e); return null; }
        }
    }

    /**
     * Massime su un articolo. Senza «fonte» dà solo i totali (per il tasto della pagina); con fonte «cass» o «cost»
     * dà una pagina di massime, filtrate per parole e per sezione (Cassazione) o ruolo dell'articolo (Corte cost.).
     */
    @SuppressWarnings("unchecked")
    Map<String, Object> cerca(String k, String id, String fonte, String parole, String filtro, int da, int quante) throws IOException {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        Indice x = indice();
        Map<String, Object> a = x == null ? null : (Map<String, Object>) x.articoli.get(k + ":" + id);
        List<Object> lc = a == null || a.get("cass") == null ? Collections.emptyList() : (List<Object>) a.get("cass");
        List<Object> lk = a == null || a.get("cost") == null ? Collections.emptyList() : (List<Object>) a.get("cost");
        Map<String, Object> tot = new LinkedHashMap<String, Object>(); tot.put("cass", lc.size()); tot.put("cost", lk.size());
        o.put("pronto", x != null); o.put("tot", tot);
        if (fonte == null || x == null || !(fonte.equals("cass") || fonte.equals("cost"))) return o;
        List<Object> l = fonte.equals("cass") ? lc : lk;
        // valori del filtro con il loro numero
        Map<String, Integer> n = new TreeMap<String, Integer>();
        for (Object e : l) n.merge(String.valueOf(((List<Object>) e).get(1)), 1, Integer::sum);
        List<Object> filtri = new ArrayList<Object>();
        for (Map.Entry<String, Integer> e : n.entrySet()) { Map<String, Object> f = new LinkedHashMap<String, Object>(); f.put("v", e.getKey()); f.put("n", e.getValue()); filtri.add(f); }
        o.put("filtri", filtri);
        String[] cerca = normalizza(parole == null ? "" : parole).split("\\s+");
        List<Object> scelte = new ArrayList<Object>();
        for (Object e : l) if (filtro == null || filtro.isEmpty() || String.valueOf(((List<Object>) e).get(1)).equals(filtro)) scelte.add(e);
        List<Object> voci = new ArrayList<Object>();
        int trovate;
        try (RandomAccessFile f = new RandomAccessFile(x.cartella.resolve(fonte + ".jsonl").toFile(), "r")) {
            if (cerca.length == 1 && cerca[0].isEmpty()) {
                trovate = scelte.size();
                for (int i = Math.max(0, da); i < Math.min(scelte.size(), da + quante); i++) voci.add(conRuolo(riga(f, ((Number) ((List<Object>) scelte.get(i)).get(0)).longValue()), (List<Object>) scelte.get(i)));
            } else {
                trovate = 0;
                for (Object e : scelte) {
                    String r = riga(f, ((Number) ((List<Object>) e).get(0)).longValue());
                    String t = normalizza(r);
                    boolean ok = true; for (String c : cerca) if (!c.isEmpty() && !t.contains(c)) { ok = false; break; }
                    if (!ok) continue;
                    if (trovate >= da && voci.size() < quante) voci.add(conRuolo(r, (List<Object>) e));
                    trovate++;
                }
            }
        }
        o.put("fonte", fonte); o.put("trovate", trovate); o.put("da", da); o.put("voci", voci);
        return o;
    }

    private static Map<String, Object> conRuolo(String riga, List<Object> e) {
        Map<String, Object> m = Json.oggetto(riga);
        if ("cost".equals(m.get("f"))) m.put("ruolo", e.get(1));
        return m;
    }

    private static String riga(RandomAccessFile f, long off) throws IOException {
        f.seek(off);
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        while (true) {
            int n = f.read(buf);
            if (n <= 0) break;
            int i = 0; while (i < n && buf[i] != '\n') i++;
            b.write(buf, 0, i);
            if (i < n) break;
        }
        return new String(b.toByteArray(), StandardCharsets.UTF_8);
    }

    private static String normalizza(String s) {
        return Normalizer.normalize(s.toLowerCase(Locale.ITALIAN), Normalizer.Form.NFD).replaceAll("\\p{M}", "").replace("’", "'").trim();
    }

    /** Stato per la pagina di gestione. */
    Map<String, Object> stato() {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("inCorso", inCorso.get()); o.put("fase", fase);
        if (inCorso.get()) { o.put("minuti", (System.currentTimeMillis() - inizio) / 60000); o.put("fermo", fermo()); }
        try {
            Path s = dir.resolve("stato.json");
            if (Files.isRegularFile(s)) o.put("ultimo", Json.oggetto(new String(Files.readAllBytes(s), StandardCharsets.UTF_8)));
        } catch (Exception e) { o.put("ultimo", null); }
        List<Object> rassegne = new ArrayList<Object>();
        if (Files.isDirectory(cassazione())) {
            try (DirectoryStream<Path> ds = Files.newDirectoryStream(cassazione(), "*.json")) {
                List<Map<String, Object>> l = new ArrayList<Map<String, Object>>();
                for (Path p : ds) {
                    try {
                        Map<String, Object> r = Json.oggetto(new String(Files.readAllBytes(p), StandardCharsets.UTF_8));
                        Map<String, Object> v = new LinkedHashMap<String, Object>();
                        v.put("titolo", r.get("titolo")); v.put("massime", ((List<?>) r.get("massime")).size()); v.put("aaaamm", r.get("aaaamm")); v.put("caricata", String.valueOf(r.get("id")).startsWith("manuale-"));
                        l.add(v);
                    } catch (Exception e) { /* rassegna illeggibile: si salta */ }
                }
                Collections.sort(l, (a, b) -> Double.compare(((Number) b.getOrDefault("aaaamm", 0)).doubleValue(), ((Number) a.getOrDefault("aaaamm", 0)).doubleValue()));
                rassegne.addAll(l);
            } catch (IOException e) { /* niente */ }
        }
        o.put("rassegne", rassegne);
        return o;
    }

    /* ============================ utilità ============================ */

    private static long dataOrd(String gg) {
        if (gg == null || !gg.matches("\\d{2}/\\d{2}/\\d{4}")) return 0;
        return Long.parseLong(gg.substring(6) + gg.substring(3, 5) + gg.substring(0, 2));
    }

    private static String adesso() { SimpleDateFormat f = new SimpleDateFormat("yyyy-MM-dd'T'HH:mm"); f.setTimeZone(TimeZone.getTimeZone("Europe/Rome")); return f.format(new Date()); }

    private static void scriviSicuro(Path f, String testo) throws IOException {
        Path tmp = f.resolveSibling(f.getFileName() + ".tmp");
        Files.write(tmp, testo.getBytes(StandardCharsets.UTF_8));
        Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING);
    }

    private static void cancella(Path p) {
        try {
            if (Files.isDirectory(p)) try (DirectoryStream<Path> ds = Files.newDirectoryStream(p)) { for (Path x : ds) cancella(x); }
            Files.deleteIfExists(p);
        } catch (IOException e) { /* si riprova al prossimo aggiornamento */ }
    }

    private static String hash(byte[] b) {
        try { StringBuilder s = new StringBuilder(); for (byte x : MessageDigest.getInstance("SHA-1").digest(b)) s.append(String.format("%02x", x)); return s.substring(0, 12); }
        catch (Exception e) { return Long.toHexString(System.nanoTime()); }
    }

    /** Flusso che conta i byte scritti (posizione di ogni riga nel file). */
    private static final class Contatore extends OutputStream {
        private final OutputStream out; long n;
        Contatore(OutputStream o) { out = new BufferedOutputStream(o, 1 << 16); }
        @Override public void write(int b) throws IOException { out.write(b); n++; }
        @Override public void write(byte[] b, int o, int l) throws IOException { out.write(b, o, l); n += l; }
        @Override public void close() throws IOException { out.close(); }
    }
}
