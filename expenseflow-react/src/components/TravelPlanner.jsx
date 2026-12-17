/**
 * TravelPlanner.jsx
 * Premium trip-planning companion: Flights · Itinerary · Travellers · OOTD · Packing
 */
import { useState, useMemo, useCallback } from "react";
import { createPortal } from "react-dom";
import { useTripPlanner } from "../useTravel";
import { IconClose, IconPlus, IconEdit, IconTrash } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import {
  IcoFlights, IcoItinerary, IcoTravellers, IcoOOTD, IcoPacking,
  IcoTransport, IcoFood, IcoActivity, IcoHotel, IcoFreeTime, IcoOtherDots,
  IcoDocuments, IcoClothing, IcoTech, IcoToiletries, IcoHealth, IcoBoxPack,
  IcoMapPin, IcoNotepad, IcoGlobe, IcoDiamond, IcoShoe, IcoWeather,
  IcoTrophy, IcoCheckSmall, IcoArrowRight,
} from "./TravelIcons";

// ── Helpers ───────────────────────────────────────────────────────────────────
const genId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

function fmtDate(d) {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", {
    weekday: "short", month: "short", day: "numeric", year: "numeric",
  });
}
function fmtDateShort(d) {
  if (!d) return "—";
  return new Date(d + "T00:00:00").toLocaleDateString("en-US", { month: "short", day: "numeric" });
}
function today() { return new Date().toISOString().slice(0, 10); }

// ── Constants ─────────────────────────────────────────────────────────────────
const FLIGHT_TYPES = [
  { key: "outbound",   label: "Outbound",   color: "#4a5adf" },
  { key: "return",     label: "Return",     color: "#10b981" },
  { key: "connection", label: "Connection", color: "#f97316" },
];

const ITIN_CATS = [
  { key: "transport",     label: "Transport",    color: "#f97316", icon: (s) => <IcoTransport size={s} /> },
  { key: "food",          label: "Food & Drink", color: "#ef4444", icon: (s) => <IcoFood      size={s} /> },
  { key: "activity",      label: "Activity",     color: "#10b981", icon: (s) => <IcoActivity  size={s} /> },
  { key: "accommodation", label: "Hotel / Stay", color: "#4a5adf", icon: (s) => <IcoHotel     size={s} /> },
  { key: "free",          label: "Free time",    color: "#94a3b8", icon: (s) => <IcoFreeTime  size={s} /> },
  { key: "other",         label: "Other",        color: "#8b5cf6", icon: (s) => <IcoOtherDots size={s} /> },
];

const OOTD_MOODS = [
  { key: "casual",  label: "Casual",  color: "#0d9488" },
  { key: "formal",  label: "Formal",  color: "#1e40af" },
  { key: "sporty",  label: "Sporty",  color: "#f97316" },
  { key: "beach",   label: "Beach",   color: "#06b6d4" },
  { key: "evening", label: "Evening", color: "#8b5cf6" },
  { key: "other",   label: "Other",   color: "#94a3b8" },
];

const PACKING_CATS = [
  {
    key: "documents", label: "Documents", color: "#4a5adf", icon: (s) => <IcoDocuments size={s} />,
    presets: ["Passport", "Visa / e-Visa", "Travel insurance", "Flight tickets / e-tickets",
      "Hotel booking confirmation", "Emergency contact list", "Credit / debit cards", "Driver's license / ID"],
  },
  {
    key: "clothing", label: "Clothing", color: "#ec4899", icon: (s) => <IcoClothing size={s} />,
    presets: ["Enough outfits for each day", "Formal / smart casual wear", "Comfortable walking shoes",
      "Jacket or sweater", "Swimwear", "Umbrella or raincoat", "Sleepwear", "Underwear & socks"],
  },
  {
    key: "tech", label: "Tech", color: "#6366f1", icon: (s) => <IcoTech size={s} />,
    presets: ["Phone & charger", "Power adapter / converter", "Portable battery bank",
      "Camera & memory cards", "Earphones / AirPods", "Laptop (if needed)", "E-reader"],
  },
  {
    key: "toiletries", label: "Toiletries", color: "#14b8a6", icon: (s) => <IcoToiletries size={s} />,
    presets: ["Toothbrush & toothpaste", "Shampoo & conditioner", "Deodorant",
      "Face wash & moisturizer", "Sunscreen SPF 50+", "Lip balm", "Feminine hygiene items", "Razor & shaving cream"],
  },
  {
    key: "health", label: "Health", color: "#ef4444", icon: (s) => <IcoHealth size={s} />,
    presets: ["Prescription medications", "Pain reliever (paracetamol / ibuprofen)",
      "Antacids / digestive aids", "Bug repellent", "Antiseptic & bandages", "Hand sanitizer", "Motion sickness pills"],
  },
  {
    key: "other", label: "Other", color: "#94a3b8", icon: (s) => <IcoBoxPack size={s} />,
    presets: [],
  },
];

// Section tabs config — each has its own accent colour
const TABS = [
  { key: "flights",    label: "Flights",    color: "#4a5adf", icon: (s) => <IcoFlights    size={s} /> },
  { key: "itinerary",  label: "Itinerary",  color: "#0891b2", icon: (s) => <IcoItinerary  size={s} /> },
  { key: "travellers", label: "Travellers", color: "#7c3aed", icon: (s) => <IcoTravellers size={s} /> },
  { key: "ootd",       label: "OOTD",       color: "#db2777", icon: (s) => <IcoOOTD       size={s} /> },
  { key: "packing",    label: "Packing",    color: "#ea580c", icon: (s) => <IcoPacking    size={s} /> },
];

