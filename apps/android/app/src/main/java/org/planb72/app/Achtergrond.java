package org.planb72.app;

import android.annotation.SuppressLint;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import androidx.annotation.RequiresApi;
import androidx.core.content.ContextCompat;

/**
 * Houdt de app in leven zolang er iets binnenkomt, ook met het scherm uit: vanaf Android 14 met een door de gebruiker
 * gestarte taak (user-initiated data transfer), daarvoor met een gewone dienst op de voorgrond. Het werk zelf zit in
 * Downloads; stopt het systeem de app toch, dan gaat ze verder als de verbinding terug is of de app weer opent.
 */
final class Achtergrond {

    private static final int NR = 72;
    private static final String KANAAL = "downloads";
    private static final boolean TAAK = Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE;

    private Achtergrond() {}

    static void begin(Context c) {
        try {
            if (TAAK) plan(c);
            else ContextCompat.startForegroundService(c, new Intent(c, Dienst.class));
        } catch (RuntimeException e) {
            // De app staat niet op de voorgrond: de download loopt zolang de app leeft en gaat anders later verder.
        }
    }

    static void klaar(Context c) {
        if (TAAK) TaakDienst.einde();
        else c.stopService(new Intent(c, Dienst.class));
    }

    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    private static void plan(Context c) {
        JobScheduler js = c.getSystemService(JobScheduler.class);
        if (js.getPendingJob(NR) != null) return;
        long[] v = Downloads.van(c).voortgang();
        js.schedule(
            new JobInfo.Builder(NR, new ComponentName(c, TaakDienst.class))
                .setUserInitiated(true)
                .setRequiredNetwork(new NetworkRequest.Builder().addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET).build())
                .setEstimatedNetworkBytes(Math.max(1, v[1] - v[0]), JobInfo.NETWORK_BYTES_UNKNOWN)
                .build()
        );
    }

    private static Notification melding(Context c) {
        c
            .getSystemService(NotificationManager.class)
            .createNotificationChannel(new NotificationChannel(KANAAL, c.getString(R.string.downloads_kanaal), NotificationManager.IMPORTANCE_LOW));
        long[] v = Downloads.van(c).voortgang();
        PendingIntent open = PendingIntent.getActivity(
            c, 0, new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE
        );
        return new Notification.Builder(c, KANAAL)
            .setSmallIcon(R.drawable.ic_melding)
            .setContentTitle(c.getString(R.string.downloads_bezig))
            .setContentText(c.getString(R.string.downloads_stand, v[0] / 1_000_000, v[1] / 1_000_000))
            .setProgress(1000, v[1] > 0 ? (int) ((v[0] * 1000) / v[1]) : 0, false)
            .setContentIntent(open)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .build();
    }

    /** Vernieuwt de melding elke seconde, op de hoofddraad. */
    private static final class Ritme implements Runnable {

        private final Handler h = new Handler(Looper.getMainLooper());
        private final Runnable toon;

        Ritme(Runnable toon) {
            this.toon = toon;
            h.post(this);
        }

        @Override
        public void run() {
            toon.run();
            h.postDelayed(this, 1000);
        }

        void stop() {
            h.removeCallbacks(this);
        }
    }

    /** Android 14 en later. */
    @RequiresApi(Build.VERSION_CODES.UPSIDE_DOWN_CAKE)
    public static final class TaakDienst extends JobService {

        private static TaakDienst nu;
        private JobParameters taak;
        private Ritme ritme;

        @Override
        public boolean onStartJob(JobParameters p) {
            Downloads.van(this).hervat();
            if (Downloads.van(this).leeg()) return false;
            nu = this;
            taak = p;
            ritme = new Ritme(() -> setNotification(p, NR, melding(this), JOB_END_NOTIFICATION_POLICY_REMOVE));
            return true;
        }

        @Override
        public boolean onStopJob(JobParameters p) {
            sluit();
            // Geen verbinding of te weinig middelen: het systeem start de taak later opnieuw.
            return true;
        }

        @Override
        public void onNetworkChanged(JobParameters p) {
            // Downloads probeert zelf opnieuw, met het netwerk dat er dan is.
        }

        private void sluit() {
            if (ritme != null) ritme.stop();
            ritme = null;
            nu = null;
        }

        static void einde() {
            new Handler(Looper.getMainLooper()).post(() -> {
                TaakDienst d = nu;
                if (d == null || !Downloads.van(d).leeg()) return;
                JobParameters p = d.taak;
                d.sluit();
                d.jobFinished(p, false);
            });
        }
    }

    /**
     * Android 8 tot en met 13. Een soort (foregroundServiceType) hoeft pas vanaf 14. De app vraagt geen toestemming voor
     * meldingen: zonder die toestemming loopt de download ook, alleen toont Android 13 de melding dan niet.
     */
    @SuppressLint({ "ForegroundServiceType", "NotificationPermission", "MissingPermission" })
    public static final class Dienst extends Service {

        private Ritme ritme;

        @Override
        public int onStartCommand(Intent i, int vlaggen, int id) {
            startForeground(NR, melding(this));
            if (Downloads.van(this).leeg()) stopSelf();
            else if (ritme == null) ritme = new Ritme(() -> getSystemService(NotificationManager.class).notify(NR, melding(this)));
            return START_NOT_STICKY;
        }

        @Override
        public void onDestroy() {
            if (ritme != null) ritme.stop();
            super.onDestroy();
        }

        @Override
        public IBinder onBind(Intent i) {
            return null;
        }
    }
}
