package app.fasting.healthsync

import android.content.Context

/** Settings kept on the phone only (the token never leaves this app except to GitHub). */
class Config(ctx: Context) {
    private val p = ctx.getSharedPreferences("sync", Context.MODE_PRIVATE)

    var repo: String
        // The GitHub account was renamed (moviemakerjapann-bit -> ldalton938); fix repos saved under the old name.
        get() = p.getString("repo", DEFAULT_REPO)!!.replace(Regex("^moviemakerjapann-bit/"), "ldalton938/")
        set(v) = p.edit().putString("repo", v).apply()
    var path: String
        get() = p.getString("path", DEFAULT_PATH)!!
        set(v) = p.edit().putString("path", v).apply()
    var token: String
        get() = p.getString("token", "")!!
        set(v) = p.edit().putString("token", v).apply()
    var lastSync: Long
        get() = p.getLong("lastSync", 0)
        set(v) = p.edit().putLong("lastSync", v).apply()
    var lastError: String
        get() = p.getString("lastError", "")!!
        set(v) = p.edit().putString("lastError", v).apply()
    var lastSummary: String
        get() = p.getString("lastSummary", "")!!
        set(v) = p.edit().putString("lastSummary", v).apply()
    var backfilled: Boolean
        get() = p.getBoolean("backfilled", false)
        set(v) = p.edit().putBoolean("backfilled", v).apply()
    /** Which data types the last full history read covered, e.g. "food,steps,weight". */
    var backfilledTypes: String
        get() = p.getString("backfilledTypes", if (backfilled) "food,steps" else "")!!
        set(v) = p.edit().putString("backfilledTypes", v).apply()

    val ready get() = token.isNotBlank() && repo.isNotBlank()

    companion object {
        const val API = "https://api.github.com"
        const val DEFAULT_REPO = "ldalton938/fasting-data"
        const val DEFAULT_PATH = "health.json"
        const val APP_URL = "https://ldalton938.github.io/fasting-tracker/"
    }
}
