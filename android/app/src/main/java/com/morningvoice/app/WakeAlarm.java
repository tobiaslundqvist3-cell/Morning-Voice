package com.morningvoice.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.net.Uri;
import android.os.Build;
import androidx.core.app.NotificationCompat;
import java.util.Calendar;

/** The wake-up alarm: settings, scheduling (AlarmManager.setAlarmClock) and the ringing notification. */
public final class WakeAlarm {
    static final String PREFS = "mv_wake";
    static final String ACTION_FIRE = "com.morningvoice.app.WAKE_FIRE";
    static final String ACTION_SNOOZE = "com.morningvoice.app.WAKE_SNOOZE";
    static final String EXTRA = "mv_wake";
    static final String CHANNEL = "mv_wake_v1";
    static final int NOTIF_ID = 7100, RC_FIRE = 7101, RC_SHOW = 7102, RC_OPEN = 7103, RC_UP = 7104, RC_SNOOZE = 7105;
    static final int SNOOZE_MIN = 9;
    /** set by MainActivity when it is opened from the alarm; read once by the web app */
    static volatile String pendingLaunch = null;

    private WakeAlarm() {}

    static SharedPreferences prefs(Context c) { return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE); }

    static boolean canExact(Context c) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        return am != null && am.canScheduleExactAlarms();
    }

    static boolean canFullScreen(Context c) {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        return nm != null && nm.canUseFullScreenIntent();
    }

    /** days: bit 0 = Monday … bit 6 = Sunday */
    static long nextRegular(Context c, long now) {
        SharedPreferences p = prefs(c);
        if (!p.getBoolean("on", false)) return 0;
        int h = p.getInt("hour", 7), m = p.getInt("minute", 0), days = p.getInt("days", 127);
        if (days == 0) days = 127;
        Calendar cal = Calendar.getInstance();
        cal.setTimeInMillis(now);
        cal.set(Calendar.SECOND, 0);
        cal.set(Calendar.MILLISECOND, 0);
        cal.set(Calendar.HOUR_OF_DAY, h);
        cal.set(Calendar.MINUTE, m);
        for (int d = 0; d < 8; d++) {
            int bit = (cal.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            if (cal.getTimeInMillis() > now && (days & (1 << bit)) != 0) return cal.getTimeInMillis();
            cal.add(Calendar.DAY_OF_MONTH, 1);
            cal.set(Calendar.HOUR_OF_DAY, h);
            cal.set(Calendar.MINUTE, m);
        }
        return 0;
    }

    static long nextTrigger(Context c) {
        long now = System.currentTimeMillis(), r = nextRegular(c, now), s = prefs(c).getLong("snoozeAt", 0);
        if (s > now && (r == 0 || s < r)) return s;
        return r;
    }

    private static PendingIntent firePI(Context c) {
        Intent i = new Intent(c, WakeAlarmReceiver.class).setAction(ACTION_FIRE);
        return PendingIntent.getBroadcast(c, RC_FIRE, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static PendingIntent openPI(Context c, String kind, int rc) {
        Intent i = new Intent(c, MainActivity.class).putExtra(EXTRA, kind)
            .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, rc, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    /** (Re)schedules the next alarm, or cancels it when the alarm is off. Returns false if exact alarms aren't allowed. */
    static boolean schedule(Context c) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return false;
        PendingIntent op = firePI(c);
        am.cancel(op);
        long at = nextTrigger(c);
        if (at == 0) return true;
        if (!canExact(c)) return false;
        try {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, openPI(c, "show", RC_SHOW)), op);
            return true;
        } catch (SecurityException e) {
            return false;
        }
    }

    static void ensureChannel(Context c) {
        if (Build.VERSION.SDK_INT < 26) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null || nm.getNotificationChannel(CHANNEL) != null) return;
        NotificationChannel ch = new NotificationChannel(CHANNEL, "Wake-up alarm", NotificationManager.IMPORTANCE_HIGH);
        ch.setDescription("Your Morning Voice wake-up alarm");
        Uri sound = Uri.parse("android.resource://" + c.getPackageName() + "/" + R.raw.mv_sunrise);
        ch.setSound(sound, new AudioAttributes.Builder()
            .setUsage(AudioAttributes.USAGE_ALARM)
            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION).build());
        ch.enableVibration(true);
        ch.setVibrationPattern(new long[] {0, 400, 1600, 400, 1600, 600});
        ch.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        ch.setBypassDnd(true);
        nm.createNotificationChannel(ch);
    }

    /** Rings: an alarm-sound notification that repeats until it is answered (max 10 minutes) and opens the app full screen. */
    static void ring(Context c) {
        ensureChannel(c);
        Intent snooze = new Intent(c, WakeAlarmReceiver.class).setAction(ACTION_SNOOZE);
        PendingIntent snoozePI = PendingIntent.getBroadcast(c, RC_SNOOZE, snooze, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        PendingIntent full = openPI(c, "ring", RC_OPEN);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_sun)
            .setColor(0xFFE7721A)
            .setContentTitle("Good morning")
            .setContentText("Time to wake up your voice.")
            .setCategory(NotificationCompat.CATEGORY_ALARM)
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(full)
            .setFullScreenIntent(full, true)
            .setOngoing(true)
            .setAutoCancel(false)
            .setTimeoutAfter(10 * 60 * 1000L)
            .addAction(0, "Snooze " + SNOOZE_MIN + " min", snoozePI)
            .addAction(0, "I'm up", openPI(c, "up", RC_UP));
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        try { if (nm != null) nm.notify(NOTIF_ID, n); } catch (SecurityException ignored) {}
    }

    static void stopRing(Context c) {
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(NOTIF_ID);
    }

    static void snooze(Context c, int minutes) {
        stopRing(c);
        prefs(c).edit().putLong("snoozeAt", System.currentTimeMillis() + minutes * 60_000L).apply();
        schedule(c);
    }
}
