import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { money } from "../helpers";
import { IconPlus, IconTrash, IconEdit, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import TravelPlanner from "./TravelPlanner";
import { IcoFlights, IcoWallet, IcoMapPin, IcoUser, IcoMembers } from "./TravelIcons";

const VIEW_LIMIT = 5;

// ── Category config ───────────────────────────────────────────────────────────
export const TRAVEL_CATEGORIES = [
  { key: "Food & Drinks",   color: "#f97316", icon: "food"      },
  { key: "Lodging",         color: "#4a5adf", icon: "lodging"   },
  { key: "Transport",       color: "#f59e0b", icon: "transport" },
  { key: "Tour / Activity", color: "#10b981", icon: "tour"      },
  { key: "Shopping",        color: "#ec4899", icon: "shopping"  },
  { key: "Others",          color: "#94a3b8", icon: "others"    },
];

// ── Category icon ─────────────────────────────────────────────────────────────
function TravelCatIcon({ type, size = 16 }) {
  const s = { width: size, height: size, display: "inline-block", flexShrink: 0 };
  const p = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round", strokeLinejoin: "round" };
  switch (type) {
    case "transport": return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <rect x="1" y="5" width="14" height="7" rx="2"/><path d="M4 12v2M12 12v2"/>
        <circle cx="4.5" cy="9" r="1" fill="currentColor" stroke="none"/>
        <circle cx="11.5" cy="9" r="1" fill="currentColor" stroke="none"/>
        <path d="M1 8h14M5 5V3a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/>
      </svg>
    );
    case "lodging": return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <path d="M1 7l7-5 7 5v7a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z"/><path d="M5.5 14V9h5v5"/>
      </svg>
    );
    case "food": return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <path d="M5 2v5a3 3 0 0 0 6 0V2"/><line x1="8" y1="7" x2="8" y2="14"/>
        <line x1="5" y1="4" x2="11" y2="4"/>
      </svg>
    );
    case "tour": return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <circle cx="8" cy="8" r="6"/>
        <path d="M8 2v2M8 12v2M2 8h2M12 8h2"/>
        <circle cx="8" cy="8" r="2" fill="currentColor" stroke="none"/>
      </svg>
    );
    case "shopping": return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <path d="M2 2h1.5l2 7h7l1.5-5H5"/>
        <circle cx="6.5" cy="12.5" r="1.2" fill="currentColor" stroke="none"/>
        <circle cx="11" cy="12.5" r="1.2" fill="currentColor" stroke="none"/>
      </svg>
    );
    default: return (
      <svg style={s} viewBox="0 0 16 16" {...p}>
        <circle cx="8" cy="8" r="6"/>
        <line x1="8" y1="5" x2="8" y2="8"/>
        <circle cx="8" cy="11" r="0.75" fill="currentColor" stroke="none"/>
      </svg>
    );
  }
}

function catColor(key) { return TRAVEL_CATEGORIES.find((c) => c.key === key)?.color || "#94a3b8"; }
function catIcon(key)  { return TRAVEL_CATEGORIES.find((c) => c.key === key)?.icon  || "others"; }
function fmtDate(d)    { return d ? new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) : "—"; }

