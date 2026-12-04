import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import { IconPlus, IconTrash, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

const STICKY_COLORS = [
  { key: "yellow", bg: "#FFFDE7", border: "#F9E04B", text: "#5A4A00" },
  { key: "pink",   bg: "#FCE4EC", border: "#F48FB1", text: "#880E4F" },
  { key: "blue",   bg: "#E3F2FD", border: "#90CAF9", text: "#0D47A1" },
  { key: "green",  bg: "#E8F5E9", border: "#A5D6A7", text: "#1B5E20" },
  { key: "purple", bg: "#F3E5F5", border: "#CE93D8", text: "#4A148C" },
  { key: "orange", bg: "#FFF3E0", border: "#FFCC80", text: "#BF360C" },
];

function colorOf(key) {
  return STICKY_COLORS.find(c => c.key === key) || STICKY_COLORS[0];
}

function todayISO() { return new Date().toISOString().slice(0, 10); }

export default function Tasks({ uid }) {
  const [tasks, setTasks]           = useState([]);
  const [modal, setModal]           = useState(false);
  const [text, setText]             = useState("");
  const [color, setColor]           = useState("yellow");
  const [dueDate, setDueDate]       = useState("");
  const [busy, setBusy]             = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [filter, setFilter]         = useState("all");

  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, "tasks"),
      where("uid", "==", uid),
    );
    return onSnapshot(q, snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => (b.createdAt?.seconds ?? 0) - (a.createdAt?.seconds ?? 0));
      setTasks(docs);
    });
  }, [uid]);

  function openNew() { setText(""); setColor("yellow"); setDueDate(""); setModal(true); }

  async function save() {
    if (!text.trim()) return;
    setBusy(true);
    try {
      await addDoc(collection(db, "tasks"), {
        uid, text: text.trim(), color,
        dueDate: dueDate || null,
        done: false,
        createdAt: serverTimestamp(),
      });
      setModal(false);
    } finally { setBusy(false); }
  }

  async function toggleDone(task) {
    await updateDoc(doc(db, "tasks", task.id), { done: !task.done });
  }

  const today = todayISO();
  const filtered = tasks.filter(t =>
    filter === "all" ? true : filter === "done" ? t.done : !t.done,
  );

  const counts = {
    all: tasks.length,
    active: tasks.filter(t => !t.done).length,
    done: tasks.filter(t => t.done).length,
  };

  return (
    <div>
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Tasks</h1>
        </div>
        <button className="btn primary" onClick={openNew}>
          <IconPlus size={14} /> Add task
        </button>
      </div>

      {/* Filter pills */}
      <div className="ws-filter-pills">
        {["all", "active", "done"].map(f => (
          <button key={f} className={`ws-pill${filter === f ? " ws-pill--active" : ""}`} onClick={() => setFilter(f)}>
            {f.charAt(0).toUpperCase() + f.slice(1)}
            <span className="ws-pill-count">{counts[f]}</span>
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div style={{ color: "var(--muted)", fontSize: 14, padding: "32px 0" }}>
          {filter === "done" ? "No completed tasks yet." : filter === "active" ? "All caught up! 🎉" : "No tasks yet — add your first one."}
        </div>
      ) : (
        <div className="ws-tasks-grid">
          {filtered.map(task => {
            const c = colorOf(task.color);
            const overdue = task.dueDate && task.dueDate < today && !task.done;
            return (
              <div key={task.id}
                className={`ws-sticky${task.done ? " ws-sticky--done" : ""}`}
                style={{ background: c.bg, borderColor: c.border }}>
                <div className="ws-sticky-body" style={{ color: c.text }}>{task.text}</div>
                {task.dueDate && (
                  <div className="ws-sticky-due" style={{ color: overdue ? "var(--danger)" : c.text, opacity: .8 }}>
                    {overdue ? "⚑ Overdue · " : "📅 "}{task.dueDate}
                  </div>
                )}
                <div className="ws-sticky-footer">
                  <label className="ws-sticky-check" style={{ color: c.text }}>
                    <input type="checkbox" checked={!!task.done} onChange={() => toggleDone(task)} />
                    {task.done ? "Done" : "Mark done"}
                  </label>
                  <button className="ws-sticky-del" onClick={() => setConfirmDel(task)}>
                    <IconTrash size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* ── New task modal ── */}
      {modal && createPortal(
        <div className="modal open" onClick={() => setModal(false)}>
          <div className="modalbox" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <h2>New task</h2>
            <div className="formgrid" style={{ gridTemplateColumns: "1fr" }}>
              <div className="field full">
                <label>Task</label>
                <textarea autoFocus value={text} onChange={e => setText(e.target.value)}
                  placeholder="What needs to be done?" rows={3}
                  style={{ resize: "none", fontFamily: "inherit" }} />
              </div>
              <div className="field full">
                <label>Due date (optional)</label>
                <input type="date" value={dueDate} onChange={e => setDueDate(e.target.value)} />
              </div>
              <div className="field full">
                <label>Colour</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 2 }}>
                  {STICKY_COLORS.map(c => (
                    <button key={c.key} type="button" onClick={() => setColor(c.key)}
                      style={{
                        width: 28, height: 28, borderRadius: 6, cursor: "pointer",
                        background: c.bg, border: `2px solid ${c.border}`,
                        outline: color === c.key ? `2.5px solid ${c.text}` : "none",
                        outlineOffset: 2,
                      }} />
                  ))}
                </div>
              </div>
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setModal(false)}>Cancel</button>
              <button className="btn primary" onClick={save} disabled={busy || !text.trim()}>
                {busy ? "Adding…" : "Add task"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ── Delete confirm ── */}
      {confirmDel && (
        <ConfirmDialog
          open
          danger
          message="Delete this task? This cannot be undone."
          onConfirm={async () => { await deleteDoc(doc(db, "tasks", confirmDel.id)); setConfirmDel(null); }}
          onCancel={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
