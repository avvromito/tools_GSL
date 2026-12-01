package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Posizione di un numero civico nell'Archivio Nazionale dei Numeri Civici delle Strade Urbane (ANNCSU,
 * Agenzia delle Entrate e Istat, dati aperti). Il servizio non accetta richieste dirette dal browser di altri
 * siti, perciò la pagina lo interroga attraverso questo servizio.
 */
final class Anncsu {
    private static final String URL_API = "https://anncsu.open.agenziaentrate.gov.it/age-inspire/opendata/anncsu/querydata.php";
    /** Denominazioni urbanistiche generiche più comuni, da separare dal nome della strada. */
    private static final String[] DUG = { "VIA", "VIALE", "PIAZZA", "PIAZZALE", "PIAZZETTA", "CORSO", "LARGO", "VICO", "VICOLO", "SALITA", "DISCESA",
        "STRADA", "CONTRADA", "LOCALITA", "LUNGOMARE", "LUNGOTEVERE", "LUNGARNO", "BORGO", "RAMPA", "RAMPE", "TRAVERSA", "CALATA", "GRADONI", "SCALINATA",
        "VIA PRIVATA", "VIALETTO", "PASSEGGIATA", "GALLERIA", "PORTICO", "CALLE", "CAMPO", "FONDAMENTA", "RIONE", "FRAZIONE", "BORGATA", "STRADONE", "SENTIERO" };

    private Anncsu() { }

    static Map<String, Object> cerca(String comune, String via, String civico, String esponente, int timeoutSecondi) throws IOException {
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        String v = semplice(via), dug = "", duf = v;
        for (String d : DUG) if (v.startsWith(d + " ") && d.length() > dug.length()) { dug = d; duf = v.substring(d.length() + 1).trim(); }
        if (duf.isEmpty()) { o.put("stato", "non_trovato"); return o; }
        // la ricerca dell'archivio è per parte del nome: si usa la parola più lunga e poi si confronta il nome intero
        String parola = "";
        for (String w : duf.split(" ")) if (w.length() > parola.length()) parola = w;
        List<Map<String, Object>> od = record(chiama("resource=odonimi&codicecomune=" + enc(comune) + "&denominazione=" + enc(duf), timeoutSecondi));
        if (od.isEmpty()) od = record(chiama("resource=odonimi&codicecomune=" + enc(comune) + "&denominazione=" + enc(parola), timeoutSecondi));
        List<Map<String, Object>> adatti = new ArrayList<Map<String, Object>>();
        for (Map<String, Object> x : od) {
            String xd = semplice(testo(x.get("DUF"))), xg = semplice(testo(x.get("DUG")));
            if (xd.equals(duf) && (dug.isEmpty() || xg.equals(dug))) adatti.add(x);
        }
        if (adatti.isEmpty()) for (Map<String, Object> x : od) if (semplice(testo(x.get("DUF"))).equals(duf)) adatti.add(x);
        if (adatti.isEmpty()) { o.put("stato", "non_trovato"); o.put("motivo", "strada non trovata nell'archivio"); return o; }
        String esp = semplice(esponente).replace(" ", "");
        for (Map<String, Object> s : adatti) {
            String prog = testo(s.get("Progressivo_nazionale"));
            Map<String, Object> a = chiama("resource=accessi&progressivoodonimo=" + enc(prog) + "&accesso=" + enc(civico), timeoutSecondi);
            Map<String, Object> scelto = null;
            for (Map<String, Object> x : record(a)) {
                if (!testo(x.get("Civico")).equals(civico)) continue;
                String xe = semplice(testo(x.get("Esponente"))).replace(" ", "");
                if (xe.equals(esp)) { scelto = x; break; }
                if (scelto == null && esp.isEmpty()) scelto = x;
            }
            if (scelto == null) continue;
            o.put("stato", "ok");
            o.put("strada", (testo(s.get("DUG")) + " " + testo(s.get("DUF"))).trim());
            o.put("civico", testo(scelto.get("Civico")) + (testo(scelto.get("Esponente")).isEmpty() ? "" : "/" + testo(scelto.get("Esponente"))));
            o.put("lat", numero(scelto.get("CoordY")));
            o.put("lon", numero(scelto.get("CoordX")));
            o.put("metodo", testo(scelto.get("Metodo")));
            return o;
        }
        // civico assente: il più vicino dello stesso lato della strada (stessa parità) tra quelli con le stesse cifre iniziali
        if (civico.length() > 1) {
            int n = Integer.parseInt(civico);
            for (Map<String, Object> s : adatti) {
                Map<String, Object> a = chiama("resource=accessi&progressivoodonimo=" + enc(testo(s.get("Progressivo_nazionale"))) + "&accesso=" + enc(civico.substring(0, civico.length() - 1)), timeoutSecondi);
                Map<String, Object> best = null; int dist = Integer.MAX_VALUE;
                for (Map<String, Object> x : record(a)) {
                    String cx = testo(x.get("Civico"));
                    if (!cx.matches("\\d{1,5}") || numero(x.get("CoordY")) == null) continue;
                    int m = Integer.parseInt(cx);
                    if (m % 2 != n % 2 || Math.abs(m - n) > 10) continue;
                    if (Math.abs(m - n) < dist) { dist = Math.abs(m - n); best = x; }
                }
                if (best == null) continue;
                o.put("stato", "ok"); o.put("vicino", testo(best.get("Civico")));
                o.put("strada", (testo(s.get("DUG")) + " " + testo(s.get("DUF"))).trim());
                o.put("civico", civico);
                o.put("lat", numero(best.get("CoordY"))); o.put("lon", numero(best.get("CoordX"))); o.put("metodo", testo(best.get("Metodo")));
                return o;
            }
        }
        o.put("stato", "non_trovato"); o.put("motivo", "numero civico non presente nell'archivio");
        return o;
    }