// ── Add / Edit expense modal ──────────────────────────────────────────────────
function ExpenseModal({ open, initial, members = [], onSave, onClose }) {
  const blank = { cat: TRAVEL_CATEGORIES[0].key, desc: "", amount: "", date: new Date().toISOString().slice(0, 10), splitType: "shared", assignedTo: "" };
  const [form, setForm] = useState(initial || blank);
  const [busy, setBusy] = useState(false);
  const [err,  setErr]  = useState("");

  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line

  if (!open) return null;

  const field = (k, v) => setForm((f) => ({ ...f, [k]: v }));

  async function handleSubmit(e) {
    e.preventDefault();
    if (!form.amount || isNaN(Number(form.amount))) { setErr("Enter a valid amount."); return; }
    if (!form.date) { setErr("Pick a date."); return; }
    if (form.splitType === "individual" && !form.assignedTo) { setErr("Select who this expense is for."); return; }
    setBusy(true);
    try {
      await onSave({ cat: form.cat, desc: form.desc, amount: Number(form.amount), date: form.date, splitType: form.splitType, assignedTo: form.splitType === "individual" ? form.assignedTo : "" });
      onClose();
    } catch (er) { setErr(er.message); }
    finally { setBusy(false); }
  }

  return createPortal(
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(480px, 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>{initial ? "Edit Expense" : "Add Expense"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}><IconClose /></button>
        </div>
        {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
        <div className="formgrid">
          <div className="field">
            <label>Category</label>
            <select value={form.cat} onChange={(e) => field("cat", e.target.value)}>
              {TRAVEL_CATEGORIES.map((c) => <option key={c.key} value={c.key}>{c.key}</option>)}
            </select>
          </div>
          <div className="field">
            <label>Date</label>
            <input type="date" value={form.date} onChange={(e) => field("date", e.target.value)} required />
          </div>
          <div className="field full">
            <label>Description</label>
            <input value={form.desc} onChange={(e) => field("desc", e.target.value)} placeholder="e.g. Hotel check-in, Grab to airport…" />
          </div>
          <div className="field">
            <label>Amount</label>
            <input type="number" min="0" step="0.01" value={form.amount} onChange={(e) => field("amount", e.target.value)} placeholder="0.00" required autoFocus />
          </div>
          <div className="field full">
            <label>Split</label>
            <div style={{ display: "flex", borderRadius: 8, overflow: "hidden", border: "1px solid var(--line)" }}>
              {[
                { val: "shared",     label: "Shared" },
                { val: "individual", label: "Individual" },
              ].map(({ val, label }) => (
                <button key={val} type="button" onClick={() => field("splitType", val)}
                  style={{ flex: 1, padding: "9px 0", fontSize: 13, fontWeight: 600, border: "none", cursor: "pointer",
                    background: form.splitType === val ? "var(--accent)" : "var(--card)",
                    color: form.splitType === val ? "#fff" : "var(--muted)" }}>
                  {label}
                </button>
              ))}
            </div>
          </div>
          {form.splitType === "individual" && (
            <div className="field full">
              <label>Assigned to</label>
              <select value={form.assignedTo} onChange={(e) => field("assignedTo", e.target.value)} required>
                <option value="">— select person —</option>
                {members.map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
            </div>
          )}
        </div>
        <div className="modalactions">
          <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
          <button type="button" className="btn primary" disabled={busy} onClick={handleSubmit}>
            {busy ? "Saving…" : initial ? "Save changes" : "Add expense"}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
}

// ── Trip selector ─────────────────────────────────────────────────────────────
function TripSelector({ trips, onSelect, onCreate }) {
  const [creating, setCreating] = useState(false);
  const [name,     setName]     = useState("");
  const [dest,     setDest]     = useState("");
  const [busy,     setBusy]     = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setBusy(true);
    try { await onCreate(name.trim(), dest.trim()); setName(""); setDest(""); setCreating(false); }
    catch (err) { alert(err.message); }
    finally { setBusy(false); }
  }

  return (
    <div>
      <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 14 }}>
        Track expenses per trip and split costs across companions.
      </p>

      {trips.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
          {trips.map((t) => {
            const members = 1 + (t.memberEmails?.length || 0) + (t.guestNames?.length || 0);
            return (
              <button key={t.id}
                style={{ textAlign: "left", cursor: "pointer", display: "flex", alignItems: "center", gap: 14,
                  padding: "16px 18px", border: "1px solid var(--line)", background: "var(--card)",
                  borderRadius: "var(--radius)", width: "100%", transition: "box-shadow .18s, transform .12s var(--ease)" }}
                onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-1px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.boxShadow = ""; e.currentTarget.style.transform = ""; }}
                onClick={() => onSelect(t.id)}>
                {/* Plane icon */}
                <div style={{ width: 42, height: 42, borderRadius: 10, background: "var(--accent-bg)", color: "var(--accent)", display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                  <IcoFlights size={20} />
                </div>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontWeight: 800, fontSize: 15, color: "var(--text)" }}>{t.name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 3, display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                    {t.destination && <span style={{ display: "flex", alignItems: "center", gap: 4 }}><IcoMapPin size={12} /> {t.destination}</span>}
                    <span>{members} member{members !== 1 ? "s" : ""}</span>
                  </div>
                </div>
                <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--accent)", fontWeight: 700, flexShrink: 0 }}>Open <IcoFlights size={12} /></span>
              </button>
            );
          })}
        </div>
      )}

      {!creating ? (
        <button className="btn primary" onClick={() => setCreating(true)}>
          <IconPlus /> New trip
        </button>
      ) : (
        <form onSubmit={handleCreate}
          style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: "var(--radius)", padding: "18px", display: "flex", flexDirection: "column", gap: 12 }}>
          <div style={{ fontWeight: 700, fontSize: 14 }}>New trip</div>
          <input placeholder="Trip name (e.g. Japan 2026)" value={name} onChange={(e) => setName(e.target.value)} autoFocus required />
          <input placeholder="Destination (optional)" value={dest} onChange={(e) => setDest(e.target.value)} />
          <div style={{ display: "flex", gap: 8 }}>
            <button type="submit" className="btn primary" disabled={busy || !name.trim()}>{busy ? "Creating…" : "Create"}</button>
            <button type="button" className="btn secondary" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

