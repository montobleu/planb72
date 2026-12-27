package org.planb72.app;

import android.content.Context;
import android.net.Uri;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import com.getcapacitor.Bridge;
import com.getcapacitor.BridgeWebViewClient;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FilterInputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/**
 * Bedient elke aanvraag van de WebView naar https://localhost, in plaats van de server van Capacitor.
 *
 * - /data/…: eerst de opslag van de app, dan de inhoud die bij de app zit, dan de website als er verbinding is;
 * - al de rest: alleen de inhoud die bij de app zit. Een map geeft zijn index.html.
 *
 * Van grote bestanden leest de webapp stukken met ?van=<eerste byte>&tot=<na de laatste byte>. Een gewone Range-aanvraag
 * past Android zelf nog eens toe op het antwoord, en dat loopt mis boven 2 GB.
 */
final class Server extends BridgeWebViewClient {

    private static final Map<String, String> TYPES = new HashMap<>();

    static {
        String[] t = {
            "html", "text/html", "js", "text/javascript", "mjs", "text/javascript", "css", "text/css", "json", "application/json",
            "geojson", "application/geo+json", "svg", "image/svg+xml", "png", "image/png", "jpg", "image/jpeg", "woff2", "font/woff2",
            "woff", "font/woff", "wasm", "application/wasm", "txt", "text/plain"
        };
        for (int i = 0; i < t.length; i += 2) TYPES.put(t[i], t[i + 1]);
    }

    private final Bridge bridge;
    private final Context context;
    private final Opslag opslag;
    private final Net net;

    Server(Bridge bridge) {
        super(bridge);
        this.bridge = bridge;
        context = bridge.getContext();
        opslag = Opslag.van(context);
        net = new Net(context);
    }

    @Override
    public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
        Uri u = request.getUrl();
        String pad = u.getPath();
        if (!bridge.getHost().equals(u.getHost()) || pad == null || pad.startsWith("/_capacitor_")) return super.shouldInterceptRequest(view, request);
        // Nooit null: dan zou Android zelf naar https://localhost gaan.
        try {
            if (!"GET".equals(request.getMethod())) return leeg(405, pad);
            List<String> delen = new ArrayList<>();
            for (String d : pad.split("/")) if (!d.isEmpty()) delen.add(d);
            if (delen.contains("..") || delen.contains(".")) return leeg(404, pad);
            if (!delen.isEmpty() && delen.get(0).equals("data")) return data(u, String.join("/", delen.subList(1, delen.size())));
            String naam = delen.isEmpty() ? "" : delen.get(delen.size() - 1);
            String bestand = String.join("/", delen);
            if (pad.endsWith("/") || !naam.contains(".")) bestand += (bestand.isEmpty() ? "" : "/") + "index.html";
            return inhoud(bestand);
        } catch (IOException e) {
            return leeg(404, pad);
        }
    }

    private WebResourceResponse inhoud(String pad) throws IOException {
        InputStream in = context.getAssets().open("public/" + pad);
        if (pad.endsWith(".html")) in = bridge.getLocalServer().getJavaScriptInjectedStream(in);
        return antwoord(200, pad, in, -1);
    }

    private WebResourceResponse data(Uri u, String pad) throws IOException {
        if (!Opslag.geldig(pad)) return leeg(404, pad);
        long van = getal(u, "van"), tot = getal(u, "tot");
        File f = Lijsten.NAMEN.contains(pad) ? new File(opslag.lijsten, pad) : opslag.bestand(pad);
        if (!f.isFile()) f = opslag.bestand(pad);
        if (f.isFile()) {
            long begin = Math.max(0, van), eind = tot < 0 ? f.length() : Math.min(tot, f.length());
            if (begin > eind) return leeg(416, pad);
            return antwoord(200, pad, new Stuk(f, begin, eind), eind - begin);
        }
        try {
            InputStream in = context.getAssets().open("public/data/" + pad);
            // Wat bij de app zit, is klein: overslaan en afkappen mag in het geheugen.
            if (van < 0) return antwoord(200, pad, in, -1);
            byte[] alles = Opslag.lees(in);
            in.close();
            int eind = (int) Math.min(tot < 0 ? alles.length : tot, alles.length);
            if (van > eind) return leeg(416, pad);
            return antwoord(200, pad, new ByteArrayInputStream(alles, (int) van, eind - (int) van), eind - van);
        } catch (IOException e) {
            return online(pad, van, tot);
        }
    }

    /** Nog niet op het toestel: met verbinding van de website. */
    private WebResourceResponse online(String pad, long van, long tot) {
        if (!net.verbonden()) return leeg(504, pad);
        try {
            HttpURLConnection v = Instellingen.van(context).verbind(pad, 15_000);
            if (van >= 0 && tot > van) v.setRequestProperty("Range", "bytes=" + van + "-" + (tot - 1));
            int status = v.getResponseCode();
            if (status != (van >= 0 ? 206 : 200)) {
                v.disconnect();
                return leeg(status == 200 || status == 304 ? 502 : status, pad);
            }
            return antwoord(200, pad, v.getInputStream(), v.getContentLengthLong());
        } catch (IOException e) {
            return leeg(504, pad);
        }
    }

    private static long getal(Uri u, String naam) {
        try {
            return Long.parseLong(u.getQueryParameter(naam));
        } catch (NumberFormatException e) {
            return -1;
        }
    }

    private WebResourceResponse leeg(int status, String pad) {
        // Android aanvaardt hier geen doorverwijzingen.
        return antwoord(status >= 400 && status < 600 ? status : 502, pad, new ByteArrayInputStream(new byte[0]), 0);
    }

    private WebResourceResponse antwoord(int status, String pad, InputStream in, long lengte) {
        String type = TYPES.get(pad.substring(pad.lastIndexOf('.') + 1));
        if (type == null) type = "application/octet-stream";
        Map<String, String> koppen = new HashMap<>();
        koppen.put("Cache-Control", "no-store");
        koppen.put("X-Content-Type-Options", "nosniff");
        if (lengte >= 0) koppen.put("Content-Length", String.valueOf(lengte));
        if (type.equals("text/html")) {
            koppen.put("Content-Security-Policy", Instellingen.van(context).beleid);
            koppen.put("Referrer-Policy", "no-referrer");
        }
        boolean tekst = type.startsWith("text/") || type.endsWith("json");
        return new WebResourceResponse(type, tekst ? "utf-8" : null, status, status == 200 ? "OK" : "Fout", koppen, in);
    }

    /** Een deel van een bestand, met een lange begin- en eindpositie. */
    private static final class Stuk extends FilterInputStream {

        private long rest;

        Stuk(File f, long begin, long eind) throws IOException {
            super(new FileInputStream(f));
            ((FileInputStream) in).getChannel().position(begin);
            rest = eind - begin;
        }

        @Override
        public int read() throws IOException {
            if (rest <= 0) return -1;
            int b = in.read();
            if (b >= 0) rest--;
            return b;
        }

        @Override
        public int read(byte[] b, int off, int len) throws IOException {
            if (rest <= 0) return -1;
            int n = in.read(b, off, (int) Math.min(len, rest));
            if (n > 0) rest -= n;
            return n;
        }

        @Override
        public long skip(long n) throws IOException {
            long s = in.skip(Math.max(0, Math.min(n, rest)));
            rest -= s;
            return s;
        }

        @Override
        public int available() {
            return (int) Math.min(Integer.MAX_VALUE, rest);
        }

        @Override
        public boolean markSupported() {
            return false;
        }
    }
}