    private static Map<String, Object> chiama(String query, int timeoutSecondi) throws IOException {
        HttpURLConnection c = Rete.prepara((HttpURLConnection) new URL(URL_API + "?" + query).openConnection());
        c.setConnectTimeout(timeoutSecondi * 1000); c.setReadTimeout(timeoutSecondi * 1000);
        c.setRequestProperty("Accept", "application/json");
        c.setRequestProperty("User-Agent", "strumenti-forensi/1.0");
        int st = c.getResponseCode();
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? c.getErrorStream() : c.getInputStream(), StandardCharsets.UTF_8))) {
            char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 4 << 20) break; }
        } catch (NullPointerException e) { /* nessun corpo */ } finally { c.disconnect(); }
        if (st == 404) return new LinkedHashMap<String, Object>();   // nessun risultato
        if (st != 200) throw new IOException("l'archivio ANNCSU ha risposto " + st);
        return Json.oggetto(b.toString());
    }

    @SuppressWarnings("unchecked")
    private static List<Map<String, Object>> record(Map<String, Object> r) {
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        Object res = r.get("result");
        if (res instanceof Map) {
            Object rec = ((Map<String, Object>) res).get("records");
            if (rec instanceof List) for (Object x : (List<Object>) rec) if (x instanceof Map) out.add((Map<String, Object>) x);
        }
        return out;
    }

    private static Double numero(Object x) {
        try { return Double.valueOf(testo(x).replace(',', '.')); } catch (NumberFormatException e) { return null; }
    }

    private static String enc(String s) {
        try { return URLEncoder.encode(s, "UTF-8").replace("+", "%20"); } catch (java.io.UnsupportedEncodingException e) { throw new IllegalStateException(e); }
    }

    /** Maiuscolo, senza accenti né punteggiatura, spazi singoli: «Via Domenico Fontana» -> «VIA DOMENICO FONTANA». */
    static String semplice(String s) {
        String t = Normalizer.normalize(s == null ? "" : s, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return t.toUpperCase().replaceAll("[^A-Z0-9 ]", " ").replaceAll("\\s+", " ").trim();
    }

    private static String testo(Object x) { return x == null ? "" : x.toString().trim(); }
}