// ── Trip tab bar (Expenses ↔ Planner) ────────────────────────────────────────
function TripTabBar({ active, onChange }) {
  const tabs = [
    { key: "dashboard", label: "Expenses", icon: <IcoWallet  size={15} /> },
    { key: "planner",   label: "Planner",  icon: <IcoFlights size={15} /> },
  ];
  return (
    <div style={{ display: "flex", gap: 6, marginBottom: 20 }}>
      {tabs.map((t) => (
        <button key={t.key} onClick={() => onChange(t.key)}
          style={{
            display: "flex", alignItems: "center", gap: 7,
            padding: "9px 22px", borderRadius: 50, fontSize: 13, fontWeight: 700,
            border: active === t.key ? "none" : "1px solid var(--line)",
            cursor: "pointer",
            background: active === t.key ? "var(--accent)" : "var(--card)",
            color:      active === t.key ? "#fff"          : "var(--muted)",
            boxShadow:  active === t.key ? "var(--shadow)"  : "none",
            transition: "all .18s var(--ease)",
          }}>
          {t.icon}
          {t.label}
        </button>
      ))}
    </div>
  );
}

// ── Trip dashboard ────────────────────────────────────────────────────────────
function TripDashboard({ trip, expenses, isOwner, loading, onAdd, onUpdate, onDelete, onBack, onManageMembers, onOpenPlanner }) {
  const [modalOpen,    setModalOpen]    = useState(false);
  const [editTarget,   setEditTarget]   = useState(null);
  const [confirmDel,   setConfirmDel]   = useState(null); // expense to delete
  const [expModalOpen, setExpModalOpen] = useState(false); // "View all" modal
  const [expLimit,     setExpLimit]     = useState(VIEW_LIMIT);

  const memberNames = useMemo(() => {
    const ownerName = trip.ownerEmail?.split("@")[0] || "Owner";
    const emails    = (trip.memberEmails || []).map((e) => e.split("@")[0]);
    const guests    = trip.guestNames || [];
    return [ownerName, ...emails, ...guests];
  }, [trip]);

  const memberCount = memberNames.length;

  const totals = useMemo(() => {
    const map = {};
    TRAVEL_CATEGORIES.forEach((c) => { map[c.key] = 0; });
    expenses.forEach((e) => { map[e.cat] = (map[e.cat] || 0) + e.amount; });
    return map;
  }, [expenses]);

  const grandTotal      = useMemo(() => expenses.reduce((s, e) => s + e.amount, 0), [expenses]);
  const sharedTotal     = useMemo(() => expenses.filter((e) => e.splitType !== "individual").reduce((s, e) => s + e.amount, 0), [expenses]);
  const individualTotal = useMemo(() => expenses.filter((e) => e.splitType === "individual").reduce((s, e) => s + e.amount, 0), [expenses]);
  const perPersonShared = memberCount > 0 ? sharedTotal / memberCount : 0;

  const sorted = useMemo(() => [...expenses].sort((a, b) => (b.date || "").localeCompare(a.date || "")), [expenses]);

  function openEdit(exp) { setEditTarget(exp); setModalOpen(true); }
  function openAdd()     { setEditTarget(null); setModalOpen(true); }

  async function handleSave(data) {
    if (editTarget) await onUpdate(editTarget.id, data);
    else await onAdd(data);
  }

  async function handleConfirmDelete() {
    const exp = confirmDel;
    setConfirmDel(null);
    await onDelete(exp.id);
  }

  // Expense row — reused in both main view and modal
  function ExpRow({ exp, inModal = false }) {
    const color = catColor(exp.cat);
    const isIndividual = exp.splitType === "individual";
    return (
      <div className="dash-tx-row" style={inModal ? { padding: "11px 20px" } : {}}>
        <div className="dash-tx-icon" style={{ background: color + "1a", color }}>
          <TravelCatIcon type={catIcon(exp.cat)} size={16} />
        </div>
        <div className="dash-tx-body">
          <div className="dash-tx-desc">{exp.desc || <span style={{ color: "var(--muted)" }}>—</span>}</div>
          <div className="dash-tx-meta">
            <span className="tag" style={{ background: color + "22", color, border: "none", padding: "1px 7px", fontSize: 10 }}>{exp.cat}</span>
            <span style={{ fontSize: 11, color: "var(--muted)" }}>{fmtDate(exp.date)}</span>
            {isIndividual
              ? <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, color: "var(--muted)" }}><IcoUser size={12} /> {exp.assignedTo}</span>
              : memberCount > 1 && <span style={{ fontSize: 11, color: "var(--accent)", fontWeight: 600 }}>{money(exp.amount / memberCount)} each</span>}
          </div>
        </div>
        <div className="dash-tx-right">
          <span className="dash-tx-amt">{money(exp.amount)}</span>
          {isOwner && (
            <>
              <button className="tx-delete-btn" title="Edit" onClick={() => openEdit(exp)}><IconEdit size={13}/></button>
              <button className="tx-delete-btn" title="Delete" onClick={() => setConfirmDel(exp)}><IconTrash size={13}/></button>
            </>
          )}
        </div>
      </div>
    );
  }

  return (
    <div>
      {/* ── Header ── */}
      <div className="top" style={{ marginBottom: 0 }}>
        <div className="greeting">
          <div className="greeting-sub">
            <button onClick={onBack}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 12, padding: 0, marginRight: 6, fontWeight: 600 }}>
              ← Trips
            </button>
            {trip.destination && <span style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--muted)", fontSize: 12 }}><IcoMapPin size={12} /> {trip.destination}</span>}
          </div>
          <h1>{trip.name}</h1>
        </div>
        <div className="top-actions">
          <button className="btn secondary" style={{ fontSize: 13 }} onClick={onManageMembers}>
            <IcoMembers size={14} />
            Members ({memberCount})
          </button>
          {isOwner && (
            <button className="btn primary" onClick={openAdd}><IconPlus /> Add expense</button>
          )}
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div style={{ marginTop: 16 }}>
        <TripTabBar active="dashboard" onChange={(v) => { if (v === "planner") onOpenPlanner(); }} />
      </div>

      {loading && <div className="loading" style={{ padding: "32px 0" }}>Loading…</div>}

      {!loading && (        <>
          {/* ── KPI strip ── */}
          <div className="grid" style={{ marginBottom: 18, marginTop: 4 }}>
            <div className="card kpi kpi-accent">
              <div className="label">Trip total</div>
              <div className="value">{money(grandTotal)}</div>
              <small>{expenses.length} expense{expenses.length !== 1 ? "s" : ""}</small>
            </div>
            <div className="card kpi">
              <div className="label">Shared expenses</div>
              <div className="value">{money(sharedTotal)}</div>
              <small>{expenses.filter((e) => e.splitType !== "individual").length} items</small>
            </div>
            <div className="card kpi">
              <div className="label">Per person (shared)</div>
              <div className="value">{memberCount > 0 ? money(perPersonShared) : "—"}</div>
              <small>÷ {memberCount} member{memberCount !== 1 ? "s" : ""}</small>
            </div>
            <div className="card kpi">
              <div className="label">Individual expenses</div>
              <div className="value">{individualTotal > 0 ? money(individualTotal) : "—"}</div>
              <small>assigned to specific people</small>
            </div>
          </div>

          {/* ── Category breakdown ── */}
          {grandTotal > 0 && (
            <div className="card dash-section-card" style={{ marginBottom: 16 }}>
              <div className="section-header dash-section-head">
                <h2>Expense breakdown</h2>
                <span className="badge">{TRAVEL_CATEGORIES.filter((c) => totals[c.key] > 0).length} categories</span>
              </div>
              {TRAVEL_CATEGORIES.filter((c) => totals[c.key] > 0).map((c) => {
                const amt = totals[c.key];
                const pct = grandTotal > 0 ? (amt / grandTotal) * 100 : 0;
                return (
                  <div key={c.key} className="dash-cat-row">
                    <div className="dash-cat-left">
                      <span className="dash-cat-dot" style={{ background: c.color }} />
                      <span className="dash-cat-name">{c.key}</span>
                    </div>
                    <div className="dash-cat-track">
                      <div className="dash-cat-fill" style={{ width: `${pct}%`, background: c.color }} />
                    </div>
                    <div className="dash-cat-right">
                      <span className="dash-cat-amt">{money(amt)}</span>
                      <span className="dash-cat-pct">{Math.round(pct)}%</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* ── Expense list ── */}
          <div className="card dash-section-card" style={{ marginBottom: 16 }}>
            <div className="section-header dash-section-head">
              <h2>Expenses</h2>
              <span className="badge">{sorted.length}</span>
            </div>
            {sorted.length === 0 ? (
              <div className="empty" style={{ padding: "24px 16px" }}>
                No expenses yet.{isOwner ? " Add one to get started." : ""}
              </div>
            ) : (
              <>
                {sorted.slice(0, expLimit).map((exp) => <ExpRow key={exp.id} exp={exp} />)}
                {sorted.length > VIEW_LIMIT && (
                  <button className="cc-see-more" onClick={() => setExpModalOpen(true)}>
                    View all {sorted.length} expenses
                  </button>
                )}
                {/* Total footer */}
                <div className="ys-total-row">
                  <span>Total · {sorted.length} expense{sorted.length !== 1 ? "s" : ""}</span>
                  <span className="ys-total-amt">{money(grandTotal)}</span>
                </div>
              </>
            )}
          </div>

          {/* ── Per-person breakdown ── */}
          {memberCount > 1 && grandTotal > 0 && (
            <div className="card dash-section-card">
              <div className="section-header dash-section-head">
                <h2>Per-person breakdown</h2>
                <span className="badge">{memberCount} people</span>
              </div>
              {memberNames.map((name, i) => {
                const indiv = expenses.filter((e) => e.splitType === "individual" && e.assignedTo === name).reduce((s, e) => s + e.amount, 0);
                const total = perPersonShared + indiv;
                return (
                  <div key={name} className="dash-tx-row">
                    <div className="dash-tx-icon" style={{
                      background: i === 0 ? "var(--accent)" : "var(--accent-bg)",
                      color: i === 0 ? "#fff" : "var(--accent)",
                      fontWeight: 800, fontSize: 14,
                    }}>
                      {name[0].toUpperCase()}
                    </div>
                    <div className="dash-tx-body">
                      <div className="dash-tx-desc" style={{ display: "flex", alignItems: "center", gap: 7 }}>
                        {name}
                        {i === 0 && <span style={{ fontSize: 10, fontWeight: 700, color: "var(--accent)", background: "var(--accent-bg)", padding: "1px 6px", borderRadius: 10 }}>owner</span>}
                      </div>
                      <div className="dash-tx-meta">
                        <span style={{ fontSize: 11, color: "var(--muted)" }}>Shared: {money(perPersonShared)}</span>
                        {indiv > 0 && <span style={{ fontSize: 11, color: "var(--muted)" }}>· Individual: {money(indiv)}</span>}
                      </div>
                    </div>
                    <div className="dash-tx-right">
                      <span className="dash-tx-amt" style={{ color: "var(--accent)" }}>{money(total)}</span>
                    </div>
                  </div>
                );
              })}
              <div className="ys-total-row">
                <span>Grand total</span>
                <span className="ys-total-amt">{money(grandTotal)}</span>
              </div>
            </div>
          )}
        </>
      )}

      {/* ── Expense modal ── */}
      <ExpenseModal
        open={modalOpen}
        members={memberNames}
        initial={editTarget ? { cat: editTarget.cat, desc: editTarget.desc, amount: editTarget.amount, date: editTarget.date, splitType: editTarget.splitType || "shared", assignedTo: editTarget.assignedTo || "" } : null}
        onSave={handleSave}
        onClose={() => { setModalOpen(false); setEditTarget(null); }}
      />

      {/* ── Delete confirmation ── */}
      <ConfirmDialog
        open={!!confirmDel}
        danger
        title="Delete this expense?"
        message={confirmDel ? `"${confirmDel.desc || confirmDel.cat}" · ${money(confirmDel.amount)} will be permanently removed.` : ""}
        confirmLabel="Delete"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDel(null)}
      />

      {/* ── View all expenses modal ── */}
      {expModalOpen && createPortal(
        <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) setExpModalOpen(false); }}>
          <div className="modalbox" style={{ width: "min(640px, 100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", padding: "20px 20px 0" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, flexShrink: 0 }}>
              <div>
                <h2 style={{ margin: 0 }}>All Expenses</h2>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--muted)" }}>
                  {trip.name} · {sorted.length} expense{sorted.length !== 1 ? "s" : ""}
                </p>
              </div>
              <button onClick={() => setExpModalOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}>
                <IconClose />
              </button>
            </div>
            <div style={{ overflowY: "auto", flex: 1, minHeight: 0, margin: "0 -20px" }}>
              {sorted.map((exp) => <ExpRow key={exp.id} exp={exp} inModal />)}
            </div>
            <div style={{ borderTop: "1px solid var(--line)", margin: "0 -20px", padding: "12px 20px", flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                {sorted.length} expenses · <strong style={{ color: "var(--accent)" }}>{money(grandTotal)}</strong>
              </span>
              <button className="btn secondary" onClick={() => setExpModalOpen(false)}>Close</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}

// ── Members panel ─────────────────────────────────────────────────────────────
function MembersPanel({ trip, isOwner, userEmail, onInvite, onRemove, onAddGuest, onRemoveGuest, onRename, onDelete, onBack }) {
  const [inviteEmail, setInviteEmail] = useState("");
  const [inviteBusy,  setInviteBusy]  = useState(false);
  const [guestName,   setGuestName]   = useState("");
  const [guestBusy,   setGuestBusy]   = useState(false);
  const [renaming,    setRenaming]    = useState(false);
  const [newName,     setNewName]     = useState(trip.name);
  const [confirmDel,  setConfirmDel]  = useState(false);

  async function handleInvite(e) {
    e.preventDefault();
    if (!inviteEmail.trim()) return;
    setInviteBusy(true);
    try { await onInvite(trip.id, inviteEmail.trim()); setInviteEmail(""); }
    catch (err) { alert(err.message); }
    finally { setInviteBusy(false); }
  }

  async function handleAddGuest(e) {
    e.preventDefault();
    if (!guestName.trim()) return;
    setGuestBusy(true);
    try { await onAddGuest(trip.id, guestName.trim()); setGuestName(""); }
    catch (err) { alert(err.message); }
    finally { setGuestBusy(false); }
  }

  async function handleRename(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    try { await onRename(trip.id, newName.trim()); setRenaming(false); }
    catch (err) { alert(err.message); }
  }

  const allMembers = [
    { email: trip.ownerEmail, label: trip.ownerEmail, isOwner: true,  isPending: false, isGuest: false },
    ...(trip.memberEmails || []).map((email) => ({ email, label: email, isOwner: false, isPending: false, isGuest: false })),
    ...(trip.pendingEmails || []).map((email) => ({ email, label: email, isOwner: false, isPending: true,  isGuest: false })),
    ...(trip.guestNames   || []).map((name)  => ({ email: name,  label: name,  isOwner: false, isPending: false, isGuest: true  })),
  ];

  return (
    <div style={{ maxWidth: 520 }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 20 }}>
        <button className="btn secondary" onClick={onBack}>← Back</button>
        <div style={{ flex: 1 }}>
          {renaming && isOwner ? (
            <form onSubmit={handleRename} style={{ display: "flex", gap: 8 }}>
              <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} style={{ flex: 1 }} />
              <button className="btn primary" type="submit">Save</button>
              <button className="btn secondary" type="button" onClick={() => { setRenaming(false); setNewName(trip.name); }}>Cancel</button>
            </form>
          ) : (
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontWeight: 800, fontSize: 16 }}>{trip.name}</span>
              {isOwner && (
                <button onClick={() => setRenaming(true)} style={{ background: "none", border: "1px solid var(--line)", borderRadius: 6, cursor: "pointer", color: "var(--muted)", fontSize: 12, padding: "2px 8px" }}>
                  Rename
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Member chips */}
      <div className="card" style={{ marginBottom: 16 }}>
        <div style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 12 }}>Members</div>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          {allMembers.map((m) => (
            <div key={m.email} style={{ display: "flex", alignItems: "center", gap: 8, padding: "7px 12px", borderRadius: 20,
              background: m.isPending ? "var(--bg)" : "var(--accent-bg)",
              border: `1px solid ${m.isPending ? "var(--line)" : "var(--accent-soft)"}`, fontSize: 13 }}>
              <span style={{ width: 24, height: 24, borderRadius: "50%", flexShrink: 0,
                background: m.isOwner ? "var(--accent)" : m.isPending ? "var(--line)" : "var(--accent-soft)",
                color: m.isOwner ? "#fff" : "var(--accent)",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 10, fontWeight: 800 }}>
                {m.label[0].toUpperCase()}
              </span>
              <span>{m.label}</span>
              {m.isOwner   && <span style={{ fontSize: 11, color: "var(--accent)", fontWeight: 700 }}>owner</span>}
              {m.isPending && <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>pending</span>}
              {m.isGuest   && <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>guest</span>}
              {isOwner && !m.isOwner && (
                <button onClick={() => m.isGuest ? onRemoveGuest(trip.id, m.email) : onRemove(trip.id, m.email)}
                  style={{ background: "none", border: "1px solid var(--line)", borderRadius: 6, cursor: "pointer", color: "var(--danger)", padding: "2px 7px", fontSize: 11, fontWeight: 600 }}>
                  Remove
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {isOwner && (
        <>
          {/* Invite by email */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 10 }}>Invite by email</div>
            <form onSubmit={handleInvite} style={{ display: "flex", gap: 8 }}>
              <input type="email" value={inviteEmail} onChange={(e) => setInviteEmail(e.target.value)} placeholder="colleague@email.com" style={{ flex: 1 }} />
              <button className="btn primary" type="submit" disabled={inviteBusy || !inviteEmail.trim()}>{inviteBusy ? "…" : "Invite"}</button>
            </form>
          </div>

          {/* Add guest */}
          <div className="card" style={{ marginBottom: 12 }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 10 }}>Add guest (no account)</div>
            <form onSubmit={handleAddGuest} style={{ display: "flex", gap: 8 }}>
              <input value={guestName} onChange={(e) => setGuestName(e.target.value)} placeholder="Guest name" style={{ flex: 1 }} />
              <button className="btn primary" type="submit" disabled={guestBusy || !guestName.trim()}>{guestBusy ? "…" : "Add"}</button>
            </form>
          </div>

          {/* Danger zone */}
          <div className="card" style={{ borderColor: "var(--danger)" }}>
            <div style={{ fontWeight: 700, fontSize: 13, color: "var(--danger)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 10 }}>Danger zone</div>
            <button className="btn secondary" style={{ color: "var(--danger)", borderColor: "var(--danger)" }} onClick={() => setConfirmDel(true)}>
              <IconTrash size={13} /> Delete trip
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmDel}
        danger
        title={`Delete "${trip.name}"?`}
        message="This permanently deletes the trip and all its expenses for every member. This cannot be undone."
        confirmLabel="Delete trip"
        onConfirm={async () => { setConfirmDel(false); await onDelete(trip.id); }}
        onCancel={() => setConfirmDel(false)}
      />
    </div>
  );
}

// ── Main Travel component ─────────────────────────────────────────────────────
export default function Travel({ travelStore, userEmail }) {
  const {
    trips, selectedTripId, setSelectedTripId, selectedTrip, isOwner,
    expenses, loading,
    createTrip, inviteMember, removeMember, addGuestName, removeGuestName,
    renameTrip, deleteTrip,
    addExpense, updateExpense, deleteExpense,
  } = travelStore;

  const [subView, setSubView] = useState("dashboard"); // "dashboard" | "planner" | "members"

  const handleSelect = (id) => { setSelectedTripId(id); setSubView("dashboard"); };
  const handleBack   = ()   => { setSelectedTripId(null); setSubView("dashboard"); };

  if (!selectedTripId || !selectedTrip) {
    return (
      <TripSelector
        trips={trips}
        onSelect={handleSelect}
        onCreate={async (name, dest) => { await createTrip(name, dest); }}
      />
    );
  }

  if (subView === "members") {
    return (
      <MembersPanel
        trip={selectedTrip}
        isOwner={isOwner}
        userEmail={userEmail}
        onInvite={inviteMember}
        onRemove={removeMember}
        onAddGuest={addGuestName}
        onRemoveGuest={removeGuestName}
        onRename={renameTrip}
        onDelete={async (id) => { await deleteTrip(id); handleBack(); }}
        onBack={() => setSubView("dashboard")}
      />
    );
  }

  if (subView === "planner") {
    return (
      <div>
        {/* Shared trip header with Members button */}
        <div className="top" style={{ marginBottom: 0 }}>
          <div className="greeting">
            <div className="greeting-sub">
              <button onClick={handleBack}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 12, padding: 0, marginRight: 6, fontWeight: 600 }}>
                ← Trips
              </button>
              {selectedTrip.destination && <span style={{ display: "flex", alignItems: "center", gap: 4, color: "var(--muted)", fontSize: 12 }}><IcoMapPin size={12} /> {selectedTrip.destination}</span>}
            </div>
            <h1>{selectedTrip.name}</h1>
          </div>
          <div className="top-actions">
            <button className="btn secondary" style={{ fontSize: 13 }} onClick={() => setSubView("members")}>
              <IcoMembers size={14} />
              Members
            </button>
          </div>
        </div>

        <div style={{ marginTop: 16 }}>
          <TripTabBar active="planner" onChange={(v) => setSubView(v)} />
          <TravelPlanner
            tripId={selectedTripId}
            tripName={selectedTrip.name}
            isOwner={isOwner}
            onBack={() => setSubView("dashboard")}
          />
        </div>
      </div>
    );
  }

  return (
    <TripDashboard
      trip={selectedTrip}
      expenses={expenses}
      isOwner={isOwner}
      loading={loading}
      onAdd={addExpense}
      onUpdate={updateExpense}
      onDelete={deleteExpense}
      onBack={handleBack}
      onManageMembers={() => setSubView("members")}
      onOpenPlanner={() => setSubView("planner")}
    />
  );
}
