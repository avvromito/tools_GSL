package it.gsl.strumenti;

import java.io.BufferedReader;
import java.io.IOException;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Ricerche su OpenStreetMap (servizio Nominatim) fatte dal server, così i computer degli utenti non devono
 * raggiungere siti esterni. Rispetta le regole d'uso di Nominatim: al massimo una richiesta al secondo per tutto
 * il server, programma identificato e risultati tenuti in memoria per non ripetere le stesse ricerche.
 * Dati © OpenStreetMap contributors, licenza ODbL.
 */
final class Osm {
    private static final String URL_SEARCH = "https://nominatim.openstreetmap.org/search";
    private static final Object ATTESA = new Object();
    private static long ultima = 0;
    private static final Map<String, List<Map<String, Object>>> CACHE = Collections.synchronizedMap(new LinkedHashMap<String, List<Map<String, Object>>>(64, 0.75f, true) {
        private static final long serialVersionUID = 1L;
        @Override protected boolean removeEldestEntry(Map.Entry<String, List<Map<String, Object>>> e) { return size() > 500; }
    });

    private Osm() { }

    /** Risultati della ricerca libera (indirizzo, comune), con indirizzo dettagliato e, se richiesto, la geometria. */
    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> cerca(String testo, boolean geometria, int timeoutSecondi) throws IOException {
        String q = "format=jsonv2&addressdetails=1&countrycodes=it&accept-language=it&limit=" + (geometria ? "20" : "10")
            + (geometria ? "&polygon_geojson=1" : "") + "&q=" + URLEncoder.encode(testo, "UTF-8");
        List<Map<String, Object>> c = CACHE.get(q);
        if (c != null) return c;
        synchronized (ATTESA) {
            long att = 1100 - (System.currentTimeMillis() - ultima);
            if (att > 0) try { Thread.sleep(att); } catch (InterruptedException e) { Thread.currentThread().interrupt(); }
            ultima = System.currentTimeMillis();
        }
        HttpURLConnection h = Rete.prepara((HttpURLConnection) new URL(URL_SEARCH + "?" + q).openConnection());
        h.setConnectTimeout(timeoutSecondi * 1000); h.setReadTimeout(timeoutSecondi * 1000);
        h.setRequestProperty("Accept", "application/json");
        h.setRequestProperty("User-Agent", "strumenti-forensi/1.0 (gestionale studio legale)");
        int st = h.getResponseCode();
        StringBuilder b = new StringBuilder();
        try (BufferedReader r = new BufferedReader(new InputStreamReader(st >= 400 ? h.getErrorStream() : h.getInputStream(), StandardCharsets.UTF_8))) {
            char[] buf = new char[8192]; int n;
            while ((n = r.read(buf)) > 0) { b.append(buf, 0, n); if (b.length() > 8 << 20) break; }
        } catch (NullPointerException e) { /* nessun corpo */ } finally { h.disconnect(); }
        if (st != 200) throw new IOException("OpenStreetMap ha risposto " + st);
        Object j = Json.leggi(b.toString());
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        if (j instanceof List) for (Object x : (List<Object>) j) if (x instanceof Map) out.add((Map<String, Object>) x);
        CACHE.put(q, out);
        return out;
    }

    /** Risultati semplificati per la pagina: CAP, via, civico, zona, comune, provincia e indirizzo completo. */
    @SuppressWarnings("unchecked")
    static List<Map<String, Object>> indirizzi(String testo, int timeoutSecondi) throws IOException {
        List<Map<String, Object>> out = new ArrayList<Map<String, Object>>();
        for (Map<String, Object> x : cerca(testo, false, timeoutSecondi)) {
            Object ao = x.get("address"); if (!(ao instanceof Map)) continue;
            Map<String, Object> a = (Map<String, Object>) ao, o = new LinkedHashMap<String, Object>();
            o.put("cap", s(a.get("postcode")));
            o.put("via", primo(a, "road", "pedestrian", "square"));
            o.put("civico", s(a.get("house_number")));
            o.put("zona", primo(a, "suburb", "quarter", "neighbourhood", "hamlet", "village"));
            o.put("comune", primo(a, "city", "town", "village", "municipality"));
            o.put("prov", s(a.get("county")));
            o.put("indirizzo", s(x.get("display_name")));
            out.add(o);
        }
        return out;
    }

