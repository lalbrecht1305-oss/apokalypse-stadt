package de.apokalypsestadt.app;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.content.pm.ServiceInfo;
import android.graphics.Color;
import android.graphics.PixelFormat;
import android.graphics.drawable.GradientDrawable;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.SystemClock;
import android.provider.Settings;
import android.view.Gravity;
import android.view.View;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.LinearLayout;
import android.widget.TextView;
import java.util.Arrays;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.TreeSet;

/**
 * Handysperre: legt nur über Ablenker (Videos, soziale Netzwerke, Spiele) einen Hinweis. Alles andere bleibt immer offen.
 * Grundsatz: Im Zweifel offen. Unbekannte Apps, System-Apps, Anrufe und Nachrichten werden nie gesperrt.
 * Raus geht es immer: Timer um, Code im Spiel, Notausgang, Handy neu gestartet oder „Beenden erzwingen“.
 * Beendet Android die App nur, um Speicher zu sparen, macht die Sperre mit der Restzeit weiter.
 */
public class Sperre extends Service {
    static final long MAX = 3 * 3600_000L, NOT = 30_000L;
    static volatile boolean an = false;
    static volatile long ende = 0, notEnde = 0; // Zeit seit dem Einschalten des Handys, unabhängig von der Uhr
    static volatile String grund = ""; // warum die Sperre zuletzt endete: zeit, not, spiel

    /** Immer offen, auch wenn sich die App selbst als „sozial“ oder „Video“ einstuft */
    private static final Set<String> OFFEN = new HashSet<>(Arrays.asList(
        "com.whatsapp", "com.whatsapp.w4b", "org.thoughtcrime.securesms", "org.telegram.messenger", "ch.threema.app", "com.facebook.orca", "com.google.android.apps.messaging", "com.samsung.android.messaging",
        "com.skype.raider", "com.microsoft.teams", "com.discord", "com.google.android.apps.tachyon", "com.google.android.apps.meetings", "us.zoom.videomeetings", "com.viber.voip", "com.wire", "de.apokalypsestadt.app"));
    /** Immer gesperrt, auch wenn sie ab Werk auf dem Handy sind */
    private static final Set<String> ZU = new HashSet<>(Arrays.asList(
        "com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.instagram.android", "com.instagram.barcelona", "com.snapchat.android", "com.google.android.youtube", "com.google.android.apps.youtube.kids", "com.facebook.katana", "com.facebook.lite",
        "com.twitter.android", "com.reddit.frontpage", "com.pinterest", "com.tumblr", "tv.twitch.android.app", "com.netflix.mediaclient", "com.amazon.avod.thirdpartyclient", "com.disney.disneyplus", "com.bereal.ft", "com.lemon8.android", "tv.pluto.android", "de.prosiebensat1digital.seventv"));

    static boolean istAblenker(Context c, String paket) {
        if (paket == null || OFFEN.contains(paket)) return false;
        if (ZU.contains(paket)) return true;
        try {
            ApplicationInfo i = c.getPackageManager().getApplicationInfo(paket, 0);
            if ((i.flags & (ApplicationInfo.FLAG_SYSTEM | ApplicationInfo.FLAG_UPDATED_SYSTEM_APP)) != 0) return false;
            return i.category == ApplicationInfo.CATEGORY_GAME || i.category == ApplicationInfo.CATEGORY_VIDEO || i.category == ApplicationInfo.CATEGORY_SOCIAL || (i.flags & ApplicationInfo.FLAG_IS_GAME) != 0;
        } catch (Exception e) { return false; }
    }

