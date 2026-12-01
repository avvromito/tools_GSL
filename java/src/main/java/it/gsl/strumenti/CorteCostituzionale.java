package it.gsl.strumenti;

import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.function.Consumer;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import javax.xml.XMLConstants;
import javax.xml.parsers.DocumentBuilder;
import javax.xml.parsers.DocumentBuilderFactory;

import org.w3c.dom.Document;
import org.w3c.dom.Element;
import org.w3c.dom.Node;
import org.w3c.dom.NodeList;

/**
 * Massime della Corte costituzionale dai dati aperti (dati.cortecostituzionale.it, licenza CC BY-SA 3.0):
 * ogni massima ha le norme oggetto del giudizio e i parametri come dati strutturati, collegati qui agli
 * articoli dei codici della pagina.
 */
final class CorteCostituzionale {
    static final String BASE = "https://dati.cortecostituzionale.it/opendata/distribuzione/";
    /** Archivi delle massime: il primo cambia ogni settimana, gli altri sono storici e si scaricano una volta. */
    static final String[] ARCHIVI = { "CC_OpenMassime_2001_oggi.zip", "CC_OpenMassime_1981_2000.zip", "CC_OpenMassime_1956_1980.zip" };

    private CorteCostituzionale() { }

    /** Scarica gli archivi nella cartella (l'archivio recente sempre, gli storici solo se mancano). */
    static void scarica(Path cartella, int timeout, List<String> errori) {
        for (int i = 0; i < ARCHIVI.length; i++) {
            Path f = cartella.resolve(ARCHIVI[i]);
            if (i > 0 && Files.isRegularFile(f)) continue;
            try {
                byte[] b = Massimario.scarica(BASE + ARCHIVI[i], timeout, 200 << 20);
                Files.createDirectories(cartella);
                Path tmp = cartella.resolve(ARCHIVI[i] + ".tmp");
                Files.write(tmp, b);
                Files.move(tmp, f, StandardCopyOption.REPLACE_EXISTING);
            } catch (IOException e) { errori.add("Corte costituzionale, " + ARCHIVI[i] + ": " + e.getMessage()); }
        }
    }

    /** Legge tutte le massime degli archivi presenti e le passa una alla volta. */
    static void leggi(Path cartella, Consumer<Map<String, Object>> massima, List<String> errori) {
        for (String a : ARCHIVI) {
            Path f = cartella.resolve(a);
            if (!Files.isRegularFile(f)) continue;
            try (ZipInputStream esterno = new ZipInputStream(Files.newInputStream(f))) {
                ZipEntry e;
                while ((e = esterno.getNextEntry()) != null) {
                    String n = e.getName().toLowerCase(Locale.ROOT);
                    if (n.endsWith(".zip")) {
                        ZipInputStream interno = new ZipInputStream(nonChiudere(esterno));
                        ZipEntry x;
                        while ((x = interno.getNextEntry()) != null) if (x.getName().toLowerCase(Locale.ROOT).endsWith(".xml")) xml(nonChiudere(interno), massima);
                    } else if (n.endsWith(".xml")) xml(nonChiudere(esterno), massima);
                }
            } catch (Exception ex) { errori.add("Corte costituzionale, lettura di " + a + ": " + ex.getMessage()); }
        }
    }

    private static InputStream nonChiudere(InputStream in) { return new FilterInputStream(in) { @Override public void close() { } }; }

    private static void xml(InputStream in, Consumer<Map<String, Object>> massima) throws Exception {
        DocumentBuilderFactory f = DocumentBuilderFactory.newInstance();
        f.setFeature(XMLConstants.FEATURE_SECURE_PROCESSING, true);
        f.setFeature("http://xml.org/sax/features/external-general-entities", false);
        f.setFeature("http://xml.org/sax/features/external-parameter-entities", false);
        f.setFeature("http://apache.org/xml/features/nonvalidating/load-external-dtd", false);
        f.setExpandEntityReferences(false);
        DocumentBuilder b = f.newDocumentBuilder();
        Document d = b.parse(in);
        NodeList pr = d.getElementsByTagName("pronuncia");
        for (int i = 0; i < pr.getLength(); i++) {
            Element p = (Element) pr.item(i), t = figlio(p, "pronuncia_testata");
            if (t == null) continue;
            NodeList ms = p.getElementsByTagName("massima");
            for (int j = 0; j < ms.getLength(); j++) {
                Element m = (Element) ms.item(j);
                Map<String, Object> o = new LinkedHashMap<String, Object>();
                o.put("f", "cost");
                o.put("anno", testo(t, "anno_pronuncia")); o.put("num", testo(t, "numero_pronuncia")); o.put("tipo", testo(t, "tipologia_pronuncia"));
                o.put("dec", testo(t, "data_decisione")); o.put("dep", testo(t, "data_deposito")); o.put("giudizio", testo(t, "tipologia_giudizio"));
                o.put("mass", testo(m, "numero")); o.put("titolo", testo(m, "titolo")); o.put("testo", testo(m, "testo"));
                o.put("norme", norme(m, "norma")); o.put("parametri", norme(m, "parametro"));
                if (((String) o.get("testo")).isEmpty()) continue;
                massima.accept(o);
            }
        }
    }

