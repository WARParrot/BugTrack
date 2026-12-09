package com.warparrot.bugtrack

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class TicketsAdapter(
    private val items: List<Ticket>,
    private val onClick: (Ticket) -> Unit
) : RecyclerView.Adapter<TicketsAdapter.VH>() {

    class VH(v: View) : RecyclerView.ViewHolder(v) {
        val number: TextView = v.findViewById(R.id.number)
        val title: TextView = v.findViewById(R.id.title)
        val status: TextView = v.findViewById(R.id.status)
        val priority: TextView = v.findViewById(R.id.priority)
        val assignee: TextView = v.findViewById(R.id.assignee)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = VH(
        LayoutInflater.from(parent.context).inflate(R.layout.item_ticket, parent, false)
    )

    override fun getItemCount() = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val t = items[position]
        h.number.text = "#${t.number}"
        h.title.text = t.title
        h.status.text = STATUS_RU[t.status] ?: t.status
        h.priority.text = PRIORITY_RU[t.priority] ?: t.priority
        h.assignee.text = t.assignee ?: "Не назначен"
        val res = h.itemView.context.resources
        val color = when (t.status) {
            "OPEN" -> R.color.statusOpen
            "IN_PROGRESS" -> R.color.statusProgress
            "READY_FOR_REVIEW" -> R.color.statusReview
            "REOPENED" -> R.color.statusReopened
            "CLOSED", "ARCHIVED" -> R.color.statusClosed
            else -> R.color.statusOpen
        }
        h.status.setTextColor(res.getColor(color, null))
        h.itemView.setOnClickListener { onClick(t) }
    }
}