// ── Shared modal shell ────────────────────────────────────────────────────────
function ModalShell({ title, onClose, children, wide = false }) {
  return createPortal(
    <div className="modal open"
      onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox"
        style={{ width: wide ? "min(600px, 100%)" : "min(500px, 100%)", maxHeight: "90vh", overflowY: "auto" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 20 }}>
          <h2 style={{ margin: 0 }}>{title}</h2>
          <button onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}>
            <IconClose />
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

// ── Section tab bar ───────────────────────────────────────────────────────────
function PlannerTabs({ active, onChange }) {
  return (
    <div style={{ display: "flex", overflowX: "auto", gap: 6, padding: "4px 0 14px", scrollbarWidth: "none" }}>
      {TABS.map((t) => {
        const isActive = active === t.key;
        return (
          <button key={t.key} onClick={() => onChange(t.key)}
            style={{
              flexShrink: 0, display: "flex", alignItems: "center", gap: 8,
              padding: "9px 20px", borderRadius: 50, fontSize: 13, fontWeight: 700,
              border: isActive ? "none" : "1px solid var(--line)",
              cursor: "pointer", whiteSpace: "nowrap",
              background: isActive ? t.color : "var(--card)",
              color:      isActive ? "#fff"  : "var(--muted)",
              boxShadow:  isActive ? `0 4px 16px ${t.color}44` : "none",
              transition: "all .18s var(--ease)",
            }}>
            {t.icon(15)}
            {t.label}
          </button>
        );
      })}
    </div>
  );
}

// ── Section header with coloured icon bubble ──────────────────────────────────
function SectionHeader({ icon, color = "var(--accent)", title, badge, action }) {
  return (
    <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
      <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
        <div style={{
          width: 44, height: 44, borderRadius: 14, flexShrink: 0,
          background: color + "1a", color,
          display: "flex", alignItems: "center", justifyContent: "center",
          boxShadow: `0 2px 10px ${color}22`,
        }}>
          {icon}
        </div>
        <div>
          <div style={{ fontWeight: 800, fontSize: 17 }}>{title}</div>
          {badge != null && <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{badge}</div>}
        </div>
      </div>
      {action}
    </div>
  );
}

// ── Empty state with large icon in bubble ─────────────────────────────────────
function EmptyState({ icon, color = "var(--accent)", heading, sub }) {
  return (
    <div style={{ textAlign: "center", padding: "52px 20px" }}>
      <div style={{
        width: 76, height: 76, borderRadius: 22, margin: "0 auto 20px",
        background: color + "15", color,
        display: "flex", alignItems: "center", justifyContent: "center",
        boxShadow: `0 4px 20px ${color}20`,
      }}>
        {icon}
      </div>
      <div style={{ fontWeight: 800, fontSize: 15, color: "var(--text)", marginBottom: 6 }}>{heading}</div>
      <div style={{ color: "var(--muted)", fontSize: 13, maxWidth: 300, margin: "0 auto", lineHeight: 1.6 }}>{sub}</div>
    </div>
  );
}

// ── Shared style tokens ───────────────────────────────────────────────────────
const labelStyle = { fontSize: 10, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 3 };
const valueStyle = { fontSize: 13, fontWeight: 700 };
const sectionLabel = { fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em", marginBottom: 10, marginTop: 18 };

// ═════════════════════════════════════════════════════════════════════════════
// ── FLIGHTS ──────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function FlightModal({ open, initial, onSave, onClose }) {
  const blank = {
    type: "outbound", airline: "", flightNumber: "",
    departureAirport: "", departureCity: "", arrivalAirport: "", arrivalCity: "",
    departureDate: "", departureTime: "", arrivalDate: "", arrivalTime: "",
    terminal: "", gate: "", seat: "", bookingRef: "", baggage: "", notes: "",
  };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err,  setErr]  = useState("");

  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;

  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  async function submit() {
    if (!form.departureAirport.trim() || !form.arrivalAirport.trim()) {
      setErr("Fill in departure and arrival airport codes."); return;
    }
    if (!form.departureDate) { setErr("Select a departure date."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); }
    catch (er) { setErr(er.message); }
    finally { setBusy(false); }
  }

  return (
    <ModalShell title={initial ? "Edit Flight" : "Add Flight"} onClose={onClose} wide>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}

      <div style={{ marginBottom: 18 }}>
        <label style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em", display: "block", marginBottom: 8 }}>
          Flight type
        </label>
        <div style={{ display: "flex", gap: 8 }}>
          {FLIGHT_TYPES.map((t) => (
            <button key={t.key} type="button" onClick={() => f("type", t.key)}
              style={{
                flex: 1, padding: "9px 0", fontSize: 12, fontWeight: 700, borderRadius: 10,
                border: "none", cursor: "pointer", transition: "all .15s",
                background: form.type === t.key ? t.color : "var(--accent-bg)",
                color:      form.type === t.key ? "#fff"  : "var(--muted)",
              }}>
              {t.label}
            </button>
          ))}
        </div>
      </div>

      <div className="formgrid">
        <div className="field"><label>Airline</label>
          <input value={form.airline} onChange={(e) => f("airline", e.target.value)} placeholder="e.g. Philippine Airlines" />
        </div>
        <div className="field"><label>Flight number</label>
          <input value={form.flightNumber} onChange={(e) => f("flightNumber", e.target.value)} placeholder="PR 500" />
        </div>
        <div className="field"><label>Departure airport</label>
          <input value={form.departureAirport} onChange={(e) => f("departureAirport", e.target.value.toUpperCase())} placeholder="MNL" maxLength={4} />
        </div>
        <div className="field"><label>Departure city</label>
          <input value={form.departureCity} onChange={(e) => f("departureCity", e.target.value)} placeholder="Manila" />
        </div>
        <div className="field"><label>Departure date</label>
          <input type="date" value={form.departureDate} onChange={(e) => f("departureDate", e.target.value)} />
        </div>
        <div className="field"><label>Departure time</label>
          <input type="time" value={form.departureTime} onChange={(e) => f("departureTime", e.target.value)} />
        </div>
        <div className="field"><label>Arrival airport</label>
          <input value={form.arrivalAirport} onChange={(e) => f("arrivalAirport", e.target.value.toUpperCase())} placeholder="NRT" maxLength={4} />
        </div>
        <div className="field"><label>Arrival city</label>
          <input value={form.arrivalCity} onChange={(e) => f("arrivalCity", e.target.value)} placeholder="Tokyo" />
        </div>
        <div className="field"><label>Arrival date</label>
          <input type="date" value={form.arrivalDate} onChange={(e) => f("arrivalDate", e.target.value)} />
        </div>
        <div className="field"><label>Arrival time</label>
          <input type="time" value={form.arrivalTime} onChange={(e) => f("arrivalTime", e.target.value)} />
        </div>
        <div className="field"><label>Terminal</label>
          <input value={form.terminal} onChange={(e) => f("terminal", e.target.value)} placeholder="Terminal 1" />
        </div>
        <div className="field"><label>Gate</label>
          <input value={form.gate} onChange={(e) => f("gate", e.target.value)} placeholder="A5" />
        </div>
        <div className="field"><label>Seat</label>
          <input value={form.seat} onChange={(e) => f("seat", e.target.value)} placeholder="24A" />
        </div>
        <div className="field"><label>Booking reference</label>
          <input value={form.bookingRef} onChange={(e) => f("bookingRef", e.target.value.toUpperCase())} placeholder="ABC123" />
        </div>
        <div className="field full"><label>Baggage allowance</label>
          <input value={form.baggage} onChange={(e) => f("baggage", e.target.value)} placeholder="7 kg carry-on + 20 kg checked" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2}
            style={{ resize: "vertical" }} placeholder="Meal preference, special assistance, etc." />
        </div>
      </div>

      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add flight"}
        </button>
      </div>
    </ModalShell>
  );
}

