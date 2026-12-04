import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import { IconPlus, IconEdit, IconTrash, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

function timeAgo(ts) {
  if (!ts) return "";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = Date.now() - d.getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  return days < 7
    ? `${days}d ago`
    : d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

export default function Notes({ uid }) {
  const [notes, setNotes]       = useState([]);
  const [modal, setModal]       = useState(null); // null | { mode, note? }
  const [viewNote, setViewNote] = useState(null);
  const [title, setTitle]       = useState("");
  const [body, setBody]         = useState("");
  const [busy, setBusy]         = useState(false);
  const [search, setSearch]     = useState("");
  const [confirmDel, setConfirmDel] = useState(null);

  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, "notes"),
      where("uid", "==", uid),
    );
    return onSnapshot(q, snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      docs.sort((a, b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
      setNotes(docs);
    });
  }, [uid]);

  function openNew()  { setTitle(""); setBody(""); setModal({ mode: "new" }); }
  function openEdit(n) { setTitle(n.title); setBody(n.body || ""); setModal({ mode: "edit", note: n }); }

  async function save() {
    if (!title.trim()) return;
    setBusy(true);
    try {
      if (modal.mode === "new") {
        await addDoc(collection(db, "notes"), {
          uid, title: title.trim(), body: body.trim(),
          createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, "notes", modal.note.id), {
          title: title.trim(), body: body.trim(), updatedAt: serverTimestamp(),
        });
      }
      setModal(null);
    } finally { setBusy(false); }
  }

  const filtered = notes.filter(n =>
    n.title.toLowerCase().includes(search.toLowerCase()) ||
    (n.body || "").toLowerCase().includes(search.toLowerCase()),
  );

  return (
    <div>
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Notes</h1>
        </div>
        <button className="btn primary" onClick={openNew}>
          <IconPlus size={14} /> New note
        </button>
      </div>

      <div className="ws-search-wrap">
        <svg className="ws-search-icon" width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
          <circle cx="6.5" cy="6.5" r="4.5"/><path d="M10.5 10.5l3 3"/>
        </svg>
        <input className="ws-search-input" value={search} onChange={e => setSearch(e.target.value)} placeholder="Search notes…" />
      </div>

      {filtered.length === 0 ? (
        <div style={{ color: "var(--muted)", fontSize: 14, padding: "32px 0" }}>
          {search ? "No notes match your search." : "No notes yet — create your first one."}
        </div>
      ) : (
        <div className="ws-notes-grid">
          {filtered.map(n => (
            <div key={n.id} className="ws-note-card" onClick={() => setViewNote(n)}>
              <div className="ws-note-title">{n.title}</div>
              {n.body && <div className="ws-note-preview">{n.body}</div>}
              <div className="ws-note-footer">
                <span className="ws-note-time">{timeAgo(n.updatedAt)}</span>
                <div className="ws-note-btns" onClick={e => e.stopPropagation()}>
                  <button onClick={() => openEdit(n)} title="Edit"><IconEdit size={13} /></button>
                  <button onClick={() => setConfirmDel(n)} title="Delete"><IconTrash size={13} /></button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── View note ── */}
      {viewNote && createPortal(
        <div className="modal open" onClick={() => setViewNote(null)}>
          <div className="modalbox" style={{ maxWidth: 600 }} onClick={e => e.stopPropagation()}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>{viewNote.title}</h2>
              <div style={{ display: "flex", gap: 6 }}>
                <button className="btn secondary" style={{ padding: "5px 12px" }}
                  onClick={() => { setViewNote(null); openEdit(viewNote); }}>
                  <IconEdit size={13} /> Edit
                </button>
                <button className="icon-btn" onClick={() => setViewNote(null)}><IconClose /></button>
              </div>
            </div>
            <div style={{ whiteSpace: "pre-wrap", fontSize: 14, lineHeight: 1.75, color: "var(--text)" }}>
              {viewNote.body || <span style={{ color: "var(--muted)" }}>No content.</span>}
            </div>
            <div style={{ marginTop: 16, fontSize: 12, color: "var(--muted)" }}>{timeAgo(viewNote.updatedAt)}</div>
          </div>
        </div>,
        document.body,
      )}

      {/* ── Create / Edit modal ── */}
      {modal && createPortal(
        <div className="modal open" onClick={() => setModal(null)}>
          <div className="modalbox" style={{ maxWidth: 560 }} onClick={e => e.stopPropagation()}>
            <h2>{modal.mode === "new" ? "New note" : "Edit note"}</h2>
            <div className="formgrid" style={{ gridTemplateColumns: "1fr" }}>
              <div className="field full">
                <label>Title</label>
                <input autoFocus value={title} onChange={e => setTitle(e.target.value)} placeholder="Note title…" />
              </div>
              <div className="field full">
                <label>Content</label>
                <textarea value={body} onChange={e => setBody(e.target.value)}
                  placeholder="Write anything…" rows={9}
                  style={{ resize: "vertical", fontFamily: "inherit" }} />
              </div>
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn primary" onClick={save} disabled={busy || !title.trim()}>
                {busy ? "Saving…" : "Save note"}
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
          message={`Delete "${confirmDel.title}"? This cannot be undone.`}
          onConfirm={async () => { await deleteDoc(doc(db, "notes", confirmDel.id)); setConfirmDel(null); }}
          onCancel={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
