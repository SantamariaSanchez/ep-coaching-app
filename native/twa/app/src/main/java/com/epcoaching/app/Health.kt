package com.epcoaching.app

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import kotlinx.coroutines.suspendCancellableCoroutine
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONArray
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL
import java.security.SecureRandom
import java.time.Duration
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId
import java.time.format.DateTimeFormatter
import kotlin.coroutines.resume

const val SITE = "https://ep-coaching.vercel.app"

/** Clé personnelle : créée ICI, jamais acceptée de l'extérieur, elle ne sait qu'écrire. */
class Store(context: Context) {
    private val p = context.applicationContext.getSharedPreferences("ep", Context.MODE_PRIVATE)
    val key: String
        get() = p.getString("key", null) ?: ByteArray(32).also { SecureRandom().nextBytes(it) }
            .joinToString("", prefix = "eps_") { "%02x".format(it) }
            .also { p.edit().putString("key", it).apply() }
    var linked: Boolean
        get() = p.getBoolean("linked", false)
        set(v) = p.edit().putBoolean("linked", v).apply()

    /** Pas comptés par le téléphone lui-même depuis minuit (le capteur compte depuis l'allumage). */
    fun sensorDay(total: Long): Long {
        val today = LocalDate.now().toString()
        val last = p.getLong("last", -1)
        val before = if (p.getString("day", null) == today) p.getLong("sum", 0) else 0
        val added = when { last < 0 -> 0; total >= last -> total - last; else -> total }
        val sum = before + added
        p.edit().putString("day", today).putLong("sum", sum).putLong("last", total).apply()
        return sum
    }
}

object Health {
    val READ = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
    )
    const val BACKGROUND = "android.permission.health.READ_HEALTH_DATA_IN_BACKGROUND"
    private const val DAYS = 3L
    private val HM = DateTimeFormatter.ofPattern("HH:mm")

    fun status(c: Context) = HealthConnectClient.getSdkStatus(c)

    suspend fun send(c: Context): Boolean {
        val store = Store(c)
        val days = collect(c, store)
        if (days.length() == 0) return true
        val http = URL("$SITE/api/health/ingest").openConnection() as HttpURLConnection
        return try {
            http.requestMethod = "POST"
            http.connectTimeout = 15000
            http.readTimeout = 20000
            http.doOutput = true
            http.setRequestProperty("Authorization", "Bearer ${store.key}")
            http.setRequestProperty("Content-Type", "application/json")
            http.outputStream.use { it.write(JSONObject().put("days", days).toString().toByteArray()) }
            val code = http.responseCode
            // 401 : clé pas encore reliée dans l'appli, on réessaie dans une heure.
            code in 200..299 || code == 401
        } finally {
            http.disconnect()
        }
    }

    private suspend fun collect(c: Context, store: Store): JSONArray {
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now()
        val client = if (status(c) == HealthConnectClient.SDK_AVAILABLE) HealthConnectClient.getOrCreate(c) else null
        val granted = client?.permissionController?.getGrantedPermissions().orEmpty()
        fun can(kind: kotlin.reflect.KClass<out androidx.health.connect.client.records.Record>) =
            client != null && HealthPermission.getReadPermission(kind) in granted
        val sensor = sensorTotal(c)?.let { store.sensorDay(it) }
        val out = JSONArray()
        for (back in 0 until DAYS) {
            val day = today.minusDays(back)
            val o = JSONObject()
            val range = TimeRangeFilter.between(day.atStartOfDay(zone).toInstant(), day.plusDays(1).atStartOfDay(zone).toInstant())
            quiet {
                val hc = if (can(StepsRecord::class)) client!!.aggregate(AggregateRequest(setOf(StepsRecord.COUNT_TOTAL), range))[StepsRecord.COUNT_TOTAL] else null
                val steps = maxOf(hc ?: 0, if (back == 0L) sensor ?: 0 else 0)
                if (steps > 0) o.put("steps", steps)
            }
            if (can(SleepSessionRecord::class)) quiet {
                // La nuit qui se termine ce jour-là : la plus longue entre 18 h la veille et 15 h.
                val night = TimeRangeFilter.between(
                    LocalDateTime.of(day.minusDays(1), java.time.LocalTime.of(18, 0)).atZone(zone).toInstant(),
                    LocalDateTime.of(day, java.time.LocalTime.of(15, 0)).atZone(zone).toInstant(),
                )
                val s = client!!.readRecords(ReadRecordsRequest(SleepSessionRecord::class, night)).records.maxByOrNull { Duration.between(it.startTime, it.endTime) }
                if (s != null) {
                    val awake = s.stages.filter { it.stage == SleepSessionRecord.STAGE_TYPE_AWAKE || it.stage == SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED || it.stage == SleepSessionRecord.STAGE_TYPE_OUT_OF_BED }
                        .sumOf { Duration.between(it.startTime, it.endTime).toMinutes() }
                    o.put("sleep_min", Duration.between(s.startTime, s.endTime).toMinutes() - awake)
                    o.put("bedtime", s.startTime.atZone(zone).format(HM))
                    o.put("wake", s.endTime.atZone(zone).format(HM))
                }
            }
            if (can(RestingHeartRateRecord::class)) quiet {
                client!!.readRecords(ReadRecordsRequest(RestingHeartRateRecord::class, range)).records.minOfOrNull { it.beatsPerMinute }?.let { o.put("resting_hr", it) }
            }
            if (can(HeartRateVariabilityRmssdRecord::class)) quiet {
                val v = client!!.readRecords(ReadRecordsRequest(HeartRateVariabilityRmssdRecord::class, range)).records.map { it.heartRateVariabilityMillis }
                if (v.isNotEmpty()) o.put("hrv", Math.round(v.average()))
            }
            if (can(WeightRecord::class)) quiet {
                client!!.readRecords(ReadRecordsRequest(WeightRecord::class, range)).records.minByOrNull { it.time }?.let { o.put("weight", Math.round(it.weight.inKilograms * 10) / 10.0) }
            }
            if (o.length() > 0) out.put(o.put("date", day.toString()))
        }
        return out
    }

    /** Une mesure refusée ou en panne n'empêche jamais les autres. */
    private suspend fun quiet(block: suspend () -> Unit) {
        try { block() } catch (e: kotlinx.coroutines.CancellationException) { throw e } catch (_: Exception) { }
    }

    private suspend fun sensorTotal(c: Context): Long? {
        if (android.os.Build.VERSION.SDK_INT >= 29 && c.checkSelfPermission(android.Manifest.permission.ACTIVITY_RECOGNITION) != android.content.pm.PackageManager.PERMISSION_GRANTED) return null
        val manager = c.getSystemService(SensorManager::class.java) ?: return null
        val sensor = manager.getDefaultSensor(Sensor.TYPE_STEP_COUNTER) ?: return null
        return withTimeoutOrNull(4000) {
            suspendCancellableCoroutine { cont ->
                val listener = object : SensorEventListener {
                    override fun onSensorChanged(e: SensorEvent) {
                        manager.unregisterListener(this)
                        if (cont.isActive) cont.resume(e.values[0].toLong())
                    }
                    override fun onAccuracyChanged(s: Sensor?, a: Int) {}
                }
                cont.invokeOnCancellation { manager.unregisterListener(listener) }
                manager.registerListener(listener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
            }
        }
    }
}
