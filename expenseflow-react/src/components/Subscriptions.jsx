import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import ConfirmDialog from "./ConfirmDialog";
import { IconPlus, IconEdit, IconTrash } from "./Icons";

// ─── Constants ────────────────────────────────────────────────────────────────

const CYCLES = [
  { key: "monthly",  label: "Monthly",  short: "/ mo"  },
  { key: "yearly",   label: "Yearly",   short: "/ yr"  },
  { key: "weekly",   label: "Weekly",   short: "/ wk"  },
];

const CATEGORIES = [
  "Entertainment", "Music & Audio", "Cloud Storage", "Productivity",
  "News & Media",  "Gaming",        "Fitness & Health", "Education",
  "Shopping",      "Other",
];

const STATUSES = [
  { key: "active",    label: "Active",    color: "#22c55e" },
  { key: "paused",    label: "Paused",    color: "#f59e0b" },
  { key: "cancelled", label: "Cancelled", color: "#94a3b8" },
];

const PRESET_COLORS = [
  "#4a5adf", "#E50914", "#1DB954", "#f59e0b",
  "#7B1FA2", "#00897B", "#0288D1", "#e11d48",
  "#F57C00", "#6366f1",
];

const EMPTY_FORM = {
  name: "", amount: "", cycle: "monthly", category: "Entertainment",
  startDate: "", status: "active", color: "#4a5adf", note: "",
};

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function toMonthly(amount, cycle) {
  const n = Number(amount) || 0;
  if (cycle === "yearly") return n / 12;
  if (cycle === "weekly")  return (n * 52) / 12;
  return n;
}

function nextBillingDate(startDate, cycle) {
  if (!startDate) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const next  = new Date(startDate + "T00:00:00");
  while (next <= today) {
    if      (cycle === "monthly") next.setMonth(next.getMonth() + 1);
    else if (cycle === "yearly")  next.setFullYear(next.getFullYear() + 1);
    else if (cycle === "weekly")  next.setDate(next.getDate() + 7);
    else break;
  }
  return next.toISOString().slice(0, 10);
}

function daysUntil(isoDate) {
  if (!isoDate) return null;
  const today = new Date(); today.setHours(0,0,0,0);
  const target = new Date(isoDate + "T00:00:00");
  return Math.round((target - today) / 86400000);
}

