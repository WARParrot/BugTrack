package com.warparrot.bugtrack

import org.json.JSONArray
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

data class User(val id: String, val fullName: String, val email: String, val isAdmin: Boolean) {
    companion object {
        fun from(o: JSONObject) = User(o.getString("id"), o.getString("fullName"), o.getString("email"), o.getBoolean("isAdmin"))
    }
}

data class Project(val id: String, val name: String, val description: String, val members: Int) {
    companion object {
        fun from(o: JSONObject) = Project(o.getString("id"), o.getString("name"), o.getString("description"), o.getJSONArray("members").length())
    }
}

data class Comment(val id: String, val author: String, val text: String, val at: Date, val replies: List<Comment>)

data class Ticket(
    val id: String, val projectId: String, val number: Int, val title: String,
    val description: String, val steps: String, val status: String, val priority: String,
    val reporter: String, val assignee: String?, val deadline: String?, val comments: List<Comment>
) {
    companion object {
        fun from(o: JSONObject) = Ticket(
            id = o.getString("id"), projectId = o.getString("projectId"), number = o.getInt("number"),
            title = o.getString("title"), description = o.getString("description"),
            steps = o.optString("stepsToReproduce", ""), status = o.getString("status"),
            priority = o.getString("priority"), reporter = o.getJSONObject("reporter").getString("fullName"),
            assignee = o.optJSONObject("assignee")?.getString("fullName"),
            deadline = o.optJSONObject("deadline")?.optString("deadlineAt"),
            comments = parseComments(o.getJSONArray("comments"))
        )

        private fun parseComments(arr: JSONArray): List<Comment> {
            val list = mutableListOf<Comment>()
            for (i in 0 until arr.length()) {
                val c = arr.getJSONObject(i)
                list += Comment(
                    c.getString("id"), c.getJSONObject("author").getString("fullName"),
                    c.getString("text"), parseDate(c.getString("createdAt")), parseComments(c.getJSONArray("replies"))
                )
            }
            return list
        }
    }
}

data class Notification(val id: String, val message: String, val isRead: Boolean, val at: Date, val ticketId: String?) {
    companion object {
        fun from(o: JSONObject) = Notification(
            o.getString("id"), o.getString("message"), o.getBoolean("isRead"),
            parseDate(o.getString("createdAt")), o.optJSONObject("ticket")?.getString("id")
        )
    }
}

val STATUS_RU = mapOf(
    "OPEN" to "Открыт", "IN_PROGRESS" to "В работе", "READY_FOR_REVIEW" to "На ревью",
    "REOPENED" to "Переоткрыт", "CLOSED" to "Закрыт", "ARCHIVED" to "Архив"
)
val PRIORITY_RU = mapOf(
    "LOW" to "Низкий", "MEDIUM" to "Средний", "HIGH" to "Высокий", "CRITICAL" to "Критичный"
)

private val fmt = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss", Locale.ROOT)

fun parseDate(s: String): Date = try {
    fmt.parse(s.substring(0, 19)) ?: Date(0)
} catch (e: Exception) {
    Date(0)
}

fun formatDate(d: Date): String =
    SimpleDateFormat("dd.MM.yyyy HH:mm", Locale.getDefault()).format(d)
