package com.warparrot.bugtrack

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class CommentsAdapter(private val items: List<Comment>) : RecyclerView.Adapter<CommentsAdapter.VH>() {
    class VH(v: View) : RecyclerView.ViewHolder(v) {
        val author: TextView = v.findViewById(R.id.author)
        val text: TextView = v.findViewById(R.id.text)
        val at: TextView = v.findViewById(R.id.at)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = VH(
        LayoutInflater.from(parent.context).inflate(R.layout.item_comment, parent, false)
    )

    override fun getItemCount() = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val c = items[position]
        val indent = if (c.id != items[position].id) 0 else 0
        h.author.text = c.author
        h.text.text = c.text
        h.at.text = formatDate(c.at)
        h.itemView.setPadding(if (c.text != items[position].text) indent else indent, 0, 0, 0)
    }
}
