import { useState, useEffect, useMemo, useRef } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import {
  IconPlus, IconEdit, IconTrash, IconClose,
  IconCatAppointment, IconCatBirthday, IconCatEvent,
  IconCatMeeting, IconCatReminder, IconCatHoliday, IconCatLeave, IconCatOffice, IconCatWFH,
} from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

// ─── Philippine Holidays API ──────────────────────────────────────────────────
// Source: https://date.nager.at — free, no API key, any year

const _memCache = new Map(); // in-memory session cache

function lsGet(year) {
  try {
    const item = localStorage.getItem(`ph_hol_${year}`);
    if (!item) return null;
    const { data, ts } = JSON.parse(item);
    // Refresh after 30 days
    if (Date.now() - ts > 30 * 86400000) return null;
    return data;
  } catch { return null; }
}

function lsSet(year, data) {
  try { localStorage.setItem(`ph_hol_${year}`, JSON.stringify({ data, ts: Date.now() })); }
  catch {}
}

// Hardcoded fallback (offline / API unavailable)
const PH_FIXED_FALLBACK = [
  { m:1,  d:1,  name:"New Year's Day"                       },
  { m:2,  d:25, name:"EDSA People Power Revolution"         },
  { m:4,  d:9,  name:"Day of Valor (Araw ng Kagitingan)"    },
  { m:5,  d:1,  name:"Labour Day"                           },
  { m:6,  d:12, name:"Independence Day"                     },
  { m:8,  d:21, name:"Ninoy Aquino Day"                     },
  { m:11, d:1,  name:"All Saints' Day"                      },
  { m:11, d:2,  name:"All Souls' Day"                       },
  { m:11, d:30, name:"Bonifacio Day"                        },
  { m:12, d:8,  name:"Feast of the Immaculate Conception"   },
  { m:12, d:24, name:"Christmas Eve"                        },
  { m:12, d:25, name:"Christmas Day"                        },
  { m:12, d:30, name:"Rizal Day"                            },
  { m:12, d:31, name:"Last Day of The Year"                 },
];

function fallbackHolidays(year) {
  return PH_FIXED_FALLBACK.map(h => ({
    date: `${year}-${String(h.m).padStart(2,"0")}-${String(h.d).padStart(2,"0")}`,
    name: h.name, localName: h.name,
  }));
}

async function fetchPhHolidays(year) {
  if (_memCache.has(year)) return _memCache.get(year);

  const cached = lsGet(year);
  if (cached) { _memCache.set(year, cached); return cached; }

  try {
    const res = await fetch(
      `https://date.nager.at/api/v3/PublicHolidays/${year}/PH`,
      { signal: AbortSignal.timeout(6000) }
    );
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json = await res.json();
    const data = json.map(h => ({ date: h.date, name: h.name, localName: h.localName }));
    _memCache.set(year, data);
    lsSet(year, data);
    return data;
  } catch {
    const fb = fallbackHolidays(year);
    _memCache.set(year, fb);
    return fb;
  }
}

// ─── Categories ───────────────────────────────────────────────────────────────

const CATEGORIES = [
  { key: "appointment", label: "Appointment",    color: "#0288D1", light: "#E1F5FE", Icon: IconCatAppointment, hasRecurrence: true  },
  { key: "birthday",    label: "Birthday",        color: "#E91E63", light: "#FCE4EC", Icon: IconCatBirthday,    autoRecurrence: "yearly" },
  { key: "event",       label: "Event",           color: "#7B1FA2", light: "#F3E5F5", Icon: IconCatEvent,       hasRecurrence: false },
  { key: "leave",       label: "Leave",           color: "#00897B", light: "#E0F2F1", Icon: IconCatLeave,       hasRecurrence: false, hasLeaveType: true },
  { key: "meeting",     label: "Meeting",         color: "#00695C", light: "#E0F2F1", Icon: IconCatMeeting,     hasRecurrence: true  },
  { key: "office",      label: "Office Day",      color: "#1565C0", light: "#E3F2FD", Icon: IconCatOffice,      hasRecurrence: false },
  { key: "reminder",    label: "Reminder",        color: "#F57C00", light: "#FFF3E0", Icon: IconCatReminder,    hasRecurrence: true  },
  { key: "wfh",         label: "Work From Home",  color: "#2E7D32", light: "#E8F5E9", Icon: IconCatWFH,         hasRecurrence: false },
];

const LEAVE_TYPES = [
  { key: "vacation", label: "Vacation Leave", color: "#00897B" },
  { key: "sick",     label: "Sick Leave",     color: "#E53935" },
  { key: "wellness", label: "Wellness Leave", color: "#8E24AA" },
];

function leaveTypeOf(key) { return LEAVE_TYPES.find(t => t.key === key) || LEAVE_TYPES[0]; }

// Holiday is a system-only filter (not user-creatable)
const HOLIDAY_CAT = { key: "holiday", label: "PH Holiday", color: "#C62828", light: "#FFEBEE", Icon: IconCatHoliday, isSystem: true };

const ALL_FILTERS = [...CATEGORIES, HOLIDAY_CAT];

const RECURRENCE = [
  { key: "none",     label: "One time",        short: null        },
  { key: "daily",    label: "Every day",        short: "Daily"     },
  { key: "weekly",   label: "Every week",       short: "Weekly"    },
  { key: "biweekly", label: "Every 2 weeks",    short: "Bi-weekly" },
  { key: "monthly",  label: "Every month",      short: "Monthly"   },
  { key: "yearly",   label: "Every year",       short: "Yearly"    },
  { key: "mon",      label: "Every Monday",     short: "Mon"       },
  { key: "tue",      label: "Every Tuesday",    short: "Tue"       },
  { key: "wed",      label: "Every Wednesday",  short: "Wed"       },
  { key: "thu",      label: "Every Thursday",   short: "Thu"       },
  { key: "fri",      label: "Every Friday",     short: "Fri"       },
  { key: "sat",      label: "Every Saturday",   short: "Sat"       },
  { key: "sun",      label: "Every Sunday",     short: "Sun"       },
];

