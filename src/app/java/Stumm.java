package de.apokalypsestadt.app;

import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

/** Mitteilungen fuer eine feste Zeit stummschalten ("Bitte nicht stoeren"). Anrufe und Wecker kommen immer durch. Danach ist alles wieder wie vorher. */
public class Stumm extends BroadcastReceiver {
    static SharedPreferences merk(Context c) { return c.getSharedPreferences("stumm", Context.MODE_PRIVATE); }
    static NotificationManager nm(Context c) { return (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE); }
    private static PendingIntent wecker(Context c) { return PendingIntent.getBroadcast(c, 77, new Intent(c, Stumm.class).setAction("stumm.ende"), PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE); }

    static void start(Context c, long ms) {
        NotificationManager n = nm(c); NotificationManager.Policy p = n.getNotificationPolicy();
        merk(c).edit().putLong("ende", System.currentTimeMillis() + ms).putInt("filter", n.getCurrentInterruptionFilter()).putInt("k", p.priorityCategories).putInt("a", p.priorityCallSenders).putInt("m", p.priorityMessageSenders).putBoolean("gehalten", true).commit();
        int k = NotificationManager.Policy.PRIORITY_CATEGORY_CALLS | NotificationManager.Policy.PRIORITY_CATEGORY_REPEAT_CALLERS;
        if (android.os.Build.VERSION.SDK_INT >= 28) k |= NotificationManager.Policy.PRIORITY_CATEGORY_ALARMS | NotificationManager.Policy.PRIORITY_CATEGORY_MEDIA;
        n.setNotificationPolicy(new NotificationManager.Policy(k, NotificationManager.Policy.PRIORITY_SENDERS_ANY, p.priorityMessageSenders));
        n.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY); stellen(c);
    }
    static void stellen(Context c) {
        AlarmManager a = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE); long t = merk(c).getLong("ende", 0);
        if (android.os.Build.VERSION.SDK_INT < 31 || a.canScheduleExactAlarms()) a.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, wecker(c)); else a.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, t, wecker(c));
    }
    /** Zuruecksetzen, aber nur, was wir selbst geaendert haben */
    static void ende(Context c) {
        SharedPreferences s = merk(c); if (s.getLong("ende", 0) == 0) return; NotificationManager n = nm(c);
        ((AlarmManager) c.getSystemService(Context.ALARM_SERVICE)).cancel(wecker(c));
        try {
            boolean an = n.getCurrentInterruptionFilter() != NotificationManager.INTERRUPTION_FILTER_ALL; if (!an) s.edit().putBoolean("gehalten", false).commit();
            if (n.isNotificationPolicyAccessGranted()) { n.setNotificationPolicy(new NotificationManager.Policy(s.getInt("k", 0), s.getInt("a", 0), s.getInt("m", 0))); if (an) { int f = s.getInt("filter", 1); n.setInterruptionFilter(f == NotificationManager.INTERRUPTION_FILTER_UNKNOWN ? NotificationManager.INTERRUPTION_FILTER_ALL : f); } }
        } catch (Exception x) { android.util.Log.w("Apo", "stumm " + x); }
        s.edit().putLong("ende", 0).commit();
    }
    /** Nach Neustart oder Beenden erzwingen: abgelaufen? Dann aufraeumen, sonst Wecker neu stellen */
    static void aufraeumen(Context c) { long t = merk(c).getLong("ende", 0); if (t == 0) return; if (t <= System.currentTimeMillis()) ende(c); else stellen(c); }

    @Override
    public void onReceive(Context c, Intent i) { if ("stumm.ende".equals(i.getAction())) ende(c); else aufraeumen(c); }
}
