import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, orderBy,
  serverTimestamp, Timestamp, writeBatch,
} from "firebase/firestore";
import { IconTrash, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

// ─── Constants ────────────────────────────────────────────────────────────────

const DAYS_SHORT  = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const MONTHS_FULL = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ─── Helpers ──────────────────────────────────────────────────────────────────

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function toDS(y, m, d) {
  return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
}

function fmtDuration(sec) {
  if (!sec || sec < 0) return "0h 0m";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  if (m > 0) return `${m}m`;
  return `${Math.floor(sec % 60)}s`;
}

function fmtDurationHHMMSS(sec) {
  if (!sec || sec < 0) return "0:00:00";
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = Math.floor(sec % 60);
  return `${h}:${String(m).padStart(2,"0")}:${String(s).padStart(2,"0")}`;
}

function fmtTime(ts) {
  if (!ts) return "—";
  const d = ts instanceof Date ? ts : ts.toDate?.() ?? new Date(ts);
  return d.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", hour12: true });
}

function dayLabel(isoDate) {
  const today = todayISO();
  const yesterday = (() => {
    const d = new Date(); d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
  })();
  if (isoDate === today)     return "Today";
  if (isoDate === yesterday) return "Yesterday";
  const [y, m, day] = isoDate.split("-").map(Number);
  return new Date(y, m-1, day).toLocaleDateString("en-US", { weekday:"long", month:"long", day:"numeric" });
}

function totalSec(logs, date) {
  return logs
    .filter(l => l.date === date && l.clockOut)
    .reduce((s, l) => s + (l.duration || 0), 0);
}

// ─── Hooks ────────────────────────────────────────────────────────────────────

function useLiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => { const id = setInterval(() => setNow(new Date()), 1000); return () => clearInterval(id); }, []);
  return now;
}

function useSessionTimer(clockInTs) {
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    if (!clockInTs) { setElapsed(0); return; }
    const start = clockInTs instanceof Date ? clockInTs : clockInTs.toDate?.() ?? new Date(clockInTs);
    function tick() { setElapsed(Math.floor((Date.now() - start.getTime()) / 1000)); }
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, [clockInTs]);
  return elapsed;
}

// ─── Chevron SVGs ─────────────────────────────────────────────────────────────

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

// ─── Mini calendar ────────────────────────────────────────────────────────────

