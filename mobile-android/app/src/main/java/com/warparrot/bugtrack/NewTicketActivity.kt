package com.warparrot.bugtrack

import android.os.Bundle
import android.widget.EditText
import android.widget.Spinner
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import android.widget.ArrayAdapter
import android.widget.Button
import org.json.JSONObject

class NewTicketActivity : AppCompatActivity() {
    private var projectId = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_new_ticket)
        setTitle(R.string.new_ticket)
        projectId = intent.getStringExtra("projectId") ?: ""

        val priorities = listOf("LOW", "MEDIUM", "HIGH", "CRITICAL")
        val spinner = findViewById<Spinner>(R.id.priority)
        spinner.adapter = ArrayAdapter(
            this, android.R.layout.simple_spinner_dropdown_item,
            priorities.map { PRIORITY_RU[it] ?: it }
        )

        findViewById<Button>(R.id.create).setOnClickListener {
            val title = findViewById<EditText>(R.id.title).text.toString().trim()
            val desc = findViewById<EditText>(R.id.desc).text.toString().trim()
            val steps = findViewById<EditText>(R.id.steps).text.toString().trim()
            val priority = priorities[spinner.selectedItemPosition]
            if (title.isBlank() || desc.isBlank()) {
                Toast.makeText(this, "Заполните заголовок и описание", Toast.LENGTH_SHORT).show()
                return@setOnClickListener
            }
            findViewById<Button>(R.id.create).isEnabled = false
            Thread {
                try {
                    Api.post("/projects/$projectId/tickets", JSONObject()
                        .put("title", title).put("description", desc)
                        .put("stepsToReproduce", steps).put("priority", priority))
                    runOnUiThread { finish() }
                } catch (e: Exception) {
                    runOnUiThread {
                        findViewById<Button>(R.id.create).isEnabled = true
                        Toast.makeText(this, e.message ?: "Ошибка", Toast.LENGTH_LONG).show()
                    }
                }
            }.start()
        }
    }
}
