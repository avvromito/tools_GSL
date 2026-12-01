package it.gsl.strumenti;

import java.io.IOException;
import java.util.List;
import java.util.Map;
import java.util.logging.Level;
import java.util.logging.Logger;

/** Aggiorna le tabelle automatiche (tassi BCE, indice FOI) dalle fonti ufficiali. */
@SuppressWarnings("unchecked")
public class Aggiornatore {
    private static final Logger LOG = Logger.getLogger(Aggiornatore.class.getName());
    private final Archivio archivio;
    private final FontiUfficiali fonti;
    private final String descrIstat;

    public Aggiornatore(Archivio archivio, FontiUfficiali fonti, String descrIstat) {
        this.archivio = archivio; this.fonti = fonti; this.descrIstat = descrIstat;
    }

    public boolean automatica(String tabId) { return "bce".equals(tabId) || "foi".equals(tabId); }

    public Archivio.Esito aggiorna(String tabId) throws IOException {
        if ("bce".equals(tabId) || "foi".equals(tabId)) {
            try { Archivio.Esito e = "bce".equals(tabId) ? aggiornaBce() : aggiornaFoi(); StatoFonti.ok(tabId); return e; }
            catch (IOException | RuntimeException e) { StatoFonti.errore(tabId, e.getMessage()); throw e; }
        }
        throw new IllegalArgumentException("La tabella «" + tabId + "» si aggiorna solo a mano");
    }

    public Archivio.Esito aggiornaBce() throws IOException {
        String dal = ultimo("bce", "dal", "2009-01-01");
        List<Map<String, Object>> v = fonti.semestriBce(FontiUfficiali.primoDelSemestre(dal));
        return archivio.fondiUfficiali("bce", v, "sistema (BCE)", "BCE, tasso di rifinanziamento principale");
    }

    public Archivio.Esito aggiornaFoi() throws IOException {
        String ultimoMese = ultimo("foi", "mese", "2026-01");
        List<Map<String, Object>> v = fonti.indiciFoi(FontiUfficiali.mesePrecedente(ultimoMese, 3));
        return archivio.fondiUfficiali("foi", v, "sistema (ISTAT)", descrIstat);
    }

    /** Usato dall'attività programmata: aggiorna entrambe le tabelle e scrive l'esito nel log di Tomcat. */
    public void aggiornaTutto() {
        for (String t : new String[] { "bce", "foi" }) {
            try { LOG.info("Strumenti forensi, aggiornamento " + t + ": " + aggiorna(t).testo()); }
            catch (Exception e) { LOG.log(Level.WARNING, "Strumenti forensi: aggiornamento " + t + " non riuscito: " + e.getMessage(), e); }
        }
    }

    private String ultimo(String tabId, String campo, String predefinito) {
        Map<String, Object> tab = archivio.tabella(tabId);
        String max = null;
        if (tab != null) for (Map<String, Object> r : (List<Map<String, Object>>) tab.get("righe")) {
            Object x = ((Map<String, Object>) r.get("v")).get(campo);
            if (x != null && (max == null || x.toString().compareTo(max) > 0)) max = x.toString();
        }
        return max == null ? predefinito : max;
    }
}
