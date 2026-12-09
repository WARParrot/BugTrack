package com.warparrot.bugtrack

import android.content.Context
import org.json.JSONObject
import java.net.CookieManager
import java.net.CookiePolicy
import java.net.HttpURLConnection
import java.net.URI
import java.net.URL

object Api {
    class ApiError(val status: Int, message: String) : Exception(message)

    var baseUrl = ""
        private set

    private val cookies = CookieManager().apply { setCookiePolicy(CookiePolicy.ACCEPT_ORIGINAL_SERVER) }
    private lateinit var prefs: android.content.SharedPreferences

    fun init(context: Context) {
        prefs = context.getSharedPreferences("bugtrack", Context.MODE_PRIVATE)
        baseUrl = prefs.getString("baseUrl", "") ?: ""
    }

    fun setBaseUrl(url: String) {
        baseUrl = url.trimEnd('/')
        prefs.edit().putString("baseUrl", baseUrl).apply()
    }

    val hasSession: Boolean get() = prefs.getString("session", null) != null

    /** GET /api/auth/me при старте: проверяем живую сессию. */
    fun restoreSession(onOk: () -> Unit, onFail: () -> Unit) {
        thread({
            get("/auth/me")
            onOk()
        }, { onFail() }, { })
    }

    fun login(url: String, email: String, password: String, onOk: () -> Unit, onFail: (Exception) -> Unit) {
        setBaseUrl(url)
        cookies.cookieStore.removeAll()
        thread({
            post("/auth/login", JSONObject().put("email", email).put("password", password))
        }, onFail, onOk)
    }

    fun logout(onOk: () -> Unit) {
        thread({
            post("/auth/logout")
            prefs.edit().remove("session").apply()
        }, { onOk() }, onOk)
    }

    // ---------- низкоуровневый слой ----------

    private fun conn(path: String, method: String, body: JSONObject?): HttpURLConnection {
        val c = URL("$baseUrl/api$path").openConnection() as HttpURLConnection
        c.requestMethod = method
        c.connectTimeout = 10_000
        c.readTimeout = 20_000
        // cookie-сессия вручную: CookieManager не привязан к HttpURLConnection по умолчанию
        val store = cookies.cookieStore.get(URI("$baseUrl/api$path"))
        if (store.isNotEmpty()) c.setRequestProperty("Cookie", store.joinToString("; ") { it.toString() })
        if (body != null) {
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
        }
        return c
    }

    private fun read(c: HttpURLConnection): String? = try {
        c.inputStream.bufferedReader().readText()
    } catch (e: Exception) {
        try { c.errorStream?.bufferedReader()?.readText() } catch (e2: Exception) { null }
    }

    fun get(path: String): JSONObject {
        val c = conn(path, "GET", null)
        val text = read(c)
        val status = c.responseCode
        c.disconnect()
        if (status !in 200..299) throw ApiError(status, errorOf(text, status))
        return JSONObject(text ?: "{}")
    }

    fun post(path: String, body: JSONObject? = null): JSONObject? {
        val c = conn(path, "POST", body)
        val text = read(c)
        val status = c.responseCode
        if (status == 204) { c.disconnect(); return null }
        c.disconnect()
        if (status !in 200..299) throw ApiError(status, errorOf(text, status))
        return JSONObject(text ?: "{}")
    }

    fun put(path: String, body: JSONObject? = null): JSONObject? {
        val c = conn(path, "PUT", body)
        val text = read(c)
        val status = c.responseCode
        if (status == 204) { c.disconnect(); return null }
        c.disconnect()
        if (status !in 200..299) throw ApiError(status, errorOf(text, status))
        return JSONObject(text ?: "{}")
    }

    private fun saveSession(c: HttpURLConnection) { /* cookie уже в сторе; точка расширения */ }

    private fun errorOf(text: String?, status: Int) =
        text?.let { runCatching { JSONObject(it).getString("error") }.getOrNull() } ?: "Ошибка $status"

    private fun thread(work: () -> Unit, fail: (Exception) -> Unit, ok: () -> Unit) {
        Thread {
            try {
                work()
                ok()
            } catch (e: Exception) {
                fail(e)
            }
        }.start()
    }
}

