package it.gsl.strumenti;

import java.io.InputStream;
import java.net.HttpURLConnection;
import java.security.KeyStore;
import java.security.cert.CertificateException;
import java.security.cert.CertificateFactory;
import java.security.cert.X509Certificate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.List;
import java.util.logging.Level;
import java.util.logging.Logger;

import javax.net.ssl.HttpsURLConnection;
import javax.net.ssl.SSLContext;
import javax.net.ssl.SSLSocketFactory;
import javax.net.ssl.TrustManager;
import javax.net.ssl.TrustManagerFactory;
import javax.net.ssl.X509TrustManager;

/**
 * Connessioni HTTPS degli strumenti: alle radici di certificazione di Java si aggiungono quelle del file
 * radici-aggiuntive.pem (HARICA 2021 per l'ISTAT, Sectigo 2021 per la BCE), che i Java non recenti non hanno.
 * Vale solo per le connessioni degli strumenti: il resto dell'applicazione non cambia.
 */
final class Rete {
    private static final Logger LOG = Logger.getLogger(Rete.class.getName());
    private static volatile SSLSocketFactory fabbrica;

    private Rete() { }

    /** Da chiamare subito dopo openConnection(). */
    static HttpURLConnection prepara(HttpURLConnection c) {
        if (c instanceof HttpsURLConnection) {
            SSLSocketFactory f = fabbrica();
            if (f != null) ((HttpsURLConnection) c).setSSLSocketFactory(f);
        }
        return c;
    }

    private static SSLSocketFactory fabbrica() {
        if (fabbrica != null) return fabbrica;
        synchronized (Rete.class) {
            if (fabbrica != null) return fabbrica;
            try {
                X509TrustManager diJava = gestore(null);
                KeyStore ks = KeyStore.getInstance(KeyStore.getDefaultType()); ks.load(null, null);
                int n = 0;
                try (InputStream in = Rete.class.getResourceAsStream("radici-aggiuntive.pem")) {
                    if (in != null) {
                        Collection<? extends java.security.cert.Certificate> cc = CertificateFactory.getInstance("X.509").generateCertificates(in);
                        for (java.security.cert.Certificate c : cc) ks.setCertificateEntry("radice-" + (n++), c);
                    }
                }
                final X509TrustManager aggiuntive = n > 0 ? gestore(ks) : null;
                X509TrustManager entrambe = new X509TrustManager() {
                    @Override public void checkClientTrusted(X509Certificate[] ch, String t) throws CertificateException { diJava.checkClientTrusted(ch, t); }
                    @Override public void checkServerTrusted(X509Certificate[] ch, String t) throws CertificateException {
                        try { diJava.checkServerTrusted(ch, t); }
                        catch (CertificateException e) { if (aggiuntive == null) throw e; aggiuntive.checkServerTrusted(ch, t); }
                    }
                    @Override public X509Certificate[] getAcceptedIssuers() {
                        List<X509Certificate> l = new ArrayList<X509Certificate>(java.util.Arrays.asList(diJava.getAcceptedIssuers()));
                        if (aggiuntive != null) l.addAll(java.util.Arrays.asList(aggiuntive.getAcceptedIssuers()));
                        return l.toArray(new X509Certificate[0]);
                    }
                };
                SSLContext ctx = SSLContext.getInstance("TLS");
                ctx.init(null, new TrustManager[] { entrambe }, null);
                fabbrica = ctx.getSocketFactory();
                LOG.info("Strumenti forensi: connessioni HTTPS con " + n + " radici di certificazione aggiuntive");
            } catch (Exception e) {
                LOG.log(Level.WARNING, "Strumenti forensi: radici di certificazione aggiuntive non caricate, si usano solo quelle di Java", e);
                return null;
            }
            return fabbrica;
        }
    }

    private static X509TrustManager gestore(KeyStore ks) throws Exception {
        TrustManagerFactory f = TrustManagerFactory.getInstance(TrustManagerFactory.getDefaultAlgorithm());
        f.init(ks);
        for (TrustManager t : f.getTrustManagers()) if (t instanceof X509TrustManager) return (X509TrustManager) t;
        throw new IllegalStateException("nessun gestore dei certificati X.509");
    }
}
