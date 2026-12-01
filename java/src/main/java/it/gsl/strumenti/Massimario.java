package it.gsl.strumenti;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.text.PDFTextStripper;

/**
 * Rassegna mensile della giurisprudenza della Corte di cassazione (Ufficio del Massimario e del Ruolo): elenco
 * delle rassegne sul sito della Corte, scaricamento del PDF e separazione delle singole massime con i
 * «Riferimenti normativi» collegati agli articoli dei codici della pagina.
 * Dei dati del provvedimento si tengono solo gli estremi e l'esito: i nomi delle parti e dei difensori no.
 */
final class Massimario {
    static final String SITO = "https://www.cortedicassazione.it";
    private static final String[] MESI = { "gennaio", "febbraio", "marzo", "aprile", "maggio", "giugno", "luglio", "agosto", "settembre", "ottobre", "novembre", "dicembre" };

    private Massimario() { }

    /* ===================== elenco delle rassegne sul sito ===================== */

    /** Voce dell'elenco: identificativo della scheda, settore, mese («Luglio 2026»), anno e mese come numero (AAAAMM). */
    static final class Voce {
        final String id, settore, mese, scheda; final int aaaamm;
        Voce(String id, String settore, String mese, int aaaamm, String scheda) { this.id = id; this.settore = settore; this.mese = mese; this.aaaamm = aaaamm; this.scheda = scheda; }
    }

    private static final Pattern VOCE = Pattern.compile("href=\"(https://www\\.cortedicassazione\\.it/it/rl[cp]_dettaglio\\.page\\?contentId=(RL[CP]\\d+))\"[^>]*>\\s*<span>\\s*<strong>Vai al documento</strong>\\s*</span>\\s*<span class=\"visually-hidden\">([^<]+)</span>");

    /** Una pagina dell'elenco delle rassegne mensili (civile o penale), dalla più recente. */
    static List<Voce> elenco(String settore, int pagina, int timeout) throws IOException {
        String url = SITO + "/it/relazioni_documenti_" + settore + ".page?search=Rassegna+mensile" + (pagina > 1 ? "&frame3_item=" + pagina : "");
        String html = new String(scarica(url, timeout, 4 << 20), StandardCharsets.UTF_8);
        List<Voce> l = new ArrayList<Voce>();
        Matcher m = VOCE.matcher(html);
        while (m.find()) {
            String t = m.group(3).replace("&ndash;", "–").replace("&#8211;", "–").replaceAll("\\s+", " ").trim();
            if (!t.toLowerCase(Locale.ITALIAN).contains("rassegna mensile")) continue;
            int am = aaaamm(t);
            boolean gia = false; for (Voce v : l) if (v.id.equals(m.group(2))) gia = true;
            if (!gia) l.add(new Voce(m.group(2), settore, meseLeggibile(t), am, m.group(1)));
        }
        return l;
    }

    /** «… – Luglio/Agosto 2026 del 26/10/26» -> 202608 (l'ultimo mese indicato); 0 se non si capisce. */
    static int aaaamm(String t) {
        Matcher m = Pattern.compile("(?i)((?:[a-zà-ù]+[/ -]*)+)\\s+(\\d{4})").matcher(t.replaceAll(" del \\d{2}/\\d{2}/\\d{2,4}.*$", ""));
        int r = 0;
        while (m.find()) {
            String[] parole = m.group(1).toLowerCase(Locale.ITALIAN).split("[/ -]+");
            int mese = 0;
            for (String p : parole) { int i = Arrays.asList(MESI).indexOf(p); if (i >= 0) mese = i + 1; }
            if (mese > 0) r = Integer.parseInt(m.group(2)) * 100 + mese;
        }
        return r;
    }

