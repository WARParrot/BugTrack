package com.warparrot.bugtrack

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class NotificationsAdapter(
    private val items: List<Notification>,
    private val onClick: (Notification) -> Unit
) : RecyclerView.Adapter<NotificationsAdapter.VH>() {

    class VH(v: View) : RecyclerView.ViewHolder(v) {
        val message: TextView = v.findViewById(R.id.message)
        val at: TextView = v.findViewById(R.id.at)
        val unread: View = v.findViewById(R.id.unread)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = VH(
        LayoutInflater.from(parent.context).inflate(R.layout.item_notification, parent, false)
    )

    override fun getItemCount() = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val n = items[position]
        h.message.text = n.message
        h.at.text = formatDate(n.at)
        h.unread.visibility = if (n.isRead) View.GONE else View.VISIBLE
        h.itemView.alpha = if (n.isRead) 0.6f else 1f
        h.itemView.setOnClickListener { onClick(n) }
    }
}