function FlightCard({ flight, isOwner, onEdit, onDelete }) {
  const typeInfo = FLIGHT_TYPES.find((t) => t.key === flight.type) || FLIGHT_TYPES[0];
  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
      overflow: "hidden", marginBottom: 14, boxShadow: "var(--shadow-sm)",
      transition: "box-shadow .2s, transform .15s var(--ease)",
    }}
    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>

      {/* Gradient header strip */}
      <div style={{
        background: `linear-gradient(135deg, ${typeInfo.color} 0%, ${typeInfo.color}bb 100%)`,
        padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{ color: "white", opacity: 0.95 }}><IcoFlights size={16} /></div>
          <span style={{ color: "white", fontWeight: 800, fontSize: 11, textTransform: "uppercase", letterSpacing: ".1em" }}>
            {typeInfo.label}
          </span>
          {flight.airline && (
            <span style={{ color: "rgba(255,255,255,.75)", fontSize: 11, marginLeft: 4 }}>· {flight.airline}</span>
          )}
        </div>
        {isOwner && (
          <div style={{ display: "flex", gap: 6, marginLeft: "auto" }}>
            <button onClick={onEdit}
              style={{ background: "rgba(255,255,255,.22)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "3px 10px", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <IconEdit size={11} /> Edit
            </button>
            <button onClick={onDelete}
              style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 8px", display: "flex", alignItems: "center" }}>
              <IconClose size={11} />
            </button>
          </div>
        )}
      </div>

      {/* Boarding-pass body */}
      <div style={{ padding: "22px 24px 18px" }}>
        {/* Route row */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 18 }}>
          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 38, fontWeight: 900, color: "var(--text)", letterSpacing: "-3px", lineHeight: 1 }}>
              {flight.departureAirport || "—"}
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 5, fontWeight: 600 }}>
              {flight.departureCity || "Departure"}
            </div>
          </div>

          <div style={{ flex: 2, display: "flex", flexDirection: "column", alignItems: "center", gap: 5, padding: "0 10px" }}>
            {flight.flightNumber && (
              <span style={{ fontSize: 11, fontWeight: 800, color: typeInfo.color, background: typeInfo.color + "18", padding: "2px 12px", borderRadius: 20, letterSpacing: ".05em" }}>
                {flight.flightNumber}
              </span>
            )}
            <div style={{ width: "100%", display: "flex", alignItems: "center", gap: 4 }}>
              <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
              <div style={{ color: typeInfo.color }}><IcoFlights size={22} /></div>
              <div style={{ flex: 1, height: 1, background: "var(--line)" }} />
            </div>
          </div>

          <div style={{ textAlign: "center", flex: 1 }}>
            <div style={{ fontSize: 38, fontWeight: 900, color: "var(--text)", letterSpacing: "-3px", lineHeight: 1 }}>
              {flight.arrivalAirport || "—"}
            </div>
            <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 5, fontWeight: 600 }}>
              {flight.arrivalCity || "Arrival"}
            </div>
          </div>
        </div>

        {/* Dashed tear-off line */}
        <div style={{ display: "flex", alignItems: "center", margin: "0 -24px 18px", padding: "0 20px" }}>
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "var(--bg)", border: "1px solid var(--line)", flexShrink: 0, marginLeft: -9 }} />
          <div style={{ flex: 1, borderTop: "2px dashed var(--line)" }} />
          <div style={{ width: 18, height: 18, borderRadius: "50%", background: "var(--bg)", border: "1px solid var(--line)", flexShrink: 0, marginRight: -9 }} />
        </div>

        {/* Detail chips */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px, 1fr))", gap: 12 }}>
          {flight.departureDate && (
            <div>
              <div style={labelStyle}>Departure</div>
              <div style={valueStyle}>{fmtDateShort(flight.departureDate)}</div>
              {flight.departureTime && <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>{flight.departureTime}</div>}
            </div>
          )}
          {flight.arrivalDate && (
            <div>
              <div style={labelStyle}>Arrival</div>
              <div style={valueStyle}>{fmtDateShort(flight.arrivalDate)}</div>
              {flight.arrivalTime && <div style={{ fontSize: 12, fontWeight: 700, color: "var(--accent)" }}>{flight.arrivalTime}</div>}
            </div>
          )}
          {flight.terminal && <div><div style={labelStyle}>Terminal</div><div style={valueStyle}>{flight.terminal}</div></div>}
          {flight.gate     && <div><div style={labelStyle}>Gate</div><div style={valueStyle}>{flight.gate}</div></div>}
          {flight.seat     && <div><div style={labelStyle}>Seat</div><div style={valueStyle}>{flight.seat}</div></div>}
          {flight.bookingRef && <div><div style={labelStyle}>Ref</div><div style={{ ...valueStyle, letterSpacing: ".08em" }}>{flight.bookingRef}</div></div>}
          {flight.baggage && (
            <div style={{ gridColumn: "1 / -1" }}>
              <div style={labelStyle}>Baggage</div>
              <div style={{ fontSize: 13, fontWeight: 600 }}>{flight.baggage}</div>
            </div>
          )}
        </div>

        {flight.notes && (
          <div style={{ marginTop: 14, padding: "10px 14px", background: "var(--accent-bg)", borderRadius: 10, fontSize: 12, color: "var(--muted)", lineHeight: 1.6, display: "flex", gap: 8, alignItems: "flex-start" }}>
            <span style={{ color: "var(--accent)", flexShrink: 0, marginTop: 1 }}><IcoNotepad size={13} /></span>
            {flight.notes}
          </div>
        )}
      </div>
    </div>
  );
}

