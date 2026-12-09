package com.warparrot.bugtrack

import android.os.Bundle
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class ProjectsActivity : AppCompatActivity() {
    private lateinit var list: RecyclerView
    private lateinit var empty: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_projects)
        setTitle(R.string.projects)

        list = findViewById(R.id.list)
        empty = findViewById(R.id.empty)
        list.layoutManager = LinearLayoutManager(this)

        findViewById<View>(R.id.notifications).setOnClickListener {
            startActivity(android.content.Intent(this, NotificationsActivity::class.java))
        }
        findViewById<View>(R.id.logout).setOnClickListener {
            Api.logout {
                runOnUiThread {
                    startActivity(android.content.Intent(this, LoginActivity::class.java))
                    finish()
                }
            }
        }
        load()
    }

    private fun load() {
        Thread {
            try {
                val projects = Api.get("/projects").getJSONArray("projects")
                val items = (0 until projects.length()).map { Project.from(projects.getJSONObject(it)) }
                runOnUiThread {
                    empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
                    list.adapter = ProjectsAdapter(items) { p ->
                        val i = android.content.Intent(this, QueueActivity::class.java)
                        i.putExtra("projectId", p.id)
                        i.putExtra("title", p.name)
                        startActivity(i)
                    }
                }
            } catch (e: Exception) {
                runOnUiThread {
                    Toast.makeText(this, e.message ?: "Ошибка загрузки", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }
}