const DAYS   = ["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];
const WEEKDAY_MAP = { mon:1, tue:2, wed:3, thu:4, fri:5, sat:6, sun:0 };

// ─── Helpers ──────────────────────────────────────────────────────────────────

function catOf(key) { return CATEGORIES.find(c => c.key === key) || CATEGORIES[0]; }
function recOf(key) { return RECURRENCE.find(r => r.key === key) || RECURRENCE[0]; }
function isoToday() { return new Date().toISOString().slice(0, 10); }
function toDS(y, m, d) { return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`; }

function doesRecurOn(appt, dateStr) {
  const rec = appt.recurrence || "none";
  if (rec === "none") return appt.date === dateStr;
  const start = new Date(appt.date + "T12:00:00");
  const check = new Date(dateStr  + "T12:00:00");
  if (check < start) return false;
  const diff = Math.round((check - start) / 86400000);
  switch (rec) {
    case "yearly":   return dateStr.slice(5) === appt.date.slice(5);
    case "monthly":  return dateStr.slice(8) === appt.date.slice(8);
    case "weekly":   return start.getDay() === check.getDay();
    case "biweekly": return start.getDay() === check.getDay() && diff % 14 === 0;
    case "daily":    return true;
    default: return WEEKDAY_MAP[rec] !== undefined && check.getDay() === WEEKDAY_MAP[rec];
  }
}

function nextOccurrence(appt) {
  const today = isoToday();
  // Range event
  if (appt.endDate && appt.endDate > appt.date) {
    if (appt.date >= today)    return appt.date;    // hasn't started
    if (appt.endDate >= today) return today;         // ongoing
    return appt.endDate;                             // ended
  }
  // Recurrence
  for (let i = 0; i < 366; i++) {
    const ds = new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
    if (doesRecurOn(appt, ds)) return ds;
  }
  return appt.date;
}

function daysUntilLabel(dateStr) {
  const today = isoToday();
  const diff = Math.round((new Date(dateStr + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
  if (diff === 0) return "Today!";
  if (diff === 1) return "Tomorrow";
  if (diff < 0)  return `${Math.abs(diff)}d ago`;
  return `${diff} days`;
}

function fmtDate(ds, opts) {
  return new Date(ds + "T12:00:00").toLocaleDateString("en-US", opts);
}

function fmtDateRange(startDs, endDs) {
  if (!endDs || endDs <= startDs) return fmtDate(startDs, { month:"short", day:"numeric", year:"numeric" });
  return `${fmtDate(startDs, { month:"short", day:"numeric" })} – ${fmtDate(endDs, { month:"short", day:"numeric", year:"numeric" })}`;
}

/** Returns true if appt (with range or recurrence) covers dateStr */
function occursOnDate(appt, dateStr) {
  if (appt.endDate && appt.endDate > appt.date) {
    return dateStr >= appt.date && dateStr <= appt.endDate;
  }
  return doesRecurOn(appt, dateStr);
}

/** For range events: "start" | "middle" | "end" | null (single day) */
function rangePos(appt, dateStr) {
  if (!appt.endDate || appt.endDate <= appt.date) return null;
  if (dateStr === appt.date)    return "start";
  if (dateStr === appt.endDate) return "end";
  return "middle";
}

const EMPTY_FORM = { title:"", date:isoToday(), endDate:"", time:"", note:"", category:"appointment", recurrence:"none", leaveType:"vacation" };

// ─── Chevrons ─────────────────────────────────────────────────────────────────
const ChevronLeft  = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M9 2L4 7l5 5"/></svg>
);
const ChevronRight = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M5 2l5 5-5 5"/></svg>
);
const ChevronDown  = () => (
  <svg width="11" height="11" viewBox="0 0 11 11" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M2 3.5l3.5 3.5 3.5-3.5"/></svg>
);

// ─── Holiday list table ───────────────────────────────────────────────────────
function HolidayList({ phHolidays, year }) {
  const today = isoToday();
  const rows = useMemo(() => {
    const all = [];
    Object.entries(phHolidays).forEach(([date, hols]) => {
      if (date.startsWith(String(year))) hols.forEach(h => all.push(h));
    });
    return all.sort((a, b) => a.date.localeCompare(b.date));
  }, [phHolidays, year]);

  if (rows.length === 0) {
    return (
      <div className="ws-catlist">
        <div className="ws-catlist-header" style={{ color: HOLIDAY_CAT.color }}>
          <HOLIDAY_CAT.Icon size={15} />
          <span>PH Holidays {year}</span>
          <span className="ws-catlist-count">Loading...</span>
        </div>
      </div>
    );
  }

  return (
    <div className="ws-catlist">
      <div className="ws-catlist-header" style={{ color: HOLIDAY_CAT.color }}>
        <HOLIDAY_CAT.Icon size={15} />
        <span>PH Holidays {year}</span>
        <span className="ws-catlist-count">{rows.length}</span>
      </div>
      <div className="ws-catlist-scroll">
        <table className="ws-catlist-table">
          <thead>
            <tr>
              <th>Holiday</th>
              <th>Filipino Name</th>
              <th>Date</th>
              <th>Day</th>
              <th>Days Until</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((h, i) => {
              const diff = Math.round((new Date(h.date + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
              const isPast   = diff < 0;
              const isToday  = diff === 0;
              const isSoon   = diff >= 0 && diff <= 14;
              return (
                <tr key={i} style={{ opacity: isPast ? .45 : 1 }}>
                  <td className="ws-catlist-title">{h.name}</td>
                  <td style={{ color:"var(--muted)", fontSize:12 }}>{h.localName || "—"}</td>
                  <td style={{ color:"var(--muted)", whiteSpace:"nowrap" }}>
                    {fmtDate(h.date, { month:"long", day:"numeric" })}
                  </td>
                  <td style={{ color:"var(--muted)" }}>
                    {fmtDate(h.date, { weekday:"short" })}
                  </td>
                  <td>
                    {isPast
                      ? <span style={{ color:"var(--muted)", fontSize:12 }}>Passed</span>
                      : <span className="ws-catlist-days"
                          style={{ background: isToday || isSoon ? HOLIDAY_CAT.color : "var(--accent-bg)",
                                   color: isToday || isSoon ? "#fff" : "var(--accent)" }}>
                          {daysUntilLabel(h.date)}
                        </span>
                    }
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <div className="ws-catlist-src">
        Source: date.nager.at · Philippine Public Holidays
      </div>
    </div>
  );
}

// ─── Category list table ──────────────────────────────────────────────────────
function CategoryList({ appts, category, onEdit, onDelete }) {
  const c   = catOf(category);
  const today = isoToday();

  const rows = useMemo(() =>
    [...appts].map(a => ({ ...a, _next: nextOccurrence(a) }))
              .sort((a, b) => a._next.localeCompare(b._next)),
  [appts]);

  if (rows.length === 0) {
    return (
      <div className="ws-catlist">
        <div className="ws-catlist-header" style={{ color: c.color }}>
          <c.Icon size={15} />
          <span>All {c.label}s</span>
          <span className="ws-catlist-count">0</span>
        </div>
        <div className="ws-catlist-empty">
          <c.Icon size={28} />
          <p>No {c.label.toLowerCase()}s yet.</p>
        </div>
      </div>
    );
  }

  const isBirthday    = category === "birthday";
  const isEvent       = category === "event" || category === "office" || category === "wfh";
  const hasRecurrence = !isBirthday && !isEvent;

  return (
    <div className="ws-catlist">
      <div className="ws-catlist-header" style={{ color: c.color }}>
        <c.Icon size={15} />
        <span>All {c.label}s</span>
        <span className="ws-catlist-count">{rows.length}</span>
      </div>
      <div className="ws-catlist-scroll">
        <table className="ws-catlist-table">
          <thead>
            <tr>
              <th>{isBirthday ? "Name" : "Title"}</th>
              {isBirthday    && <><th>Date</th><th>Next Birthday</th><th>Days Until</th></>}
              {isEvent       && <><th>Date</th><th>Notes</th></>}
              {hasRecurrence && <><th>Next Date</th><th>Time</th><th>Repeats</th><th>Notes</th></>}
              <th></th>
            </tr>
          </thead>
          <tbody>
            {rows.map(a => {
              const nd   = a._next;
              const rec  = recOf(a.recurrence);
              const diff = Math.round((new Date(nd + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
              const urgent = diff >= 0 && diff <= 7;
              return (
                <tr key={a.id}>
                  <td className="ws-catlist-title">{a.title}</td>

                  {isBirthday && <>
                    <td style={{ color:"var(--muted)", whiteSpace:"nowrap" }}>
                      {fmtDate(a.date, { month:"long", day:"numeric" })}
                    </td>
                    <td style={{ whiteSpace:"nowrap" }}>
                      {fmtDate(nd, { month:"short", day:"numeric", year:"numeric" })}
                    </td>
                    <td>
                      <span className="ws-catlist-days" style={{ background: urgent ? c.color : "var(--accent-bg)", color: urgent ? "#fff" : c.color }}>
                        {daysUntilLabel(nd)}
                      </span>
                    </td>
                  </>}

                  {isEvent && <>
                    <td style={{ color:"var(--muted)", whiteSpace:"nowrap" }}>
                      {fmtDateRange(a.date, a.endDate)}
                    </td>
                    <td className="ws-catlist-note">{a.note || "—"}</td>
                  </>}

                  {hasRecurrence && <>
                    <td style={{ whiteSpace:"nowrap" }}>
                      <span style={{ fontWeight:600 }}>
                        {fmtDateRange(a.date, a.endDate)}
                      </span>
                      {diff === 0 && <span className="ws-catlist-today-badge">Today</span>}
                    </td>
                    <td style={{ color:"var(--muted)" }}>{a.time || "—"}</td>
                    <td>
                      {rec.short
                        ? <span className="ws-catlist-rec" style={{ background: c.color + "18", color: c.color }}>{rec.short}</span>
                        : <span style={{ color:"var(--muted)" }}>One time</span>}
                    </td>
                    <td className="ws-catlist-note">{a.note || "—"}</td>
                  </>}

                  <td className="ws-catlist-actions">
                    <button onClick={() => onEdit(a)} title="Edit">
                      <svg width="13" height="13" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M10.5 1.5l3 3L5 13H2v-3L10.5 1.5z"/>
                      </svg>
                    </button>
                    <button onClick={() => onDelete(a)} title="Delete">
                      <svg width="13" height="13" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M2 4h11M5 4V2h5v2M6 7v5M9 7v5M3 4l1 9h7l1-9"/>
                      </svg>
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
}

// ─── Main component ───────────────────────────────────────────────────────────

export default function CalendarPage({ uid, userEmail, sharedCalendarStore }) {
  const now = useMemo(() => new Date(), []);
  const [year, setYear]         = useState(now.getFullYear());
  const [month, setMonth]       = useState(now.getMonth());
  const [appts, setAppts]       = useState([]);
  const [modal, setModal]       = useState(null);
  const [selDate, setSelDate]   = useState(null);
  const [form, setForm]         = useState(EMPTY_FORM);
  const [busy, setBusy]         = useState(false);
  const [confirmDel, setConfirmDel]     = useState(null);
  const [catFilter, setCatFilter]       = useState("all");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [phHolidays, setPhHolidays]     = useState({});  // date -> [{name,localName}]
  const dropdownRef = useRef(null);

  // ── Shared calendar mode ──────────────────────────────────────────────────
  const [calMode,          setCalMode]          = useState("personal"); // "personal" | "shared"
  const [sharedManageOpen, setSharedManageOpen] = useState(false);
  const [newCalName,       setNewCalName]        = useState("");
  const [newCalColor,      setNewCalColor]       = useState("#1565C0");
  const [newCalOpen,       setNewCalOpen]        = useState(false);
  const [newCalBusy,       setNewCalBusy]        = useState(false);
  const [inviteEmail,      setInviteEmail]       = useState("");
  const [inviteBusy,       setInviteBusy]        = useState(false);
  const [manageTab,        setManageTab]         = useState("members");
  const [renameVal,        setRenameVal]         = useState("");
  const [confirmDelCal,    setConfirmDelCal]     = useState(false);

  // Safe fallback if sharedCalendarStore not provided yet
  const sc = sharedCalendarStore || {
    sharedCalendars: [], selectedCalendarId: null, setSelectedCalendarId: () => {},
    selectedCalendar: null, isOwner: false, events: [], loading: false,
    createCalendar: async () => {}, inviteMember: async () => {}, removeMember: async () => {},
    leaveCalendar: async () => {}, deleteCalendar: async () => {}, renameCalendar: async () => {},
    updateCalendarColor: async () => {}, addEvent: async () => {}, updateEvent: async () => {}, deleteEvent: async () => {},
  };

  // Close dropdown on outside click
  useEffect(() => {
    const h = e => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target))
        setDropdownOpen(false);
    };
    document.addEventListener("mousedown", h);
    return () => document.removeEventListener("mousedown", h);
  }, []);

  // Fetch PH holidays for visible years from Nager.Date API
  useEffect(() => {
    async function load() {
      const years = [year - 1, year, year + 1];
      const results = await Promise.all(years.map(fetchPhHolidays));
      const map = {};
      years.forEach((y, i) => {
        results[i].forEach(h => { (map[h.date] ??= []).push(h); });
      });
      setPhHolidays(map);
    }
    load();
  }, [year]);

  // Firestore listener
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db, "appointments"), where("uid", "==", uid));
    return onSnapshot(q, snap =>
      setAppts(snap.docs.map(d => ({ id: d.id, ...d.data() }))),
    );
  }, [uid]);

  const { daysInMonth, startOffset } = useMemo(() => ({
    daysInMonth: new Date(year, month + 1, 0).getDate(),
    startOffset: new Date(year, month, 1).getDay(),
  }), [year, month]);

  // Auto-select the first shared calendar when switching to Shared mode
  useEffect(() => {
    if (calMode === "shared" && sc.sharedCalendars.length > 0 && !sc.selectedCalendarId) {
      sc.setSelectedCalendarId(sc.sharedCalendars[0].id);
    }
  }, [calMode, sc.sharedCalendars.length]); // eslint-disable-line react-hooks/exhaustive-deps

  function prevMonth() {
    if (month === 0) { setMonth(11); setYear(y => y - 1); } else setMonth(m => m - 1);
  }
  function nextMonth() {
    if (month === 11) { setMonth(0); setYear(y => y + 1); } else setMonth(m => m + 1);
  }

  function openNew(date) {
    setForm({ ...EMPTY_FORM, date: date || isoToday() });
    setModal({ mode: "new" });
  }
  function openEdit(a) {
    setForm({ title: a.title, date: a.date, endDate: a.endDate || "", time: a.time || "", note: a.note || "",
              category: a.category || "appointment", recurrence: a.recurrence || "none",
              leaveType: a.leaveType || "vacation" });
    setModal({ mode: "edit", appt: a });
  }
  function handleCatChange(cat) {
    const def = catOf(cat);
    setForm(f => ({ ...f, category: cat,
      recurrence: def.autoRecurrence ?? (def.hasRecurrence ? f.recurrence : "none") }));
  }

  async function save() {
    if (!form.title.trim()) return;
    if (calMode === "shared" && sharedCalendarStore && !sc.selectedCalendarId) return;
    setBusy(true);
    const def = catOf(form.category);
    const recurrence = def.autoRecurrence ?? form.recurrence ?? "none";
    const payload = {
      title:     form.title.trim(),
      date:      form.date,
      endDate:   (form.endDate && form.endDate > form.date) ? form.endDate : null,
      time:      form.time || null,
      note:      form.note.trim() || null,
      category:  form.category,
      recurrence,
      leaveType: form.category === "leave" ? form.leaveType : null,
    };
    try {
      if (calMode === "shared" && sharedCalendarStore) {
        if (modal.mode === "new") {
          await sharedCalendarStore.addEvent(payload);
        } else {
          await sharedCalendarStore.updateEvent(modal.appt.id, payload);
        }
      } else {
        if (modal.mode === "new") {
          await addDoc(collection(db, "appointments"), { uid, ...payload, createdAt: serverTimestamp() });
        } else {
          await updateDoc(doc(db, "appointments", modal.appt.id), payload);
        }
      }
      setModal(null);
    } finally { setBusy(false); }
  }

  async function handleCreateCal() {
    if (!newCalName.trim()) return;
    setNewCalBusy(true);
    try {
      await sc.createCalendar(newCalName.trim(), newCalColor);
      setNewCalOpen(false);
    } catch (e) {
      alert(e.message);
    } finally { setNewCalBusy(false); }
  }

  async function handleInvite() {
    if (!inviteEmail.trim()) return;
    setInviteBusy(true);
    try {
      await sc.inviteMember(sc.selectedCalendarId, inviteEmail.trim());
      setInviteEmail("");
    } catch (e) {
      alert(e.message);
    } finally { setInviteBusy(false); }
  }

  const todayStr = isoToday();

  // ── Active appointments: personal or shared based on tab ─────────────────
  const activeAppts = useMemo(
    () => calMode === "shared" ? (sharedCalendarStore?.events || []) : appts,
    [calMode, sharedCalendarStore?.events, appts],  // eslint-disable-line react-hooks/exhaustive-deps
  );

  const filteredAppts = catFilter === "all" || catFilter === "holiday"
    ? activeAppts : activeAppts.filter(a => (a.category || "appointment") === catFilter);

  // ── Build week rows (including padding from prev/next month) ──────────────
  const weeks = useMemo(() => {
    const all = [];
    for (let i = 0; i < startOffset; i++) {
      const pd = new Date(year, month, 1 - (startOffset - i));
      all.push({ ds: pd.toISOString().slice(0,10), inMonth: false, d: pd.getDate() });
    }
    for (let d = 1; d <= daysInMonth; d++) {
      all.push({ ds: toDS(year, month, d), inMonth: true, d });
    }
    while (all.length % 7 !== 0) {
      const nd = new Date(year, month + 1, all.length - daysInMonth - startOffset + 1);
      all.push({ ds: nd.toISOString().slice(0,10), inMonth: false, d: nd.getDate() });
    }
    const result = [];
    for (let i = 0; i < all.length; i += 7) result.push(all.slice(i, i + 7));
    return result;
  }, [year, month, daysInMonth, startOffset]);

  // ── Span bars: multi-day range events per week ────────────────────────────
  const weekSpansByWeek = useMemo(() => {
    return weeks.map(week => {
      const ws = week[0].ds;
      const we = week[6].ds;
      return filteredAppts
        .filter(a => a.endDate && a.endDate > a.date)
        .filter(a => a.date <= we && a.endDate >= ws)
        .map(a => {
          const c     = catOf(a.category);
          const color = a.category === "leave" ? leaveTypeOf(a.leaveType).color : c.color;
          const startCol = a.date < ws ? 0 : week.findIndex(cell => cell.ds === a.date);
          const endCol   = a.endDate > we ? 6 : week.reduce((last, cell, i) => cell.ds <= a.endDate ? i : last, -1);
          return {
            key: `${a.id}-${ws}`,
            title: a.title, color, Icon: c.Icon,
            colStart: startCol + 1,
            colSpan:  endCol - startCol + 1,
            startsInWeek: a.date >= ws,
            endsInWeek:   a.endDate <= we,
            appt: a,
          };
        });
    });
  }, [filteredAppts, weeks]);

  // ── Single-day events per date (range events excluded — shown as span bars) ─
  const singleApptsByDate = useMemo(() => {
    const map = {};
    weeks.forEach(week => week.forEach(({ ds, inMonth }) => {
      if (!inMonth) return;
      filteredAppts
        .filter(a => !(a.endDate && a.endDate > a.date))
        .forEach(a => { if (occursOnDate(a, ds)) (map[ds] ??= []).push(a); });
    }));
    return map;
  }, [filteredAppts, weeks]);

  const apptsByDate = useMemo(() => {
    const map = {};
    const days = new Date(year, month + 1, 0).getDate();
    for (let d = 1; d <= days; d++) {
      const ds = toDS(year, month, d);
      filteredAppts.forEach(a => { if (occursOnDate(a, ds)) (map[ds] ??= []).push(a); });
    }
    return map;
  }, [filteredAppts, year, month]);

  const selectedAppts = selDate
    ? filteredAppts.filter(a => occursOnDate(a, selDate))
        .sort((a, b) => (a.time || "99:99").localeCompare(b.time || "99:99"))
    : [];

  const upcoming = useMemo(() => {
    const rows = [];
    for (let i = 0; i < 30; i++) {
      const ds = new Date(Date.now() + i * 86400000).toISOString().slice(0, 10);
      activeAppts.forEach(a => { if (occursOnDate(a, ds)) rows.push({ ...a, _ds: ds }); });
    }
    return rows.sort((a, b) => a._ds.localeCompare(b._ds) || (a.time || "").localeCompare(b.time || ""));
  }, [activeAppts]);

  const catCounts = useMemo(() => {
    const c = {};
    activeAppts.forEach(a => { const k = a.category || "appointment"; c[k] = (c[k] || 0) + 1; });
    c.holiday = Object.values(phHolidays).reduce((s, arr) => s + arr.length, 0);
    return c;
  }, [activeAppts, phHolidays]);

  const activeCatDef = catOf(form.category);
  const selectedFilter = catFilter === "all" ? null : ALL_FILTERS.find(f => f.key === catFilter);
  const showList     = catFilter !== "all";
  const showHoliday  = catFilter === "holiday";


  return (
    <div>

      {/* Top bar: title + unified toolbar (month nav | dropdown | add event) */}
      <div className="ws-cal-topbar">
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Calendar</h1>
        </div>
      </div>

      {/* Tab switcher: My Calendar | Shared */}
      {sharedCalendarStore && (
        <div className="ws-cal-tabs">
          <button
            className={`ws-cal-tab${calMode === "personal" ? " ws-cal-tab--active" : ""}`}
            onClick={() => setCalMode("personal")}>
            <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="9" cy="6" r="3"/><path d="M2 17c0-3.87 3.13-7 7-7s7 3.13 7 7"/>
            </svg>
            My Calendar
          </button>
          <button
            className={`ws-cal-tab${calMode === "shared" ? " ws-cal-tab--active" : ""}`}
            onClick={() => setCalMode("shared")}>
            <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <circle cx="5.5" cy="7" r="2.5"/><circle cx="12.5" cy="7" r="2.5"/><path d="M1 16c0-2.76 2.24-5 5-5h6c2.76 0 5 2.24 5 5"/>
            </svg>
            Shared
            {sc.sharedCalendars.length > 0 && (
              <span className="ws-cal-tab-count">{sc.sharedCalendars.length}</span>
            )}
          </button>
        </div>
      )}

      {/* Shared calendar selector row */}
      {calMode === "shared" && sharedCalendarStore && sc.sharedCalendars.length > 0 && (
        <div className="ws-cal-shared-row">
          {sc.sharedCalendars.map(cal => (
            <button key={cal.id}
              className={`ws-cal-cal-pill${sc.selectedCalendarId === cal.id ? " ws-cal-cal-pill--active" : ""}`}
              style={{ "--cal-color": cal.color || "#1565C0" }}
              onClick={() => sc.setSelectedCalendarId(cal.id)}>
              <span className="ws-cal-cal-dot" style={{ background: cal.color || "#1565C0" }} />
              {cal.name}
              {(cal.memberUids || []).length > 0 && (
                <span className="ws-cal-cal-members-count">
                  {(cal.memberUids || []).length + 1}
                  <svg width="10" height="10" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                    <circle cx="5" cy="5" r="2"/><circle cx="9.5" cy="5" r="2"/><path d="M1 13c0-2.21 1.79-4 4-4h5c2.21 0 4 1.79 4 4"/>
                  </svg>
                </span>
              )}
            </button>
          ))}
          <button className="ws-cal-cal-pill ws-cal-cal-pill--new"
            onClick={() => { setNewCalName(""); setNewCalColor("#1565C0"); setNewCalOpen(true); }}>
            <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              <path d="M7 2v10M2 7h10"/>
            </svg>
            New
          </button>
          {sc.selectedCalendar && (
            <button className="ws-cal-cal-pill ws-cal-cal-pill--manage"
              onClick={() => { setRenameVal(sc.selectedCalendar.name); setManageTab("members"); setConfirmDelCal(false); setSharedManageOpen(true); }}>
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <circle cx="7" cy="7" r="2"/><path d="M7 1v2M7 11v2M1 7h2M11 7h2M2.93 2.93l1.41 1.41M9.66 9.66l1.41 1.41M2.93 11.07l1.41-1.41M9.66 4.34l1.41-1.41"/>
              </svg>
              Manage
            </button>
          )}
        </div>
      )}

      {/* Shared calendar empty state */}
      {calMode === "shared" && sharedCalendarStore && sc.sharedCalendars.length === 0 && (
        <div className="ws-cal-shared-empty">
          <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <circle cx="13" cy="15" r="5"/><circle cx="27" cy="15" r="5"/>
            <path d="M3 36c0-5.52 4.48-10 10-10h14c5.52 0 10 4.48 10 10"/>
          </svg>
          <p>No shared calendars yet. Create one and invite your team or family.</p>
          <button className="btn primary" onClick={() => { setNewCalName(""); setNewCalColor("#1565C0"); setNewCalOpen(true); }}>
            Create shared calendar
          </button>
        </div>
      )}

      {/* Toolbar: [spacer] [< Month >] [dropdown + add event] — month always centered */}
      <div className="ws-cal-toolbar">
        <div className="ws-cal-toolbar-left" />
        <div className="ws-cal-nav">
          <button className="ws-cal-nav-btn" onClick={prevMonth}><ChevronLeft /></button>
          <span className="ws-cal-month-label">{MONTHS[month]} {year}</span>
          <button className="ws-cal-nav-btn" onClick={nextMonth}><ChevronRight /></button>
        </div>
        <div className="ws-cal-toolbar-actions">
          <div className="ws-cal-dropdown-wrap" ref={dropdownRef}>
            <button className="ws-cal-dropdown-btn" onClick={() => setDropdownOpen(o => !o)}>
              {selectedFilter
                ? <span className="ws-cal-dropdown-icon" style={{ color: selectedFilter.color }}><selectedFilter.Icon size={15} /></span>
                : <span className="ws-cal-dropdown-icon" style={{ color: "var(--accent)" }}>
                    <svg width="15" height="15" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="3" width="14" height="13" rx="2"/><path d="M2 7h14"/>
                      <circle cx="6" cy="11" r=".75" fill="currentColor" stroke="none"/>
                      <circle cx="9" cy="11" r=".75" fill="currentColor" stroke="none"/>
                      <circle cx="12" cy="11" r=".75" fill="currentColor" stroke="none"/>
                    </svg>
                  </span>
              }
              <span className="ws-cal-dropdown-label">{selectedFilter ? selectedFilter.label : "All categories"}</span>
              <span className="ws-cal-dropdown-count">{catFilter === "all" ? appts.length : (catCounts[catFilter] || 0)}</span>
              <ChevronDown />
            </button>
            {dropdownOpen && (
              <div className="ws-cal-dropdown-menu">
                <button className={`ws-cal-dropdown-item${catFilter === "all" ? " ws-cal-dropdown-item--active" : ""}`}
                  onClick={() => { setCatFilter("all"); setDropdownOpen(false); }}>
                  <span className="ws-cal-dropdown-item-icon" style={{ "--item-color": "var(--accent)", "--item-light": "var(--accent-bg)" }}>
                    <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
                      <rect x="2" y="3" width="14" height="13" rx="2"/><path d="M2 7h14"/>
                    </svg>
                  </span>
                  <span className="ws-cal-dropdown-item-label">All categories</span>
                  <span className="ws-cal-dropdown-item-count">{appts.length}</span>
                </button>
                {CATEGORIES.map(c => (
                  <button key={c.key}
                    className={`ws-cal-dropdown-item${catFilter === c.key ? " ws-cal-dropdown-item--active" : ""}`}
                    style={{ "--item-color": c.color, "--item-light": c.light }}
                    onClick={() => { setCatFilter(c.key); setDropdownOpen(false); }}>
                    <span className="ws-cal-dropdown-item-icon"><c.Icon size={14} /></span>
                    <span className="ws-cal-dropdown-item-label">{c.label}</span>
                    <span className="ws-cal-dropdown-item-count">{catCounts[c.key] || 0}</span>
                  </button>
                ))}
                <div className="ws-cal-dropdown-divider" />
                <button className={`ws-cal-dropdown-item${catFilter === "holiday" ? " ws-cal-dropdown-item--active" : ""}`}
                  style={{ "--item-color": HOLIDAY_CAT.color, "--item-light": HOLIDAY_CAT.light }}
                  onClick={() => { setCatFilter("holiday"); setDropdownOpen(false); }}>
                  <span className="ws-cal-dropdown-item-icon"><HOLIDAY_CAT.Icon size={14} /></span>
                  <span className="ws-cal-dropdown-item-label">PH Holiday</span>
                  <span className="ws-cal-dropdown-item-count">{catCounts.holiday || 0}</span>
                </button>
              </div>
            )}
          </div>
          <button className="btn primary" onClick={() => openNew()}
            disabled={calMode === "shared" && sharedCalendarStore && !sc.selectedCalendarId}>
            <IconPlus size={14} /> Add event
          </button>
        </div>
      </div>

      {/* Calendar grid + selected day side panel */}
      <div className={`ws-cal-main${selDate ? " ws-cal-main--with-side" : ""}`}>

        {/* Grid */}
        <div className="ws-cal-grid">
          {DAYS.map(d => (
            <div key={d} className="ws-cal-dayname">
              <span className="ws-cal-dayname-full">{d}</span>
              <span className="ws-cal-dayname-short">{d[0]}</span>
            </div>
          ))}
          {Array.from({ length: startOffset }).map((_, i) => (
            <div key={`pad${i}`} className="ws-cal-day ws-cal-day--pad" />
          ))}
          {Array.from({ length: daysInMonth }).map((_, i) => {
            const d   = i + 1;
            const ds  = toDS(year, month, d);
            const ev  = apptsByDate[ds] || [];
            const hol = phHolidays[ds]  || [];
            const isToday = ds === todayStr;
            const isSel   = ds === selDate;
            return (
              <div key={d}
                className={["ws-cal-day",
                  isToday ? "ws-cal-today" : "",
                  isSel   ? "ws-cal-selected" : "",
                  ev.length || hol.length ? "ws-cal-has-appt" : "",
                ].filter(Boolean).join(" ")}
                onClick={() => setSelDate(isSel ? null : ds)}>
                <span className="ws-cal-daynum">{d}</span>
                {hol.length > 0 && (
                  <span className="ws-cal-holiday ws-cal-holiday-pill"
                    title={hol.map(h => h.name).join(", ")}>
                    <HOLIDAY_CAT.Icon size={8} />
                    {hol[0].name.length > 10 ? hol[0].name.slice(0,9) + "..." : hol[0].name}
                  </span>
                )}
                {hol.length > 0 && (
                  <span className="ws-cal-holiday-icon-mobile" title={hol.map(h => h.name).join(", ")}>
                    <HOLIDAY_CAT.Icon size={10} />
                  </span>
                )}
                <span className="ws-cal-pills-wrap">
                  {ev.slice(0, 2).map((a, idx) => {
                    const c   = catOf(a.category);
                    const col = a.category === "leave" ? leaveTypeOf(a.leaveType).color : c.color;
                    const pos = rangePos(a, ds);
                    return (
                      <span key={idx}
                        className={`ws-cal-event-pill${pos ? ` ws-cal-event-pill--${pos}` : ""}`}
                        style={{ background: col }}>
                        {pos !== "middle" && pos !== "end" && (
                          <><c.Icon size={9} /> {a.title}</>
                        )}
                      </span>
                    );
                  })}
                  {ev.length > 2 && <span className="ws-cal-event-more">+{ev.length - 2}</span>}
                </span>
                {/* Mobile: one colored dot per event/holiday */}
                {(ev.length > 0 || hol.length > 0) && (() => {
                  const dots = [
                    ...hol.map(() => "#C62828"),
                    ...ev.map(a => a.category === "leave"
                      ? leaveTypeOf(a.leaveType).color
                      : catOf(a.category).color),
                  ];
                  const visible = dots.slice(0, 5);
                  const extra   = dots.length - visible.length;
                  return (
                    <span className="ws-cal-dots-wrap">
                      {visible.map((col, i) => (
                        <span key={i} className="ws-cal-dot" style={{ background: col }} />
                      ))}
                      {extra > 0 && <span className="ws-cal-dot-more">+{extra}</span>}
                    </span>
                  );
                })()}
              </div>
            );
          })}
        </div>

        {/* Selected day panel */}
        {selDate && (
          <div className="ws-cal-side">
            <div className="ws-cal-side-header">
              <span>{fmtDate(selDate, { weekday:"long", month:"long", day:"numeric" })}</span>
              <div style={{ display:"flex", gap:6 }}>
                {/* Quick Office Day toggle */}
                {(() => {
                  const alreadyOffice = filteredAppts.some(
                    a => a.category === "office" && occursOnDate(a, selDate)
                  );
                  const offCat = catOf("office");
                  return calMode === "personal" && !alreadyOffice ? (
                    <button
                      className="btn secondary"
                      style={{ padding:"4px 10px", fontSize:12, color: offCat.color, borderColor: offCat.color }}
                      title="Mark this day as an office day"
                      onClick={async () => {
                        await addDoc(collection(db, "appointments"), {
                          uid,
                          title: "Office Day",
                          date: selDate,
                          endDate: null,
                          time: null,
                          note: null,
                          category: "office",
                          recurrence: "none",
                          leaveType: null,
                          createdAt: serverTimestamp(),
                        });
                      }}>
                      <IconCatOffice size={12} /> Office
                    </button>
                  ) : null;
                })()}
                {/* Quick WFH toggle */}
                {(() => {
                  const alreadyWFH = filteredAppts.some(
                    a => a.category === "wfh" && occursOnDate(a, selDate)
                  );
                  const wfhCat = catOf("wfh");
                  return calMode === "personal" && !alreadyWFH ? (
                    <button
                      className="btn secondary"
                      style={{ padding:"4px 10px", fontSize:12, color: wfhCat.color, borderColor: wfhCat.color }}
                      title="Mark this day as work from home"
                      onClick={async () => {
                        await addDoc(collection(db, "appointments"), {
                          uid,
                          title: "Work From Home",
                          date: selDate,
                          endDate: null,
                          time: null,
                          note: null,
                          category: "wfh",
                          recurrence: "none",
                          leaveType: null,
                          createdAt: serverTimestamp(),
                        });
                      }}>
                      <IconCatWFH size={12} /> WFH
                    </button>
                  ) : null;
                })()}
                <button className="btn secondary" style={{ padding:"4px 10px", fontSize:12 }}
                  onClick={() => openNew(selDate)}
                  disabled={calMode === "shared" && sharedCalendarStore && !sc.selectedCalendarId}>
                  <IconPlus size={12} /> Add
                </button>
              </div>
            </div>
            {(phHolidays[selDate] || []).map((h, i) => (
              <div key={i} className="ws-cal-holiday-card">
                <span className="ws-cal-holiday-ph-badge">PH</span>
                <div>
                  <div style={{ fontWeight:700, fontSize:13 }}>{h.name}</div>
                  {h.localName && h.localName !== h.name && (
                    <div style={{ fontSize:11, color:"var(--muted)" }}>{h.localName}</div>
                  )}
                  <div style={{ fontSize:11, color: HOLIDAY_CAT.color, fontWeight:600, marginTop:2 }}>Philippine Public Holiday</div>
                </div>
              </div>
            ))}
            {selectedAppts.length === 0 && (phHolidays[selDate] || []).length === 0 && (
              <p style={{ color:"var(--muted)", fontSize:13, margin:"10px 0 0" }}>No events this day.</p>
            )}
            {selectedAppts.map(a => {
              const c   = catOf(a.category);
              const rec = recOf(a.recurrence);
              return (
                <div key={a.id} className="ws-cal-event" style={{ borderLeftColor: c.color }}>
                  <div className="ws-cal-event-cat" style={{ color: c.color }}>
                    <c.Icon size={12} /> {c.label}
                    {a.category === "leave" && a.leaveType && (
                      <span className="ws-cal-rec-badge" style={{ background: leaveTypeOf(a.leaveType).color+"22", color: leaveTypeOf(a.leaveType).color }}>
                        {leaveTypeOf(a.leaveType).label}
                      </span>
                    )}
                    {rec.short && a.category !== "leave" && <span className="ws-cal-rec-badge" style={{ background: c.color+"22", color: c.color }}>{rec.short}</span>}
                  </div>
                  <div className="ws-cal-event-title">{a.title}</div>
                  {a.endDate && a.endDate > a.date && (
                    <div className="ws-cal-event-range">
                      {fmtDate(a.date, { month:"short", day:"numeric" })} – {fmtDate(a.endDate, { month:"short", day:"numeric", year:"numeric" })}
                    </div>
                  )}
                  {a.time && <div className="ws-cal-event-time">{a.time}</div>}
                  {a.note && <div className="ws-cal-event-note">{a.note}</div>}
                  <div style={{ display:"flex", gap:6, marginTop:8 }}>
                    <button className="btn secondary" style={{ padding:"3px 9px", fontSize:11 }} onClick={() => openEdit(a)}>
                      <IconEdit size={11} /> Edit
                    </button>
                    <button className="btn secondary"
                      style={{ padding:"3px 9px", fontSize:11, color:"var(--danger)", borderColor:"var(--danger)" }}
                      onClick={() => setConfirmDel(a)}>
                      <IconTrash size={11} /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Below calendar: list table or upcoming */}
      <div className="ws-cal-below">
        {showHoliday ? (
          <HolidayList phHolidays={phHolidays} year={year} />
        ) : showList ? (
          <CategoryList appts={filteredAppts} category={catFilter} onEdit={openEdit} onDelete={setConfirmDel} />
        ) : upcoming.length > 0 ? (
          <div className="ws-cal-upcoming-inline">
            <div className="ws-cal-upcoming-title">Upcoming — next 30 days</div>
            <div className="ws-cal-upcoming-list">
              {upcoming.map((a, idx) => {
                const c   = catOf(a.category);
                const rec = recOf(a.recurrence);
                return (
                  <div key={`${a.id}-${idx}`} className="ws-cal-upcoming-row"
                    onClick={() => {
                      const [y, mo] = a._ds.split("-").map(Number);
                      setYear(y); setMonth(mo-1); setSelDate(a._ds);
                    }}>
                    <div className="ws-cal-upcoming-date" style={{ background: c.color }}>
                      {fmtDate(a._ds, { month:"short", day:"numeric" })}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div className="ws-cal-upcoming-cat" style={{ color: c.color }}>
                        <c.Icon size={11} /> {c.label}{rec.short ? " · " + rec.short : ""}
                      </div>
                      <div className="ws-cal-upcoming-label">{a.title}</div>
                      {a.time && <div style={{ fontSize:11, color:"var(--muted)" }}>{a.time}</div>}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ) : null}
      </div>

      {/* Modal */}
      {modal && createPortal(
        <div className="modal open" onClick={() => setModal(null)}>
          <div className="modalbox" style={{ maxWidth: 520 }} onClick={e => e.stopPropagation()}>
            <h2>{modal.mode === "new" ? "New event" : "Edit event"}</h2>
            <div className="field" style={{ marginBottom: 20 }}>
              <label>Category</label>
              <div className="ws-cat-grid">
                {CATEGORIES.map(c => (
                  <button key={c.key} type="button"
                    className={`ws-cat-btn${form.category === c.key ? " ws-cat-btn--active" : ""}`}
                    style={{ "--cat-color": c.color, "--cat-light": c.light }}
                    onClick={() => handleCatChange(c.key)}>
                    <span className="ws-cat-icon"><c.Icon size={20} /></span>
                    <span className="ws-cat-label">{c.label}</span>
                  </button>
                ))}
              </div>
            </div>
            <div className="formgrid">
              <div className="field full">
                <label>Title</label>
                <input autoFocus value={form.title} onChange={e => setForm(f => ({ ...f, title: e.target.value }))} placeholder="Event title..." />
              </div>
              <div className="field">
                <label>Start date</label>
                <input type="date" value={form.date}
                  onChange={e => setForm(f => ({
                    ...f, date: e.target.value,
                    endDate: f.endDate && f.endDate < e.target.value ? e.target.value : f.endDate,
                  }))} />
              </div>
              <div className="field">
                <label>End date <span style={{ fontWeight:400, color:"var(--muted)", fontSize:10 }}>(optional)</span></label>
                <input type="date" value={form.endDate} min={form.date}
                  onChange={e => setForm(f => ({ ...f, endDate: e.target.value }))} />
              </div>
              <div className="field">
                <label>Time (optional)</label>
                <input type="time" value={form.time} onChange={e => setForm(f => ({ ...f, time: e.target.value }))} />
              </div>
              {activeCatDef.hasLeaveType && (
                <div className="field full">
                  <label>Leave Type</label>
                  <div className="ws-leave-type-grid">
                    {LEAVE_TYPES.map(lt => (
                      <button key={lt.key} type="button"
                        className={`ws-leave-type-btn${form.leaveType === lt.key ? " ws-leave-type-btn--active" : ""}`}
                        style={{ "--lt-color": lt.color }}
                        onClick={() => setForm(f => ({ ...f, leaveType: lt.key }))}>
                        <span className="ws-leave-type-dot" style={{ background: lt.color }} />
                        {lt.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              {activeCatDef.autoRecurrence ? (
                <div className="field full">
                  <label>Repeats</label>
                  <div className="ws-rec-locked">Repeats every year automatically</div>
                </div>
              ) : activeCatDef.hasRecurrence && (
                <div className="field full">
                  <label>Repeats</label>
                  <select value={form.recurrence} onChange={e => setForm(f => ({ ...f, recurrence: e.target.value }))}>
                    {RECURRENCE.map(r => <option key={r.key} value={r.key}>{r.label}</option>)}
                  </select>
                </div>
              )}
              <div className="field full">
                <label>Note (optional)</label>
                <textarea value={form.note} rows={3} onChange={e => setForm(f => ({ ...f, note: e.target.value }))}
                  placeholder="Additional details..." style={{ resize:"none", fontFamily:"inherit" }} />
              </div>
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn primary" onClick={save} disabled={busy || !form.title.trim()}>
                {busy ? "Saving..." : "Save event"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {confirmDel && (
        <ConfirmDialog open danger
          message={`Delete "${confirmDel.title}"?${confirmDel.recurrence && confirmDel.recurrence !== "none" ? " All future occurrences will be removed." : ""}`}
          onConfirm={async () => {
            if (calMode === "shared" && sharedCalendarStore) {
              await sharedCalendarStore.deleteEvent(confirmDel.id);
            } else {
              await deleteDoc(doc(db, "appointments", confirmDel.id));
            }
            setConfirmDel(null);
          }}
          onCancel={() => setConfirmDel(null)}
        />
      )}

      {/* ── New shared calendar modal ──────────────────────────────────────── */}
      {newCalOpen && createPortal(
        <div className="modal open" onClick={() => setNewCalOpen(false)}>
          <div className="modalbox" style={{ maxWidth: 400 }} onClick={e => e.stopPropagation()}>
            <h2>New shared calendar</h2>
            <div className="formgrid">
              <div className="field full">
                <label>Name</label>
                <input autoFocus value={newCalName}
                  onChange={e => setNewCalName(e.target.value)}
                  placeholder="e.g. Work Team, Family..."
                  onKeyDown={e => e.key === "Enter" && !newCalBusy && newCalName.trim() && handleCreateCal()} />
              </div>
              <div className="field full">
                <label>Color</label>
                <div className="ws-cal-color-row">
                  {["#1565C0","#00897B","#7B1FA2","#E91E63","#F57C00","#2E7D32","#C62828","#0288D1"].map(col => (
                    <button key={col} type="button"
                      className={`ws-cal-color-swatch${newCalColor === col ? " ws-cal-color-swatch--active" : ""}`}
                      style={{ background: col }}
                      onClick={() => setNewCalColor(col)}
                      aria-label={col} />
                  ))}
                </div>
              </div>
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setNewCalOpen(false)}>Cancel</button>
              <button className="btn primary" disabled={newCalBusy || !newCalName.trim()} onClick={handleCreateCal}>
                {newCalBusy ? "Creating..." : "Create calendar"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ── Manage shared calendar modal ───────────────────────────────────── */}
      {sharedManageOpen && sc.selectedCalendar && createPortal(
        <div className="modal open" onClick={() => setSharedManageOpen(false)}>
          <div className="modalbox" style={{ maxWidth: 460 }} onClick={e => e.stopPropagation()}>
            <div style={{ display:"flex", alignItems:"center", gap:10, marginBottom:18 }}>
              <span style={{ width:14, height:14, borderRadius:"50%", display:"inline-block", flexShrink:0, background: sc.selectedCalendar.color || "#1565C0" }} />
              <h2 style={{ margin:0 }}>{sc.selectedCalendar.name}</h2>
            </div>

            {/* Sub-tabs */}
            <div className="ws-cal-manage-tabs">
              <button className={`ws-cal-manage-tab${manageTab === "members" ? " active" : ""}`}
                onClick={() => setManageTab("members")}>Members</button>
              {sc.isOwner && (
                <button className={`ws-cal-manage-tab${manageTab === "settings" ? " active" : ""}`}
                  onClick={() => setManageTab("settings")}>Settings</button>
              )}
            </div>

            {/* Members tab */}
            {manageTab === "members" && (
              <div>
                {/* Owner row */}
                <div className="ws-cal-member-row">
                  <div className="ws-cal-member-avatar" style={{ background: sc.selectedCalendar.color || "#1565C0" }}>
                    {(sc.selectedCalendar.ownerEmail || "?")[0].toUpperCase()}
                  </div>
                  <div style={{ flex:1, minWidth:0 }}>
                    <div className="ws-cal-member-email">{sc.selectedCalendar.ownerEmail}</div>
                    <div className="ws-cal-member-role">Owner</div>
                  </div>
                </div>

                {/* Member rows */}
                {(sc.selectedCalendar.memberEmails || []).map(email => (
                  <div key={email} className="ws-cal-member-row">
                    <div className="ws-cal-member-avatar" style={{ background:"var(--accent)" }}>
                      {email[0].toUpperCase()}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div className="ws-cal-member-email">{email}</div>
                      <div className="ws-cal-member-role">Member</div>
                    </div>
                    {sc.isOwner && (
                      <button className="ws-cal-member-remove" title="Remove member"
                        onClick={() => sc.removeMember(sc.selectedCalendarId, email)}>
                        <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 2l10 10M12 2L2 12"/>
                        </svg>
                      </button>
                    )}
                  </div>
                ))}

                {/* Pending invites */}
                {(sc.selectedCalendar.pendingEmails || []).map(email => (
                  <div key={email} className="ws-cal-member-row" style={{ opacity:.6 }}>
                    <div className="ws-cal-member-avatar" style={{ background:"var(--muted)" }}>
                      {email[0].toUpperCase()}
                    </div>
                    <div style={{ flex:1, minWidth:0 }}>
                      <div className="ws-cal-member-email">{email}</div>
                      <div className="ws-cal-member-role" style={{ color:"var(--muted)" }}>Invite pending</div>
                    </div>
                    {sc.isOwner && (
                      <button className="ws-cal-member-remove" title="Cancel invite"
                        onClick={() => sc.removeMember(sc.selectedCalendarId, email)}>
                        <svg width="13" height="13" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                          <path d="M2 2l10 10M12 2L2 12"/>
                        </svg>
                      </button>
                    )}
                  </div>
                ))}

                {/* Invite form (owner only) */}
                {sc.isOwner && (
                  <div className="ws-cal-invite-row">
                    <input value={inviteEmail} onChange={e => setInviteEmail(e.target.value)}
                      placeholder="Invite by email..." type="email"
                      onKeyDown={e => e.key === "Enter" && !inviteBusy && inviteEmail.trim() && handleInvite()}
                      style={{ flex:1 }} />
                    <button className="btn primary" style={{ padding:"6px 14px", fontSize:12 }}
                      disabled={inviteBusy || !inviteEmail.trim()} onClick={handleInvite}>
                      {inviteBusy ? "Sending..." : "Invite"}
                    </button>
                  </div>
                )}

                {/* Leave button (non-owner only) */}
                {!sc.isOwner && (
                  <div style={{ marginTop:16 }}>
                    <button className="btn secondary" style={{ color:"var(--danger)", borderColor:"var(--danger)" }}
                      onClick={async () => { await sc.leaveCalendar(sc.selectedCalendarId); setSharedManageOpen(false); }}>
                      Leave calendar
                    </button>
                  </div>
                )}
              </div>
            )}

            {/* Settings tab (owner only) */}
            {manageTab === "settings" && sc.isOwner && (
              <div>
                <div className="field">
                  <label>Calendar name</label>
                  <div style={{ display:"flex", gap:8 }}>
                    <input value={renameVal} onChange={e => setRenameVal(e.target.value)}
                      placeholder="Calendar name..." style={{ flex:1 }}
                      onKeyDown={e => {
                        if (e.key === "Enter" && renameVal.trim() && renameVal !== sc.selectedCalendar.name)
                          sc.renameCalendar(sc.selectedCalendarId, renameVal);
                      }} />
                    <button className="btn primary" style={{ padding:"6px 14px", fontSize:12 }}
                      disabled={!renameVal.trim() || renameVal === sc.selectedCalendar.name}
                      onClick={() => sc.renameCalendar(sc.selectedCalendarId, renameVal)}>
                      Rename
                    </button>
                  </div>
                </div>
                <div className="field" style={{ marginTop:16 }}>
                  <label>Color</label>
                  <div className="ws-cal-color-row">
                    {["#1565C0","#00897B","#7B1FA2","#E91E63","#F57C00","#2E7D32","#C62828","#0288D1"].map(col => (
                      <button key={col} type="button"
                        className={`ws-cal-color-swatch${(sc.selectedCalendar.color || "#1565C0") === col ? " ws-cal-color-swatch--active" : ""}`}
                        style={{ background: col }}
                        onClick={() => sc.updateCalendarColor(sc.selectedCalendarId, col)}
                        aria-label={col} />
                    ))}
                  </div>
                </div>
                <div style={{ marginTop:24, borderTop:"1px solid var(--line)", paddingTop:16 }}>
                  {!confirmDelCal ? (
                    <button className="btn secondary"
                      style={{ color:"var(--danger)", borderColor:"var(--danger)" }}
                      onClick={() => setConfirmDelCal(true)}>
                      Delete calendar
                    </button>
                  ) : (
                    <div style={{ display:"flex", flexWrap:"wrap", gap:8, alignItems:"center" }}>
                      <span style={{ fontSize:12, color:"var(--danger)", flex:"1 1 100%" }}>
                        Delete "{sc.selectedCalendar.name}" and all its events?
                      </span>
                      <button className="btn secondary" style={{ padding:"4px 10px", fontSize:12 }}
                        onClick={() => setConfirmDelCal(false)}>Cancel</button>
                      <button className="btn primary"
                        style={{ padding:"4px 10px", fontSize:12, background:"var(--danger)", borderColor:"var(--danger)" }}
                        onClick={async () => {
                          await sc.deleteCalendar(sc.selectedCalendarId);
                          setConfirmDelCal(false);
                          setSharedManageOpen(false);
                        }}>
                        Delete
                      </button>
                    </div>
                  )}
                </div>
              </div>
            )}

            <div className="modalactions" style={{ marginTop:20 }}>
              <button className="btn secondary" onClick={() => setSharedManageOpen(false)}>Close</button>
            </div>
          </div>
        </div>,
        document.body,
      )}
    </div>
  );
}
