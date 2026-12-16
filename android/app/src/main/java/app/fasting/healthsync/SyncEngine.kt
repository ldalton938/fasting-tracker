package app.fasting.healthsync

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.IOException
import java.text.NumberFormat
import java.time.LocalDate
import java.time.ZoneId
import java.util.TreeMap

/**
 * Reads daily steps and calories eaten, and merges them into health.json in the data repo:
 * { "version": 1, "tz": "...", "updatedAt": ms, "days": { "2026-12-16": { "steps": 8123, "kcalIn": 1840 } } }
 * Only the refreshed days are replaced; older days stay as they are.
 */
object SyncEngine {
    private val lock = Mutex()

    suspend fun run(ctx: Context, foreground: Boolean): String = lock.withLock {
        val cfg = Config(ctx)
        try {
            if (!cfg.ready) throw IllegalStateException("Not connected yet. Tap “Connect health data” in the Fasting app on this phone.")
            val client = Health.client(ctx) ?: throw IllegalStateException("Health Connect isn't available on this phone.")
            val granted = client.permissionController.getGrantedPermissions()
            val steps = Health.STEPS in granted
            val food = Health.FOOD in granted
            val weight = Health.WEIGHT in granted
            if (!steps && !food && !weight) throw IllegalStateException("Health Connect access isn't allowed yet.")
            if (!foreground && Health.BACKGROUND !in granted) {
                throw IllegalStateException("Background reading isn't allowed, so it only syncs when you open this app.")
            }
            // A newly allowed data type (like weight) gets its history read once, then 14 days per run.
            val types = listOfNotNull("food".takeIf { food }, "macros".takeIf { food }, "steps".takeIf { steps }, "weight".takeIf { weight }).joinToString(",")
            val covered = cfg.backfilled && cfg.backfilledTypes.split(",").containsAll(types.split(","))
            val days = when {
                covered -> 14
                Health.HISTORY in granted -> 365
                else -> 30
            }
            val read = Health.readDays(client, days, steps, food, weight)
            val summary = withContext(Dispatchers.IO) { push(cfg, read, days) }
            cfg.backfilled = true
            cfg.backfilledTypes = types
            cfg.lastSync = System.currentTimeMillis()
            cfg.lastError = ""
            cfg.lastSummary = summary
            summary
        } catch (e: Exception) {
            cfg.lastError = e.message ?: e.toString()
            throw e
        }
    }

    private fun sortedDays(o: JSONObject): TreeMap<String, JSONObject> {
        val m = TreeMap<String, JSONObject>()
        for (k in o.keys()) o.optJSONObject(k)?.let { m[k] = it }
        return m
    }

    private suspend fun push(cfg: Config, read: Map<LocalDate, Health.Day>, days: Int): String {
        val today = LocalDate.now()
        val from = today.minusDays((days - 1).toLong())
        for (attempt in 0 until 4) {
            val remote = GitHub.read(cfg, cfg.path)
            val root = remote.text?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject()
            val existing = sortedDays(root.optJSONObject("days") ?: JSONObject())
            val before = existing.toString()
            val merged = TreeMap(existing.filterKeys { k ->
                val d = runCatching { LocalDate.parse(k) }.getOrNull()
                d == null || d.isBefore(from) || d.isAfter(today)
            })
            for ((d, v) in read) {
                val o = JSONObject()
                v.steps?.let { o.put("steps", it) }
                v.kcalIn?.let { o.put("kcalIn", Math.round(it)) }
                v.weightKg?.let { o.put("weightKg", Math.round(it * 10) / 10.0) }
                if (v.kcalIn != null) { // macros only make sense next to logged food
                    v.proteinG?.let { o.put("proteinG", Math.round(it * 10) / 10.0) }
                    v.carbsG?.let { o.put("carbsG", Math.round(it * 10) / 10.0) }
                    v.fatG?.let { o.put("fatG", Math.round(it * 10) / 10.0) }
                }
                merged[d.toString()] = o
            }
            val summary = summarize(read[today])
            if (remote.sha != null && merged.toString() == before) return "$summary (no changes)"
            val daysJson = JSONObject()
            for ((k, v) in merged) daysJson.put(k, v)
            val out = JSONObject()
                .put("version", 1)
                .put("source", "Samsung Health via Health Connect")
                .put("tz", ZoneId.systemDefault().id)
                .put("updatedAt", System.currentTimeMillis())
                .put("days", daysJson)
            if (GitHub.write(cfg, cfg.path, out.toString(2) + "\n", remote.sha, "Health: update from phone")) return summary
            delay(800L * (attempt + 1))
        }
        throw IOException("The file kept changing during sync. It will retry.")
    }

    private fun summarize(d: Health.Day?): String {
        val nf = NumberFormat.getIntegerInstance()
        val steps = d?.steps?.let { "${nf.format(it)} steps" } ?: "no steps yet"
        val food = d?.kcalIn?.let { "${nf.format(Math.round(it))} kcal eaten" } ?: "no food logged yet"
        val weight = d?.weightKg?.let { ", weighed ${"%.1f".format(it)} kg" } ?: ""
        return "Today: $steps, $food$weight"
    }
}
