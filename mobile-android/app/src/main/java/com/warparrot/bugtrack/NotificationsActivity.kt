package com.warparrot.bugtrack

import android.content.Intent
import android.os.Bundle
import android.view.View
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView

class NotificationsActivity : AppCompatActivity() {
    private lateinit var list: RecyclerView
    private lateinit var empty: TextView

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_notifications)
        setTitle(R.string.notifications)

        list = findViewById(R.id.list)
        empty = findViewById(R.id.empty)
        list.layoutManager = LinearLayoutManager(this)
        load()
    }

    private fun load() {
        Thread {
            try {
                val arr = Api.get("/notifications").getJSONArray("notifications")
                val items = (0 until arr.length()).map { Notification.from(arr.getJSONObject(it)) }
                runOnUiThread {
                    empty.visibility = if (items.isEmpty()) View.VISIBLE else View.GONE
                    list.adapter = NotificationsAdapter(items) { n ->
                        if (!n.isRead) {
                            Thread {
                                try { Api.post("/notifications/${n.id}/read") } catch (_: Exception) {}
                                runOnUiThread { load() }
                            }.start()
                        } else if (n.ticketId != null) {
                            val i = Intent(this, TicketActivity::class.java)
                            i.putExtra("ticketId", n.ticketId)
                            startActivity(i)
                        }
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
