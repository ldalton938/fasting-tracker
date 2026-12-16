package app.fasting.healthsync

import android.util.Base64
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.net.URLEncoder

/** Minimal GitHub contents API client: read a file with its sha, write it back. */
object GitHub {
    class HttpError(val code: Int, msg: String) : IOException(msg)
    data class Remote(val sha: String?, val text: String?)

    private fun open(cfg: Config, method: String, path: String, timeout: Int = 20_000): HttpURLConnection {
        val c = URL(Config.API + path).openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = minOf(15_000, timeout)
        c.readTimeout = timeout
        c.useCaches = false
        c.setRequestProperty("Authorization", "Bearer ${cfg.token}")
        c.setRequestProperty("Accept", "application/vnd.github+json")
        c.setRequestProperty("User-Agent", "fasting-health-sync")
        return c
    }

    private fun enc(p: String) = p.split("/").joinToString("/") { URLEncoder.encode(it, "UTF-8").replace("+", "%20") }

    private fun message(c: HttpURLConnection): String =
        try { JSONObject(c.errorStream?.bufferedReader()?.readText() ?: "{}").optString("message") } catch (e: Exception) { "" }

    private fun explain(code: Int, msg: String) = when (code) {
        401 -> "GitHub rejected the token. It may have been deleted or expired."
        403 -> "The token is missing a permission (Contents: read and write)."
        404 -> "Repository not found, or the token has no access to it."
        else -> "GitHub error $code ${msg}".trim()
    }

    fun read(cfg: Config, path: String, timeout: Int = 20_000): Remote {
        val c = open(cfg, "GET", "/repos/${cfg.repo}/contents/${enc(path)}?t=${System.currentTimeMillis()}", timeout)
        try {
            val code = c.responseCode
            if (code == 404) {
                val r = open(cfg, "GET", "/repos/${cfg.repo}", timeout)
                val rc = r.responseCode
                r.disconnect()
                if (rc !in 200..299) throw HttpError(rc, explain(rc, ""))
                return Remote(null, null) // repo is there, file not created yet
            }
            if (code !in 200..299) throw HttpError(code, explain(code, message(c)))
            val j = JSONObject(c.inputStream.bufferedReader().readText())
            val text = String(Base64.decode(j.optString("content"), Base64.DEFAULT), Charsets.UTF_8)
            return Remote(j.getString("sha"), text)
        } finally {
            c.disconnect()
        }
    }

    /** true when written; false when the file changed since it was read (read again and retry). */
    fun write(cfg: Config, path: String, text: String, sha: String?, commitMessage: String): Boolean {
        val c = open(cfg, "PUT", "/repos/${cfg.repo}/contents/${enc(path)}")
        try {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            val body = JSONObject()
                .put("message", commitMessage)
                .put("content", Base64.encodeToString(text.toByteArray(Charsets.UTF_8), Base64.NO_WRAP))
            if (sha != null) body.put("sha", sha)
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            if (code in 200..299) return true
            val msg = message(c)
            if (code == 409 || (code == 422 && msg.contains("sha", ignoreCase = true))) return false
            throw HttpError(code, explain(code, msg))
        } finally {
            c.disconnect()
        }
    }

    fun delete(cfg: Config, path: String, sha: String, commitMessage: String) {
        val c = open(cfg, "DELETE", "/repos/${cfg.repo}/contents/${enc(path)}")
        try {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(JSONObject().put("message", commitMessage).put("sha", sha).toString().toByteArray()) }
            if (c.responseCode !in 200..299) throw HttpError(c.responseCode, explain(c.responseCode, message(c)))
        } finally {
            c.disconnect()
        }
    }
}
