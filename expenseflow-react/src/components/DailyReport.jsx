import { useState, useEffect, useMemo } from "react";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import ConfirmDialog from "./ConfirmDialog";

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS_SHORT  = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS_FULL = ["January","February","March","April","May","June",
                     "July","August","September","October","November","December"];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function toDS(y, m, d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

function uid4() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
}

function fmtHours(h) {
  if (h === null || h === undefined || h === "" || Number(h) <= 0) return null;
  const n    = Number(h);
  const hrs  = Math.floor(n);
  const mins = Math.round((n - hrs) * 60);
  if (hrs === 0 && mins === 0) return null;
  if (hrs === 0)  return `${mins}m`;
  if (mins === 0) return `${hrs}h`;
  return `${hrs}h ${mins}m`;
}

function fmtDate(isoDate) {
  const [y, m, day] = isoDate.split("-").map(Number);
  return new Date(y, m-1, day).toLocaleDateString("en-US", {
    weekday:"long", month:"long", day:"numeric", year:"numeric",
  });
}

function shortDate(isoDate) {
  const [y, m, day] = isoDate.split("-").map(Number);
  return new Date(y, m-1, day).toLocaleDateString("en-US", {
    month:"short", day:"numeric", year:"numeric",
  });
}

function dayHeading(isoDate) {
  const today = todayISO();
  const d = new Date(); d.setDate(d.getDate() - 1);
  const yesterday = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  if (isoDate === today)     return { prefix: "Today", full: fmtDate(isoDate) };
  if (isoDate === yesterday) return { prefix: "Yesterday", full: fmtDate(isoDate) };
  return { prefix: null, full: fmtDate(isoDate) };
}

// ─── Chevrons ─────────────────────────────────────────────────────────────────

const ChevL = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 2L4 7l5 5"/>
  </svg>
);
const ChevR = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 2l5 5-5 5"/>
  </svg>
);

// ─── Mini Calendar ────────────────────────────────────────────────────────────

