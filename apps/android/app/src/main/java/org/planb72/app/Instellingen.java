package org.planb72.app;

import android.content.Context;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import org.json.JSONException;
import org.json.JSONObject;

/** Wat scripts/www.mjs voor de native kant klaarzet (public/_app/schil.json). */
final class Instellingen {

    final String web;
    final String beleid;
    private static Instellingen ik;

    private Instellingen(Context c) {
        String w = "https://planb72.org", b = "default-src 'self'";
        try (InputStream in = c.getAssets().open("public/_app/schil.json")) {
            JSONObject j = new JSONObject(new String(Opslag.lees(in), StandardCharsets.UTF_8));
            w = j.getString("web");
            b = j.getString("csp");
        } catch (IOException | JSONException e) {
            // Zonder dit bestand is de app niet goed gebouwd; de gidsen werken dan nog.
        }
        web = w;
        beleid = b;
    }

    static synchronized Instellingen van(Context c) {
        if (ik == null) ik = new Instellingen(c.getApplicationContext());
        return ik;
    }

    /** Verbinding met de website: zonder cookies, zonder cache en zonder inpakken onderweg, dan kloppen de groottes. */
    HttpURLConnection verbind(String pad, int wachttijd) throws IOException {
        HttpURLConnection v = (HttpURLConnection) new URL(web + "/data/" + pad).openConnection();
        v.setConnectTimeout(wachttijd);
        v.setReadTimeout(wachttijd);
        v.setUseCaches(false);
        v.setRequestProperty("Accept-Encoding", "identity");
        return v;
    }
}
