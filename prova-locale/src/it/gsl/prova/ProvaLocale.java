package it.gsl.prova;

import java.awt.Desktop;
import java.io.File;
import java.net.URI;
import org.apache.catalina.Context;
import org.apache.catalina.startup.Tomcat;

/**
 * Prova locale degli strumenti forensi: avvia sul computer un piccolo Tomcat 9 con la stessa servlet di GSL,
 * senza toccare il server di GSL. Si apre il browser su http://localhost:8080/strumenti/.
 * Utenti di prova: «prova» / «prova» (gestore, può modificare le tabelle) e «lettore» / «lettore» (sola lettura).
 */
public final class ProvaLocale {
    private static boolean libera(int porta) {
        try (java.net.ServerSocket s = new java.net.ServerSocket(porta, 1, java.net.InetAddress.getByName("127.0.0.1"))) { return true; } catch (Exception e) { return false; }
    }

    public static void main(String[] args) throws Exception {
        File base = new File(ProvaLocale.class.getProtectionDomain().getCodeSource().getLocation().toURI()).getParentFile();
        int porta = args.length > 0 ? Integer.parseInt(args[0]) : 8080;
        while (!libera(porta)) { if (++porta > 8180) { System.err.println("Nessuna porta libera tra 8080 e 8180."); System.exit(1); } }
        File lavoro = new File(base, "lavoro"); lavoro.mkdirs();
        System.setProperty("catalina.base", lavoro.getAbsolutePath());
        Tomcat t = new Tomcat();
        t.setBaseDir(lavoro.getAbsolutePath());
        t.setPort(porta);
        t.getConnector().setProperty("address", "127.0.0.1");   // raggiungibile solo da questo computer
        t.addUser("prova", "prova"); t.addRole("prova", "utente"); t.addRole("prova", "gestore");
        t.addUser("lettore", "lettore"); t.addRole("lettore", "utente");
        t.setAddDefaultWebXmlToWebapp(false);   // niente JSP: bastano i file statici e la servlet
        Context c = t.addWebapp("", new File(base, "app").getAbsolutePath());
        c.setRealm(t.getEngine().getRealm());
        Tomcat.addServlet(c, "default", "org.apache.catalina.servlets.DefaultServlet");
        c.addServletMappingDecoded("/", "default");
        String[][] tipi = { { "html", "text/html" }, { "js", "application/javascript" }, { "css", "text/css" }, { "json", "application/json" }, { "svg", "image/svg+xml" },
            { "png", "image/png" }, { "ico", "image/x-icon" }, { "woff2", "font/woff2" }, { "woff", "font/woff" }, { "ttf", "font/ttf" }, { "txt", "text/plain" } };
        for (String[] x : tipi) c.addMimeMapping(x[0], x[1]);
        t.start();
        String url = "http://localhost:" + porta + "/strumenti/";
        System.out.println();
        System.out.println("Strumenti forensi - prova locale avviata.");
        System.out.println("Apri nel browser: " + url);
        System.out.println("Utente gestore: prova / prova   -   utente in sola lettura: lettore / lettore");
        System.out.println("Dati della prova (tabelle, registro, giurisprudenza): " + new File(lavoro, "dati" + File.separator + "strumenti-forensi").getAbsolutePath());
        System.out.println("Per fermare la prova chiudi questa finestra (o premi Ctrl+C).");
        try { if (Desktop.isDesktopSupported()) Desktop.getDesktop().browse(new URI(url)); } catch (Exception e) { /* il browser si apre a mano */ }
        t.getServer().await();
    }
}