    /** Namen der Apps auf diesem Handy, die gesperrt würden (zum Anzeigen vor dem Start) */
    static Set<String> ablenker(Context c) {
        PackageManager pm = c.getPackageManager(); Set<String> r = new TreeSet<>(String.CASE_INSENSITIVE_ORDER);
        for (ResolveInfo i : pm.queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER), 0))
            if (istAblenker(c, i.activityInfo.packageName)) r.add(String.valueOf(i.activityInfo.applicationInfo.loadLabel(pm)));
        return r;
    }

    // Kurzer Merkzettel auf dem Handy, gilt nur bis zum nächsten Neustart
    static android.content.SharedPreferences merkzettel(Context c) { return c.getSharedPreferences("sperre", MODE_PRIVATE); }
    static int startNr(Context c) { return Settings.Global.getInt(c.getContentResolver(), Settings.Global.BOOT_COUNT, 0); }
    static void vergiss(Context c) { merkzettel(c).edit().clear().apply(); }
    private void merke() { merkzettel(this).edit().putLong("ende", ende).putLong("not", notEnde).putInt("start", startNr(this)).apply(); }

    static long rest() { return Math.max(0, ende - SystemClock.elapsedRealtime()); }

    private final Handler h = new Handler(Looper.getMainLooper());
    private final Map<String, Boolean> merk = new HashMap<>();
    private WindowManager wm; private LinearLayout wand; private TextView zeit, notText; private Button notKnopf;
    private String vorn = null; private long gelesen = 0, ruheBis = 0; private int notizStand = -1;

    @Override public IBinder onBind(Intent i) { return null; }

    @Override public void onCreate() { super.onCreate(); wm = (WindowManager) getSystemService(WINDOW_SERVICE); }

    @Override public int onStartCommand(Intent i, int flags, int id) {
        String was = i == null ? null : i.getAction();
        if ("not".equals(was) && an) { notStart(); return START_NOT_STICKY; }
        long ms = i == null ? 0 : i.getLongExtra("ms", 0), altNot = 0;
        if (i == null && !an) { // Android hat den Dienst nach einem Speicher-Rauswurf neu gestartet
            android.content.SharedPreferences p = merkzettel(this); long e = p.getLong("ende", 0), jetzt = SystemClock.elapsedRealtime();
            if (p.getInt("start", -1) == startNr(this) && e > jetzt && e - jetzt <= MAX) { ms = e - jetzt; altNot = p.getLong("not", 0); }
            android.util.Log.w("Apo", "Sperre nach Rauswurf, Rest " + ms / 1000 + " s");
        }
        try {
            if (Build.VERSION.SDK_INT >= 34) startForeground(77, notiz(), ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE); else startForeground(77, notiz());
        } catch (Exception e) { android.util.Log.w("Apo", "Dienst durfte nicht starten: " + e); vergiss(this); an = false; stopSelf(); return START_NOT_STICKY; }
        if (ms <= 0) { schluss("spiel"); return START_NOT_STICKY; }
        ende = SystemClock.elapsedRealtime() + Math.min(ms, MAX); notEnde = altNot; merke(); grund = ""; an = true; vorn = null; gelesen = System.currentTimeMillis() - 3600_000L; notizStand = -1;
        h.removeCallbacks(takt); h.post(takt);
        return START_STICKY;
    }

    private final Runnable takt = new Runnable() {
        @Override public void run() {
            if (!an) { schluss(grund); return; }
            long pause = 700;
            try {
                long t = SystemClock.elapsedRealtime();
                if (t >= ende) { schluss("zeit"); return; }
                if (notEnde > 0 && t >= notEnde) { schluss("not"); return; }
                if (!((PowerManager) getSystemService(POWER_SERVICE)).isInteractive()) { weg(); pause = 3000; }
                else {
                    lesen();
                    Boolean zu = vorn == null ? Boolean.FALSE : merk.get(vorn);
                    if (zu == null) { zu = istAblenker(Sperre.this, vorn); merk.put(vorn, zu); }
                    if (zu && t >= ruheBis && !telefon()) zeigen(); else weg();
                    if (wand != null || notEnde > 0) texte();
                }
                int s = notEnde > 0 ? -2 - (int) ((notEnde - t) / 5000) : (int) (rest() / 60_000);
                if (s != notizStand) { notizStand = s; ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).notify(77, notiz()); }
            } catch (Exception e) { weg(); } // lieber offen als hängen
            h.postDelayed(this, pause);
        }
    };

    /** Klingelt es oder wird telefoniert (auch WhatsApp), ist die Sperre sofort weg vom Bildschirm */
    private boolean telefon() { int m = ((AudioManager) getSystemService(AUDIO_SERVICE)).getMode(); return m != AudioManager.MODE_NORMAL; }

    private void lesen() {
        UsageStatsManager u = (UsageStatsManager) getSystemService(USAGE_STATS_SERVICE); long bis = System.currentTimeMillis();
        UsageEvents ev = u.queryEvents(gelesen, bis + 1000); UsageEvents.Event e = new UsageEvents.Event(); long neu = gelesen;
        while (ev != null && ev.hasNextEvent()) { ev.getNextEvent(e); if (e.getEventType() == UsageEvents.Event.MOVE_TO_FOREGROUND) vorn = e.getPackageName(); neu = Math.max(neu, e.getTimeStamp()); }
        gelesen = Math.max(neu, bis - 5000);
    }

    private int px(float d) { return Math.round(d * getResources().getDisplayMetrics().density); }
    private TextView text(String s, int sp, int farbe) { TextView t = new TextView(this); t.setText(s); t.setTextSize(sp); t.setTextColor(farbe); t.setGravity(Gravity.CENTER); return t; }
    private Button knopf(String s, int farbe, int schrift, View.OnClickListener l) {
        Button b = new Button(this); b.setText(s); b.setAllCaps(false); b.setTextSize(17); b.setTextColor(schrift); GradientDrawable g = new GradientDrawable(); g.setColor(farbe); g.setCornerRadius(px(12)); b.setBackground(g); b.setOnClickListener(l);
        LinearLayout.LayoutParams p = new LinearLayout.LayoutParams(LinearLayout.LayoutParams.MATCH_PARENT, px(54)); p.topMargin = px(12); b.setLayoutParams(p); return b;
    }

    private void zeigen() {
        if (wand != null || !Settings.canDrawOverlays(this)) return;
        LinearLayout w = new LinearLayout(this); w.setOrientation(LinearLayout.VERTICAL); w.setGravity(Gravity.CENTER); w.setBackgroundColor(Color.rgb(15, 26, 32)); w.setPadding(px(28), px(40), px(28), px(40));
        TextView kopf = text("Gerade ist Pause", 28, Color.WHITE); kopf.setTypeface(null, android.graphics.Typeface.BOLD); w.addView(kopf);
        zeit = text("", 44, Color.rgb(240, 150, 60)); zeit.setPadding(0, px(14), 0, px(8)); w.addView(zeit);
        w.addView(text("Diese App ist zu, bis der Timer um ist.\nAnrufe, Nachrichten und alles Wichtige gehen weiter.", 16, Color.rgb(170, 190, 200)));
        View luft = new View(this); luft.setLayoutParams(new LinearLayout.LayoutParams(1, px(18))); w.addView(luft);
        w.addView(knopf("Zum Startbildschirm", Color.rgb(240, 150, 60), Color.rgb(30, 20, 10), v -> los(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME))));
        w.addView(knopf("Zu meiner Stadt", Color.rgb(44, 68, 80), Color.WHITE, v -> los(getPackageManager().getLaunchIntentForPackage(getPackageName()))));
        notKnopf = knopf("Notausgang", Color.TRANSPARENT, Color.rgb(170, 190, 200), v -> notStart()); w.addView(notKnopf);
        notText = text("", 14, Color.rgb(170, 190, 200)); w.addView(notText);
        WindowManager.LayoutParams p = new WindowManager.LayoutParams(-1, -1, WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY, WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE | WindowManager.LayoutParams.FLAG_LAYOUT_IN_SCREEN, PixelFormat.OPAQUE);
        p.setTitle("ApoSperre");
        try { wm.addView(w, p); wand = w; texte(); } catch (Exception e) { wand = null; }
    }
    private void weg() { if (wand != null) { try { wm.removeViewImmediate(wand); } catch (Exception e) { } wand = null; } }
    private void los(Intent i) { ruheBis = SystemClock.elapsedRealtime() + 1500; weg(); try { startActivity(i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); } catch (Exception e) { } }

    private void texte() {
        if (wand == null) return; long s = (rest() + 999) / 1000; zeit.setText((s >= 3600 ? s / 3600 + ":" : "") + String.format(java.util.Locale.GERMANY, "%02d:%02d", s / 60 % 60, s % 60));
        notKnopf.setText(notEnde > 0 ? "Notausgang läuft …" : "Notausgang");
        notText.setText(notEnde > 0 ? "Noch " + Math.max(1, (notEnde - SystemClock.elapsedRealtime() + 999) / 1000) + " Sekunden, dann ist alles offen." : "Geht ohne Code. Nach 30 Sekunden ist die Sperre weg.");
    }
    private void notStart() { if (notEnde == 0) notEnde = SystemClock.elapsedRealtime() + NOT; merke(); texte(); }

    private Notification notiz() {
        NotificationManager n = (NotificationManager) getSystemService(NOTIFICATION_SERVICE); n.createNotificationChannel(new NotificationChannel("sperre", "Handysperre", NotificationManager.IMPORTANCE_LOW));
        PendingIntent spiel = PendingIntent.getActivity(this, 1, getPackageManager().getLaunchIntentForPackage(getPackageName()), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        PendingIntent not = PendingIntent.getService(this, 2, new Intent(this, Sperre.class).setAction("not"), PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        long t = SystemClock.elapsedRealtime();
        return new Notification.Builder(this, "sperre").setSmallIcon(android.R.drawable.ic_lock_idle_lock).setContentTitle(notEnde > 0 ? "Notausgang läuft" : "Handysperre, noch " + Math.max(1, (rest() + 59_999) / 60_000) + " Min.")
            .setContentText(notEnde > 0 ? "Gleich ist alles wieder offen." : "Ablenker sind zu. Anrufe und Nachrichten gehen.").setOngoing(true).setContentIntent(spiel)
            .addAction(new Notification.Action.Builder(null, "Notausgang (30 Sek.)", not).build()).build();
    }

    private void schluss(String g) { vergiss(this); grund = g; an = false; notEnde = 0; h.removeCallbacks(takt); weg(); stopForeground(STOP_FOREGROUND_REMOVE); stopSelf(); }
    @Override public void onDestroy() { an = false; h.removeCallbacksAndMessages(null); weg(); super.onDestroy(); }
}