function TimeLogCalendar({ logs, activeLog, elapsed, selectedDate, onSelectDate }) {
  const today = todayISO();
  const [calYear,  setCalYear]  = useState(() => new Date().getFullYear());
  const [calMonth, setCalMonth] = useState(() => new Date().getMonth());

  function prevMonth() {
    if (calMonth === 0) { setCalMonth(11); setCalYear(y => y - 1); }
    else setCalMonth(m => m - 1);
  }
  function nextMonth() {
    if (calMonth === 11) { setCalMonth(0); setCalYear(y => y + 1); }
    else setCalMonth(m => m + 1);
  }

  const { daysInMonth, startOffset } = useMemo(() => ({
    daysInMonth: new Date(calYear, calMonth + 1, 0).getDate(),
    startOffset: new Date(calYear, calMonth, 1).getDay(),
  }), [calYear, calMonth]);

  // Build a flat array: [padding cells] + [day cells]
  const cells = useMemo(() => {
    const out = [];
    for (let i = 0; i < startOffset; i++) out.push(null);
    for (let d = 1; d <= daysInMonth; d++) out.push(toDS(calYear, calMonth, d));
    return out;
  }, [calYear, calMonth, daysInMonth, startOffset]);

  // Which dates have logs? (seconds worked > 0)
  const logDates = useMemo(() => {
    const map = {};
    logs.forEach(l => {
      const sec = l.clockOut ? (l.duration || 0) : 0;
      map[l.date] = (map[l.date] || 0) + sec;
    });
    // Add live session's date if active
    if (activeLog) {
      map[activeLog.date] = (map[activeLog.date] || 0) + elapsed;
    }
    return map;
  }, [logs, activeLog, elapsed]);

  return (
    <div className="tl-cal-wrap">
      {/* Month nav */}
      <div className="tl-cal-nav">
        <button className="tl-cal-nav-btn" onClick={prevMonth} aria-label="Previous month"><ChevL /></button>
        <span className="tl-cal-month-label">{MONTHS_FULL[calMonth]} {calYear}</span>
        <button className="tl-cal-nav-btn" onClick={nextMonth} aria-label="Next month"><ChevR /></button>
      </div>

      {/* Day names */}
      <div className="tl-cal-grid">
        {DAYS_SHORT.map(d => (
          <div key={d} className="tl-cal-dayname">{d}</div>
        ))}

        {/* Day cells */}
        {cells.map((ds, i) => {
          if (!ds) return <div key={`pad-${i}`} className="tl-cal-cell tl-cal-cell--pad" />;
          const isToday    = ds === today;
          const isSel      = ds === selectedDate;
          const hasLog     = !!logDates[ds];
          const isFuture   = ds > today;
          const secForDay  = logDates[ds] || 0;
          return (
            <button
              key={ds}
              className={[
                "tl-cal-cell",
                isToday  ? "tl-cal-cell--today"    : "",
                isSel    ? "tl-cal-cell--selected"  : "",
                isFuture ? "tl-cal-cell--future"    : "",
                hasLog   ? "tl-cal-cell--haslog"    : "",
              ].join(" ").trim()}
              onClick={() => onSelectDate(ds === selectedDate ? null : ds)}
              title={hasLog ? fmtDuration(secForDay) : undefined}
            >
              <span className="tl-cal-daynum">{parseInt(ds.slice(8), 10)}</span>
              {hasLog && (
                <span className="tl-cal-dot" title={fmtDuration(secForDay)} />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// ─── Day detail panel ─────────────────────────────────────────────────────────

function DayDetail({ selectedDate, logs, activeLog, elapsed, onDelete }) {
  const today   = todayISO();
  const dateKey = selectedDate || today;
  const dayLogs = logs
    .filter(l => l.date === dateKey)
    .sort((a, b) => {
      const ta = a.clockIn?.toDate?.().getTime() ?? 0;
      const tb = b.clockIn?.toDate?.().getTime() ?? 0;
      return ta - tb;
    });

  const completedSec = dayLogs
    .filter(l => l.clockOut)
    .reduce((s, l) => s + (l.duration || 0), 0);

  const isLiveDay = activeLog?.date === dateKey;
  const totalSec  = completedSec + (isLiveDay ? elapsed : 0);

  const label = selectedDate
    ? dayLabel(selectedDate)
    : dayLabel(today);

  return (
    <div className="tl-detail-panel">
      {/* Header */}
      <div className="tl-detail-header">
        <div className="tl-detail-date">{label}</div>
        <div className="tl-detail-total">
          {totalSec > 0
            ? <><span className="tl-detail-total-val">{fmtDuration(totalSec)}</span><span className="tl-detail-total-label">total</span></>
            : <span className="tl-detail-total-label">No logs</span>
          }
        </div>
      </div>

      {/* Session list */}
      {dayLogs.length === 0 ? (
        <div className="tl-detail-empty">
          <svg width="32" height="32" viewBox="0 0 32 32" fill="none" stroke="var(--muted)" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="16" cy="16" r="12"/>
            <path d="M16 10v6l4 4"/>
          </svg>
          <span>No time logged</span>
        </div>
      ) : (
        <div className="tl-detail-list">
          {dayLogs.map((entry) => {
            const isActive = !entry.clockOut;
            return (
              <div key={entry.id} className={`tl-detail-entry${isActive ? " tl-detail-entry--active" : ""}`}>
                <div className="tl-detail-entry-left">
                  <span className={`tl-detail-entry-dot${isActive ? " tl-detail-entry-dot--live" : ""}`} />
                  <div>
                    <div className="tl-detail-entry-times">
                      <span>{fmtTime(entry.clockIn)}</span>
                      <span className="tl-detail-entry-arrow">→</span>
                      {isActive
                        ? <span className="tl-detail-entry-livelabel">Live</span>
                        : <span>{fmtTime(entry.clockOut)}</span>
                      }
                    </div>
                    {entry.note && (
                      <div className="tl-detail-entry-note">"{entry.note}"</div>
                    )}
                  </div>
                </div>
                <div className="tl-detail-entry-right">
                  <span className="tl-detail-entry-dur">
                    {isActive ? fmtDurationHHMMSS(elapsed) : fmtDuration(entry.duration)}
                  </span>
                  <button className="tl-entry-del" onClick={() => onDelete(entry)} title="Delete">
                    <IconTrash size={12} />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function TimeLog({ uid, displayName }) {
  const [logs,        setLogs]        = useState([]);
  const [activeLog,   setActiveLog]   = useState(null);
  const [busy,        setBusy]        = useState(false);
  const [noteModal,   setNoteModal]   = useState(false);
  const [pendingNote, setPendingNote] = useState("");
  const [confirmDel,  setConfirmDel]  = useState(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const [selDate,     setSelDate]     = useState(null);  // null = show today

  const now     = useLiveClock();
  const elapsed = useSessionTimer(activeLog?.clockIn);

  // ── Firestore listener ────────────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const q = query(
      collection(db, "timelogs"),
      where("uid", "==", uid),
      orderBy("clockIn", "desc"),
    );
    return onSnapshot(q, snap => {
      const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      setLogs(docs);
      const open = docs.find(d => !d.clockOut);
      setActiveLog(open || null);
    });
  }, [uid]);

  // ── Clock In ─────────────────────────────────────────────────────────────
  async function handleClockIn() {
    if (busy || activeLog) return;
    setBusy(true);
    try {
      await addDoc(collection(db, "timelogs"), {
        uid,
        date: todayISO(),
        clockIn: serverTimestamp(),
        clockOut: null,
        duration: null,
        note: "",
        createdAt: serverTimestamp(),
      });
    } finally { setBusy(false); }
  }

  // ── Clock Out ─────────────────────────────────────────────────────────────
  function handleClockOutClick() {
    if (!activeLog) return;
    setPendingNote("");
    setNoteModal(true);
  }

  async function confirmClockOut() {
    if (!activeLog) return;
    setBusy(true);
    setNoteModal(false);
    try {
      const clockInDate = activeLog.clockIn instanceof Timestamp
        ? activeLog.clockIn.toDate()
        : activeLog.clockIn?.toDate?.() ?? new Date(activeLog.clockIn);
      const duration = Math.floor((Date.now() - clockInDate.getTime()) / 1000);
      await updateDoc(doc(db, "timelogs", activeLog.id), {
        clockOut: serverTimestamp(),
        duration,
        note: pendingNote.trim(),
      });
    } finally { setBusy(false); }
  }

  // ── Delete ────────────────────────────────────────────────────────────────
  async function handleDelete(entry) {
    await deleteDoc(doc(db, "timelogs", entry.id));
    setConfirmDel(null);
  }

  // ── Reset all ─────────────────────────────────────────────────────────────
  async function handleReset() {
    setConfirmReset(false);
    if (!logs.length) return;
    // Firestore batches are capped at 500 ops; chunk if needed
    const chunks = [];
    for (let i = 0; i < logs.length; i += 500) chunks.push(logs.slice(i, i + 500));
    for (const chunk of chunks) {
      const batch = writeBatch(db);
      chunk.forEach(l => batch.delete(doc(db, "timelogs", l.id)));
      await batch.commit();
    }
    setSelDate(null);
  }

  // ── Derived stats ─────────────────────────────────────────────────────────
  const todayStr  = todayISO();
  const todaySec  = totalSec(logs, todayStr) + (activeLog?.date === todayStr ? elapsed : 0);

  const weekSec = useMemo(() => {
    const d = new Date(); d.setDate(d.getDate() - 6);
    const ago = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const base = logs.filter(l => l.date >= ago && l.clockOut).reduce((s, l) => s + (l.duration || 0), 0);
    return base + (activeLog && activeLog.date >= ago ? elapsed : 0);
  }, [logs, activeLog, elapsed]);

  const allTimeSec = useMemo(() =>
    logs.filter(l => l.clockOut).reduce((s, l) => s + (l.duration || 0), 0)
    + (activeLog ? elapsed : 0),
  [logs, activeLog, elapsed]);

  const clockStr = now.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true });
  const dateStr  = now.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return (
    <div>

      {/* ── Page header ── */}
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Time Log</h1>
        </div>
        {logs.length > 0 && (
          <button className="btn tl-reset-btn" onClick={() => setConfirmReset(true)}>
            <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 7a5 5 0 1 0 1-3"/>
              <path d="M2 2v3h3"/>
            </svg>
            Reset all logs
          </button>
        )}
      </div>

      {/* ── Badge card ── */}
      <div className="tl-badge-card">

        {/* Live clock */}
        <div className="tl-clock-face">
          <div className="tl-clock-label">Current time</div>
          <div className="tl-clock-time">{clockStr}</div>
          <div className="tl-clock-date">{dateStr}</div>
        </div>

        <div className="tl-badge-divider" />

        {/* Status + action */}
        <div className="tl-badge-action">
          <div className="tl-status-row">
            <span className={`tl-status-dot${activeLog ? " tl-status-dot--active" : ""}`} />
            <span className="tl-status-label">
              {activeLog ? "Currently clocked in" : "Ready to clock in"}
            </span>
          </div>

          {activeLog
            ? <div className="tl-elapsed">{fmtDurationHHMMSS(elapsed)}</div>
            : <div className="tl-elapsed tl-elapsed--idle">— : — : —</div>
          }

          <button
            className={`tl-btn${activeLog ? " tl-btn--out" : " tl-btn--in"}`}
            onClick={activeLog ? handleClockOutClick : handleClockIn}
            disabled={busy}
          >
            {activeLog ? (
              <>
                <span className="tl-btn-icon">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8"/>
                    <rect x="7" y="7" width="6" height="6" rx="1.2" fill="currentColor"/>
                  </svg>
                </span>
                Clock Out
              </>
            ) : (
              <>
                <span className="tl-btn-icon">
                  <svg width="18" height="18" viewBox="0 0 20 20" fill="none">
                    <circle cx="10" cy="10" r="8" stroke="currentColor" strokeWidth="1.8"/>
                    <path d="M10 6v4l2.5 2.5" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
                  </svg>
                </span>
                Clock In
              </>
            )}
          </button>

          {activeLog && (
            <div className="tl-clockedin-since">
              Clocked in since {fmtTime(activeLog.clockIn)}
            </div>
          )}
        </div>

        {/* Today total chip */}
        <div className="tl-badge-today">
          <div className="tl-badge-today-label">Today</div>
          <div className="tl-badge-today-val">{fmtDuration(todaySec)}</div>
          <div className="tl-badge-today-sub">
            {logs.filter(l => l.date === todayStr).length} session{logs.filter(l => l.date === todayStr).length !== 1 ? "s" : ""}
          </div>
        </div>

      </div>

      {/* ── Stats row ── */}
      <div className="tl-stats-row">
        <div className="tl-stat-card">
          <div className="tl-stat-label">This Week</div>
          <div className="tl-stat-value">{fmtDuration(weekSec)}</div>
          <div className="tl-stat-sub">Last 7 days</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">All Time</div>
          <div className="tl-stat-value">{fmtDuration(allTimeSec)}</div>
          <div className="tl-stat-sub">{logs.filter(l => l.clockOut).length} sessions completed</div>
        </div>
        <div className="tl-stat-card">
          <div className="tl-stat-label">Active days</div>
          <div className="tl-stat-value">{new Set(logs.filter(l => l.clockOut).map(l => l.date)).size}</div>
          <div className="tl-stat-sub">Days with logged time</div>
        </div>
      </div>

      {/* ── Calendar + Day detail ── */}
      <div className="tl-cal-layout">
        <TimeLogCalendar
          logs={logs}
          activeLog={activeLog}
          elapsed={elapsed}
          selectedDate={selDate}
          onSelectDate={setSelDate}
        />
        <DayDetail
          selectedDate={selDate}
          logs={logs}
          activeLog={activeLog}
          elapsed={elapsed}
          onDelete={setConfirmDel}
        />
      </div>

      {/* ── Clock-out modal ── */}
      {noteModal && createPortal(
        <div className="modal open" onClick={() => setNoteModal(false)}>
          <div className="modalbox" style={{ maxWidth: 420 }} onClick={e => e.stopPropagation()}>
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom: 18 }}>
              <h2 style={{ margin: 0 }}>Clock Out</h2>
              <button style={{ background:"none", border:"none", cursor:"pointer", color:"var(--muted)", padding: 4, borderRadius: 8 }}
                onClick={() => setNoteModal(false)}>
                <IconClose size={18} />
              </button>
            </div>
            <div className="tl-modal-elapsed">
              <div className="tl-modal-elapsed-label">Session duration</div>
              <div className="tl-modal-elapsed-value">{fmtDurationHHMMSS(elapsed)}</div>
            </div>
            <div className="formgrid" style={{ gridTemplateColumns:"1fr", marginTop: 18 }}>
              <div className="field full">
                <label>Add a note <span style={{ color:"var(--muted)", fontWeight:400 }}>(optional)</span></label>
                <textarea autoFocus value={pendingNote} onChange={e => setPendingNote(e.target.value)}
                  placeholder="What did you work on?" rows={3} style={{ resize:"none", fontFamily:"inherit" }} />
              </div>
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setNoteModal(false)}>Cancel</button>
              <button className="btn primary" onClick={confirmClockOut} disabled={busy}>
                {busy ? "Saving…" : "Clock Out"}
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
          message="Delete this time log entry? This cannot be undone."
          onConfirm={() => handleDelete(confirmDel)}
          onCancel={() => setConfirmDel(null)}
        />
      )}

      {/* ── Reset confirm ── */}
      {confirmReset && (
        <ConfirmDialog
          open
          danger
          title="Reset all time logs?"
          message={`This will permanently delete all ${logs.length} log entr${logs.length === 1 ? "y" : "ies"}. Use this to clear test data before going live.`}
          confirmLabel="Delete all"
          onConfirm={handleReset}
          onCancel={() => setConfirmReset(false)}
        />
      )}

    </div>
  );
}
