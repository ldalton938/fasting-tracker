package app.fasting.healthsync

import android.Manifest
import android.annotation.SuppressLint
import android.content.Intent
import android.content.pm.PackageManager
import android.os.Build
import android.graphics.Typeface
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import android.text.InputType
import android.util.Base64
import android.util.TypedValue
import android.view.Gravity
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ScrollView
import android.widget.TextView
import android.widget.Toast
import androidx.activity.ComponentActivity
import androidx.activity.result.contract.ActivityResultContracts
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.WorkManager
import java.util.concurrent.TimeUnit
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.text.DateFormat
import java.util.Date

class MainActivity : ComponentActivity() {
    private lateinit var cfg: Config
    private lateinit var connectRow: TextView
    private lateinit var tokenBox: LinearLayout
    private lateinit var tokenInput: EditText
    private lateinit var accessRow: TextView
    private lateinit var accessBtn: Button
    private lateinit var bgRow: TextView
    private lateinit var batteryBtn: Button
    private lateinit var lastRow: TextView
    private lateinit var alertRow: TextView
    private lateinit var notifBtn: Button
    private lateinit var testBtn: Button
    private lateinit var syncBtn: Button

    private val askPermissions = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
        refresh()
        syncNow(quiet = false)
    }

    private val askNotif = registerForActivityResult(ActivityResultContracts.RequestPermission()) { refresh() }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        cfg = Config(this)
        setContentView(buildUi())
        handleSetupLink(intent)
        SyncWorker.schedule(this)
        Alerts.arm(this)
        if (cfg.ready && !Alerts.notificationsAllowed(this) && !asked()) askNotifications()
    }

    private val alertPrefs get() = getSharedPreferences("alerts", MODE_PRIVATE)
    private fun asked() = alertPrefs.getBoolean("askedNotif", false)

    /** First time: Android's own "Allow notifications?" question. After a "Don't allow": the app's notification settings. */
    private fun askNotifications() {
        val p = Manifest.permission.POST_NOTIFICATIONS
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED &&
            (!asked() || shouldShowRequestPermissionRationale(p))) {
            alertPrefs.edit().putBoolean("askedNotif", true).apply()
            askNotif.launch(p)
        } else {
            startActivity(Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, packageName))
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleSetupLink(intent)
    }

    override fun onResume() {
        super.onResume()
        refresh()
        syncNow(quiet = true)
    }

    /** fastinghealth://setup?d=<base64 {"t": token, "r": repo, "p": path}> sent by the Fasting web app. */
    private fun handleSetupLink(intent: Intent?) {
        val data = intent?.data ?: return
        if (data.scheme != "fastinghealth") return
        try {
            val o = JSONObject(String(Base64.decode(data.getQueryParameter("d") ?: "", Base64.DEFAULT), Charsets.UTF_8))
            val token = o.optString("t")
            require(token.startsWith("github_pat_") || token.startsWith("ghp_"))
            cfg.token = token
            cfg.repo = o.optString("r").ifBlank { Config.DEFAULT_REPO }
            cfg.path = o.optString("p").ifBlank { Config.DEFAULT_PATH }
            cfg.backfilled = false
            Toast.makeText(this, "Connected to your Fasting app", Toast.LENGTH_SHORT).show()
            if (!Alerts.notificationsAllowed(this) && !asked()) askNotifications()
        } catch (e: Exception) {
            Toast.makeText(this, "That setup link didn't work", Toast.LENGTH_LONG).show()
        }
        setIntent(Intent(this, MainActivity::class.java))
        refresh()
    }

    private fun refresh() {
        val client = Health.client(this)
        connectRow.text = if (cfg.ready) "✓  Connected to ${cfg.repo}" else "1.  Not connected yet. In the Fasting app on this phone: Settings → Steps, food & weight → Connect it. Or paste the token below."
        tokenBox.visibility = if (cfg.ready) View.GONE else View.VISIBLE
        lifecycleScope.launch {
            if (client == null) {
                accessRow.text = "Health Connect isn't available. Update it from the Play Store, then reopen this app."
                accessBtn.visibility = View.GONE
                bgRow.text = ""
                batteryBtn.visibility = View.GONE
                return@launch
            }
            val granted = client.permissionController.getGrantedPermissions()
            val wanted = Health.wanted(client)
            val haveRead = Health.STEPS in granted && Health.FOOD in granted && Health.WEIGHT in granted
            accessRow.text = when {
                haveRead && wanted.all { it in granted } -> "✓  Health Connect: steps, calories eaten and weight allowed"
                haveRead -> "✓  Health Connect: steps, calories eaten and weight allowed (some extras are off)"
                else -> "2.  Allow this app to read steps, nutrition and weight in Health Connect."
            }
            accessBtn.visibility = if (wanted.all { it in granted }) View.GONE else View.VISIBLE
            val pm = getSystemService(PowerManager::class.java)
            val bgAllowed = Health.BACKGROUND in granted
            val batteryOk = pm.isIgnoringBatteryOptimizations(packageName)
            bgRow.text = when {
                !Health.backgroundSupported(client) -> "Background reading isn't supported by this phone's Health Connect yet, so it syncs when you open this app."
                bgAllowed && batteryOk -> "✓  Syncs in the background about every 30 minutes"
                bgAllowed -> "3.  Let it run in the background, or Samsung may pause it."
                else -> "3.  Background reading isn't allowed yet (tap “Allow access”)."
            }
            batteryBtn.visibility = if (batteryOk) View.GONE else View.VISIBLE
        }
        val alertsOn = Alerts.notificationsAllowed(this)
        alertRow.text = if (cfg.ready) Alerts.describe(this) else "4.  Goal alerts start once it's connected."
        notifBtn.visibility = if (alertsOn || !cfg.ready) View.GONE else View.VISIBLE
        testBtn.visibility = if (alertsOn) View.VISIBLE else View.GONE
        val df = DateFormat.getTimeInstance(DateFormat.SHORT)
        lastRow.text = when {
            cfg.lastError.isNotBlank() -> "Last try failed: ${cfg.lastError}"
            cfg.lastSync > 0 -> "Last sync ${df.format(Date(cfg.lastSync))}. ${cfg.lastSummary}"
            else -> "Not synced yet."
        }
    }

    private fun syncNow(quiet: Boolean) {
        if (!cfg.ready) return
        syncBtn.isEnabled = false
        lifecycleScope.launch {
            try {
                try { withContext(Dispatchers.IO) { Alerts.refresh(this@MainActivity) } } catch (e: Exception) { Alerts.arm(this@MainActivity) }
                refresh()
                val summary = SyncEngine.run(this@MainActivity, foreground = true)
                if (!quiet) Toast.makeText(this@MainActivity, summary, Toast.LENGTH_SHORT).show()
            } catch (e: Exception) {
                if (!quiet) Toast.makeText(this@MainActivity, e.message ?: "Sync failed", Toast.LENGTH_LONG).show()
            } finally {
                syncBtn.isEnabled = true
                refresh()
            }
        }
    }

    private fun askAccess() {
        val client = Health.client(this) ?: return
        askPermissions.launch(Health.wanted(client) + DebugTools.WRITE)
    }

    @SuppressLint("BatteryLife")
    private fun askBattery() {
        startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName")))
    }

    // ---------- UI (plain views, follows the phone's light/dark theme) ----------
    private fun dp(v: Int) = TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, v.toFloat(), resources.displayMetrics).toInt()

    private fun text(s: String, size: Float = 16f, bold: Boolean = false, top: Int = 12) = TextView(this).apply {
        text = s
        setTextSize(TypedValue.COMPLEX_UNIT_SP, size)
        if (bold) setTypeface(typeface, Typeface.BOLD)
        setLineSpacing(0f, 1.15f)
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(top) }
    }

    private fun button(label: String, onClick: () -> Unit) = Button(this).apply {
        text = label
        isAllCaps = false
        setOnClickListener { onClick() }
        layoutParams = LinearLayout.LayoutParams(-1, -2).apply { topMargin = dp(8) }
    }

    private fun buildUi(): View {
        val col = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(24), dp(40), dp(24), dp(32))
        }
        col.addView(text("Fasting Health Sync", 26f, bold = true, top = 0))
        col.addView(text("Sends your daily steps, calories eaten (with protein, carbs and fat) and weight from Samsung Health (through Health Connect) to the Fasting app's dashboard. Nothing else is read. It also alerts you when your fast reaches its goal.", 15f))

        connectRow = text("", top = 28)
        col.addView(connectRow)
        tokenInput = EditText(this).apply {
            hint = "github_pat_…"
            inputType = InputType.TYPE_CLASS_TEXT or InputType.TYPE_TEXT_VARIATION_PASSWORD
            setSingleLine()
        }
        tokenBox = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            addView(tokenInput)
            addView(button("Save token") {
                val t = tokenInput.text.toString().trim()
                if (t.length > 20) { cfg.token = t; cfg.backfilled = false; tokenInput.setText(""); refresh(); syncNow(quiet = false) }
            })
        }
        col.addView(tokenBox)

        accessRow = text("", top = 20)
        col.addView(accessRow)
        accessBtn = button("Allow access in Health Connect") { askAccess() }
        col.addView(accessBtn)

        bgRow = text("", top = 20)
        col.addView(bgRow)
        batteryBtn = button("Allow running in the background") { askBattery() }
        col.addView(batteryBtn)

        alertRow = text("", top = 20)
        col.addView(alertRow)
        notifBtn = button("Allow notifications") { askNotifications() }
        col.addView(notifBtn)
        testBtn = button("Send a test alert") { Alerts.test(this) }
        col.addView(testBtn)

        lastRow = text("", 14f, top = 28)
        col.addView(lastRow)
        syncBtn = button("Sync now") { syncNow(quiet = false) }
        col.addView(syncBtn)
        col.addView(button("Open the Fasting app") { startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(Config.APP_URL))) })
        if (BuildConfig.DEBUG) {
            col.addView(button("Debug: add 7 days of test data") {
                lifecycleScope.launch {
                    try {
                        DebugTools.insertSample(HealthConnectClient.getOrCreate(this@MainActivity))
                        Toast.makeText(this@MainActivity, "Test data added", Toast.LENGTH_SHORT).show()
                    } catch (e: Exception) {
                        Toast.makeText(this@MainActivity, "Test data failed: ${e.message}", Toast.LENGTH_LONG).show()
                    }
                }
            })
            col.addView(button("Debug: test fast reaches its goal in 1 min") {
                Alerts.debugFast(this, 60); refresh()
                Toast.makeText(this, "Alert in 1 minute. Leave the app now.", Toast.LENGTH_SHORT).show()
            })
            col.addView(button("Debug: test fast, 1-hour-before alert in 1 min") {
                Alerts.debugFast(this, 3660, hourBefore = true); refresh()
                Toast.makeText(this, "Alert in 1 minute. Leave the app now.", Toast.LENGTH_SHORT).show()
            })
            col.addView(button("Debug: background sync in 10 s") {
                WorkManager.getInstance(this).enqueue(OneTimeWorkRequestBuilder<SyncWorker>().setInitialDelay(10, TimeUnit.SECONDS).setConstraints(SyncWorker.NETWORK).build())
                Toast.makeText(this, "Scheduled. Leave the app now.", Toast.LENGTH_SHORT).show()
            })
        }
        col.addView(text("Privacy: the token and settings stay on this phone. Daily totals go only to your private GitHub repository.", 13f, top = 28).apply { gravity = Gravity.START; alpha = 0.7f })
        return ScrollView(this).apply { addView(col) }
    }
}
