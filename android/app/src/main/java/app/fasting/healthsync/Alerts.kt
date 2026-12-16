package app.fasting.healthsync

import android.Manifest
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.net.Uri
import android.os.Build
import org.json.JSONObject
import java.text.DateFormat
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import java.util.Date

/**
 * Goal alerts, straight from the phone: no server involved.
 * Each sync (and each time the app opens) reads fasting-data.json and sets an exact alarm for the
 * running fast's goal time (and 1 hour before, if that option is on in the Fasting app).
 * When an alarm goes off it checks the fast is still running, then shows the notification.
 * The rules match what the old GitHub alert job did: one alert per fast and goal, never more
 * than 3 hours late.
 */
object Alerts {
    private const val H = 3_600_000L
    private const val CHANNEL = "goal-alerts"
    private const val DATA_PATH = "fasting-data.json"
    const val EXTRA_KIND = "kind"
    const val GOAL = "goal"
    const val HOUR = "hour"

    /** The running fast, as last read from the data repo. */
    data class Fast(val id: String, val start: Long, val goalH: Double, val hourBefore: Boolean) {
        val goalAt get() = start + Math.round(goalH * H)
        fun key(kind: String) = "$id:${if (kind == GOAL) "goal" else "1h"}:$goalAt"
    }

    private fun prefs(ctx: Context) = ctx.getSharedPreferences("alerts", Context.MODE_PRIVATE)

    /** Pure: the running fast in the Fasting app's data file, or null. */
    fun activeFast(data: JSONObject): Fast? {
        val fasts = data.optJSONArray("fasts") ?: return null
        var best: JSONObject? = null
        for (i in 0 until fasts.length()) {
            val f = fasts.optJSONObject(i) ?: continue
            if (f.optBoolean("deleted") || !f.isNull("end") || f.optLong("start") <= 0) continue
            if (best == null || f.optLong("start") > best.optLong("start")) best = f
        }
        val hourBefore = data.optJSONObject("settings")?.optBoolean("alertHourBefore") ?: false
        return best?.let { Fast(it.optString("id"), it.optLong("start"), it.optDouble("goal", 16.0), hourBefore) }
    }

    fun stored(ctx: Context): Fast? {
        val p = prefs(ctx)
        val id = p.getString("id", null) ?: return null
        return Fast(id, p.getLong("start", 0), p.getString("goalH", "16")!!.toDouble(), p.getBoolean("hourBefore", false))
    }

    private fun save(ctx: Context, f: Fast?) {
        val e = prefs(ctx).edit()
        if (f == null) e.remove("id").remove("start").remove("goalH").remove("hourBefore")
        else e.putString("id", f.id).putLong("start", f.start).putString("goalH", f.goalH.toString()).putBoolean("hourBefore", f.hourBefore)
        e.putLong("checkedAt", System.currentTimeMillis()).apply()
    }

    private fun sent(ctx: Context, key: String) = key in prefs(ctx).getStringSet("sent", emptySet())!!

    private fun markSent(ctx: Context, key: String) {
        val list = (prefs(ctx).getStringSet("sent", emptySet())!! + key).sortedBy { it.substringAfterLast(':').toLongOrNull() ?: 0 }
        prefs(ctx).edit().putStringSet("sent", list.takeLast(40).toSet()).apply()
    }

    /** Reads the fasting data from GitHub, then sets the alarms. Network: call it off the main thread. */
    fun refresh(ctx: Context, quick: Boolean = false) {
        val cfg = Config(ctx)
        if (!cfg.ready) return
        val remote = GitHub.read(cfg, DATA_PATH, if (quick) 5_000 else 20_000)
        val data = remote.text?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
        synchronized(this) {
            save(ctx, activeFast(data))
            arm(ctx)
        }
    }

