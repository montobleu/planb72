package org.planb72.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.Context;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import java.util.ArrayList;
import java.util.List;

/**
 * Eén positie, met leeftijd en wachttijd zoals navigator.geolocation. Luistert naar alles wat het toestel zelf heeft,
 * ook de gps: de WebView vertrouwt op plaatsbepaling via het netwerk, en die geeft zonder internet niets.
 * Zonder Google-diensten. Alleen op de hoofddraad, en alleen met toestemming.
 */
final class Plaatsbepaling implements LocationListener {

    /** Dezelfde nummers als GeolocationPositionError. */
    static final int GEWEIGERD = 1, ONBEKEND = 2, TE_LANG = 3;

    interface Uitkomst {
        void op(Location plaats, int fout);
    }

    private final LocationManager beheer;
    private final boolean nauwkeurig;
    private final Uitkomst uitkomst;
    private final Handler h = new Handler(Looper.getMainLooper());
    private Location beste;
    private boolean klaar;

    static boolean mag(Context c, String recht) {
        return ContextCompat.checkSelfPermission(c, recht) == PackageManager.PERMISSION_GRANTED;
    }

    @SuppressLint("MissingPermission")
    Plaatsbepaling(Context c, boolean nauwkeurig, long maxLeeftijd, long wachttijd, Uitkomst uitkomst) {
        beheer = c.getSystemService(LocationManager.class);
        // Wie alleen een globale plaats toestaat, krijgt nooit een nauwkeurige: dan niet blijven wachten.
        this.nauwkeurig = nauwkeurig && mag(c, Manifest.permission.ACCESS_FINE_LOCATION);
        this.uitkomst = uitkomst;
        List<String> bronnen = new ArrayList<>(beheer.getProviders(true));
        bronnen.remove(LocationManager.PASSIVE_PROVIDER);
        for (String b : beheer.getProviders(true)) {
            try {
                Location l = beheer.getLastKnownLocation(b);
                if (l != null && leeftijd(l) <= maxLeeftijd && (beste == null || leeftijd(l) < leeftijd(beste))) beste = l;
            } catch (SecurityException e) {
                bronnen.remove(b);
            }
        }
        if (beste != null) {
            af(beste, 0);
            return;
        }
        int luistert = 0;
        for (String b : bronnen) {
            try {
                beheer.requestLocationUpdates(b, 0, 0, this, Looper.getMainLooper());
                luistert++;
            } catch (SecurityException | IllegalArgumentException e) {
                // Deze bron mag of kan niet; de andere misschien wel.
            }
        }
        if (luistert == 0) af(null, ONBEKEND);
        else h.postDelayed(() -> af(beste, beste == null ? TE_LANG : 0), wachttijd);
    }

    private static long leeftijd(Location l) {
        return (SystemClock.elapsedRealtimeNanos() - l.getElapsedRealtimeNanos()) / 1_000_000;
    }

    @Override
    public void onLocationChanged(Location l) {
        if (beste == null || l.getAccuracy() < beste.getAccuracy()) beste = l;
        if (!nauwkeurig || (l.hasAccuracy() && l.getAccuracy() <= 50)) af(l, 0);
        // Een ruwe plaats is na tien seconden beter dan blijven wachten.
        else h.postDelayed(() -> af(beste, 0), 10_000);
    }

    // Vóór Android 11 heeft de interface hier geen eigen invulling voor.
    @Override
    public void onStatusChanged(String b, int status, Bundle extra) {}

    @Override
    public void onProviderEnabled(String b) {}

    @Override
    public void onProviderDisabled(String b) {}

    private void af(Location l, int fout) {
        if (klaar) return;
        klaar = true;
        h.removeCallbacksAndMessages(null);
        beheer.removeUpdates(this);
        uitkomst.op(l, fout);
    }
}
