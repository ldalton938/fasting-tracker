package app.fasting.healthsync

import androidx.health.connect.client.HealthConnectClient

/** Release builds: no test data tools. */
object DebugTools {
    val WRITE = emptySet<String>()

    @Suppress("UNUSED_PARAMETER")
    suspend fun insertSample(c: HealthConnectClient) = Unit
}