    /** «Rassegna mensile … – Luglio/Agosto 2026 del 26/10/26» -> «Luglio/Agosto 2026». */
    private static String meseLeggibile(String t) {
        Matcher m = Pattern.compile("(?i)([a-zà-ù]+(?:\\s*/\\s*[a-zà-ù]+)?\\s+\\d{4})(?:\\s+del\\s+\\d{2}/\\d{2}/\\d{2,4})?\\s*$").matcher(t.trim());
        return m.find() ? m.group(1).replaceAll("\\s*/\\s*", "/") : t;
    }


    /** Indirizzo del PDF indicato nella scheda della rassegna. */
    static String pdfDellaScheda(String scheda, int timeout) throws IOException {
        String html = new String(scarica(scheda, timeout, 4 << 20), StandardCharsets.UTF_8);
        Matcher m = Pattern.compile("href=\"(/resources/cms/documents/[^\"]+\\.pdf)\"").matcher(html);
        if (!m.find()) throw new IOException("nella scheda della rassegna non c'è il PDF");
        return SITO + m.group(1);
    }

    static byte[] scarica(String url, int timeout, int massimo) throws IOException {
        Map<String, String> cookie = new LinkedHashMap<String, String>();
        for (int salti = 0; salti < 6; salti++) {
            HttpURLConnection h = Rete.prepara((HttpURLConnection) new URL(url).openConnection());
            h.setInstanceFollowRedirects(false);
            h.setConnectTimeout(timeout * 1000); h.setReadTimeout(Math.max(timeout, 120) * 1000);
            h.setRequestProperty("User-Agent", "Mozilla/5.0 (compatible; strumenti-forensi/1.0)");
            if (!cookie.isEmpty()) {
                StringBuilder b = new StringBuilder();
                for (Map.Entry<String, String> c : cookie.entrySet()) b.append(b.length() > 0 ? "; " : "").append(c.getKey()).append('=').append(c.getValue());
                h.setRequestProperty("Cookie", b.toString());
            }
            int st = h.getResponseCode();
            List<String> sc = h.getHeaderFields().get("Set-Cookie");
            if (sc != null) for (String c : sc) { String p = c.split(";", 2)[0]; int i = p.indexOf('='); if (i > 0) cookie.put(p.substring(0, i).trim(), p.substring(i + 1).trim()); }
            if (st >= 300 && st < 400 && h.getHeaderField("Location") != null) { url = new URL(new URL(url), h.getHeaderField("Location")).toString(); h.disconnect(); continue; }
            if (st != 200) { h.disconnect(); throw new IOException(new URL(url).getHost() + " ha risposto " + st); }
            long limite = System.currentTimeMillis() + Math.max(timeout, 60) * 5000L;      // al massimo 5 volte il timeout (5 minuti con 60 s)
            try (InputStream in = h.getInputStream()) {
                ByteArrayOutputStream o = new ByteArrayOutputStream();
                byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) > 0) {
                    o.write(buf, 0, n);
                    if (o.size() > massimo) throw new IOException("file troppo grande");
                    if (System.currentTimeMillis() > limite) throw new IOException("scaricamento troppo lento da " + new URL(url).getHost());
                }
                return o.toByteArray();
            } finally { h.disconnect(); }
        }
        throw new IOException("troppi reindirizzamenti");
    }

    /* ===================== lettura del PDF ===================== */

    static String testo(byte[] pdf) throws IOException {
        try (PDDocument d = PDDocument.load(pdf)) {
            PDFTextStripper s = new PDFTextStripper();
            s.setSortByPosition(true);
            return s.getText(d);
        }
    }

    // intestazione della massima: civile «Sez. 2, Sentenza n. 27406 del 14/10/2025 (Rv. 676455-02)»;
    // penale «Sez. U, Sentenza n. 28898 del 15/01/2026 Cc. (dep. 30/07/2026) Rv. 290405-02»
    private static final Pattern TESTA = Pattern.compile("^Sez\\. ([^,]{1,12}), ([A-Za-z ]{3,40}?) n\\. (\\d+) del (\\d{2}/\\d{2}/\\d{4})(?: (Ud|Cc)\\.)?(?: \\(dep\\. (\\d{2}/\\d{2}/\\d{4})\\))? \\(?Rv\\. ([0-9-]{6,12})\\)?$");
    // inizio di una massima, anche senza numero di Rv. («In attesa del numero di rivista»): serve a separarle
    private static final Pattern INIZIO = Pattern.compile("^Sez\\. [^,]{1,12}, [A-Za-z ]{3,40}? n\\. \\d+ del \\d{2}/\\d{2}/\\d{4}.*");
    private static final Pattern VOCE_CLASS = Pattern.compile("^\\d{6} ");
    private static final Pattern ESITO = Pattern.compile("^(Rigetta|Cassa|Annulla|Dichiara|Regola|Accoglie|Rimette|Decide|Respinge|Inammissibil|Revoca|Rettifica|Rinvia|Estingue|Conferma|Corregge|Enuncia|Pronuncia|Assegna|Dispone|Trasmette)\\b.*");
    private static final Pattern RUMORE = Pattern.compile("^(\\d{1,3}|Rassegna mensile della|giurisprudenza (civile|penale) della|Corte di cassazione|[A-ZÀ-Ù/ ]+ \\d{4}|SEZIONI UNITE|SEZIONE [A-ZÀ-Ù ]+|QUESTIONI PROCESSUALI.*|RASSEGNA TEMATICA.*|Sezioni unite|Sezione [a-zà-ù ]+|Questioni processuali.*|Rassegna tematica.*|UFFICIO DEL|MASSIMARIO|E DEL RUOLO|Provvedimenti pubblicati|Indice)$");
    private static final Pattern CONTINUA_RIF = Pattern.compile("^(art\\.|com\\.|lett\\.|num\\.|all\\.|n\\.|\\d|CORTE COST|PENDENTE|Legisl\\.|Decr\\.|Proc\\.|Civ\\.|Pen\\.|Strada|Navig\\.|Att\\.|Disp\\.|e Trans\\.|C\\.P\\.P\\.|Internaz\\.|Minist\\.|Reg\\.|CEE|Dir\\.|Uomo|Falliment\\.)");

    /** Massime della rassegna: settore «civile» o «penale». */
    static Map<String, Object> leggi(String testo, String settore) {
        String[] righe = testo.replace("\r", "").split("\n");
        List<String> r = new ArrayList<String>();
        String mese = null;
        for (int i = 0; i < righe.length; i++) {
            String x = righe[i].replace(' ', ' ').replaceAll("\\s+", " ").trim();
            if (x.isEmpty()) continue;
            if (mese == null && i < 60 && x.matches("[A-ZÀ-Ù/]+ \\d{4}")) mese = x;
            if (RUMORE.matcher(x).matches() && !INIZIO.matcher(x).matches()) continue;
            r.add(x);
        }
        List<Map<String, Object>> massime = new ArrayList<Map<String, Object>>();
        List<String> visti = new ArrayList<String>();
        int i = 0;
        while (i < r.size() && !INIZIO.matcher(r.get(i)).matches()) i++;
        while (i < r.size()) {
            Matcher t = TESTA.matcher(r.get(i)); boolean ok = t.matches(); i++;
            int fine = i; while (fine < r.size() && !INIZIO.matcher(r.get(fine)).matches()) fine++;
            Map<String, Object> m = ok ? massima(t, r.subList(i, fine), settore) : null;
            i = fine;
            if (m == null || visti.contains((String) m.get("rv"))) continue;   // la stessa massima torna nelle «Questioni processuali»
            visti.add((String) m.get("rv")); massime.add(m);
        }
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("settore", settore); o.put("mese", mese == null ? "" : mese.charAt(0) + mese.substring(1).toLowerCase(Locale.ITALIAN)); o.put("massime", massime);
        return o;
    }

    private static Map<String, Object> massima(Matcher t, List<String> r, String settore) {
        int j = 0; String esito = "";
        while (j < r.size() && !VOCE_CLASS.matcher(r.get(j)).find()) { if (ESITO.matcher(r.get(j)).matches()) esito = r.get(j); j++; }
        List<Map<String, Object>> voci = new ArrayList<Map<String, Object>>();
        while (j < r.size() && VOCE_CLASS.matcher(r.get(j)).find()) {
            StringBuilder v = new StringBuilder(r.get(j++));
            while (j < r.size() && !VOCE_CLASS.matcher(r.get(j)).find() && !(v.toString().endsWith(".") && r.get(j).matches("^[A-ZÀ-Ù(\"«].*"))) v.append(' ').append(r.get(j++));
            voci.add(voce(v.toString()));
        }
        StringBuilder testo = new StringBuilder();
        while (j < r.size() && !r.get(j).startsWith("Riferimenti normativi:") && !r.get(j).startsWith("Massime precedenti")) testo.append(testo.length() > 0 ? " " : "").append(r.get(j++));
        StringBuilder rif = new StringBuilder();
        if (j < r.size() && r.get(j).startsWith("Riferimenti normativi:")) {
            rif.append(r.get(j++).substring("Riferimenti normativi:".length()).trim());
            while (j < r.size() && !r.get(j).startsWith("Massime precedenti") && (rif.toString().endsWith(",") || CONTINUA_RIF.matcher(r.get(j)).find())) rif.append(' ').append(r.get(j++));
        }
        List<List<String>> prec = new ArrayList<List<String>>();
        while (j < r.size() && r.get(j).startsWith("Massime precedenti")) {
            StringBuilder p = new StringBuilder(r.get(j++).substring("Massime precedenti".length()).trim());
            while (j < r.size() && !r.get(j).startsWith("Massime precedenti") && (p.toString().endsWith(",") || r.get(j).matches("^(N\\. |Rv\\.|\\d).*"))) p.append(' ').append(r.get(j++));
            int c = p.indexOf(":");
            if (c > 0) prec.add(Arrays.asList(p.substring(0, c).trim(), p.substring(c + 1).trim()));
        }
        String tx = testo.toString().replaceAll("\\s+", " ").trim();
        if (tx.isEmpty()) return null;
        Map<String, Object> m = new LinkedHashMap<String, Object>();
        m.put("f", "cass"); m.put("settore", settore);
        m.put("sez", "Sez. " + t.group(1)); m.put("tipo", t.group(2).trim()); m.put("num", t.group(3)); m.put("data", t.group(4));
        if (t.group(6) != null) m.put("dep", t.group(6));
        String rv = t.group(7); if (!rv.contains("-") && rv.length() > 2) rv = rv.substring(0, rv.length() - 2) + "-" + rv.substring(rv.length() - 2);
        m.put("rv", rv); m.put("esito", esito); m.put("voci", voci); m.put("testo", tx);
        m.put("rif", riferimenti(rif.toString())); m.put("prec", prec);
        return m;
    }

    private static Map<String, Object> voce(String v) {
        String[] p = v.replaceFirst("^\\d{6}\\s+", "").split(" ");
        int i = 0; while (i < p.length && !p[i].matches(".*[a-zà-ù].*")) i++;
        StringBuilder classe = new StringBuilder();
        for (String s : String.join(" ", Arrays.asList(p).subList(0, i)).replaceAll("\\s*-\\s*$", "").split("\\s+-\\s+")) {
            if (s.isEmpty()) continue;
            classe.append(classe.length() > 0 ? " – " : "").append(s.charAt(0)).append(s.substring(1).toLowerCase(Locale.ITALIAN));
        }
        Map<String, Object> o = new LinkedHashMap<String, Object>();
        o.put("classe", classe.toString()); o.put("sommario", String.join(" ", Arrays.asList(p).subList(i, p.length)));
        return o;
    }

    /* ===================== riferimenti normativi -> articoli dei codici ===================== */

    // etichette del Massimario -> testo della pagina; le più lunghe prima
    private static final String[][] CODICI = {
        { "Cod. Civ. Disp. Att. e Trans.", "ccatt" }, { "Disp. Att. Cod. Civ.", "ccatt" },
        { "Cod. Proc. Civ. Disp. Att. e Trans.", "cpcatt" }, { "Disp. Att. Cod. Proc. Civ.", "cpcatt" },
        { "Nuovo Cod. Proc. Pen. Disp. Att. e Trans.", "cppatt" }, { "Nuovo C.P.P. Disp. Att. e Trans.", "cppatt" }, { "Cod. Proc. Pen. Disp. Att. e Trans.", "cppatt" },
        { "Cod. Pen. Disp. Att. e Trans.", "cpcoord" },
        { "Cod. Proc. Civ.", "cpc" }, { "Cod. Civ.", "cc" }, { "Preleggi", "ccprel" },
        { "Nuovo Cod. Proc. Pen.", "cpp" }, { "Cod. Pen.", "cp" },
        { "Cod. Strada", "strada" }, { "Nuovo Cod. Strada", "strada" }, { "Cod. Navig.", "nav" }, { "Cod. Nav.", "nav" },
        { "Costituzione", "cost" },
        { "Decreto Legisl. 30/04/1992 num. 285", "strada" }, { "DPR 16/12/1992 num. 495", "cdsreg" }, { "DPR 15/02/1952 num. 328", "navreg" },
        { "Decreto Legisl. 02/07/2010 num. 104 all. 1", "cpa" }, { "Decreto Legisl. 02/07/2010 num. 104 all. 2", "cpaatt" }, { "Decreto Legisl. 02/07/2010 num. 104 all. 3", "cpatrans" },
        { "Decreto Legisl. 12/01/2019 num. 14", "crisi" }, { "Decreto Legisl. 07/09/2005 num. 209", "assic" }, { "Decreto Legisl. 30/06/2003 num. 196", "privacy" },
        { "Decreto Legisl. 06/09/2005 num. 206", "consumo" }, { "Decreto Legisl. 31/03/2023 num. 36", "appalti" },
        { "Regio Decr. 30/03/1942 num. 327", "nav" }, { "Regio Decr. 28/05/1931 num. 601", "cpcoord" },
    };
    private static final Pattern ART = Pattern.compile("^\\s*art\\. (\\d+)(?: (bis|ter|quater|quinquies|sexies|septies|octies|novies|nonies|decies|undecies|duodecies|terdecies|quaterdecies|quinquiesdecies|sexiesdecies|septiesdecies|octiesdecies))?(?:\\.(\\d{1,3}))?\\b");

    /** «Cod. Proc. Civ. art. 91 com. 1 CORTE COST., Legge …» -> [{t, k, id, cc, pend}] (k e id solo per i codici della pagina). */
    static List<Map<String, Object>> riferimenti(String rif) {
        List<Map<String, Object>> l = new ArrayList<Map<String, Object>>();
        for (String x : rif.replaceAll("\\s+", " ").split(",\\s*(?=[A-Z])")) {
            x = x.trim(); if (x.isEmpty() || x.equals("COST.")) continue;
            boolean pend = x.endsWith(" PENDENTE"); if (pend) x = x.substring(0, x.length() - 9).trim();
            boolean cc = x.endsWith(" CORTE COST."); if (cc) x = x.substring(0, x.length() - 12).trim();
            Map<String, Object> o = new LinkedHashMap<String, Object>();
            o.put("t", x);
            for (String[] c : CODICI) {
                if (!x.startsWith(c[0] + " ")) continue;
                Matcher a = ART.matcher(x.substring(c[0].length()));
                if (a.find()) { o.put("k", c[1]); o.put("id", a.group(1) + (a.group(2) != null ? a.group(2) : "") + (a.group(2) != null && a.group(3) != null ? "." + a.group(3) : "")); }
                break;
            }
            if (cc) o.put("cc", true);
            if (pend) o.put("pend", true);
            l.add(o);
        }
        return l;
    }
}