    private static List<Map<String, Object>> norme(Element m, String tag) {
        List<Map<String, Object>> l = new ArrayList<Map<String, Object>>();
        NodeList n = m.getElementsByTagName(tag);
        for (int i = 0; i < n.getLength(); i++) {
            Element e = (Element) n.item(i);
            String descr = testo(e, "descrizione"), num = testo(e, "numero"), data = testo(e, "data"),
                art = testo(e, "articolo"), spa = testo(e, "specificazione_articolo"), comma = testo(e, "comma"), spc = testo(e, "specificazione_comma");
            String k = testoDellaPagina(descr, num, data, spa);
            String suf = spa.toLowerCase(Locale.ITALIAN).matches("[a-z]+") && spa.length() <= 16 ? spa.toLowerCase(Locale.ITALIAN) : "";
            String sigla = k == null ? null : SIGLE.get(k);
            String atto = sigla != null ? sigla : descr + (num.isEmpty() ? "" : " n. " + num) + (data.isEmpty() ? "" : " del " + data);
            StringBuilder t = new StringBuilder();
            if (!art.isEmpty()) t.append("art. ").append(art).append(suf.isEmpty() ? "" : "-" + suf);
            if (!spa.isEmpty() && suf.isEmpty()) t.append(' ').append(spa);
            if (!comma.isEmpty()) t.append(", comma ").append(comma);
            if (!spc.isEmpty()) t.append(' ').append(spc);
            t.append(t.length() > 0 ? " " : "").append(atto);
            Map<String, Object> o = new LinkedHashMap<String, Object>();
            o.put("t", t.toString().trim());
            if (k != null && art.matches("\\d{1,4}")) { o.put("k", k); o.put("id", art + suf); }
            l.add(o);
        }
        return l;
    }

    private static final Map<String, String> SIGLE = new LinkedHashMap<String, String>();
    static {
        String[][] s = { { "cc", "c.c." }, { "ccprel", "prel." }, { "ccatt", "disp. att. c.c." }, { "cpc", "c.p.c." }, { "cpcatt", "disp. att. c.p.c." }, { "cp", "c.p." },
            { "cpcoord", "disp. coord. c.p." }, { "cpp", "c.p.p." }, { "cppatt", "disp. att. c.p.p." }, { "strada", "C.d.S." }, { "cdsreg", "reg. C.d.S." }, { "cost", "Cost." },
            { "nav", "c. nav." }, { "navreg", "reg. nav. mar." }, { "cpa", "c.p.a." }, { "cpaatt", "disp. att. c.p.a." }, { "cpatrans", "norme trans. c.p.a." },
            { "crisi", "CCII" }, { "assic", "cod. ass." }, { "privacy", "cod. privacy" }, { "consumo", "cod. cons." }, { "appalti", "D.Lgs. 36/2023" } };
        for (String[] x : s) SIGLE.put(x[0], x[1]);
    }

    /** Descrizione, numero e data dell'atto -> testo della pagina (null se non è tra i codici). */
    static String testoDellaPagina(String descr, String num, String data, String spec) {
        String d = descr.toLowerCase(Locale.ITALIAN).trim();
        if (d.equals("costituzione")) return "cost";
        if (d.startsWith("codice civile")) return d.contains("attuazione") ? "ccatt" : "cc";
        if (d.equals("preleggi") || d.startsWith("disposizioni preliminari al codice civile") || d.equals("disposizioni sulla legge in generale")) return "ccprel";
        if (d.startsWith("codice di procedura civile")) return d.contains("disp. att") || d.contains("attuazione") ? "cpcatt" : "cpc";
        if (d.equals("codice penale")) return "cp";
        if (d.startsWith("codice di procedura penale") && !d.contains("1930")) return d.contains("disp. att") || d.contains("attuazione") ? "cppatt" : "cpp";
        if (d.startsWith("codice della strada")) return "strada";
        if (d.equals("codice della navigazione")) return "nav";
        String nd = num + "|" + data;
        switch (nd) {
            case "104|02/07/2010": { String s = spec.toLowerCase(Locale.ITALIAN); return s.contains("allegato 2") ? "cpaatt" : s.contains("allegato 3") ? "cpatrans" : s.contains("allegato 4") ? null : "cpa"; }
            case "209|07/09/2005": return "assic";
            case "196|30/06/2003": return "privacy";
            case "14|12/01/2019": return "crisi";
            case "206|06/09/2005": return "consumo";
            case "36|31/03/2023": return "appalti";
            case "285|30/04/1992": return "strada";
            case "495|16/12/1992": return "cdsreg";
            case "327|30/03/1942": return "nav";
            case "328|15/02/1952": return "navreg";
            case "271|28/07/1989": return "cppatt";
            case "318|30/03/1942": return "ccatt";
            case "1368|18/12/1941": return "cpcatt";
            case "601|28/05/1931": return "cpcoord";
            default: return null;
        }
    }

    private static Element figlio(Element e, String tag) {
        for (Node n = e.getFirstChild(); n != null; n = n.getNextSibling()) if (n instanceof Element && ((Element) n).getTagName().equals(tag)) return (Element) n;
        return null;
    }

    private static String testo(Element e, String tag) {
        Element f = figlio(e, tag);
        return f == null ? "" : f.getTextContent().replace(' ', ' ').replaceAll("\\s+", " ").trim();
    }
}