    /** Sets (or clears) the alarms from what the phone last read. If an alert is already due, shows it now. */
    @Synchronized
    fun arm(ctx: Context) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        am.cancel(alarm(ctx, GOAL))
        am.cancel(alarm(ctx, HOUR))
        val f = stored(ctx) ?: return
        val now = System.currentTimeMillis()
        if (!sent(ctx, f.key(GOAL))) {
            if (now < f.goalAt) setAlarm(ctx, am, f.goalAt, alarm(ctx, GOAL))
            else if (now - f.goalAt < 3 * H) show(ctx, GOAL, f) // found out late (phone was off or offline)
        }
        if (f.hourBefore && f.goalH > 1 && !sent(ctx, f.key(HOUR))) {
            val at = f.goalAt - H
            if (now < at) setAlarm(ctx, am, at, alarm(ctx, HOUR))
            else if (now < f.goalAt) show(ctx, HOUR, f)
        }
    }

    /** An alarm went off: re-read the data (the fast may have ended on another device), then alert. */
    fun fire(ctx: Context) {
        val f = stored(ctx)
        if (f != null && f.id.startsWith("test-")) { arm(ctx); return } // debug test fast: not in the data file
        try {
            refresh(ctx, quick = true)
        } catch (e: Exception) {
            arm(ctx) // offline: go by what the phone knew
        }
    }

    private fun alarm(ctx: Context, kind: String): PendingIntent =
        PendingIntent.getBroadcast(
            ctx, if (kind == GOAL) 1 else 2,
            Intent(ctx, AlarmReceiver::class.java).setAction("app.fasting.healthsync.ALERT_$kind").putExtra(EXTRA_KIND, kind),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
        )

    fun exactAllowed(ctx: Context) =
        Build.VERSION.SDK_INT < 31 || ctx.getSystemService(AlarmManager::class.java).canScheduleExactAlarms()

    private fun setAlarm(ctx: Context, am: AlarmManager, at: Long, pi: PendingIntent) {
        if (exactAllowed(ctx)) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
        else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi)
    }

    fun notificationsAllowed(ctx: Context) =
        (Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED) &&
            ctx.getSystemService(NotificationManager::class.java).areNotificationsEnabled()

    private fun hours(h: Double): String {
        val whole = Math.floor(h).toInt()
        val mins = Math.round((h - whole) * 60).toInt()
        return if (mins > 0) "${whole}h ${"%02d".format(mins)}m" else "${whole}h"
    }

    private fun show(ctx: Context, kind: String, f: Fast) {
        markSent(ctx, f.key(kind))
        if (kind == GOAL) post(ctx, "goal-${f.id}", "Goal reached", "Your ${hours(f.goalH)} fast is done. End it in the app, or keep going.")
        else post(ctx, "goal-${f.id}", "1 hour to go", "One hour left on your ${hours(f.goalH)} fast.")
    }

    fun test(ctx: Context) = post(ctx, "test", "Test alert", "Alerts work on this phone.")

    private fun post(ctx: Context, tag: String, title: String, body: String) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel(CHANNEL, "Fasting goal alerts", NotificationManager.IMPORTANCE_HIGH))
        if (!notificationsAllowed(ctx)) return
        val open = PendingIntent.getActivity(
            ctx, 10,
            Intent(Intent.ACTION_VIEW, Uri.parse(Config.APP_URL)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK),
            PendingIntent.FLAG_IMMUTABLE,
        )
        val n = Notification.Builder(ctx, CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_fast)
            .setColor(0xFFE8743B.toInt())
            .setContentTitle(title)
            .setContentText(body)
            .setCategory(Notification.CATEGORY_REMINDER)
            .setContentIntent(open)
            .setAutoCancel(true)
            .build()
        nm.notify(tag, 1, n)
    }

    /** One line for the app screen. */
    fun describe(ctx: Context): String {
        if (!notificationsAllowed(ctx)) return "4.  Allow notifications to get an alert when your fast reaches its goal."
        val late = if (exactAllowed(ctx)) "" else " (may come a few minutes late)"
        val f = stored(ctx) ?: return "✓  Goal alerts on$late. No fast running right now."
        val t = DateFormat.getTimeInstance(DateFormat.SHORT).format(Date(f.goalAt))
        val goalDay = Instant.ofEpochMilli(f.goalAt).atZone(ZoneId.systemDefault()).toLocalDate()
        val day = when (goalDay) {
            LocalDate.now() -> ""
            LocalDate.now().plusDays(1) -> " tomorrow"
            else -> " on " + DateFormat.getDateInstance(DateFormat.MEDIUM).format(Date(f.goalAt))
        }
        return if (System.currentTimeMillis() >= f.goalAt) "✓  Goal alerts on. Your ${hours(f.goalH)} goal was reached at $t."
        else "✓  Goal alerts on$late. Next: ${hours(f.goalH)} goal at $t$day${if (f.hourBefore && f.goalH > 1) ", and 1 hour before" else ""}."
    }

    /** Debug builds only: a pretend fast that reaches its goal in [seconds]. */
    fun debugFast(ctx: Context, seconds: Int, hourBefore: Boolean = false) {
        val goalH = 1.5
        val start = System.currentTimeMillis() + seconds * 1000L - Math.round(goalH * H)
        save(ctx, Fast("test-${System.currentTimeMillis()}", start, goalH, hourBefore))
        arm(ctx)
    }
}
