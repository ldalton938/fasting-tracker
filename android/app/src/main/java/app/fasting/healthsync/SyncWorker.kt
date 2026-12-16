package app.fasting.healthsync

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.NetworkType
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.util.concurrent.TimeUnit

/** Runs about every 30 minutes in the background (Android decides the exact moment): goal alerts, then health data. */
class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result = try {
        // Goal alerts first: they only need the token, not Health Connect.
        try { withContext(Dispatchers.IO) { Alerts.refresh(applicationContext) } } catch (e: Exception) { Alerts.arm(applicationContext) }
        SyncEngine.run(applicationContext, foreground = false)
        Result.success()
    } catch (e: java.io.IOException) {
        Result.retry() // network trouble: try again soon (WorkManager backs off), not in 30 minutes
    } catch (e: Exception) {
        Result.success() // other problems are shown in the app; the next run tries again
    }

    companion object {
        val NETWORK: Constraints = Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build()

        fun schedule(ctx: Context) {
            val request = PeriodicWorkRequestBuilder<SyncWorker>(30, TimeUnit.MINUTES)
                .setConstraints(NETWORK)
                .build()
            WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("health-sync", ExistingPeriodicWorkPolicy.KEEP, request)
        }
    }
}
