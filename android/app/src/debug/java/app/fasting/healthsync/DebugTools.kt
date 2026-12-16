package app.fasting.healthsync

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import java.time.ZonedDateTime

/** Debug builds only: writes fake steps and meals so the sync can be tested on an emulator. */
object DebugTools {
    val WRITE = setOf(
        HealthPermission.getWritePermission(StepsRecord::class),
        HealthPermission.getWritePermission(NutritionRecord::class),
        HealthPermission.getWritePermission(WeightRecord::class),
    )

    suspend fun insertSample(c: HealthConnectClient) {
        val now = ZonedDateTime.now()
        val records = mutableListOf<Record>()
        for (i in 0..6) {
            val s = now.minusDays(i.toLong()).minusHours(3)
            records += StepsRecord(
                startTime = s.toInstant(), startZoneOffset = s.offset,
                endTime = s.plusHours(1).toInstant(), endZoneOffset = s.offset,
                count = 5000L + i * 700, metadata = Metadata.manualEntry(),
            )
            records += NutritionRecord(
                startTime = s.toInstant(), startZoneOffset = s.offset,
                endTime = s.plusMinutes(20).toInstant(), endZoneOffset = s.offset,
                energy = Energy.kilocalories(1500.0 + i * 100), name = "Test meal",
                protein = Mass.grams(90.0 + i * 5), totalCarbohydrate = Mass.grams(150.0 + i * 10), totalFat = Mass.grams(50.0 + i * 2),
                mealType = MealType.MEAL_TYPE_LUNCH, metadata = Metadata.manualEntry(),
            )
        }
        for (i in 0..6 step 2) { // weigh-ins every other day, two on day 0 (the later one should win)
            val t = now.minusDays(i.toLong()).minusHours(4)
            records += WeightRecord(time = t.toInstant(), zoneOffset = t.offset, weight = Mass.kilograms(80.0 + i * 0.3), metadata = Metadata.manualEntry())
        }
        val old = now.minusDays(40)
        records += WeightRecord(time = old.toInstant(), zoneOffset = old.offset, weight = Mass.kilograms(82.5), metadata = Metadata.manualEntry())
        val late = now.minusHours(1)
        records += WeightRecord(time = late.toInstant(), zoneOffset = late.offset, weight = Mass.kilograms(79.6), metadata = Metadata.manualEntry())
        c.insertRecords(records)
    }
}