function ReportCalendar({ reports, selectedDate, onSelectDate }) {
  const today = todayISO();
  const [calYear,  setCalYear]  = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  function prevMonth() {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y-1); }
    else setCalMonth(m => m-1);
  }
  function nextMonth() {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y+1); }
    else setCalMonth(m => m+1);
  }

  const { daysInMonth, startOffset } = useMemo(() => ({
    daysInMonth: new Date(calYear, calMonth+1, 0).getDate(),
    startOffset: new Date(calYear, calMonth, 1).getDay(),
  }), [calYear, calMonth]);

  const cells = useMemo(() => {
    const out = [];
    for (let i = 0; i < startOffset; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(toDS(calYear, calMonth, d));
    return out;
  }, [calYear, calMonth, daysInMonth, startOffset]);

  // Date → item count
  const reportMap = useMemo(() => {
    const m = {};
    reports.forEach(r => { m[r.date] = r.items?.length || 0; });
    return m;
  }, [reports]);

  return (
    <div className="tl-cal-wrap">
      <div className="tl-cal-nav">
        <button className="tl-cal-nav-btn" onClick={prevMonth} aria-label="Previous month"><ChevL /></button>
        <span className="tl-cal-month-label">{MONTHS_FULL[calMonth]} {calYear}</span>
        <button className="tl-cal-nav-btn" onClick={nextMonth} aria-label="Next month"><ChevR /></button>
      </div>

      <div className="tl-cal-grid">
        {DAYS_SHORT.map(d => <div key={d} className="tl-cal-dayname">{d}</div>)}

        {cells.map((ds, i) => {
          if (!ds) return <div key={`pad-${i}`} className="tl-cal-cell tl-cal-cell--pad" />;
          const isToday  = ds === today;
          const isSel    = ds === selectedDate;
          const hasRep   = !!reportMap[ds];
          const isFuture = ds > today;
          return (
            <button key={ds}
              className={[
                "tl-cal-cell",
                isToday  ? "tl-cal-cell--today"   : "",
                isSel    ? "tl-cal-cell--selected" : "",
                isFuture ? "tl-cal-cell--future"   : "",
              ].filter(Boolean).join(" ")}
              onClick={() => onSelectDate(ds)}
              disabled={isFuture}
            >
              <span className="tl-cal-daynum">{parseInt(ds.slice(8), 10)}</span>
              {hasRep && <span className="tl-cal-dot dr-dot" />}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="dr-cal-legend">
        <span className="dr-dot" style={{ display:"inline-block" }} />
        <span>Has report</span>
      </div>
    </div>
  );
}

// ─── Report Editor ────────────────────────────────────────────────────────────

function ReportEditor({ selectedDate, report, onSave, onDeleteReport }) {
  const [newText,   setNewText]   = useState("");
  const [newHours,  setNewHours]  = useState("");
  const [editId,    setEditId]    = useState(null);
  const [editText,  setEditText]  = useState("");
  const [editHours, setEditHours] = useState("");
  const [busy,      setBusy]      = useState(false);

  // Reset add-form when date changes
  useEffect(() => { setNewText(""); setNewHours(""); setEditId(null); }, [selectedDate]);

  const items     = report?.items || [];
  const totalHrs  = items.reduce((s, it) => s + (Number(it.hours) || 0), 0);
  const { prefix, full } = dayHeading(selectedDate);

  async function handleAdd(e) {
    e?.preventDefault();
    if (!newText.trim()) return;
    setBusy(true);
    try {
      const newItem = { id: uid4(), text: newText.trim(), hours: newHours !== "" ? Number(newHours) : null };
      await onSave(selectedDate, [...items, newItem], report?.id);
      setNewText(""); setNewHours("");
    } finally { setBusy(false); }
  }

  function startEdit(item) {
    setEditId(item.id);
    setEditText(item.text);
    setEditHours(item.hours != null ? String(item.hours) : "");
  }
  function cancelEdit() { setEditId(null); setEditText(""); setEditHours(""); }

  async function saveEdit(item) {
    if (!editText.trim()) return;
    setBusy(true);
    try {
      const updated = items.map(it =>
        it.id === item.id
          ? { ...it, text: editText.trim(), hours: editHours !== "" ? Number(editHours) : null }
          : it
      );
      await onSave(selectedDate, updated, report?.id);
      cancelEdit();
    } finally { setBusy(false); }
  }

  async function deleteItem(item) {
    const updated = items.filter(it => it.id !== item.id);
    if (updated.length === 0 && report?.id) {
      // last item — delete the whole doc
      await onDeleteReport(report, true); // silent delete (no confirm needed)
    } else {
      await onSave(selectedDate, updated, report?.id);
    }
  }

  return (
    <div className="dr-editor">

      {/* ── Header ── */}
      <div className="dr-editor-header">
        <div className="dr-editor-header-left">
          {prefix && <span className="dr-editor-prefix">{prefix}</span>}
          <span className="dr-editor-date">{full}</span>
        </div>
        <div className="dr-editor-header-right">
          {totalHrs > 0 && (
            <div className="dr-total-chip">
              <svg width="12" height="12" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="9" cy="9" r="7"/><path d="M9 5v4l2.5 2.5"/>
              </svg>
              {fmtHours(totalHrs)} total
            </div>
          )}
          {report && (
            <button className="dr-del-day-btn" onClick={() => onDeleteReport(report, false)} title="Delete this day's report">
              <svg width="13" height="13" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                <path d="M2 4h11M5 4V2h5v2M6 7v5M9 7v5M3 4l1 9h7l1-9"/>
              </svg>
            </button>
          )}
        </div>
      </div>

      {/* ── Item list ── */}
      <div className="dr-items">
        {items.length === 0 && (
          <div className="dr-empty">
            <svg width="36" height="36" viewBox="0 0 36 36" fill="none" stroke="var(--muted)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
              <rect x="6" y="4" width="24" height="28" rx="3"/>
              <path d="M6 11h24"/>
              <path d="M11 7v4M18 7v4M25 7v4"/>
              <path d="M11 18h14M11 23h9"/>
            </svg>
            <span>No entries yet — write what you worked on below.</span>
          </div>
        )}

        {items.map((item, idx) =>
          editId === item.id ? (
            /* ── Inline edit ── */
            <div key={item.id} className="dr-item dr-item--editing">
              <span className="dr-item-num">{String(idx+1).padStart(2,"0")}</span>
              <input
                className="dr-item-edit-input"
                value={editText}
                onChange={e => setEditText(e.target.value)}
                autoFocus
                onKeyDown={e => { if (e.key === "Enter") saveEdit(item); if (e.key === "Escape") cancelEdit(); }}
              />
              <div className="dr-item-hours-wrap">
                <input
                  type="number"
                  className="dr-item-hours-input"
                  value={editHours}
                  onChange={e => setEditHours(e.target.value)}
                  placeholder="hrs"
                  min="0" max="24" step="0.5"
                />
                <span className="dr-item-hours-unit">h</span>
              </div>
              <button className="btn primary" style={{ padding:"5px 12px", fontSize:12, flexShrink:0 }}
                onClick={() => saveEdit(item)} disabled={busy || !editText.trim()}>
                Save
              </button>
              <button className="btn secondary" style={{ padding:"5px 10px", fontSize:12, flexShrink:0 }}
                onClick={cancelEdit}>
                Cancel
              </button>
            </div>
          ) : (
            /* ── Normal row ── */
            <div key={item.id} className="dr-item">
              <span className="dr-item-num">{String(idx+1).padStart(2,"0")}</span>
              <span className="dr-item-text">{item.text}</span>
              {fmtHours(item.hours) && (
                <span className="dr-item-badge">{fmtHours(item.hours)}</span>
              )}
              <div className="dr-item-actions">
                <button className="dr-item-btn dr-item-btn--edit" onClick={() => startEdit(item)} title="Edit">
                  <svg width="13" height="13" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M10.5 1.5l3 3L5 13H2v-3L10.5 1.5z"/>
                  </svg>
                </button>
                <button className="dr-item-btn dr-item-btn--del" onClick={() => deleteItem(item)} title="Delete">
                  <svg width="13" height="13" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M2 4h11M5 4V2h5v2M6 7v5M9 7v5M3 4l1 9h7l1-9"/>
                  </svg>
                </button>
              </div>
            </div>
          )
        )}
      </div>

      {/* ── Add item form ── */}
      <form className="dr-add-form" onSubmit={handleAdd}>
        <input
          className="dr-add-input"
          value={newText}
          onChange={e => setNewText(e.target.value)}
          placeholder="What did you work on today?"
        />
        <div className="dr-add-hours-wrap">
          <input
            type="number"
            className="dr-add-hours"
            value={newHours}
            onChange={e => setNewHours(e.target.value)}
            placeholder="Hrs"
            min="0" max="24" step="0.5"
            title="Hours spent (optional)"
          />
        </div>
        <button className="btn primary dr-add-btn" type="submit" disabled={busy || !newText.trim()}>
          <svg width="13" height="13" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
            <path d="M8 3v10M3 8h10"/>
          </svg>
          Add
        </button>
      </form>

    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function DailyReport({ uid }) {
  const [reports,    setReports]    = useState([]);
  const [selDate,    setSelDate]    = useState(todayISO());
  const [confirmDel, setConfirmDel] = useState(null);

  // ── Firestore listener ────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "dailyReports"), where("uid", "==", uid));
    return onSnapshot(q, snap => {
      setReports(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [uid]);

  // ── Save (create or update) ───────────────────────────────────────────────
  async function handleSave(date, items, existingId) {
    if (existingId) {
      await updateDoc(doc(db, "dailyReports", existingId), {
        items,
        updatedAt: serverTimestamp(),
      });
    } else {
      await addDoc(collection(db, "dailyReports"), {
        uid, date, items,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
  }

  // ── Delete report ─────────────────────────────────────────────────────────
  async function handleDeleteReport(report, silent = false) {
    if (!silent) { setConfirmDel(report); return; }
    await deleteDoc(doc(db, "dailyReports", report.id));
    setConfirmDel(null);
  }

  async function confirmDelete() {
    await deleteDoc(doc(db, "dailyReports", confirmDel.id));
    setConfirmDel(null);
  }

  // ── Stats ─────────────────────────────────────────────────────────────────
  const totalItems = reports.reduce((s, r) => s + (r.items?.length || 0), 0);
  const totalHrs   = reports.reduce((s, r) =>
    s + (r.items || []).reduce((ss, it) => ss + (Number(it.hours) || 0), 0), 0);

  const selectedReport = reports.find(r => r.date === selDate) || null;

  return (
    <div>

      {/* ── Page header ── */}
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Daily Report</h1>
        </div>
      </div>

      {/* ── Stats ── */}
      <div className="tl-stats-row">
        <div className="tl-stat-card">
          <div className="tl-stat-label">Days reported</div>
          <div className="tl-stat-value">{reports.length}</div>
          <div className="tl-stat-sub">Days with entries</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Total entries</div>
          <div className="tl-stat-value">{totalItems}</div>
          <div className="tl-stat-sub">Work items logged</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Total hours</div>
          <div className="tl-stat-value">{fmtHours(totalHrs) || "—"}</div>
          <div className="tl-stat-sub">Across all reports</div>
        </div>
      </div>

      {/* ── Calendar + Editor ── */}
      <div className="tl-cal-layout">
        <ReportCalendar
          reports={reports}
          selectedDate={selDate}
          onSelectDate={setSelDate}
        />
        <ReportEditor
          selectedDate={selDate}
          report={selectedReport}
          onSave={handleSave}
          onDeleteReport={handleDeleteReport}
        />
      </div>

      {/* ── Delete confirm ── */}
      {confirmDel && (
        <ConfirmDialog
          open
          danger
          title="Delete this day's report?"
          message={`This removes all ${confirmDel.items?.length || 0} entr${(confirmDel.items?.length || 0) === 1 ? "y" : "ies"} for ${shortDate(confirmDel.date)}. This cannot be undone.`}
          confirmLabel="Delete report"
          onConfirm={confirmDelete}
          onCancel={() => setConfirmDel(null)}
        />
      )}

    </div>
  );
}
