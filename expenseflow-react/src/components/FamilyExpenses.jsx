import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { money } from "../helpers";
import { IconPlus, IconEdit, IconTrash, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./Toast";
import { useFamilyExpenses } from "../useFamilyExpenses";

// ── Color palette (mirrors credit / debit card colors) ────────────────────────
const LEDGER_GRADS = [
  "linear-gradient(135deg,#5a6bf0,#7c8cff)",
  "linear-gradient(135deg,#be123c,#f43f5e)",
  "linear-gradient(135deg,#0e7cc4,#38bdf8)",
  "linear-gradient(135deg,#1e3a5f,#2563eb)",
  "linear-gradient(135deg,#7c3aed,#a78bfa)",
  "linear-gradient(135deg,#0f9d6e,#34d399)",
  "linear-gradient(135deg,#d97706,#f59e0b)",
  "linear-gradient(135deg,#0d9488,#2dd4bf)",
  "linear-gradient(135deg,#e11d63,#fb7185)",
  "linear-gradient(135deg,#475569,#64748b)",
];
function getLedgerGrad(name) {
  return LEDGER_GRADS[(name || "?").toLowerCase().charCodeAt(0) % LEDGER_GRADS.length];
}

const MONTH_NAMES = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];
const NOTE_OPTIONS = [
  { value: "",            label: "None"        },
  { value: "DONE",        label: "Done"        },
  { value: "IN PROGRESS", label: "In Progress" },
  { value: "-",           label: "N/A  (—)"    },
];

function fmtMonth(ym) {
  if (!ym) return "";
  const [y, m] = ym.split("-");
  return `${MONTH_NAMES[parseInt(m, 10) - 1]} ${y}`;
}
function parseAmount(raw) {
  if (raw === null || raw === undefined || String(raw).trim() === "" || String(raw).trim() === "-") return null;
  const n = parseFloat(String(raw).replace(/[₱,\s]/g, ""));
  return isNaN(n) ? null : n;
}

// ── Eye icon ──────────────────────────────────────────────────────────────────
function EyeIcon({ visible, size = 14 }) {
  if (visible) return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/><circle cx="12" cy="12" r="3"/>
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ── Note badge ────────────────────────────────────────────────────────────────
function NoteBadge({ note }) {
  if (!note) return null;
  if (note === "DONE") return (
    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20,
      background: "var(--good-bg)", color: "var(--good)", border: "1px solid #bbf7d0", whiteSpace: "nowrap" }}>
      ✓ Done
    </span>
  );
  if (note === "IN PROGRESS") return (
    <span style={{ fontSize: 10, fontWeight: 700, padding: "2px 8px", borderRadius: 20,
      background: "#fef3c7", color: "#b45309", whiteSpace: "nowrap" }}>
      ⟳ In Progress
    </span>
  );
  if (note === "-") return <span style={{ fontSize: 12, color: "var(--muted)" }}>—</span>;
  return <span style={{ fontSize: 11, color: "var(--muted)" }}>{note}</span>;
}

