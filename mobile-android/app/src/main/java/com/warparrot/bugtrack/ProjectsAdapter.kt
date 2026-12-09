package com.warparrot.bugtrack

import android.view.LayoutInflater
import android.view.View
import android.view.ViewGroup
import android.widget.TextView
import androidx.recyclerview.widget.RecyclerView

class ProjectsAdapter(
    private val items: List<Project>,
    private val onClick: (Project) -> Unit
) : RecyclerView.Adapter<ProjectsAdapter.VH>() {

    class VH(v: View) : RecyclerView.ViewHolder(v) {
        val name: TextView = v.findViewById(R.id.name)
        val desc: TextView = v.findViewById(R.id.desc)
        val members: TextView = v.findViewById(R.id.members)
    }

    override fun onCreateViewHolder(parent: ViewGroup, viewType: Int) = VH(
        LayoutInflater.from(parent.context).inflate(R.layout.item_project, parent, false)
    )

    override fun getItemCount() = items.size

    override fun onBindViewHolder(h: VH, position: Int) {
        val p = items[position]
        h.name.text = p.name
        h.desc.text = p.description.ifBlank { "Без описания" }
        h.members.text = "Участников: ${p.members}"
        h.itemView.setOnClickListener { onClick(p) }
    }
}