function fmtDate(isoDate) {
  const [y, m, d] = isoDate.split("-").map(Number);
  return new Date(y, m-1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function money(n) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP", maximumFractionDigits: 2 }).format(n);
}

function statusOf(key) { return STATUSES.find(s => s.key === key) || STATUSES[0]; }
function cycleOf(key)  { return CYCLES.find(c => c.key === key)   || CYCLES[0];   }

// ─── Avatar ───────────────────────────────────────────────────────────────────

function SubAvatar({ name, color, size = 46 }) {
  return (
    <div className="sub-avatar" style={{
      width: size, height: size,
      background: color,
      boxShadow: `0 4px 14px ${color}55`,
    }}>
      {name.trim().charAt(0).toUpperCase() || "?"}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function Subscriptions({ uid }) {
  const [subs,       setSubs]       = useState([]);
  const [modal,      setModal]      = useState(null);  // null | "new" | "edit"
  const [form,       setForm]       = useState(EMPTY_FORM);
  const [editId,     setEditId]     = useState(null);
  const [busy,       setBusy]       = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [filter,     setFilter]     = useState("active");

  // ── Firestore ─────────────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "subscriptions"), where("uid", "==", uid));
    return onSnapshot(q, snap => {
      setSubs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [uid]);

  // ── Save ──────────────────────────────────────────────────────────────────
  async function handleSave() {
    if (!form.name.trim() || !form.amount) return;
    setBusy(true);
    try {
      const payload = {
        name:      form.name.trim(),
        amount:    Number(form.amount),
        cycle:     form.cycle,
        category:  form.category,
        startDate: form.startDate || todayISO(),
        status:    form.status,
        color:     form.color,
        note:      form.note.trim(),
      };
      if (modal === "new") {
        await addDoc(collection(db, "subscriptions"), { uid, ...payload, createdAt: serverTimestamp() });
      } else {
        await updateDoc(doc(db, "subscriptions", editId), payload);
      }
      setModal(null);
    } finally { setBusy(false); }
  }

  function openNew() {
    setForm({ ...EMPTY_FORM, startDate: todayISO() });
    setEditId(null);
    setModal("new");
  }

  function openEdit(sub) {
    setForm({
      name: sub.name, amount: String(sub.amount), cycle: sub.cycle,
      category: sub.category || "Entertainment", startDate: sub.startDate || todayISO(),
      status: sub.status || "active", color: sub.color || "#4a5adf", note: sub.note || "",
    });
    setEditId(sub.id);
    setModal("edit");
  }

  async function handleDelete() {
    await deleteDoc(doc(db, "subscriptions", confirmDel.id));
    setConfirmDel(null);
  }

  // ── Stats ─────────────────────────────────────────────────────────────────
  const activeSubs   = subs.filter(s => s.status === "active");
  const monthlyTotal = activeSubs.reduce((s, sub) => s + toMonthly(sub.amount, sub.cycle), 0);
  const yearlyTotal  = monthlyTotal * 12;

  // ── Filtered list ─────────────────────────────────────────────────────────
  const filtered = useMemo(() =>
    filter === "all" ? subs : subs.filter(s => (s.status || "active") === filter),
  [subs, filter]);

  const counts = useMemo(() => ({
    all:       subs.length,
    active:    subs.filter(s => (s.status || "active") === "active").length,
    paused:    subs.filter(s => s.status === "paused").length,
    cancelled: subs.filter(s => s.status === "cancelled").length,
  }), [subs]);

  return (
    <div>

      {/* ── Header ── */}
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Finance</div>
          <h1 className="ws-page-title">Subscriptions</h1>
        </div>
        <button className="btn primary" onClick={openNew}>
          <IconPlus size={14} /> Add subscription
        </button>
      </div>

      {/* ── Summary strip ── */}
      <div className="tl-stats-row" style={{ marginBottom: 24 }}>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Monthly cost</div>
          <div className="tl-stat-value" style={{ fontSize: 22 }}>{money(monthlyTotal)}</div>
          <div className="tl-stat-sub">{activeSubs.length} active subscription{activeSubs.length !== 1 ? "s" : ""}</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Yearly cost</div>
          <div className="tl-stat-value" style={{ fontSize: 22 }}>{money(yearlyTotal)}</div>
          <div className="tl-stat-sub">Projected annual spend</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Total tracked</div>
          <div className="tl-stat-value">{subs.length}</div>
          <div className="tl-stat-sub">Across all statuses</div>
        </div>
      </div>

      {/* ── Filter pills ── */}
      <div className="ws-filter-pills" style={{ marginBottom: 20 }}>
        {[
          { key: "active",    label: "Active"    },
          { key: "paused",    label: "Paused"    },
          { key: "cancelled", label: "Cancelled" },
          { key: "all",       label: "All"       },
        ].map(f => (
          <button key={f.key}
            className={`ws-pill${filter === f.key ? " ws-pill--active" : ""}`}
            onClick={() => setFilter(f.key)}>
            {f.label}
            <span className="ws-pill-count">{counts[f.key]}</span>
          </button>
        ))}
      </div>

      {/* ── Subscription list ── */}
      {filtered.length === 0 ? (
        <div className="tl-detail-empty" style={{ padding: "56px 0" }}>
          <svg width="48" height="48" viewBox="0 0 48 48" fill="none" stroke="var(--muted)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <path d="M6 16a6 6 0 1 0 2-4"/><path d="M6 8v4h4"/>
            <rect x="4" y="22" width="40" height="22" rx="3"/>
            <path d="M4 29h40"/>
          </svg>
          <span>{filter === "all" ? "No subscriptions yet — add your first one." : `No ${filter} subscriptions.`}</span>
        </div>
      ) : (
        <div className="sub-list">
          {filtered
            .slice()
            .sort((a, b) => toMonthly(b.amount, b.cycle) - toMonthly(a.amount, a.cycle))
            .map(sub => {
              const next    = nextBillingDate(sub.startDate, sub.cycle);
              const days    = daysUntil(next);
              const st      = statusOf(sub.status);
              const cyc     = cycleOf(sub.cycle);
              const monthly = toMonthly(sub.amount, sub.cycle);
              const urgent  = days !== null && days <= 7 && sub.status === "active";
              return (
                <div key={sub.id} className={`sub-card${sub.status === "cancelled" ? " sub-card--cancelled" : ""}`}>

                  {/* Avatar */}
                  <SubAvatar name={sub.name} color={sub.color || "#4a5adf"} />

                  {/* Info */}
                  <div className="sub-info">
                    <div className="sub-name">{sub.name}</div>
                    <div className="sub-meta">
                      <span className="sub-category">{sub.category || "Other"}</span>
                      {next && sub.status === "active" && (
                        <span className={`sub-next${urgent ? " sub-next--urgent" : ""}`}>
                          {days === 0 ? "Due today" : days === 1 ? "Due tomorrow" : `Due in ${days}d`}
                        </span>
                      )}
                    </div>
                    {sub.note && <div className="sub-note">{sub.note}</div>}
                  </div>

                  {/* Amount */}
                  <div className="sub-amount-col">
                    <div className="sub-amount">{money(sub.amount)}</div>
                    <div className="sub-cycle">{cyc.short}</div>
                    {sub.cycle !== "monthly" && (
                      <div className="sub-monthly">≈ {money(monthly)} / mo</div>
                    )}
                  </div>

                  {/* Status */}
                  <div className="sub-status-col">
                    <span className="sub-status-badge" style={{ background: st.color + "18", color: st.color }}>
                      {st.label}
                    </span>
                    {next && sub.status !== "cancelled" && (
                      <div className="sub-next-date">{fmtDate(next)}</div>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="sub-actions">
                    <button className="sub-action-btn" onClick={() => openEdit(sub)} title="Edit">
                      <IconEdit size={14} />
                    </button>
                    <button className="sub-action-btn sub-action-btn--del" onClick={() => setConfirmDel(sub)} title="Delete">
                      <IconTrash size={14} />
                    </button>
                  </div>

                </div>
              );
            })}
        </div>
      )}

      {/* ── Add / Edit modal ── */}
      {modal && createPortal(
        <div className="modal open" onClick={() => setModal(null)}>
          <div className="modalbox" style={{ maxWidth: 500 }} onClick={e => e.stopPropagation()}>
            <h2>{modal === "new" ? "Add subscription" : "Edit subscription"}</h2>

            <div className="formgrid">
              {/* Name */}
              <div className="field full">
                <label>Service name</label>
                <input autoFocus type="text" value={form.name}
                  onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                  placeholder="e.g. Netflix, Spotify, Google One" />
              </div>

              {/* Amount + Cycle */}
              <div className="field">
                <label>Amount</label>
                <input type="number" value={form.amount} min="0" step="0.01"
                  onChange={e => setForm(f => ({ ...f, amount: e.target.value }))}
                  placeholder="0.00" />
              </div>
              <div className="field">
                <label>Billing cycle</label>
                <select value={form.cycle} onChange={e => setForm(f => ({ ...f, cycle: e.target.value }))}>
                  {CYCLES.map(c => <option key={c.key} value={c.key}>{c.label}</option>)}
                </select>
              </div>

              {/* Category + Status */}
              <div className="field">
                <label>Category</label>
                <select value={form.category} onChange={e => setForm(f => ({ ...f, category: e.target.value }))}>
                  {CATEGORIES.map(c => <option key={c} value={c}>{c}</option>)}
                </select>
              </div>
              <div className="field">
                <label>Status</label>
                <select value={form.status} onChange={e => setForm(f => ({ ...f, status: e.target.value }))}>
                  {STATUSES.map(s => <option key={s.key} value={s.key}>{s.label}</option>)}
                </select>
              </div>

              {/* Start date */}
              <div className="field">
                <label>Start / billing date</label>
                <input type="date" value={form.startDate}
                  onChange={e => setForm(f => ({ ...f, startDate: e.target.value }))} />
              </div>

              {/* Color */}
              <div className="field full">
                <label>Color</label>
                <div style={{ display: "flex", gap: 8, flexWrap: "wrap", paddingTop: 4 }}>
                  {PRESET_COLORS.map(c => (
                    <button key={c} type="button"
                      onClick={() => setForm(f => ({ ...f, color: c }))}
                      style={{
                        width: 30, height: 30, borderRadius: 8, cursor: "pointer",
                        background: c, border: "2.5px solid transparent",
                        outline: form.color === c ? `2.5px solid ${c}` : "none",
                        outlineOffset: 3,
                        boxShadow: form.color === c ? `0 0 0 1px var(--card)` : "none",
                      }} />
                  ))}
                </div>
              </div>

              {/* Note */}
              <div className="field full">
                <label>Note <span style={{ color: "var(--muted)", fontWeight: 400 }}>(optional)</span></label>
                <input type="text" value={form.note}
                  onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                  placeholder="e.g. Family plan, shared with partner" />
              </div>
            </div>

            {/* Monthly preview */}
            {form.amount && form.cycle !== "monthly" && (
              <div style={{ background: "var(--accent-bg)", border: "1px solid var(--accent-soft)", borderRadius: 10, padding: "10px 14px", marginTop: 4, fontSize: 13, color: "var(--accent)", fontWeight: 600 }}>
                ≈ {money(toMonthly(form.amount, form.cycle))} / month
              </div>
            )}

            <div className="modalactions">
              <button className="btn secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn primary" onClick={handleSave}
                disabled={busy || !form.name.trim() || !form.amount}>
                {busy ? "Saving…" : modal === "new" ? "Add subscription" : "Save changes"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ── Delete confirm ── */}
      {confirmDel && (
        <ConfirmDialog
          open danger
          title={`Delete ${confirmDel.name}?`}
          message="This will permanently remove this subscription. This cannot be undone."
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setConfirmDel(null)}
        />
      )}

    </div>
  );
}
