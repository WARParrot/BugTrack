package com.warparrot.bugtrack

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import com.google.android.material.floatingactionbutton.FloatingActionButton

class QueueActivity : AppCompatActivity() {
    private lateinit var list: RecyclerView
    private lateinit var empty: TextView
    private var projectId = ""

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_queue)
        projectId = intent.getStringExtra("projectId") ?: ""
        title = intent.getStringExtra("title") ?: getString(R.string.queue)

        list = findViewById(R.id.list)
        empty = findViewById(R.id.empty)
        list.layoutManager = LinearLayoutManager(this)

        findViewById<FloatingActionButton>(R.id.fab).setOnClickListener {
            val i = Intent(this, NewTicketActivity::class.java)
            i.putExtra("projectId", projectId)
            startActivity(i)
        }
        load()
    }

    override fun onResume() {
        super.onResume()
        load()
    }

    private fun load() {
        Thread {
            try {
                val tickets = Api.get("/projects/$projectId/tickets").getJSONArray("tickets")
                val items = (0 until tickets.length()).map { Ticket.from(tickets.getJSONObject(it)) }
                runOnUiThread {
                    empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
                    list.adapter = TicketsAdapter(items) { t ->
                        val i = Intent(this, TicketActivity::class.java)
                        i.putExtra("ticketId", t.id)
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
