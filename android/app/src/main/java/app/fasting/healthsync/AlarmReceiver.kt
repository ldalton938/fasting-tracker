package app.fasting.healthsync

import android.app.AlarmManager
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import kotlin.concurrent.thread

/** Goal alarms going off, plus re-arming them after a restart or an app update (Android clears alarms then). */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, intent: Intent) {
        when (intent.action) {
            Intent.ACTION_BOOT_COMPLETED, Intent.ACTION_MY_PACKAGE_REPLACED,
            AlarmManager.ACTION_SCHEDULE_EXACT_ALARM_PERMISSION_STATE_CHANGED -> {
                Alerts.arm(ctx)
                SyncWorker.schedule(ctx)
            }
            else -> if (intent.hasExtra(Alerts.EXTRA_KIND)) {
                val done = goAsync()
                thread {
                    try { Alerts.fire(ctx) } finally { done.finish() }
                }
            }
        }
    }
}
