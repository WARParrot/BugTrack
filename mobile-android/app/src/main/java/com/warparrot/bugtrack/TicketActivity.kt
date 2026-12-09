package com.warparrot.bugtrack

import android.os.Bundle
import android.view.View
import android.widget.Button
import android.widget.EditText
import android.widget.TextView
import android.widget.Toast
import androidx.appcompat.app.AlertDialog
import androidx.appcompat.app.AppCompatActivity
import androidx.recyclerview.widget.LinearLayoutManager
import androidx.recyclerview.widget.RecyclerView
import org.json.JSONObject

class TicketActivity : AppCompatActivity() {
    private var ticketId = ""
    private lateinit var status: TextView
    private lateinit var meta: TextView
    private lateinit var desc: TextView
    private lateinit var steps: TextView
    private lateinit var commentsList: RecyclerView
    private lateinit var commentInput: EditText
    private lateinit var actionRow: View

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContentView(R.layout.activity_ticket)
        ticketId = intent.getStringExtra("ticketId") ?: ""

        status = findViewById(R.id.status)
        meta = findViewById(R.id.meta)
        desc = findViewById(R.id.desc)
        steps = findViewById(R.id.steps)
        commentsList = findViewById(R.id.comments)
        commentInput = findViewById(R.id.commentInput)
        actionRow = findViewById(R.id.actions)

        commentsList.layoutManager = LinearLayoutManager(this)

        findViewById<Button>(R.id.sendComment).setOnClickListener { sendComment() }
        mapOf(
            R.id.btnTake to "/take", R.id.btnReview to "/start-review",
            R.id.btnFix to "/submit-fix", R.id.btnClose to "/close",
            R.id.btnReopen to "/reopen", R.id.btnArchive to "/archive"
        ).forEach { (id, path) ->
            findViewById<Button>(id).setOnClickListener { act(path) }
        }
        load()
    }

    private fun load() {
        Thread {
            try {
                val t = Ticket.from(Api.get("/tickets/$ticketId").getJSONObject("ticket"))
                runOnUiThread { render(t) }
            } catch (e: Exception) {
                runOnUiThread {
                    Toast.makeText(this, e.message ?: "Ошибка загрузки", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private fun render(t: Ticket) {
        title = "#${t.number} ${t.title}"
        status.text = "${STATUS_RU[t.status]} · ${PRIORITY_RU[t.priority]}"
        meta.text = buildString {
            append("Сообщил: ${t.reporter}")
            append(" · Исполнитель: ${t.assignee ?: "—"}")
            t.deadline?.let { append(" · Дедлайн: $it") }
        }
        desc.text = t.description
        steps.visibility = if (t.steps.isBlank()) View.GONE else View.VISIBLE
        steps.text = getString(R.string.steps_prefix, t.steps)

        commentsList.adapter = CommentsAdapter(t.comments)
        actionRow.visibility = View.VISIBLE
    }

    private fun sendComment() {
        val text = commentInput.text.toString().trim()
        if (text.isBlank()) return
        commentInput.isEnabled = false
        Thread {
            try {
                Api.post("/tickets/$ticketId/comments", JSONObject().put("text", text))
                runOnUiThread {
                    commentInput.setText("")
                    commentInput.isEnabled = true
                    load()
                }
            } catch (e: Exception) {
                runOnUiThread {
                    commentInput.isEnabled = true
                    Toast.makeText(this, e.message ?: "Ошибка", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }

    private fun act(path: String) {
        var body: JSONObject? = null
        if (path == "/submit-fix") {
            val input = EditText(this)
            AlertDialog.Builder(this)
                .setTitle("Ссылка на MR")
                .setView(input)
                .setPositiveButton("Отправить") { _, _ ->
                    doAct(path, JSONObject().put("url", input.text.toString().trim()))
                }
                .setNegativeButton("Отмена", null)
                .show()
            return
        }
        if (path == "/close" || path == "/reopen") {
            val input = EditText(this)
            AlertDialog.Builder(this)
                .setTitle("Причина")
                .setView(input)
                .setPositiveButton("OK") { _, _ ->
                    body = if (input.text.isBlank()) null else JSONObject().put("reason", input.text.toString().trim())
                    doAct(path, body)
                }
                .setNegativeButton("Отмена", null)
                .show()
            return
        }
        doAct(path, null)
    }

    private fun doAct(path: String, body: JSONObject?) {
        Thread {
            try {
                Api.post("/tickets/$ticketId$path", body)
                runOnUiThread { load() }
            } catch (e: Exception) {
                runOnUiThread {
                    Toast.makeText(this, e.message ?: "Ошибка", Toast.LENGTH_LONG).show()
                }
            }
        }.start()
    }
}
