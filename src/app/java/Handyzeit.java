package de.apokalypsestadt.app;

import android.app.Activity;
import android.app.ActivityManager;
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

/** Bildschirmzeit lesen und das Handy auf das Spiel festpinnen (Sperre). Alles bleibt auf dem Gerät. */
@CapacitorPlugin(name = "Handyzeit")
public class Handyzeit extends Plugin {
    private static final Set<String> SOZIAL = new HashSet<>(Arrays.asList("com.zhiliaoapp.musically", "com.ss.android.ugc.trill", "com.instagram.android", "com.snapchat.android", "com.google.android.youtube", "com.facebook.katana", "com.twitter.android", "com.reddit.frontpage"));

    private boolean darf() {
        AppOpsManager m = (AppOpsManager) getContext().getSystemService(Context.APP_OPS_SERVICE);
        return m.unsafeCheckOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), getContext().getPackageName()) == AppOpsManager.MODE_ALLOWED;
    }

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
        String vorn = null; long seit = 0; int entsperrt = 0;
        while (ev.hasNextEvent()) {
            ev.getNextEvent(e);
            int t = e.getEventType();
            if (t == UsageEvents.Event.ACTIVITY_RESUMED) {
                if (vorn != null) zeit.merge(vorn, e.getTimeStamp() - seit, Long::sum);
                vorn = e.getPackageName(); seit = e.getTimeStamp();
            } else if ((t == UsageEvents.Event.ACTIVITY_PAUSED && e.getPackageName().equals(vorn)) || t == UsageEvents.Event.SCREEN_NON_INTERACTIVE || t == UsageEvents.Event.DEVICE_SHUTDOWN) {
                if (vorn != null) zeit.merge(vorn, e.getTimeStamp() - seit, Long::sum);
                vorn = null;
            } else if (t == UsageEvents.Event.KEYGUARD_HIDDEN) entsperrt++;
        }
        if (vorn != null) zeit.merge(vorn, bis - seit, Long::sum);
        long alles = 0, sozial = 0;
        for (Map.Entry<String, Long> z : zeit.entrySet()) {
            if (egal.contains(z.getKey())) continue;
            alles += z.getValue();
            if (SOZIAL.contains(z.getKey())) sozial += z.getValue();
        }
        r.put("minuten", Math.round(alles / 60000.0)); r.put("sozial", Math.round(sozial / 60000.0)); r.put("entsperrt", entsperrt);
        call.resolve(r);
    }

    @PluginMethod
    public void erlauben(PluginCall call) {
        Intent i = new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS);
        try { i.setData(Uri.parse("package:" + getContext().getPackageName())); getActivity().startActivity(i); }
        catch (Exception x) { getActivity().startActivity(new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)); }
        call.resolve();
    }

    private boolean fest() {
        ActivityManager m = (ActivityManager) getContext().getSystemService(Context.ACTIVITY_SERVICE);
        return m.getLockTaskModeState() != ActivityManager.LOCK_TASK_MODE_NONE;
    }

    @PluginMethod
    public void sperren(PluginCall call) {
        Activity a = getActivity();
        a.runOnUiThread(() -> { try { a.startLockTask(); call.resolve(); } catch (Exception x) { call.reject("Sperre geht nicht"); } });
    }

    @PluginMethod
    public void entsperren(PluginCall call) {
        Activity a = getActivity();
        a.runOnUiThread(() -> { try { if (fest()) a.stopLockTask(); } catch (Exception x) { } call.resolve(); });
    }

    @PluginMethod
    public void gesperrt(PluginCall call) { JSObject r = new JSObject(); r.put("an", fest()); call.resolve(r); }
}
