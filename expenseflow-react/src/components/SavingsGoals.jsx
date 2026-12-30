import { useState, useMemo, useEffect } from "react";
import { money } from "../helpers";
import { IconPlus, IconEdit, IconTrash } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./Toast";

// ── Color palette ─────────────────────────────────────────────────────────────
const GOAL_COLORS = {
  emerald: { grad: "linear-gradient(135deg,#0f9d6e,#34d399)", accent: "#0f9d6e", bg: "#e6f7ef" },
  indigo:  { grad: "linear-gradient(135deg,#5a6bf0,#7c8cff)", accent: "#4a5adf", bg: "#eef0ff" },
  amber:   { grad: "linear-gradient(135deg,#d97706,#f59e0b)", accent: "#d97706", bg: "#fff7ed" },
  crimson: { grad: "linear-gradient(135deg,#be123c,#f43f5e)", accent: "#be123c", bg: "#fdeaea" },
  ocean:   { grad: "linear-gradient(135deg,#0e7cc4,#38bdf8)", accent: "#0e7cc4", bg: "#e0f2fe" },
  violet:  { grad: "linear-gradient(135deg,#7c3aed,#a78bfa)", accent: "#7c3aed", bg: "#f5f3ff" },
  teal:    { grad: "linear-gradient(135deg,#0d9488,#2dd4bf)", accent: "#0d9488", bg: "#ccfbf1" },
  rose:    { grad: "linear-gradient(135deg,#e11d63,#fb7185)", accent: "#e11d63", bg: "#fff1f2" },
};

// ── Emoji icon presets ────────────────────────────────────────────────────────
const ICON_PRESETS = ["🎯","🏠","🚗","✈️","💍","🎓","💊","🏖️","🛍️","📱","💻","🏋️","🌱","💰","🏦","🎁","🏥","📚"];

// ── Date helpers ──────────────────────────────────────────────────────────────
function daysUntil(isoDate) {
  if (!isoDate) return null;
  const diff = new Date(isoDate) - new Date();
  return Math.ceil(diff / 86400000);
}

