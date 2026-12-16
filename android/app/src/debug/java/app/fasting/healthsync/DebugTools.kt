package app.fasting.healthsync

import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.MealType
import androidx.health.connect.client.records.NutritionRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import java.time.ZonedDateTime

/** Debug builds only: writes fake steps and meals so the sync can be tested on an emulator. */
object DebugTools {
    val WRITE = setOf(
        HealthPermission.getWritePermission(StepsRecord::class),
        HealthPermission.getWritePermission(NutritionRecord::class),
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
                mealType = MealType.MEAL_TYPE_LUNCH, metadata = Metadata.manualEntry(),
            )
        }
        c.insertRecords(records)
    }
}
