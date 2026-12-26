package de.apokalypsestadt.app;

import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Context;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.net.Uri;
import android.os.Process;
import android.provider.Settings;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Arrays;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/** Bildschirmzeit lesen und die Handysperre steuern (Sperre.java). Alles bleibt auf dem Gerät. */
@CapacitorPlugin(name = "Handyzeit")
public class Handyzeit extends Plugin {
    private static final Set<String> SOZIAL = new HashSet<>(Arrays.asList("com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.instagram.android", "com.snapchat.android", "com.google.android.youtube", "com.facebook.katana", "com.twitter.android", "com.reddit.frontpage"));

    private boolean darf() {
        AppOpsManager m = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
        int uid = Process.myUid(); String ich = getContext().getPackageName();
        int a = android.os.Build.VERSION.SDK_INT >= 29 ? m.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, ich) : m.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, uid, ich);
        return a == AppOpsManager.MODE_ALLOWED;
    }

    /** Startbildschirme, Telefon, Systemteile und wir selbst zaehlen nicht als andere App */
    private Set<String> neutral() {
        Set<String> egal = new HashSet<>(Arrays.asList("com.android.systemui", "android", "com.android.settings", "com.google.android.permissioncontroller", "com.android.permissioncontroller", "com.google.android.dialer", "com.android.dialer", "com.samsung.android.dialer", "com.android.incallui", "com.samsung.android.incallui", "com.android.server.telecom"));
        egal.add(getContext().getPackageName());
        for (ResolveInfo i : getContext().getPackageManager().queryIntentActivities(new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME), 0)) egal.add(i.activityInfo.packageName);
        return egal;
    }

    /** Wie lange war man zwischen von und bis in anderen Apps? Sperrbildschirm und Telefonieren zaehlen nicht. */
    @PluginMethod
    public void fremd(PluginCall call) {
        JSObject r = new JSObject(); r.put("erlaubt", darf()); r.put("ms", 0);
        if (!darf()) { call.resolve(r); return; }
        long von = call.getData().optLong("von", 0), bis = call.getData().optLong("bis", System.currentTimeMillis()), ms = 0, seit = 0; Set<String> egal = neutral(); String vorn = null;
        UsageEvents ev = ((UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE)).queryEvents(von, bis); UsageEvents.Event e = new UsageEvents.Event();
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e); int t = e.getEventType();
            if (t == UsageEvents.Event.ACTIVITY_RESUMED) { if (vorn != null) ms += e.getTimeStamp() - seit; vorn = egal.contains(e.getPackageName()) ? null : e.getPackageName(); seit = e.getTimeStamp(); }
            else if ((t == UsageEvents.Event.ACTIVITY_PAUSED && e.getPackageName().equals(vorn)) || t == UsageEvents.Event.SCREEN_NON_INTERACTIVE) { if (vorn != null) ms += e.getTimeStamp() - seit; vorn = null; }
        }
        if (vorn != null) ms += Math.max(0, bis - seit);
        r.put("ms", ms); call.resolve(r);
    }

    @Override
    public void load() { try { Stumm.aufraeumen(getContext()); } catch (Exception x) { } }

    @PluginMethod
    public void stummInfo(PluginCall call) { JSObject r = new JSObject(); r.put("erlaubt", Stumm.nm(getContext()).isNotificationPolicyAccessGranted()); long t = Stumm.merk(getContext()).getLong("ende", 0); if (t > 0 && t <= System.currentTimeMillis()) Stumm.ende(getContext()); r.put("an", t > System.currentTimeMillis()); r.put("gehalten", Stumm.merk(getContext()).getBoolean("gehalten", true)); call.resolve(r); }

    @PluginMethod
    public void stummErlauben(PluginCall call) { try { getActivity().startActivity(new Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)); } catch (Exception x) { } call.resolve(); }

    @PluginMethod
    public void stumm(PluginCall call) { if (!Stumm.nm(getContext()).isNotificationPolicyAccessGranted()) { call.reject("Erlaubnis fehlt"); return; } try { Stumm.start(getContext(), (long) (call.getDouble("minuten", 120.0) * 60000)); call.resolve(); } catch (Exception x) { call.reject("Stumm geht nicht: " + x); } }

    @PluginMethod
    public void stummAus(PluginCall call) { Stumm.ende(getContext()); call.resolve(); }

    @PluginMethod
    public void heute(PluginCall call) {
        JSObject r = new JSObject();
        r.put("erlaubt", darf());
        if (!darf()) { call.resolve(r); return; }
        Calendar c = Calendar.getInstance();
        c.set(Calendar.HOUR_OF_DAY, 0); c.set(Calendar.MINUTE, 0); c.set(Calendar.SECOND, 0); c.set(Calendar.MILLISECOND, 0);
        long von = c.getTimeInMillis(), bis = System.currentTimeMillis();
        Set<String> egal = new HashSet<>();
        egal.add(getContext().getPackageName());
        Intent home = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_HOME);
        List<ResolveInfo> starter = getContext().getPackageManager().queryIntentActivities(home, 0);
        for (ResolveInfo i : starter) egal.add(i.activityInfo.packageName);
        UsageStatsManager u = (UsageStatsManager) getContext().getSystemService(Context.USAGE_STATS_SERVICE);
        UsageEvents ev = u.queryEvents(von, bis);
        UsageEvents.Event e = new UsageEvents.Event();
        Map<String, Long> zeit = new HashMap<>();
        String vorn = null; long seit = 0; int entsperrt = 0; long ab20 = von + 20 * 3600000L; long[] abend = {0};
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            int t = e.getEventType();
            if (t == UsageEvents.Event.ACTIVITY_RESUMED) {
                if (vorn != null) { zeit.merge(vorn, e.getTimeStamp() - seit, Long::sum); if (SOZIAL.contains(vorn)) abend[0] += Math.max(0, e.getTimeStamp() - Math.max(seit, ab20)); }
                vorn = e.getPackageName(); seit = e.getTimeStamp();
            } else if ((t == UsageEvents.Event.ACTIVITY_PAUSED && e.getPackageName().equals(vorn)) || t == UsageEvents.Event.SCREEN_NON_INTERACTIVE || t == UsageEvents.Event.DEVICE_SHUTDOWN) {
                if (vorn != null) { zeit.merge(vorn, e.getTimeStamp() - seit, Long::sum); if (SOZIAL.contains(vorn)) abend[0] += Math.max(0, e.getTimeStamp() - Math.max(seit, ab20)); }
                vorn = null;
            } else if (t == UsageEvents.Event.KEYGUARD_HIDDEN) entsperrt++;
        }
        if (vorn != null) { zeit.merge(vorn, bis - seit, Long::sum); if (SOZIAL.contains(vorn)) abend[0] += Math.max(0, bis - Math.max(seit, ab20)); }
        long alles = 0, sozial = 0;
        for (Map.Entry<String, Long> z : zeit.entrySet()) {
            if (egal.contains(z.getKey())) continue;
            alles += z.getValue();
            if (SOZIAL.contains(z.getKey())) sozial += z.getValue();
        }
        r.put("minuten", Math.round(alles / 60000.0)); r.put("sozial", Math.round(sozial / 60000.0)); r.put("entsperrt", entsperrt); r.put("abend", Math.round(abend[0] / 60000.0));
        call.resolve(r);
    }

    @PluginMethod
    public void erlauben(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        try { i.setData(Uri.parse("package:" + getContext().getPackageName())); getActivity().startActivity(i); }
        catch (Exception x) { getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
        call.resolve();
    }

    /** Was fehlt noch, und welche Apps auf diesem Handy würden gesperrt? */
    @PluginMethod
    public void sperreInfo(PluginCall call) {
        JSObject r = new JSObject();
        r.put("nutzung", darf()); r.put("anzeige", Settings.canDrawOverlays(getContext()));
        r.put("apps", new com.getcapacitor.JSArray(Sperre.ablenker(getContext())));
        call.resolve(r);
    }

    @PluginMethod
    public void anzeigeErlauben(PluginCall call) {
        try { getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION, Uri.parse("package:" + getContext().getPackageName()))); }
        catch (Exception x) { try { getActivity().startActivity(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION)); } catch (Exception y) { } }
        call.resolve();
    }

    @PluginMethod
    public void sperren(PluginCall call) {
        double minuten = call.getDouble("minuten", 0.0);
        if (!darf() || !Settings.canDrawOverlays(getContext())) { call.reject("Erlaubnis fehlt"); return; }
        if (minuten <= 0) { call.reject("Keine Zeit angegeben"); return; }
        try { getContext().startForegroundService(new Intent(getContext(), Sperre.class).putExtra("ms", (long) (minuten * 60000))); call.resolve(); }
        catch (Exception x) { call.reject("Sperre geht nicht"); }
    }

    @PluginMethod
    public void entsperren(PluginCall call) { Sperre.vergiss(getContext()); Sperre.grund = "spiel"; Sperre.an = false; getContext().stopService(new Intent(getContext(), Sperre.class)); call.resolve(); }

    @PluginMethod
    public void notausgang(PluginCall call) {
        try { if (Sperre.an) getContext().startService(new Intent(getContext(), Sperre.class).setAction("not")); } catch (Exception x) { Sperre.an = false; getContext().stopService(new Intent(getContext(), Sperre.class)); }
        call.resolve();
    }

    @PluginMethod
    public void gesperrt(PluginCall call) {
        JSObject r = new JSObject(); long t = android.os.SystemClock.elapsedRealtime();
        r.put("an", Sperre.an); r.put("rest", Sperre.an ? Sperre.rest() / 1000 : 0); r.put("not", Sperre.notEnde > 0 ? Math.max(1, (Sperre.notEnde - t) / 1000) : 0); r.put("grund", Sperre.grund);
        call.resolve(r);
    }
}
