package app.fasting.healthsync

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId

/** Reads daily totals from Health Connect, where Samsung Health shares its data. */
object Health {
    val STEPS = HealthPermission.getReadPermission(StepsRecord::class)
    val FOOD = HealthPermission.getReadPermission(NutritionRecord::class)
    const val BACKGROUND = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND
    const val HISTORY = HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY

    data class Day(val steps: Long?, val kcalIn: Double?)

    fun client(ctx: Context): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(ctx) == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(ctx) else null

    private fun available(c: HealthConnectClient, feature: Int) =
        c.features.getFeatureStatus(feature) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    fun backgroundSupported(c: HealthConnectClient) = available(c, HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND)

    /** Everything this app asks for. Optional extras only when this phone's Health Connect supports them. */
    fun wanted(c: HealthConnectClient): Set<String> = buildSet {
        add(STEPS)
        add(FOOD)
        if (backgroundSupported(c)) add(BACKGROUND)
        if (available(c, HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY)) add(HISTORY)
    }

    /** One entry per local calendar day that has any steps or food logged, for the last [days] days. */
    suspend fun readDays(c: HealthConnectClient, days: Int, steps: Boolean, food: Boolean): Map<LocalDate, Day> {
        val metrics = buildSet<AggregateMetric<*>> {
            if (steps) add(StepsRecord.COUNT_TOTAL)
            if (food) add(NutritionRecord.ENERGY_TOTAL)
        }
        val end = LocalDate.now().plusDays(1).atStartOfDay()
        val start = end.minusDays(days.toLong())
        val out = sortedMapOf<LocalDate, Day>()
        val buckets = c.aggregateGroupByPeriod(
            AggregateGroupByPeriodRequest(metrics, TimeRangeFilter.between(start, end), Period.ofDays(1))
        )
        for (b in buckets) {
            val s = if (steps) b.result[StepsRecord.COUNT_TOTAL] else null
            val k = if (food) b.result[NutritionRecord.ENERGY_TOTAL]?.inKilocalories else null
            if ((s != null && s > 0) || (k != null && k > 0)) out[b.startTime.toLocalDate()] = Day(s, k)
        }
        // Health Connect only totals steps from apps in its "data sources" priority list. If that gives
        // nothing at all, add up the raw step records instead (per source, keeping the largest, so a phone
        // and a watch reporting the same walk aren't counted twice).
        if (steps && out.values.none { it.steps != null && it.steps > 0 }) {
            for ((day, count) in rawStepsByDay(c, start, end)) {
                out[day] = Day(count, out[day]?.kcalIn)
            }
        }
        return out
    }

    private suspend fun rawStepsByDay(c: HealthConnectClient, start: LocalDateTime, end: LocalDateTime): Map<LocalDate, Long> {
        val zone = ZoneId.systemDefault()
        val perDay = HashMap<LocalDate, HashMap<String, Long>>()
        var token: String? = null
        do {
            val page = c.readRecords(
                ReadRecordsRequest(StepsRecord::class, TimeRangeFilter.between(start, end), pageSize = 5000, pageToken = token)
            )
            for (r in page.records) {
                val day = LocalDateTime.ofInstant(r.startTime, zone).toLocalDate()
                val bySource = perDay.getOrPut(day) { HashMap() }
                val src = r.metadata.dataOrigin.packageName
                bySource[src] = (bySource[src] ?: 0L) + r.count
            }
            token = page.pageToken
        } while (token != null)
        return perDay.mapValues { (_, bySource) -> bySource.values.max() }.filterValues { it > 0 }
    }
}