function FlightsSection({ flights, isOwner, onSave }) {
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [delTarget, setDelTarget] = useState(null);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(f) { setEditing(f); setModal(true); }

  async function handleSave(data) {
    if (editing) await onSave(flights.map((f) => f.id === editing.id ? { ...editing, ...data } : f));
    else         await onSave([...flights, { id: genId(), ...data }]);
  }

  const sorted = useMemo(() => [...flights].sort((a, b) => {
    const o = { outbound: 0, connection: 1, return: 2 };
    return (o[a.type] ?? 0) - (o[b.type] ?? 0) || (a.departureDate || "").localeCompare(b.departureDate || "");
  }), [flights]);

  return (
    <div>
      <SectionHeader icon={<IcoFlights size={22} />} color="#4a5adf" title="Flights"
        badge={`${flights.length} flight${flights.length !== 1 ? "s" : ""}`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add flight</button>} />

      {sorted.length === 0 ? (
        <EmptyState icon={<IcoFlights size={36} />} color="#4a5adf" heading="No flights yet"
          sub="Add your flight details — boarding pass, seat, booking ref — all in one place." />
      ) : (
        <>
          {sorted.map((f) => (
            <FlightCard key={f.id} flight={f} isOwner={isOwner}
              onEdit={() => openEdit(f)} onDelete={() => setDelTarget(f)} />
          ))}
          {isOwner && <button className="btn secondary" style={{ marginTop: 2 }} onClick={openAdd}><IconPlus size={13} /> Add another flight</button>}
        </>
      )}

      <FlightModal open={modal} initial={editing} onSave={handleSave}
        onClose={() => { setModal(false); setEditing(null); }} />

      <ConfirmDialog open={!!delTarget} danger title="Remove this flight?"
        message={delTarget ? `${delTarget.departureAirport} → ${delTarget.arrivalAirport} (${delTarget.flightNumber || "no flight number"}) will be removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(flights.filter((f) => f.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── ITINERARY ─────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function ActivityModal({ open, initial, onSave, onClose }) {
  const blank = { date: today(), time: "", category: "activity", activity: "", location: "", notes: "", done: false };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState("");

  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;

  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  async function submit() {
    if (!form.activity.trim()) { setErr("Activity name is required."); return; }
    if (!form.date) { setErr("Select a date."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); }
    catch (er) { setErr(er.message); }
    finally { setBusy(false); }
  }

  return (
    <ModalShell title={initial ? "Edit activity" : "Add activity"} onClose={onClose}>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="formgrid">
        <div className="field full">
          <label>Category</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {ITIN_CATS.map((c) => (
              <button key={c.key} type="button" onClick={() => f("category", c.key)}
                style={{
                  display: "flex", alignItems: "center", gap: 7,
                  padding: "7px 14px", fontSize: 12, fontWeight: 700, borderRadius: 20,
                  border: "none", cursor: "pointer", transition: "all .15s",
                  background: form.category === c.key ? c.color : "var(--accent-bg)",
                  color: form.category === c.key ? "#fff" : "var(--muted)",
                }}>
                {c.icon(14)} {c.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field"><label>Date</label>
          <input type="date" value={form.date} onChange={(e) => f("date", e.target.value)} />
        </div>
        <div className="field"><label>Time (optional)</label>
          <input type="time" value={form.time} onChange={(e) => f("time", e.target.value)} />
        </div>
        <div className="field full"><label>Activity</label>
          <input autoFocus value={form.activity} onChange={(e) => f("activity", e.target.value)} placeholder="e.g. Check-in Shinjuku Hotel" />
        </div>
        <div className="field full"><label>Location (optional)</label>
          <input value={form.location} onChange={(e) => f("location", e.target.value)} placeholder="e.g. Shinjuku, Tokyo" />
        </div>
        <div className="field full"><label>Notes (optional)</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2}
            style={{ resize: "vertical" }} placeholder="Any details, links, or reminders…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add activity"}
        </button>
      </div>
    </ModalShell>
  );
}

function ItinerarySection({ itinerary, isOwner, onSave }) {
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [delTarget, setDelTarget] = useState(null);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(a) { setEditing(a); setModal(true); }

  async function handleSave(data) {
    if (editing) await onSave(itinerary.map((a) => a.id === editing.id ? { ...editing, ...data } : a));
    else         await onSave([...itinerary, { id: genId(), ...data, done: false }]);
  }

  async function toggleDone(item) {
    await onSave(itinerary.map((a) => a.id === item.id ? { ...a, done: !a.done } : a));
  }

  const grouped = useMemo(() => {
    const map = {};
    [...itinerary]
      .sort((a, b) => (a.date || "").localeCompare(b.date || "") || (a.time || "").localeCompare(b.time || ""))
      .forEach((a) => { (map[a.date] = map[a.date] || []).push(a); });
    return Object.entries(map).sort(([a], [b]) => a.localeCompare(b));
  }, [itinerary]);

  const done = itinerary.filter((a) => a.done).length;

  return (
    <div>
      <SectionHeader icon={<IcoItinerary size={22} />} color="#0891b2" title="Itinerary"
        badge={itinerary.length > 0 ? `${done}/${itinerary.length} activities done` : "Plan your days"}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add activity</button>} />

      {itinerary.length > 0 && (
        <div style={{ marginBottom: 18 }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, fontWeight: 600, color: "var(--muted)", marginBottom: 6 }}>
            <span>Progress</span>
            <span>{Math.round((done / itinerary.length) * 100)}%</span>
          </div>
          <div style={{ height: 6, background: "var(--line)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{ height: "100%", width: `${(done / itinerary.length) * 100}%`, background: "linear-gradient(135deg,#0891b2,#22d3ee)", borderRadius: 10, transition: "width .4s var(--ease)" }} />
          </div>
        </div>
      )}

      {grouped.length === 0 ? (
        <EmptyState icon={<IcoItinerary size={36} />} color="#0891b2" heading="No activities yet"
          sub="Build your day-by-day plan — sightseeing, meals, transit, check-ins." />
      ) : (
        grouped.map(([date, items]) => (
          <div key={date} style={{ marginBottom: 24 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12, paddingBottom: 10, borderBottom: "1px solid var(--line)" }}>
              <div style={{
                width: 40, height: 40, borderRadius: 12, flexShrink: 0, fontWeight: 900,
                background: "linear-gradient(135deg,#0891b2,#22d3ee)", color: "#fff",
                display: "flex", alignItems: "center", justifyContent: "center", fontSize: 15,
              }}>
                {new Date(date + "T00:00:00").getDate()}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14 }}>
                  {new Date(date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
                </div>
                <div style={{ fontSize: 11, color: "var(--muted)" }}>{items.length} activit{items.length !== 1 ? "ies" : "y"}</div>
              </div>
            </div>

            <div style={{ paddingLeft: 10 }}>
              {items.map((item, idx) => {
                const cat = ITIN_CATS.find((c) => c.key === item.category) || ITIN_CATS[0];
                return (
                  <div key={item.id} style={{ display: "flex", gap: 14, marginBottom: 10, opacity: item.done ? 0.52 : 1, transition: "opacity .2s" }}>
                    <div style={{ display: "flex", flexDirection: "column", alignItems: "center", flexShrink: 0, width: 24 }}>
                      <button onClick={() => isOwner && toggleDone(item)}
                        style={{
                          width: 22, height: 22, borderRadius: "50%", border: `2px solid ${cat.color}`,
                          background: item.done ? cat.color : "var(--card)",
                          cursor: isOwner ? "pointer" : "default", flexShrink: 0, padding: 0,
                          display: "flex", alignItems: "center", justifyContent: "center", transition: "all .15s",
                        }}>
                        {item.done && (
                          <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round">
                            <path d="M2 5l2 2 4-4"/>
                          </svg>
                        )}
                      </button>
                      {idx < items.length - 1 && (
                        <div style={{ flex: 1, width: 2, background: "var(--line)", marginTop: 4, minHeight: 24 }} />
                      )}
                    </div>

                    <div style={{ flex: 1, background: "var(--card-2)", border: "1px solid var(--line)", borderRadius: 14, padding: "12px 16px", marginBottom: 2 }}>
                      <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
                        <div style={{ flex: 1 }}>
                          <div style={{ display: "flex", alignItems: "center", gap: 7, flexWrap: "wrap", marginBottom: 4 }}>
                            {item.time && (
                              <span style={{ fontSize: 11, fontWeight: 800, color: cat.color, background: cat.color + "18", padding: "1px 8px", borderRadius: 10 }}>
                                {item.time}
                              </span>
                            )}
                            <span style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 11, fontWeight: 600, color: "var(--muted)", background: "var(--accent-bg)", padding: "1px 8px", borderRadius: 10 }}>
                              <span style={{ color: cat.color }}>{cat.icon(12)}</span>
                              {cat.label}
                            </span>
                          </div>
                          <div style={{ fontWeight: 700, fontSize: 13, textDecoration: item.done ? "line-through" : "none" }}>
                            {item.activity}
                          </div>
                          {item.location && (
                            <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--muted)", marginTop: 3 }}>
                              <IcoMapPin size={12} /> {item.location}
                            </div>
                          )}
                          {item.notes && (
                            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 5, lineHeight: 1.6, fontStyle: "italic" }}>{item.notes}</div>
                          )}
                        </div>
                        {isOwner && (
                          <div style={{ display: "flex", gap: 4, flexShrink: 0 }}>
                            <button className="tx-delete-btn" title="Edit" onClick={() => openEdit(item)}><IconEdit size={12} /></button>
                            <button className="tx-delete-btn" title="Delete" onClick={() => setDelTarget(item)}><IconTrash size={12} /></button>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        ))
      )}

      <ActivityModal open={modal} initial={editing} onSave={handleSave}
        onClose={() => { setModal(false); setEditing(null); }} />

      <ConfirmDialog open={!!delTarget} danger title="Remove this activity?"
        message={delTarget ? `"${delTarget.activity}" will be removed from the itinerary.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(itinerary.filter((a) => a.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── TRAVELLERS ────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function TravellerModal({ open, initial, onSave, onClose }) {
  const blank = {
    fullName: "", nationality: "", dateOfBirth: "", passportNumber: "", passportExpiry: "",
    emergencyName: "", emergencyPhone: "", emergencyRelation: "", insurancePolicy: "", notes: "",
  };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState("");

  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;

  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  async function submit() {
    if (!form.fullName.trim()) { setErr("Full name is required."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); }
    catch (er) { setErr(er.message); }
    finally { setBusy(false); }
  }

  return (
    <ModalShell title={initial ? "Edit traveller" : "Add traveller"} onClose={onClose} wide>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div style={sectionLabel}>Personal details</div>
      <div className="formgrid">
        <div className="field full"><label>Full name</label>
          <input autoFocus value={form.fullName} onChange={(e) => f("fullName", e.target.value)} placeholder="As it appears on passport" />
        </div>
        <div className="field"><label>Nationality</label>
          <input value={form.nationality} onChange={(e) => f("nationality", e.target.value)} placeholder="Filipino" />
        </div>
        <div className="field"><label>Date of birth</label>
          <input type="date" value={form.dateOfBirth} onChange={(e) => f("dateOfBirth", e.target.value)} />
        </div>
      </div>
      <div style={sectionLabel}>Passport / travel document</div>
      <div className="formgrid">
        <div className="field"><label>Passport number</label>
          <input value={form.passportNumber} onChange={(e) => f("passportNumber", e.target.value)} placeholder="A1234567" />
        </div>
        <div className="field"><label>Expiry date</label>
          <input type="date" value={form.passportExpiry} onChange={(e) => f("passportExpiry", e.target.value)} />
        </div>
      </div>
      <div style={sectionLabel}>Emergency contact</div>
      <div className="formgrid">
        <div className="field"><label>Name</label>
          <input value={form.emergencyName} onChange={(e) => f("emergencyName", e.target.value)} placeholder="Parent / partner name" />
        </div>
        <div className="field"><label>Phone</label>
          <input value={form.emergencyPhone} onChange={(e) => f("emergencyPhone", e.target.value)} placeholder="+63 9XX XXX XXXX" />
        </div>
        <div className="field"><label>Relation</label>
          <input value={form.emergencyRelation} onChange={(e) => f("emergencyRelation", e.target.value)} placeholder="Mother / Partner / etc." />
        </div>
        <div className="field"><label>Travel insurance #</label>
          <input value={form.insurancePolicy} onChange={(e) => f("insurancePolicy", e.target.value)} placeholder="Policy number" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2} style={{ resize: "vertical" }} placeholder="Allergies, dietary needs, medical info…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add traveller"}
        </button>
      </div>
    </ModalShell>
  );
}

function TravellerCard({ traveller, isOwner, onEdit, onDelete }) {
  const [revealed, setRevealed] = useState(false);
  const initials = traveller.fullName.split(" ").slice(0, 2).map((w) => w[0] || "").join("").toUpperCase();
  const passportExpired = traveller.passportExpiry && traveller.passportExpiry < today();
  const passportSoon   = traveller.passportExpiry && !passportExpired &&
    new Date(traveller.passportExpiry) < new Date(Date.now() + 180 * 86400000);

  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
      marginBottom: 14, overflow: "hidden", boxShadow: "var(--shadow-sm)",
      transition: "box-shadow .2s, transform .15s var(--ease)",
    }}
    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>

      <div style={{ background: "linear-gradient(135deg,#7c3aed 0%,#a78bfa 100%)", padding: "18px 22px", display: "flex", alignItems: "center", gap: 14 }}>
        <div style={{
          width: 52, height: 52, borderRadius: 16, background: "rgba(255,255,255,.25)",
          display: "flex", alignItems: "center", justifyContent: "center",
          fontSize: 20, fontWeight: 900, color: "white", flexShrink: 0, letterSpacing: "-1px",
        }}>
          {initials || "?"}
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 900, fontSize: 16, color: "white" }}>{traveller.fullName}</div>
          {traveller.nationality && (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,.75)", marginTop: 3, display: "flex", alignItems: "center", gap: 5 }}>
              <IcoGlobe size={13} /> {traveller.nationality}
            </div>
          )}
        </div>
        {isOwner && (
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={onEdit} style={{ background: "rgba(255,255,255,.22)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 10px", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <IconEdit size={11} /> Edit
            </button>
            <button onClick={onDelete} style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 8px", display: "flex", alignItems: "center" }}>
              <IconClose size={11} />
            </button>
          </div>
        )}
      </div>

      <div style={{ padding: "16px 22px 20px", display: "grid", gridTemplateColumns: "1fr 1fr", gap: 14 }}>
        {traveller.dateOfBirth && (
          <div><div style={labelStyle}>Date of birth</div><div style={valueStyle}>{fmtDate(traveller.dateOfBirth)}</div></div>
        )}
        {traveller.passportNumber && (
          <div>
            <div style={labelStyle}>Passport no.</div>
            <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
              <div style={{ ...valueStyle, fontFamily: "monospace", letterSpacing: ".08em", filter: revealed ? "none" : "blur(5px)", transition: "filter .2s", userSelect: revealed ? "text" : "none" }}>
                {traveller.passportNumber}
              </div>
              <button onClick={() => setRevealed((r) => !r)}
                style={{ background: "none", border: "1px solid var(--line)", borderRadius: 6, cursor: "pointer", color: "var(--muted)", padding: "1px 7px", fontSize: 10, fontWeight: 600 }}>
                {revealed ? "Hide" : "Show"}
              </button>
            </div>
          </div>
        )}
        {traveller.passportExpiry && (
          <div>
            <div style={labelStyle}>Passport expiry</div>
            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <div style={valueStyle}>{fmtDate(traveller.passportExpiry)}</div>
              {passportExpired && <span style={{ fontSize: 10, fontWeight: 700, color: "var(--danger)", background: "var(--danger-bg)", padding: "1px 7px", borderRadius: 10 }}>Expired</span>}
              {passportSoon && !passportExpired && <span style={{ fontSize: 10, fontWeight: 700, color: "var(--warn)", background: "#fff3e0", padding: "1px 7px", borderRadius: 10 }}>Expiring soon</span>}
            </div>
          </div>
        )}
        {traveller.insurancePolicy && (
          <div><div style={labelStyle}>Insurance policy</div><div style={valueStyle}>{traveller.insurancePolicy}</div></div>
        )}
        {traveller.emergencyName && (
          <div style={{ gridColumn: "1 / -1" }}>
            <div style={labelStyle}>Emergency contact</div>
            <div style={valueStyle}>
              {traveller.emergencyName}
              {traveller.emergencyRelation && ` (${traveller.emergencyRelation})`}
              {traveller.emergencyPhone && ` · ${traveller.emergencyPhone}`}
            </div>
          </div>
        )}
        {traveller.notes && (
          <div style={{ gridColumn: "1 / -1", padding: "10px 14px", background: "var(--accent-bg)", borderRadius: 10, display: "flex", gap: 8, alignItems: "flex-start" }}>
            <span style={{ color: "var(--accent)", flexShrink: 0, marginTop: 1 }}><IcoNotepad size={13} /></span>
            <span style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.6 }}>{traveller.notes}</span>
          </div>
        )}
      </div>
    </div>
  );
}

