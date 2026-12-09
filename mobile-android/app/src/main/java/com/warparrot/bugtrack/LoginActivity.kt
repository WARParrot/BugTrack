package com.warparrot.bugtrack

import android.os.Bundle
import android.widget.Button
import android.widget.EditText
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity

class LoginActivity : AppCompatActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Api.init(this)
        setContentView(R.layout.activity_login)

        val url = findViewById<EditText>(R.id.serverUrl)
        val email = findViewById<EditText>(R.id.email)
        val pass = findViewById<EditText>(R.id.password)
        val btn = findViewById<Button>(R.id.loginBtn)

        url.setText(Api.baseUrl)
        btn.isEnabled = false

        // Уже есть cookie-сессия? Проверим /auth/me и сразу к проектам.
        if (Api.hasSession && Api.baseUrl.isNotBlank()) {
            Api.restoreSession(
                onOk = { runOnUiThread { goProjects() } },
                onFail = { runOnUiThread { btn.isEnabled = true } }
            )
        } else {
            btn.isEnabled = true
        }

        btn.setOnClickListener {
            val u = url.text.toString().trim()
            if (u.isBlank() || email.text.isBlank() || pass.text.isBlank()) {
                Toast.makeText(this, "Заполните все поля", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            btn.isEnabled = false
            Api.login(u, email.text.toString().trim(), pass.text.toString(),
                onOk = { runOnUiThread { goProjects() } },
                onFail = { e -> runOnUiThread {
                    btn.isEnabled = true
                    Toast.makeText(this, e.message ?: "Ошибка входа", Toast.LENGTH_LONG).show()
                }})
        }
    }

    private fun goProjects() {
        startActivity(android.content.Intent(this, ProjectsActivity::class.java))
        finish()
    }
}