    /**
     * CAP del tratto della stessa via più vicino al punto indicato (posizione del civico), solo nel comune.
     * Restituisce null se non c'è un tratto entro 150 metri; «alt» elenca i CAP di altri tratti quasi alla stessa distanza.
     */
    @SuppressWarnings("unchecked")
    static Map<String, Object> capDaPosizione(String via, String comune, double lat, double lon, int timeoutSecondi) throws IOException {
        String nc = Anncsu.semplice(comune).replace(" ", ""), nv = Anncsu.semplice(via).replace(" ", "");
        Map<String, double[]> perCap = new LinkedHashMap<String, double[]>();
        Map<String, String> zona = new LinkedHashMap<String, String>();
        double lat0 = Math.toRadians(lat);
        for (Map<String, Object> x : cerca(via + ", " + comune + ", Italia", true, timeoutSecondi)) {
            Object ao = x.get("address"), g = x.get("geojson");
            if (!(ao instanceof Map) || !(g instanceof Map)) continue;
            Map<String, Object> a = (Map<String, Object>) ao;
            String cap = s(a.get("postcode")); if (cap.isEmpty()) continue;
            if (!Anncsu.semplice(primo(a, "city", "town", "village", "municipality")).replace(" ", "").equals(nc)) continue;
            String rd = Anncsu.semplice(primo(a, "road", "pedestrian")).replace(" ", "");
            if (rd.isEmpty() || !(rd.equals(nv) || nv.endsWith(rd))) continue;
            Map<String, Object> gm = (Map<String, Object>) g;
            List<Object> linee = new ArrayList<Object>();
            Object coord = gm.get("coordinates");
            if ("LineString".equals(gm.get("type"))) linee.add(coord);
            else if ("MultiLineString".equals(gm.get("type")) && coord instanceof List) linee.addAll((List<Object>) coord);
            for (Object l : linee) {
                if (!(l instanceof List)) continue;
                List<Object> pts = (List<Object>) l;
                for (int k = 0; k + 1 < pts.size(); k++) {
                    double d = distSeg(punto(pts.get(k)), punto(pts.get(k + 1)), lat, lon, lat0);
                    double[] b = perCap.get(cap);
                    if (b == null || d < b[0]) { perCap.put(cap, new double[] { d }); zona.put(cap, primo(a, "suburb", "quarter")); }
                }
            }
        }
        String best = null;
        for (Map.Entry<String, double[]> e : perCap.entrySet()) if (best == null || e.getValue()[0] < perCap.get(best)[0]) best = e.getKey();
        if (best == null || perCap.get(best)[0] > 150) return null;
        List<String> alt = new ArrayList<String>();
        for (Map.Entry<String, double[]> e : perCap.entrySet()) if (!e.getKey().equals(best) && e.getValue()[0] - perCap.get(best)[0] < 30) alt.add(e.getKey());
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("cap", best); o.put("alt", alt); o.put("distanza", Math.round(perCap.get(best)[0])); o.put("zona", zona.get(best));
        return o;
    }

    @SuppressWarnings("unchecked")
    private static double[] punto(Object p) {
        List<Object> l = (List<Object>) p;
        return new double[] { ((Number) l.get(0)).doubleValue(), ((Number) l.get(1)).doubleValue() };
    }

    /** Distanza in metri tra il punto (lat, lon) e il segmento p-q (coordinate [lon, lat]). */
    private static double distSeg(double[] p, double[] q, double lat, double lon, double lat0) {
        double x1 = (p[0] - lon) * 111320 * Math.cos(lat0), y1 = (p[1] - lat) * 110540, x2 = (q[0] - lon) * 111320 * Math.cos(lat0), y2 = (q[1] - lat) * 110540;
        double dx = x2 - x1, dy = y2 - y1, l = dx * dx + dy * dy, t = l > 0 ? -(x1 * dx + y1 * dy) / l : 0;
        t = Math.max(0, Math.min(1, t));
        return Math.hypot(x1 + t * dx, y1 + t * dy);
    }

    private static String primo(Map<String, Object> a, String... chiavi) {
        for (String k : chiavi) { String v = s(a.get(k)); if (!v.isEmpty()) return v; }
        return "";
    }

    private static String s(Object x) { return x == null ? "" : x.toString().trim(); }
}