// ── Entry modal ───────────────────────────────────────────────────────────────
function EntryModal({ open, initial, onClose, onSave }) {
  const [form, setForm] = useState({ amount: "", description: "", ref: "", note: "" });
  const [busy, setBusy] = useState(false);
  const [err,  setErr]  = useState("");

  useEffect(() => {
    if (!open) return;
    setErr("");
    setForm(initial
      ? { amount: initial.amount !== null && initial.amount !== undefined ? String(initial.amount) : "",
          description: initial.description || "", ref: initial.ref || "", note: initial.note || "" }
      : { amount: "", description: "", ref: "", note: "" });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;
  const f = (k, v) => setForm(p => ({ ...p, [k]: v }));

  return createPortal(
    <div className="modal open" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(480px, 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>{initial ? "Edit entry" : "Add entry"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}><IconClose /></button>
        </div>
        {err && <div className="banner" style={{ marginBottom: 12 }}>{err}</div>}
        <form onSubmit={async e => {
          e.preventDefault();
          if (!form.description.trim()) { setErr("Description is required."); return; }
          setBusy(true);
          try { await onSave({ ...form, amount: parseAmount(form.amount) }); onClose(); }
          catch (ex) { setErr(ex.message || "Save failed."); }
          finally { setBusy(false); }
        }}>
          <div className="formgrid">
            <div className="field">
              <label>Amount (PHP) — leave blank if unknown</label>
              <input value={form.amount} onChange={e => f("amount", e.target.value)} placeholder="e.g. 12582.92" />
            </div>
            <div className="field">
              <label>Note / Status</label>
              <select value={form.note} onChange={e => f("note", e.target.value)}>
                {NOTE_OPTIONS.map(o => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
            <div className="field full">
              <label>Description</label>
              <input autoFocus value={form.description} onChange={e => f("description", e.target.value)}
                placeholder="e.g. Deca Payment (January)" required />
            </div>
            <div className="field full">
              <label>Reference / Date (optional)</label>
              <input value={form.ref} onChange={e => f("ref", e.target.value)} placeholder="e.g. 1103, 06/03/2026" />
            </div>
          </div>
          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn primary" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add entry"}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// ── Add Month modal ───────────────────────────────────────────────────────────
function AddMonthModal({ open, existingMonths, onClose, onAdd }) {
  const [value, setValue] = useState(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  });
  const [busy, setBusy] = useState(false);
  if (!open) return null;

  return createPortal(
    <div className="modal open" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(360px, 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>Add month</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}><IconClose /></button>
        </div>
        <div className="field full" style={{ marginBottom: 16 }}>
          <label>Month</label>
          <input type="month" value={value} onChange={e => setValue(e.target.value)} />
          {existingMonths.has(value) && (
            <div style={{ fontSize: 12, color: "var(--warn)", marginTop: 6 }}>{fmtMonth(value)} already exists.</div>
          )}
        </div>
        <div className="modalactions">
          <button className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button className="btn primary" disabled={busy || !value} onClick={async () => {
            setBusy(true);
            try { await onAdd(value); onClose(); } finally { setBusy(false); }
          }}>
            {busy ? "Adding…" : "Add month"}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}

// ── Month section ─────────────────────────────────────────────────────────────
function MonthSection({ monthKey, entries, meta, showAll, onAdd, onEdit, onDelete, onUpdateNote, onDeleteMonth, onSwap }) {
  const [editing,    setEditing]    = useState(false);
  const [noteText,   setNoteText]   = useState(meta?.extraNote || "");
  const [confirmDel, setConfirmDel] = useState(null);
  const [savingNote, setSavingNote] = useState(false);

  const sorted   = [...entries].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  const total    = entries.reduce((s, e) => (e.amount !== null && e.amount !== undefined) ? s + e.amount : s, 0);
  const hasTotal = entries.some(e => e.amount !== null && e.amount !== undefined);

  async function saveNote() {
    setSavingNote(true);
    try { await onUpdateNote(monthKey, noteText); setEditing(false); }
    finally { setSavingNote(false); }
  }

  return (
    <div className="card fe-month-card">
      {/* Month header */}
      <div className="fe-month-head">
        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <span className="fe-month-title">{fmtMonth(monthKey)}</span>
          {hasTotal && (
            <span className="fe-month-total-pill">
              Total: {showAll ? money(total) : "₱•••••"}
            </span>
          )}
        </div>
        <div style={{ display: "flex", gap: 6 }}>
          <button className="btn primary" style={{ fontSize: 12, padding: "5px 10px" }} onClick={() => onAdd(monthKey)}>
            <IconPlus size={12} /> Entry
          </button>
          <button className="btn secondary" style={{ fontSize: 12, padding: "5px 8px", color: "var(--danger)", borderColor: "var(--danger)" }}
            onClick={() => setConfirmDel(true)}>
            <IconTrash size={12} />
          </button>
        </div>
      </div>

      {/* Expense table */}
      {sorted.length > 0 ? (
        <div className="fe-table-wrap">
          <table className="fe-table">
            <thead>
              <tr>
                <th className="fe-th fe-th--amount">Amount</th>
                <th className="fe-th">Description</th>
                <th className="fe-th fe-th--ref">Reference</th>
                <th className="fe-th fe-th--note">Status</th>
                <th className="fe-th fe-th--actions" />
              </tr>
            </thead>
            <tbody>
              {sorted.map((entry, i) => (
                <tr key={entry.id} className="fe-tr">
                  <td className="fe-td fe-td--amount">
                    {entry.amount !== null && entry.amount !== undefined
                      ? (showAll ? money(entry.amount) : "•••••")
                      : <span style={{ color: "var(--muted)" }}>—</span>}
                  </td>
                  <td className="fe-td fe-td--desc">{entry.description}</td>
                  <td className="fe-td fe-td--ref">
                    {entry.ref && <span>{entry.ref}</span>}
                  </td>
                  <td className="fe-td fe-td--note"><NoteBadge note={entry.note} /></td>
                  <td className="fe-td fe-td--actions">
                    <div className="fe-row-actions">
                      {i > 0 && (
                        <button className="fe-act-btn" title="Move up" onClick={() => onSwap(sorted[i], sorted[i - 1])}>
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 9V3M3 6l3-3 3 3"/></svg>
                        </button>
                      )}
                      {i < sorted.length - 1 && (
                        <button className="fe-act-btn" title="Move down" onClick={() => onSwap(sorted[i], sorted[i + 1])}>
                          <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M6 3v6M9 6l-3 3-3-3"/></svg>
                        </button>
                      )}
                      <button className="fe-act-btn" title="Edit" onClick={() => onEdit(entry)}><IconEdit size={12} /></button>
                      <button className="fe-act-btn fe-act-btn--danger" title="Delete" onClick={() => setConfirmDel(entry)}><IconTrash size={12} /></button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
            {hasTotal && (
              <tfoot>
                <tr className="fe-total-row">
                  <td style={{ fontWeight: 800, fontSize: 14 }}>{showAll ? money(total) : "•••••"}</td>
                  <td colSpan={4} style={{ color: "var(--muted)", fontSize: 12 }}>
                    Total — {entries.length} item{entries.length !== 1 ? "s" : ""}
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      ) : (
        <div style={{ padding: "20px", color: "var(--muted)", fontSize: 13, textAlign: "center" }}>
          No entries yet.{" "}
          <button style={{ background: "none", border: "none", color: "var(--accent)", cursor: "pointer", fontWeight: 600, padding: 0 }} onClick={() => onAdd(monthKey)}>
            Add one
          </button>
        </div>
      )}

      {/* Extra notes */}
      <div className="fe-extra-notes">
        {editing ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
            <textarea value={noteText} onChange={e => setNoteText(e.target.value)} rows={4}
              style={{ resize: "vertical", fontFamily: "inherit", fontSize: 12 }}
              placeholder="Add notes, cash totals, balances…" autoFocus />
            <div style={{ display: "flex", gap: 8 }}>
              <button className="btn primary" style={{ fontSize: 12 }} onClick={saveNote} disabled={savingNote}>
                {savingNote ? "Saving…" : "Save notes"}
              </button>
              <button className="btn secondary" style={{ fontSize: 12 }}
                onClick={() => { setEditing(false); setNoteText(meta?.extraNote || ""); }}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className={`fe-notes-display${meta?.extraNote ? "" : " fe-notes-display--empty"}`}
            onClick={() => { setNoteText(meta?.extraNote || ""); setEditing(true); }}>
            {meta?.extraNote ? <pre className="fe-notes-pre">{meta.extraNote}</pre> : <span>+ Add notes…</span>}
          </div>
        )}
      </div>

      <ConfirmDialog open={confirmDel === true} danger title={`Delete ${fmtMonth(monthKey)}?`}
        message={`This will permanently remove all ${entries.length} entries for this month.`}
        confirmLabel="Delete month"
        onConfirm={() => { setConfirmDel(null); onDeleteMonth(monthKey, entries); }}
        onCancel={() => setConfirmDel(null)} />
      <ConfirmDialog open={!!confirmDel && confirmDel !== true} danger title="Delete entry?"
        message={`"${confirmDel?.description}" will be permanently removed.`}
        confirmLabel="Delete"
        onConfirm={() => { const e = confirmDel; setConfirmDel(null); onDelete(e.id); }}
        onCancel={() => setConfirmDel(null)} />
    </div>
  );
}

// ── Ledger detail ─────────────────────────────────────────────────────────────
function LedgerDetail({ uid, ledger, onBack }) {
  const store = useFamilyExpenses(uid, ledger.id);
  const { entries, monthMeta, loading,
    addEntry, updateEntry, deleteEntry,
    ensureMonth, updateMonthNote, deleteMonth, swapOrder } = store;

  const toast = useToast();
  const [showAll,      setShowAll]      = useState(false);
  const [addMonthOpen, setAddMonthOpen] = useState(false);
  const [entryModal,   setEntryModal]   = useState(null);

  const months = useMemo(() => {
    const s = new Set([...entries.map(e => e.month), ...monthMeta.map(m => m.month)]);
    return [...s].sort().reverse();
  }, [entries, monthMeta]);

  const byMonth = useMemo(() => {
    const map = {};
    entries.forEach(e => { if (!map[e.month]) map[e.month] = []; map[e.month].push(e); });
    return map;
  }, [entries]);

  const metaMap = useMemo(() => {
    const map = {};
    monthMeta.forEach(m => { map[m.month] = m; });
    return map;
  }, [monthMeta]);

  const existingMonths = useMemo(() => new Set(months), [months]);
  const grandTotal = useMemo(() =>
    entries.reduce((s, e) => (e.amount !== null && e.amount !== undefined) ? s + e.amount : s, 0),
  [entries]);

  async function handleAddMonth(mk)   { await ensureMonth(mk); toast.success(`${fmtMonth(mk)} added.`); }
  async function handleAddEntry(mk)   { await ensureMonth(mk); setEntryModal({ monthKey: mk, initial: null }); }
  async function handleSaveEntry(frm) {
    if (entryModal.initial) { await updateEntry(entryModal.initial.id, frm); toast.success("Entry updated."); }
    else                    { await addEntry(entryModal.monthKey, frm);       toast.success("Entry added."); }
  }
  async function handleDeleteEntry(id)         { await deleteEntry(id); toast.success("Entry removed."); }
  async function handleDeleteMonth(mk, me)     { await deleteMonth(mk, me); toast.success(`${fmtMonth(mk)} removed.`); }

  if (loading) return <div className="loading">Loading…</div>;

  const grad = getLedgerGrad(ledger.name);

  return (
    <div>
      {/* ── Premium hero banner ── */}
      <div className="fe-hero" style={{ background: grad }}>
        {/* Decorative orbs */}
        <div className="fe-hero-orb" style={{ width: 200, height: 200, top: -70, right: -60, background: "rgba(255,255,255,.10)" }} />
        <div className="fe-hero-orb" style={{ width: 120, height: 120, bottom: -50, left: -30, background: "rgba(255,255,255,.07)" }} />
        {/* Top row: back + actions */}
        <div className="fe-hero-top">
          <button className="fe-back-btn" onClick={onBack}>
            <svg width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M8 2L3 6 8 10"/></svg>
            Back
          </button>
        </div>
        {/* Name */}
        <div className="fe-hero-name">{ledger.name}</div>
        <div className="fe-hero-sub">Family Member's Ledger</div>
      </div>

      {/* ── Action bar ── */}
      <div className="fe-action-bar">
        <button className="btn secondary" onClick={() => setShowAll(p => !p)}
          style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <EyeIcon visible={showAll} size={14} />
          {showAll ? "Hide all" : "Show all"}
        </button>
        <button className="btn primary" onClick={() => setAddMonthOpen(true)}>
          <IconPlus /> Add month
        </button>
      </div>

      {/* ── KPI strip ── */}
      {months.length > 0 && (
        <div className="grid grid-3" style={{ marginBottom: 20 }}>
          <div className="card kpi kpi-accent">
            <div className="label">Grand total</div>
            <div className="value">{showAll ? money(grandTotal) : "₱•••••"}</div>
            <small>all months combined</small>
          </div>
          <div className="card kpi">
            <div className="label">Months tracked</div>
            <div className="value">{months.length}</div>
            <small>{entries.length} entries</small>
          </div>
          <div className="card kpi">
            <div className="label">Done</div>
            <div className="value" style={{ color: "var(--good)" }}>
              {entries.filter(e => e.note === "DONE").length}
            </div>
            <small>of {entries.length} marked done</small>
          </div>
        </div>
      )}

      {/* ── Month sections ── */}
      {months.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ padding: "48px 20px" }}>
            <div style={{ marginBottom: 12, opacity: .4 }}>
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                <rect x="5" y="8" width="30" height="26" rx="3"/><path d="M5 16h30M13 4v8M27 4v8M12 23h6M12 29h10"/>
              </svg>
            </div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>No months yet</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
              Add a month to start logging expenses.
            </div>
            <button className="btn primary" onClick={() => setAddMonthOpen(true)}><IconPlus /> Add first month</button>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {months.map(mk => (
            <MonthSection key={mk} monthKey={mk} entries={byMonth[mk] || []} meta={metaMap[mk]}
              showAll={showAll} onAdd={handleAddEntry}
              onEdit={entry => setEntryModal({ monthKey: mk, initial: entry })}
              onDelete={handleDeleteEntry} onUpdateNote={updateMonthNote}
              onDeleteMonth={handleDeleteMonth} onSwap={swapOrder} />
          ))}
        </div>
      )}

      <AddMonthModal open={addMonthOpen} existingMonths={existingMonths} onClose={() => setAddMonthOpen(false)} onAdd={handleAddMonth} />
      <EntryModal open={!!entryModal} initial={entryModal?.initial} onClose={() => setEntryModal(null)} onSave={handleSaveEntry} />
    </div>
  );
}

// ── Ledger list (landing) ─────────────────────────────────────────────────────
function LedgerList({ ledgerStore, onSelect }) {
  const { ledgers, loading, addLedger, renameLedger, deleteLedger } = ledgerStore;
  const toast = useToast();
  const [createOpen, setCreateOpen] = useState(false);
  const [newName,    setNewName]    = useState("");
  const [renaming,   setRenaming]   = useState(null);
  const [renameVal,  setRenameVal]  = useState("");
  const [confirmDel, setConfirmDel] = useState(null);
  const [busy,       setBusy]       = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try { await addLedger(newName); toast.success(`"${newName.trim()}" ledger created.`); setNewName(""); setCreateOpen(false); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  }

  async function handleRename(e) {
    e.preventDefault();
    if (!renameVal.trim()) return;
    setBusy(true);
    try { await renameLedger(renaming.id, renameVal); toast.success("Ledger renamed."); setRenaming(null); }
    catch (err) { toast.error(err.message); }
    finally { setBusy(false); }
  }

  async function handleDelete() {
    const l = confirmDel; setConfirmDel(null);
    try { await deleteLedger(l.id); toast.success(`"${l.name}" deleted.`); }
    catch (err) { toast.error(err.message); }
  }

  if (loading) return <div className="loading">Loading ledgers…</div>;

  return (
    <div>
      {/* Header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Family Member's Ledger</h2>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>
            Select a member or create a new ledger.
          </p>
        </div>
        <button className="btn primary" onClick={() => { setNewName(""); setCreateOpen(true); }}>
          <IconPlus /> New Ledger
        </button>
      </div>

      {/* Create modal */}
      {createOpen && createPortal(
        <div className="modal open" onMouseDown={e => { if (e.target === e.currentTarget) setCreateOpen(false); }}>
          <div className="modalbox" style={{ width: "min(400px, 100%)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h2 style={{ margin: 0 }}>New Ledger</h2>
              <button onClick={() => setCreateOpen(false)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}><IconClose /></button>
            </div>
            <form onSubmit={handleCreate}>
              <div className="field full" style={{ marginBottom: 16 }}>
                <label>Family member's name</label>
                <input autoFocus value={newName} onChange={e => setNewName(e.target.value)}
                  placeholder="e.g. Precious, Mom, Bong" required />
              </div>
              <div className="modalactions">
                <button type="button" className="btn secondary" onClick={() => setCreateOpen(false)} disabled={busy}>Cancel</button>
                <button type="submit" className="btn primary" disabled={busy || !newName.trim()}>
                  {busy ? "Creating…" : "Create Ledger"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Rename modal */}
      {renaming && createPortal(
        <div className="modal open" onMouseDown={e => { if (e.target === e.currentTarget) setRenaming(null); }}>
          <div className="modalbox" style={{ width: "min(400px, 100%)" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
              <h2 style={{ margin: 0 }}>Rename Ledger</h2>
              <button onClick={() => setRenaming(null)} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}><IconClose /></button>
            </div>
            <form onSubmit={handleRename}>
              <div className="field full" style={{ marginBottom: 16 }}>
                <label>Family member's name</label>
                <input autoFocus value={renameVal} onChange={e => setRenameVal(e.target.value)} required />
              </div>
              <div className="modalactions">
                <button type="button" className="btn secondary" onClick={() => setRenaming(null)} disabled={busy}>Cancel</button>
                <button type="submit" className="btn primary" disabled={busy || !renameVal.trim()}>
                  {busy ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>,
        document.body
      )}

      {/* Ledger cards */}
      {ledgers.length === 0 ? (
        <div className="card" style={{ textAlign: "center", padding: "60px 20px" }}>
          <div style={{ width: 60, height: 60, borderRadius: 18, background: "var(--accent-bg)", display: "flex", alignItems: "center", justifyContent: "center", margin: "0 auto 16px" }}>
            <svg width="28" height="28" viewBox="0 0 28 28" fill="none" stroke="var(--accent)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <circle cx="10" cy="10" r="5"/><path d="M18 22c0-4.4-3.6-8-8-8"/>
              <circle cx="21" cy="10" r="4"/><path d="M26 22c0-3.5-2.7-6-6-6"/>
            </svg>
          </div>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8 }}>No ledgers yet</div>
          <div style={{ fontSize: 13, color: "var(--muted)", maxWidth: 300, margin: "0 auto 20px", lineHeight: 1.5 }}>
            Create a ledger for each family member you want to track expenses for.
          </div>
          <button className="btn primary" onClick={() => { setNewName(""); setCreateOpen(true); }}>
            <IconPlus /> Create first ledger
          </button>
        </div>
      ) : (
        <div className="fe-grid">
          {ledgers.map(l => {
            const grad = getLedgerGrad(l.name);
            return (
              <div key={l.id} className="fe-ledger-card" onClick={() => onSelect(l)}>
                {/* Gradient banner */}
                <div className="fe-ledger-banner" style={{ background: grad }}>
                  <div className="fe-ledger-avatar" style={{ background: grad }}>
                    {l.name.charAt(0).toUpperCase()}
                  </div>
                  {/* Edit / delete — hover-only */}
                  <div className="fe-ledger-card-actions" onClick={e => e.stopPropagation()}>
                    <button title="Rename" onClick={() => { setRenameVal(l.name); setRenaming(l); }}>
                      <IconEdit size={13} />
                    </button>
                    <button title="Delete" onClick={() => setConfirmDel(l)}>
                      <IconTrash size={13} />
                    </button>
                  </div>
                </div>
                {/* Body */}
                <div className="fe-ledger-body">
                  <div className="fe-ledger-name">{l.name}</div>
                  <div className="fe-ledger-sub">Family Member's Ledger</div>
                </div>
                {/* Footer */}
                <div className="fe-ledger-footer">
                  <span style={{ fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>Open ledger</span>
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M3 7h8M8 4l3 3-3 3"/>
                  </svg>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog open={!!confirmDel} danger title={`Delete "${confirmDel?.name}"?`}
        message="This will permanently delete this ledger and all its expense data."
        confirmLabel="Delete" onConfirm={handleDelete} onCancel={() => setConfirmDel(null)} />
    </div>
  );
}

// ── Main export ───────────────────────────────────────────────────────────────
export default function FamilyExpenses({ uid, ledgerStore }) {
  const [selectedLedger, setSelectedLedger] = useState(null);

  useEffect(() => {
    if (selectedLedger && !ledgerStore.ledgers.find(l => l.id === selectedLedger.id)) {
      setSelectedLedger(null);
    }
  }, [ledgerStore.ledgers, selectedLedger]);

  if (selectedLedger) {
    return <LedgerDetail uid={uid} ledger={selectedLedger} onBack={() => setSelectedLedger(null)} />;
  }
  return <LedgerList ledgerStore={ledgerStore} onSelect={setSelectedLedger} />;
}