function TravellersSection({ travellers, isOwner, onSave }) {
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [delTarget, setDelTarget] = useState(null);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(t) { setEditing(t); setModal(true); }

  async function handleSave(data) {
    if (editing) await onSave(travellers.map((t) => t.id === editing.id ? { ...editing, ...data } : t));
    else         await onSave([...travellers, { id: genId(), ...data }]);
  }

  return (
    <div>
      <SectionHeader icon={<IcoTravellers size={22} />} color="#7c3aed" title="Travellers"
        badge={`${travellers.length} traveller${travellers.length !== 1 ? "s" : ""}`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add traveller</button>} />

      {travellers.length === 0 ? (
        <EmptyState icon={<IcoTravellers size={36} />} color="#7c3aed" heading="No travellers added"
          sub="Save passport details and emergency contacts for everyone on the trip." />
      ) : (
        travellers.map((t) => (
          <TravellerCard key={t.id} traveller={t} isOwner={isOwner}
            onEdit={() => openEdit(t)} onDelete={() => setDelTarget(t)} />
        ))
      )}

      <TravellerModal open={modal} initial={editing} onSave={handleSave}
        onClose={() => { setModal(false); setEditing(null); }} />

      <ConfirmDialog open={!!delTarget} danger title="Remove traveller?"
        message={delTarget ? `${delTarget.fullName}'s details will be permanently removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(travellers.filter((t) => t.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── OOTD ──────────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function OOTDModal({ open, initial, onSave, onClose }) {
  const blank = { date: today(), mood: "casual", outfit: "", accessories: "", shoes: "", weather: "", notes: "" };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr]   = useState("");

  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;

  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));

  async function submit() {
    if (!form.outfit.trim()) { setErr("Outfit description is required."); return; }
    if (!form.date) { setErr("Select a date."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); }
    catch (er) { setErr(er.message); }
    finally { setBusy(false); }
  }

  return (
    <ModalShell title={initial ? "Edit OOTD" : "Add OOTD"} onClose={onClose}>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="formgrid">
        <div className="field"><label>Date</label>
          <input type="date" value={form.date} onChange={(e) => f("date", e.target.value)} />
        </div>
        <div className="field full">
          <label>Style / Mood</label>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
            {OOTD_MOODS.map((m) => (
              <button key={m.key} type="button" onClick={() => f("mood", m.key)}
                style={{
                  padding: "7px 16px", fontSize: 12, fontWeight: 700, borderRadius: 20, border: "none", cursor: "pointer",
                  background: form.mood === m.key ? m.color : "var(--accent-bg)",
                  color: form.mood === m.key ? "#fff" : "var(--muted)",
                  transition: "all .15s",
                }}>
                {m.label}
              </button>
            ))}
          </div>
        </div>
        <div className="field full"><label>Outfit description</label>
          <textarea autoFocus value={form.outfit} onChange={(e) => f("outfit", e.target.value)} rows={3} style={{ resize: "vertical" }} placeholder="e.g. White linen button-down, cropped wide-leg trousers…" />
        </div>
        <div className="field"><label>Accessories</label>
          <input value={form.accessories} onChange={(e) => f("accessories", e.target.value)} placeholder="Bucket hat, crossbody bag…" />
        </div>
        <div className="field"><label>Shoes</label>
          <input value={form.shoes} onChange={(e) => f("shoes", e.target.value)} placeholder="White sneakers, sandals…" />
        </div>
        <div className="field full"><label>Weather / occasion</label>
          <input value={form.weather} onChange={(e) => f("weather", e.target.value)} placeholder="Sunny, 28°C — beach day" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2} style={{ resize: "vertical" }} placeholder="Color story, inspo, packing note…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add OOTD"}
        </button>
      </div>
    </ModalShell>
  );
}

function OOTDSection({ ootd, isOwner, onSave }) {
  const [modal, setModal]       = useState(false);
  const [editing, setEditing]   = useState(null);
  const [delTarget, setDelTarget] = useState(null);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(o) { setEditing(o); setModal(true); }

  async function handleSave(data) {
    if (editing) await onSave(ootd.map((o) => o.id === editing.id ? { ...editing, ...data } : o));
    else         await onSave([...ootd, { id: genId(), ...data }]);
  }

  const sorted = useMemo(() => [...ootd].sort((a, b) => (a.date || "").localeCompare(b.date || "")), [ootd]);

  return (
    <div>
      <SectionHeader icon={<IcoOOTD size={22} />} color="#db2777" title="OOTD Planner"
        badge={`${ootd.length} outfit${ootd.length !== 1 ? "s" : ""} planned`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add OOTD</button>} />

      {sorted.length === 0 ? (
        <EmptyState icon={<IcoOOTD size={36} />} color="#db2777" heading="No outfits planned yet"
          sub="Plan your looks for each day — outfit, accessories, shoes, and mood." />
      ) : (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(260px, 1fr))", gap: 14 }}>
          {sorted.map((o) => {
            const mood = OOTD_MOODS.find((m) => m.key === o.mood) || OOTD_MOODS[0];
            return (
              <div key={o.id} style={{
                background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
                overflow: "hidden", boxShadow: "var(--shadow-sm)",
                transition: "box-shadow .2s, transform .15s var(--ease)",
              }}
              onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
              onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>

                {/* Mood banner */}
                <div style={{ background: `linear-gradient(135deg,${mood.color}ee 0%,${mood.color}88 100%)`, padding: "14px 18px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
                  <div>
                    <div style={{ color: "white", fontWeight: 800, fontSize: 11, textTransform: "uppercase", letterSpacing: ".1em", marginBottom: 2 }}>{mood.label}</div>
                    <div style={{ color: "rgba(255,255,255,.85)", fontSize: 12, fontWeight: 600 }}>{fmtDate(o.date)}</div>
                  </div>
                  <div style={{ color: "rgba(255,255,255,.9)" }}><IcoOOTD size={28} /></div>
                </div>

                {/* Detail */}
                <div style={{ padding: "16px 18px" }}>
                  <div style={{ fontWeight: 700, fontSize: 13, lineHeight: 1.5, marginBottom: 10 }}>{o.outfit}</div>
                  {(o.accessories || o.shoes) && (
                    <div style={{ display: "flex", flexDirection: "column", gap: 5, marginBottom: 10 }}>
                      {o.accessories && (
                        <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "var(--muted)" }}>
                          <span style={{ color: mood.color }}><IcoDiamond size={13} /></span> {o.accessories}
                        </div>
                      )}
                      {o.shoes && (
                        <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "var(--muted)" }}>
                          <span style={{ color: mood.color }}><IcoShoe size={13} /></span> {o.shoes}
                        </div>
                      )}
                    </div>
                  )}
                  {o.weather && (
                    <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12, color: "var(--muted)", background: "var(--accent-bg)", borderRadius: 8, padding: "6px 10px", marginBottom: 8 }}>
                      <span style={{ color: "var(--accent)" }}><IcoWeather size={13} /></span> {o.weather}
                    </div>
                  )}
                  {o.notes && (
                    <div style={{ fontSize: 11, color: "var(--muted)", fontStyle: "italic", lineHeight: 1.5 }}>{o.notes}</div>
                  )}
                  {isOwner && (
                    <div style={{ display: "flex", gap: 6, marginTop: 12, paddingTop: 10, borderTop: "1px solid var(--line)" }}>
                      <button className="btn secondary" style={{ flex: 1, fontSize: 12, padding: "7px 0", display: "flex", alignItems: "center", justifyContent: "center", gap: 5 }} onClick={() => openEdit(o)}>
                        <IconEdit size={12} /> Edit
                      </button>
                      <button className="btn secondary" style={{ color: "var(--danger)", borderColor: "var(--danger)", padding: "7px 12px", display: "flex", alignItems: "center" }} onClick={() => setDelTarget(o)}>
                        <IconTrash size={12} />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {ootd.length > 0 && isOwner && (
        <button className="btn secondary" style={{ marginTop: 14 }} onClick={openAdd}><IconPlus size={13} /> Add another OOTD</button>
      )}

      <OOTDModal open={modal} initial={editing} onSave={handleSave}
        onClose={() => { setModal(false); setEditing(null); }} />

      <ConfirmDialog open={!!delTarget} danger title="Remove this OOTD?"
        message={delTarget ? `The outfit planned for ${fmtDate(delTarget.date)} will be removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(ootd.filter((o) => o.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── PACKING LIST ──────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function PackingSection({ reminders, isOwner, onSave }) {
  const [adding, setAdding]      = useState(null);
  const [newText, setNewText]    = useState("");
  const [showPresets, setShowPresets] = useState(null);

  async function toggleItem(item) {
    await onSave(reminders.map((r) => r.id === item.id ? { ...r, done: !r.done } : r));
  }
  async function addItem(catKey, text) {
    if (!text.trim()) return;
    await onSave([...reminders, { id: genId(), category: catKey, text: text.trim(), done: false }]);
    setNewText(""); setAdding(null);
  }
  async function addPreset(catKey, text) {
    if (reminders.some((r) => r.text.toLowerCase() === text.toLowerCase() && r.category === catKey)) return;
    await onSave([...reminders, { id: genId(), category: catKey, text, done: false }]);
  }
  async function removeItem(item) {
    await onSave(reminders.filter((r) => r.id !== item.id));
  }

  const done  = reminders.filter((r) => r.done).length;
  const total = reminders.length;
  const pct   = total > 0 ? Math.round((done / total) * 100) : 0;

  return (
    <div>
      <SectionHeader icon={<IcoPacking size={22} />} color="#ea580c" title="Packing List"
        badge={total > 0 ? `${done} / ${total} packed` : "Nothing added yet"} />

      {/* Progress bar */}
      {total > 0 && (
        <div style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, padding: "16px 20px", marginBottom: 20 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontWeight: 700, fontSize: 14 }}>
              {pct === 100 && <span style={{ color: "#16a34a" }}><IcoTrophy size={16} /></span>}
              {pct === 100 ? "All packed!" : pct > 60 ? "Almost there!" : "Start packing"}
            </div>
            <span style={{ fontWeight: 800, fontSize: 18, color: pct === 100 ? "var(--good)" : "#ea580c" }}>{pct}%</span>
          </div>
          <div style={{ height: 8, background: "var(--line)", borderRadius: 10, overflow: "hidden" }}>
            <div style={{
              height: "100%", borderRadius: 10, transition: "width .4s var(--ease)", width: `${pct}%`,
              background: pct === 100 ? "linear-gradient(135deg,#16a34a,#4ade80)" : "linear-gradient(135deg,#ea580c,#fb923c)",
            }} />
          </div>
        </div>
      )}

      {PACKING_CATS.map((cat) => {
        const items   = reminders.filter((r) => r.category === cat.key);
        const catDone = items.filter((r) => r.done).length;
        return (
          <div key={cat.key} style={{ background: "var(--card)", border: "1px solid var(--line)", borderRadius: 16, marginBottom: 12, overflow: "hidden" }}>
            {/* Category header */}
            <div style={{
              padding: "13px 18px", display: "flex", alignItems: "center", justifyContent: "space-between",
              borderBottom: items.length > 0 || adding === cat.key || showPresets === cat.key ? "1px solid var(--line)" : "none",
              background: items.length > 0 ? "var(--card-2)" : "var(--card)",
            }}>
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <div style={{ width: 36, height: 36, borderRadius: 10, background: cat.color + "18", color: cat.color, display: "flex", alignItems: "center", justifyContent: "center" }}>
                  {cat.icon(18)}
                </div>
                <div>
                  <div style={{ fontWeight: 800, fontSize: 13 }}>{cat.label}</div>
                  {items.length > 0 && <div style={{ fontSize: 11, color: "var(--muted)" }}>{catDone}/{items.length} packed</div>}
                </div>
              </div>
              {isOwner && (
                <div style={{ display: "flex", gap: 6 }}>
                  {cat.presets.length > 0 && (
                    <button className="btn secondary" style={{ fontSize: 11, padding: "5px 10px" }}
                      onClick={() => setShowPresets(showPresets === cat.key ? null : cat.key)}>
                      Templates
                    </button>
                  )}
                  <button className="btn secondary" style={{ fontSize: 11, padding: "5px 10px", display: "flex", alignItems: "center" }}
                    onClick={() => { setAdding(cat.key); setNewText(""); }}>
                    <IconPlus size={11} />
                  </button>
                </div>
              )}
            </div>

            {/* Presets dropdown */}
            {showPresets === cat.key && cat.presets.length > 0 && (
              <div style={{ padding: "10px 18px 10px", borderBottom: "1px solid var(--line)", background: cat.color + "08" }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", marginBottom: 8, textTransform: "uppercase", letterSpacing: ".05em" }}>Quick add</div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                  {cat.presets.map((p) => {
                    const already = reminders.some((r) => r.text.toLowerCase() === p.toLowerCase() && r.category === cat.key);
                    return (
                      <button key={p} disabled={already} onClick={() => addPreset(cat.key, p)}
                        style={{
                          display: "flex", alignItems: "center", gap: 5,
                          padding: "5px 12px", fontSize: 11, fontWeight: 600, borderRadius: 20, border: "none",
                          cursor: already ? "default" : "pointer",
                          background: already ? "var(--line)" : cat.color + "1a",
                          color: already ? "var(--muted)" : cat.color,
                          textDecoration: already ? "line-through" : "none",
                          transition: "all .15s",
                        }}>
                        {already ? <IcoCheckSmall size={10} /> : <IconPlus size={10} />}
                        {p}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Item list */}
            {items.map((item) => (
              <div key={item.id} style={{
                display: "flex", alignItems: "center", gap: 12, padding: "11px 18px",
                borderBottom: "1px solid var(--line)",
                opacity: item.done ? 0.58 : 1, transition: "opacity .2s",
              }}>
                <button onClick={() => isOwner && toggleItem(item)}
                  style={{
                    width: 20, height: 20, borderRadius: 6, border: `2px solid ${item.done ? cat.color : "var(--line)"}`,
                    background: item.done ? cat.color : "var(--card)",
                    cursor: isOwner ? "pointer" : "default", flexShrink: 0, padding: 0,
                    display: "flex", alignItems: "center", justifyContent: "center", transition: "all .15s",
                  }}>
                  {item.done && (
                    <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="white" strokeWidth="2.2" strokeLinecap="round">
                      <path d="M2 5l2 2 4-4"/>
                    </svg>
                  )}
                </button>
                <span style={{ flex: 1, fontSize: 13, fontWeight: 500, textDecoration: item.done ? "line-through" : "none" }}>
                  {item.text}
                </span>
                {isOwner && (
                  <button onClick={() => removeItem(item)} className="tx-delete-btn" title="Remove"><IconTrash size={12} /></button>
                )}
              </div>
            ))}

            {adding === cat.key && isOwner && (
              <div style={{ padding: "10px 18px", display: "flex", gap: 8 }}>
                <input autoFocus value={newText} onChange={(e) => setNewText(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") addItem(cat.key, newText); if (e.key === "Escape") setAdding(null); }}
                  placeholder={`Add to ${cat.label}…`} style={{ flex: 1 }} />
                <button className="btn primary" style={{ padding: "7px 14px" }} onClick={() => addItem(cat.key, newText)}>Add</button>
                <button className="btn secondary" style={{ padding: "7px 12px", display: "flex", alignItems: "center" }} onClick={() => setAdding(null)}>
                  <IconClose size={12} />
                </button>
              </div>
            )}

            {items.length === 0 && adding !== cat.key && (
              <div style={{ padding: "12px 18px", fontSize: 12, color: "var(--muted)" }}>
                No items yet.{isOwner ? " Use templates or add manually." : ""}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── Main TravelPlanner component ──────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

export default function TravelPlanner({ tripId, tripName, isOwner, onBack }) {
  const { planner, plannerLoading, saveSection } = useTripPlanner(tripId);
  const [activeTab, setActiveTab] = useState("flights");

  const flights    = planner?.flights    || [];
  const itinerary  = planner?.itinerary  || [];
  const travellers = planner?.travellers || [];
  const ootd       = planner?.ootd       || [];
  const reminders  = planner?.reminders  || [];

  const saveFlight     = useCallback((items) => saveSection("flights",    items), [saveSection]);
  const saveItinerary  = useCallback((items) => saveSection("itinerary",  items), [saveSection]);
  const saveTravellers = useCallback((items) => saveSection("travellers", items), [saveSection]);
  const saveOOTD       = useCallback((items) => saveSection("ootd",       items), [saveSection]);
  const savePacking    = useCallback((items) => saveSection("reminders",  items), [saveSection]);

  const activeCfg = TABS.find((t) => t.key === activeTab);

  return (
    <div style={{ animation: "fadeUp .3s var(--ease)" }}>
      {/* Back breadcrumb */}
      <button onClick={onBack}
        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 12, padding: 0, fontWeight: 600, marginBottom: 6 }}>
        ← Back to Expenses
      </button>

      {/* Page title */}
      <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 18 }}>
        <div style={{
          width: 40, height: 40, borderRadius: 12, flexShrink: 0,
          background: (activeCfg?.color || "var(--accent)") + "1a",
          color: activeCfg?.color || "var(--accent)",
          display: "flex", alignItems: "center", justifyContent: "center",
          transition: "background .3s, color .3s",
        }}>
          <IcoFlights size={22} />
        </div>
        <div>
          <h1 style={{ margin: 0, fontSize: 22, fontWeight: 900 }}>{tripName}</h1>
          <div style={{ fontSize: 12, color: "var(--muted)", fontWeight: 500, marginTop: 2 }}>Trip Planner</div>
        </div>
      </div>

      <PlannerTabs active={activeTab} onChange={setActiveTab} />

      {plannerLoading ? (
        <div className="loading" style={{ padding: "48px 0", textAlign: "center" }}>Loading planner…</div>
      ) : (
        <div style={{ marginTop: 4 }}>
          {activeTab === "flights"    && <FlightsSection    flights={flights}       isOwner={isOwner} onSave={saveFlight}     />}
          {activeTab === "itinerary"  && <ItinerarySection  itinerary={itinerary}   isOwner={isOwner} onSave={saveItinerary}  />}
          {activeTab === "travellers" && <TravellersSection travellers={travellers} isOwner={isOwner} onSave={saveTravellers} />}
          {activeTab === "ootd"       && <OOTDSection       ootd={ootd}             isOwner={isOwner} onSave={saveOOTD}       />}
          {activeTab === "packing"    && <PackingSection    reminders={reminders}   isOwner={isOwner} onSave={savePacking}    />}
        </div>
      )}
    </div>
  );
}