function fmtDate(iso) {
  if (!iso) return null;
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function monthsBetween(isoDate) {
  if (!isoDate) return null;
  const now  = new Date();
  const end  = new Date(isoDate);
  return (end.getFullYear() - now.getFullYear()) * 12 + (end.getMonth() - now.getMonth());
}

function timeAgo(ts) {
  if (!ts) return null;
  const ms   = typeof ts === "number" ? ts : ts.toMillis ? ts.toMillis() : ts.seconds * 1000;
  const diff  = Date.now() - ms;
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(ms).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

// ── Eye icon (open / closed) ──────────────────────────────────────────────────
function EyeIcon({ visible, size = 14 }) {
  if (visible) return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ── Add / Edit modal ──────────────────────────────────────────────────────────
function GoalModal({ open, initial, onClose, onSave }) {
  const blank = { name: "", targetAmount: "", savedAmount: "", targetDate: "", color: "emerald", icon: "🎯", note: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(initial ? {
      name:         initial.name         || "",
      targetAmount: String(initial.targetAmount || ""),
      savedAmount:  String(initial.savedAmount  || ""),
      targetDate:   initial.targetDate   || "",
      color:        initial.color        || "emerald",
      icon:         initial.icon         || "🎯",
      note:         initial.note         || "",
    } : blank);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  const cp = GOAL_COLORS[form.color] || GOAL_COLORS.emerald;

  return (
    <div className="modal open">
      <div className="modalbox">
        <h2>{initial ? "Edit Goal" : "New Savings Goal"}</h2>
        <form onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try { await onSave(form); onClose(); } finally { setBusy(false); }
        }}>
          <div className="formgrid">

            {/* Icon picker */}
            <div className="field full">
              <label>Icon</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                {ICON_PRESETS.map((ic) => (
                  <button
                    key={ic} type="button"
                    onClick={() => f("icon", ic)}
                    style={{
                      fontSize: 20, background: form.icon === ic ? cp.bg : "var(--card)",
                      border: `2px solid ${form.icon === ic ? cp.accent : "var(--line)"}`,
                      borderRadius: 10, width: 40, height: 40, cursor: "pointer",
                      transition: "all .15s",
                    }}
                  >
                    {ic}
                  </button>
                ))}
              </div>
            </div>

            <div className="field full">
              <label>Goal Name</label>
              <input value={form.name} onChange={(e) => f("name", e.target.value)}
                placeholder="e.g. Emergency Fund, New Car, Dream Vacation" required />
            </div>

            <div className="field">
              <label>Target Amount (₱)</label>
              <input type="number" min="1" step="any" value={form.targetAmount}
                onChange={(e) => f("targetAmount", e.target.value)}
                placeholder="100000" required />
            </div>

            <div className="field">
              <label>Already Saved (₱)</label>
              <input type="number" min="0" step="any" value={form.savedAmount}
                onChange={(e) => f("savedAmount", e.target.value)}
                placeholder="0" />
            </div>

            <div className="field">
              <label>Target Date (optional)</label>
              <input type="date" value={form.targetDate}
                onChange={(e) => f("targetDate", e.target.value)} />
            </div>

            {/* Color picker */}
            <div className="field">
              <label>Color</label>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 2 }}>
                {Object.entries(GOAL_COLORS).map(([k, { grad }]) => (
                  <button
                    key={k} type="button"
                    onClick={() => f("color", k)}
                    style={{
                      width: 26, height: 26, borderRadius: 8,
                      background: grad, border: form.color === k ? "3px solid var(--text)" : "2px solid transparent",
                      cursor: "pointer", transition: "border .15s",
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="field full">
              <label>Note (optional)</label>
              <input value={form.note ?? ""} onChange={(e) => f("note", e.target.value)}
                placeholder="e.g. For the house down payment" maxLength={200} />
            </div>
          </div>

          {/* Live preview */}
          {form.name && form.targetAmount && (
            <div style={{
              marginTop: 14, padding: "12px 16px", borderRadius: 12,
              background: cp.bg, border: `1px solid ${cp.accent}44`,
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <span style={{ fontSize: 20 }}>{form.icon}</span>
                <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{form.name}</span>
              </div>
              <div style={{ height: 8, background: "rgba(0,0,0,.08)", borderRadius: 8, overflow: "hidden" }}>
                <div style={{
                  height: "100%", borderRadius: 8,
                  background: cp.grad,
                  width: `${Math.min(100, ((Number(form.savedAmount) || 0) / (Number(form.targetAmount) || 1)) * 100)}%`,
                  transition: "width .3s",
                }} />
              </div>
            </div>
          )}

          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Saving…" : initial ? "Save Changes" : "Create Goal"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ── Individual goal card ──────────────────────────────────────────────────────
function GoalCard({ goal, onEdit, onDelete, onContribute, visible, onToggle }) {
  const [contribInput, setContribInput] = useState("");
  const [adding, setAdding] = useState(false);

  const cp      = GOAL_COLORS[goal.color] || GOAL_COLORS.emerald;
  const saved   = goal.savedAmount   || 0;
  const target  = goal.targetAmount  || 1;
  const pct     = Math.min(100, (saved / target) * 100);
  const done    = saved >= target;
  const days    = daysUntil(goal.targetDate);
  const months  = monthsBetween(goal.targetDate);
  const monthly = months > 0 ? (target - saved) / months : null;
  const onTrack = monthly !== null && monthly > 0;

  async function handleContrib(e) {
    e.preventDefault();
    const amt = parseFloat(contribInput);
    if (!amt || amt <= 0) return;
    setAdding(true);
    try {
      await onContribute(goal.id, amt);
      setContribInput("");
    } finally { setAdding(false); }
  }

  return (
    <div className="card" style={{
      padding: 0, overflow: "hidden",
      borderTop: `3px solid ${cp.accent}`,
      transition: "transform .2s, box-shadow .2s",
    }}
      onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; e.currentTarget.style.boxShadow = "var(--shadow-md)"; }}
      onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.boxShadow = ""; }}
    >
      <div style={{ padding: "16px 18px" }}>

        {/* Header */}
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, marginBottom: 14 }}>
          <div style={{
            width: 40, height: 40, borderRadius: 10, flexShrink: 0,
            background: cp.bg, display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 20,
          }}>
            {goal.icon || "🎯"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{
              fontWeight: 800, fontSize: 14, color: "var(--text)",
              whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis",
            }}>
              {goal.name}
            </div>
            {goal.note && (
              <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 2 }}>{goal.note}</div>
            )}
          </div>
          {done && (
            <span style={{
              fontSize: 10, fontWeight: 700, padding: "3px 8px", borderRadius: 20,
              background: "var(--good-bg)", color: "var(--good)",
              border: "1px solid #bbf7d0", whiteSpace: "nowrap",
            }}>
              ✓ Done
            </span>
          )}
          <div style={{ display: "flex", gap: 2, flexShrink: 0 }}>
            {/* Eye toggle */}
            <button onClick={(e) => { e.stopPropagation(); onToggle(); }} title={visible ? "Hide details" : "Show details"}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: "4px 5px", borderRadius: 6, lineHeight: 1, transition: "color .12s, background .12s" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; e.currentTarget.style.background = "var(--accent-bg)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; e.currentTarget.style.background = "none"; }}>
              <EyeIcon visible={visible} size={13} />
            </button>
            <button onClick={() => onEdit(goal)} title="Edit"
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: "4px 5px", borderRadius: 6, lineHeight: 1, transition: "color .12s, background .12s" }}
              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; e.currentTarget.style.background = "var(--accent-bg)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; e.currentTarget.style.background = "none"; }}>
              <IconEdit size={13} />
            </button>
            <button onClick={() => onDelete(goal)} title="Delete"
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: "4px 5px", borderRadius: 6, lineHeight: 1, transition: "background .12s" }}
              onMouseEnter={(e) => e.currentTarget.style.background = "var(--danger-bg)"}
              onMouseLeave={(e) => e.currentTarget.style.background = "none"}>
              <IconTrash size={13} />
            </button>
          </div>
        </div>

        {/* Amounts */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 8 }}>
          <div>
            <span style={{ fontWeight: 800, fontSize: 18, color: cp.accent }}>{visible ? money(saved) : "•••••"}</span>
            <span style={{ fontSize: 12, color: "var(--muted)", marginLeft: 4 }}>saved</span>
          </div>
          <div style={{ textAlign: "right" }}>
            <span style={{ fontSize: 12, color: "var(--muted)" }}>of </span>
            <span style={{ fontWeight: 700, fontSize: 14, color: "var(--text)" }}>{visible ? money(target) : "•••••"}</span>
          </div>
        </div>

        {/* Progress bar */}
        <div style={{ position: "relative", height: 10, background: "var(--line)", borderRadius: 10, overflow: "hidden", marginBottom: 10 }}>
          <div style={{
            position: "absolute", left: 0, top: 0, bottom: 0,
            width: visible ? `${pct}%` : "0%", borderRadius: 10,
            background: done ? "var(--good)" : cp.grad,
            transition: "width .6s cubic-bezier(.4,0,.2,1)",
          }} />
        </div>

        {/* Percentage + remaining */}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginBottom: 12 }}>
          <span style={{ fontWeight: 700, color: done ? "var(--good)" : cp.accent }}>
            {visible ? `${pct.toFixed(1)}% complete` : "•••"}
          </span>
          {!done && <span>{visible ? money(target - saved) : "•••••"} remaining</span>}
        </div>

        {/* Target date + projection */}
        {goal.targetDate && (
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "8px 10px", borderRadius: 8,
            background: days !== null && days < 0 ? "var(--danger-bg)" : "var(--accent-bg)",
            marginBottom: 12, fontSize: 11,
          }}>
            <div>
              <div style={{ fontWeight: 600, color: "var(--text)" }}>🎯 {fmtDate(goal.targetDate)}</div>
              {monthly !== null && !done && visible && (
                <div style={{ color: "var(--muted)", marginTop: 2 }}>
                  {money(monthly)}/mo needed
                </div>
              )}
            </div>
            <div style={{ textAlign: "right" }}>
              {days !== null && (
                <div style={{ fontWeight: 700, color: days < 0 ? "var(--danger)" : days < 30 ? "var(--warn)" : "var(--muted)" }}>
                  {days < 0 ? `${Math.abs(days)}d overdue` : days === 0 ? "Due today!" : `${days}d left`}
                </div>
              )}
              {onTrack && !done && visible && (
                <div style={{ fontSize: 10, color: "var(--good)", fontWeight: 600, marginTop: 2 }}>on track</div>
              )}
            </div>
          </div>
        )}

        {/* Quick contribution */}
        {!done && (
          <form onSubmit={handleContrib} style={{ display: "flex", gap: 6 }}>
            <input
              type="number" min="1" step="any"
              value={contribInput}
              onChange={(e) => setContribInput(e.target.value)}
              placeholder="Add funds…"
              style={{ flex: 1, fontSize: 12, padding: "7px 10px" }}
            />
            <button className="btn primary" type="submit" disabled={adding || !contribInput}
              style={{ padding: "7px 14px", fontSize: 12, whiteSpace: "nowrap" }}>
              {adding ? "…" : "+ Add"}
            </button>
          </form>
        )}

        {/* Last updated */}
        {goal.updatedAt && (
          <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 8, textAlign: "right" }}>
            Updated {timeAgo(goal.updatedAt)}
          </div>
        )}
      </div>
    </div>
  );
}

