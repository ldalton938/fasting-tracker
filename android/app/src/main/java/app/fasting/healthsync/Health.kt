package app.fasting.healthsync

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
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
    val WEIGHT = HealthPermission.getReadPermission(WeightRecord::class)
    const val BACKGROUND = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND
    const val HISTORY = HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY

    data class Day(
        val steps: Long?,
        val kcalIn: Double?,
        val weightKg: Double? = null,
        val proteinG: Double? = null,
        val carbsG: Double? = null,
        val fatG: Double? = null,
    )

    fun client(ctx: Context): HealthConnectClient? =
        if (HealthConnectClient.getSdkStatus(ctx) == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(ctx) else null

    private fun available(c: HealthConnectClient, feature: Int) =
        c.features.getFeatureStatus(feature) == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE

    fun backgroundSupported(c: HealthConnectClient) = available(c, HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_IN_BACKGROUND)

    /** Everything this app asks for. Optional extras only when this phone's Health Connect supports them. */
    fun wanted(c: HealthConnectClient): Set<String> = buildSet {
        add(STEPS)
        add(FOOD)
        add(WEIGHT)
        if (backgroundSupported(c)) add(BACKGROUND)
        if (available(c, HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY)) add(HISTORY)
    }

    /** One entry per local calendar day with any steps, food or weight, for the last [days] days. */
    suspend fun readDays(c: HealthConnectClient, days: Int, steps: Boolean, food: Boolean, weight: Boolean): Map<LocalDate, Day> {
        val metrics = buildSet<AggregateMetric<*>> {
            if (steps) add(StepsRecord.COUNT_TOTAL)
            if (food) {
                add(NutritionRecord.ENERGY_TOTAL)
                add(NutritionRecord.PROTEIN_TOTAL)
                add(NutritionRecord.TOTAL_CARBOHYDRATE_TOTAL)
                add(NutritionRecord.TOTAL_FAT_TOTAL)
            }
        }
        val end = LocalDate.now().plusDays(1).atStartOfDay()
        val start = end.minusDays(days.toLong())
        val out = sortedMapOf<LocalDate, Day>()
        val buckets = if (metrics.isEmpty()) emptyList() else c.aggregateGroupByPeriod(
            AggregateGroupByPeriodRequest(metrics, TimeRangeFilter.between(start, end), Period.ofDays(1))
        )
        for (b in buckets) {
            val s = if (steps) b.result[StepsRecord.COUNT_TOTAL] else null
            val k = if (food) b.result[NutritionRecord.ENERGY_TOTAL]?.inKilocalories else null
            val p = if (food) b.result[NutritionRecord.PROTEIN_TOTAL]?.inGrams else null
            val cb = if (food) b.result[NutritionRecord.TOTAL_CARBOHYDRATE_TOTAL]?.inGrams else null
            val f = if (food) b.result[NutritionRecord.TOTAL_FAT_TOTAL]?.inGrams else null
            if ((s != null && s > 0) || (k != null && k > 0)) out[b.startTime.toLocalDate()] = Day(s, k, null, p, cb, f)
        }
        // Health Connect only totals steps from apps in its "data sources" priority list. If that gives
        // nothing at all, add up the raw step records instead (per source, keeping the largest, so a phone
        // and a watch reporting the same walk aren't counted twice).
        if (steps && out.values.none { it.steps != null && it.steps > 0 }) {
            for ((day, count) in rawStepsByDay(c, start, end)) {
                out[day] = out[day]?.copy(steps = count) ?: Day(count, null)
            }
        }
        if (weight) {
            for ((day, kg) in weightByDay(c, start, end)) {
                out[day] = out[day]?.copy(weightKg = kg) ?: Day(null, null, kg)
            }
        }
        return out
    }

    /** The last weigh-in of each day. */
    private suspend fun weightByDay(c: HealthConnectClient, start: LocalDateTime, end: LocalDateTime): Map<LocalDate, Double> {
        val zone = ZoneId.systemDefault()
        val out = HashMap<LocalDate, Pair<java.time.Instant, Double>>()
        var token: String? = null
        do {
            val page = c.readRecords(
                ReadRecordsRequest(WeightRecord::class, TimeRangeFilter.between(start, end), pageSize = 5000, pageToken = token)
            )
            for (r in page.records) {
                val day = LocalDateTime.ofInstant(r.time, zone).toLocalDate()
                val kg = r.weight.inKilograms
                val prev = out[day]
                if (kg > 0 && (prev == null || r.time.isAfter(prev.first))) out[day] = r.time to kg
            }
            token = page.pageToken
        } while (token != null)
        return out.mapValues { it.value.second }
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