export default function SavingsGoals({ goals, loading, onAdd, onUpdate, onDelete, onContribute }) {
  const toast = useToast();
  const [modalOpen, setModalOpen]   = useState(false);
  const [editGoal,  setEditGoal]    = useState(null);
  const [delGoal,   setDelGoal]     = useState(null);

  // ── Visibility (hidden by default) ─────────────────────────────────────────
  const [showAll,  setShowAll]  = useState(false);
  const [revealed, setRevealed] = useState({});
  const isVisible  = (id) => showAll || !!revealed[id];
  const toggleCard = (id) => setRevealed(p => ({ ...p, [id]: !p[id] }));
  const toggleAll  = () => { setRevealed({}); setShowAll(p => !p); };

  // Sort: in-progress first by % complete desc, then done
  const sorted = useMemo(() => {
    const active = goals.filter((g) => (g.savedAmount || 0) < (g.targetAmount || 1))
      .sort((a, b) => {
        const pa = (a.savedAmount || 0) / (a.targetAmount || 1);
        const pb = (b.savedAmount || 0) / (b.targetAmount || 1);
        return pb - pa;
      });
    const done = goals.filter((g) => (g.savedAmount || 0) >= (g.targetAmount || 1));
    return [...active, ...done];
  }, [goals]);

  // KPIs
  const totalSaved   = goals.reduce((s, g) => s + (g.savedAmount   || 0), 0);
  const totalTarget  = goals.reduce((s, g) => s + (g.targetAmount  || 0), 0);
  const doneCount    = goals.filter((g) => (g.savedAmount || 0) >= (g.targetAmount || 1)).length;
  const activeCount  = goals.length - doneCount;
  const overallPct   = totalTarget > 0 ? Math.min(100, (totalSaved / totalTarget) * 100) : 0;

  async function handleSave(form) {
    if (editGoal) {
      await onUpdate(editGoal.id, form);
      toast.success("Goal updated.");
    } else {
      await onAdd(form);
      toast.success(`"${form.name}" goal created.`);
    }
  }

  async function handleDelete() {
    await onDelete(delGoal.id);
    toast.success(`"${delGoal.name}" removed.`);
    setDelGoal(null);
  }

  if (loading) return <div className="loading">Loading goals…</div>;

  return (
    <div>
      {/* ── Page header ── */}
      <div className="ws-page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="ws-page-eyebrow">Finance</div>
          <h1 className="ws-page-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              width: 36, height: 36, borderRadius: 10,
              background: "linear-gradient(135deg,#0f9d6e,#34d399)",
              boxShadow: "0 4px 14px rgba(15,157,110,.35)",
              fontSize: 18, flexShrink: 0,
            }}>🎯</span>
            Savings Goals
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted)", maxWidth: 480 }}>
            Set targets, track contributions, and watch your progress grow.
          </p>
        </div>
        <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
          <button className="btn secondary" onClick={toggleAll}
            style={{ display: "flex", alignItems: "center", gap: 6 }}
            title={showAll ? "Hide all values" : "Show all values"}>
            <EyeIcon visible={showAll} size={14} />
            {showAll ? "Hide all" : "Show all"}
          </button>
          <button className="btn primary" onClick={() => { setEditGoal(null); setModalOpen(true); }}>
            <IconPlus size={14} /> New Goal
          </button>
        </div>
      </div>

      {/* ── KPIs ── */}
      {goals.length > 0 && (
        <>
          <div className="grid" style={{ marginBottom: 16 }}>
            <div className="card kpi kpi-accent">
              <div className="label">Total Saved</div>
              <div className="value">{showAll ? money(totalSaved) : "₱•••••"}</div>
              <small>across {goals.length} goal{goals.length !== 1 ? "s" : ""}</small>
            </div>
            <div className="card kpi">
              <div className="label">Total Target</div>
              <div className="value">{showAll ? money(totalTarget) : "₱•••••"}</div>
              <small>{showAll ? `${overallPct.toFixed(1)}% overall` : "— overall"}</small>
            </div>
            <div className="card kpi">
              <div className="label">In Progress</div>
              <div className="value">{activeCount}</div>
              <small>active goal{activeCount !== 1 ? "s" : ""}</small>
            </div>
            <div className="card kpi">
              <div className="label">Completed</div>
              <div className="value" style={{ color: "var(--good)" }}>{doneCount}</div>
              <small>goal{doneCount !== 1 ? "s" : ""} reached 🎉</small>
            </div>
          </div>

          {/* Overall progress bar */}
          <div className="card" style={{ padding: "14px 18px", marginBottom: 20 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
              <span style={{ fontWeight: 700, fontSize: 13 }}>Overall progress</span>
              <span style={{ fontWeight: 800, fontSize: 13, color: "var(--accent)" }}>
                {showAll ? `${overallPct.toFixed(1)}%` : "•••"}
              </span>
            </div>
            <div style={{ height: 12, background: "var(--line)", borderRadius: 12, overflow: "hidden" }}>
              <div style={{
                height: "100%", borderRadius: 12,
                background: "var(--accent-grad)",
                width: showAll ? `${overallPct}%` : "0%",
                transition: "width .6s cubic-bezier(.4,0,.2,1)",
              }} />
            </div>
            <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "var(--muted)", marginTop: 5 }}>
              <span>{showAll ? money(totalSaved) : "•••••"} saved</span>
              <span>{showAll ? money(totalTarget - totalSaved) : "•••••"} remaining</span>
            </div>
          </div>
        </>
      )}

      {/* ── Goals grid ── */}
      {sorted.length > 0 ? (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 16 }}>
          {sorted.map((goal) => (
            <GoalCard
              key={goal.id}
              goal={goal}
              onEdit={(g) => { setEditGoal(g); setModalOpen(true); }}
              onDelete={setDelGoal}
              onContribute={onContribute}
              visible={isVisible(goal.id)}
              onToggle={() => toggleCard(goal.id)}
            />
          ))}
        </div>
      ) : (
        /* Empty state */
        <div className="card" style={{
          textAlign: "center", padding: "60px 20px",
          background: "linear-gradient(135deg, #e6f7ef 0%, var(--card) 100%)",
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: 18,
            background: "linear-gradient(135deg,#0f9d6e,#34d399)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 16px",
            fontSize: 28,
            boxShadow: "0 8px 24px rgba(15,157,110,.30)",
          }}>
            🎯
          </div>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8, color: "var(--text)" }}>
            No savings goals yet
          </div>
          <div style={{ fontSize: 13, color: "var(--muted)", maxWidth: 320, margin: "0 auto 20px", lineHeight: 1.5 }}>
            Create your first goal — whether it's an emergency fund, a vacation, or a down payment.
          </div>
          <button className="btn primary" onClick={() => { setEditGoal(null); setModalOpen(true); }}>
            <IconPlus size={14} /> Create your first goal
          </button>
        </div>
      )}

      {/* ── Modal ── */}
      <GoalModal
        open={modalOpen}
        initial={editGoal}
        onClose={() => { setModalOpen(false); setEditGoal(null); }}
        onSave={handleSave}
      />

      {/* ── Delete confirm ── */}
      <ConfirmDialog
        open={!!delGoal}
        danger
        title="Delete goal?"
        message={`"${delGoal?.name}" and all its progress will be permanently removed.`}
        confirmLabel="Delete"
        onConfirm={handleDelete}
        onCancel={() => setDelGoal(null)}
      />
    </div>
  );
}
