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
  IcoTrain, IcoHotelBuilding, IcoTour,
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
  { key: "trains",     label: "Trains",     color: "#0891b2", icon: (s) => <IcoTrain        size={s} /> },
  { key: "hotels",     label: "Hotels",     color: "#7c3aed", icon: (s) => <IcoHotelBuilding size={s} /> },
  { key: "tours",      label: "Tours",      color: "#10b981", icon: (s) => <IcoTour          size={s} /> },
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

// ── Day-by-day itinerary text parser ─────────────────────────────────────────
function parseDayByDayText(text) {
  const MO = { january:1,february:2,march:3,april:4,may:5,june:6,july:7,august:8,september:9,october:10,november:11,december:12 };

  function to24h(str) {
    if (!str) return "";
    const m = str.match(/(\d{1,2}):(\d{2})\s*(AM|PM)/i);
    if (!m) return "";
    let h = parseInt(m[1], 10);
    if (m[3].toUpperCase() === "PM" && h !== 12) h += 12;
    if (m[3].toUpperCase() === "AM" && h === 12) h = 0;
    return `${String(h).padStart(2,"0")}:${m[2]}`;
  }

  const lines = text.split("\n").map((l) => l.trim()).filter(Boolean);
  const entries = [];
  let currentDate = "";

  for (const line of lines) {
    // "Day N – November 1, 2026 (Sunday)"
    const dayHeader = line.match(/Day\s+\d+\s*[–\-]\s*([A-Za-z]+)\s+(\d{1,2}),?\s*(\d{4})/i);
    if (dayHeader) {
      const mo = MO[dayHeader[1].toLowerCase()];
      if (mo) currentDate = `${dayHeader[3]}-${String(mo).padStart(2,"0")}-${dayHeader[2].padStart(2,"0")}`;
      continue;
    }

    if (!currentDate) continue;

    // Skip pure section-title lines (short, no verb, no place)
    // e.g. "Northern Taiwan", "Taichung", "Central Taipei" — single phrase, no detail
    if (line.split(" ").length <= 3 && !/depart|arrive|visit|explore|ride|shop|dinner|lunch|return|check|travel|collect|purchase|enjoy/i.test(line)) continue;

    // Categorise
    const lc = line.toLowerCase();
    let category = "activity";
    if (/depart|arrive|arrival|travel to|return to|transfer|airport|flight|ride the gondola|train/.test(lc)) category = "transport";
    else if (/dinner|lunch|breakfast|ramen|restaurant|eat|tea shop|snack|café|cafe|coffee|ichiran|chun shui/.test(lc)) category = "food";
    else if (/check.?in|check.?out|hotel|rest after|complete airport/.test(lc)) category = "accommodation";
    else if (/shop|purchase|souvenir|carrefour|luggage|collect/.test(lc)) category = "other";

    // Extract inline time ("11:35 PM", "3:15 AM", "2:00 AM", "5:45 AM")
    const timeMatch = line.match(/(\d{1,2}:\d{2}\s*(?:AM|PM))/i);
    const time = timeMatch ? to24h(timeMatch[1]) : "";

    entries.push({ id: genId(), date: currentDate, time, category, activity: line, location: "", notes: "", done: false });
  }

  return entries;
}

function ItinerarySection({ itinerary, isOwner, onSave }) {
  const [modal,      setModal]      = useState(false);
  const [editing,    setEditing]    = useState(null);
  const [delTarget,  setDelTarget]  = useState(null);
  const [pasteOpen,  setPasteOpen]  = useState(false);
  const [pasteText,  setPasteText]  = useState("");
  const [pasteBusy,  setPasteBusy]  = useState(false);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(a) { setEditing(a); setModal(true); }

  async function handlePasteImport() {
    if (!pasteText.trim()) return;
    setPasteBusy(true);
    try {
      const entries = parseDayByDayText(pasteText);
      if (entries.length) await onSave([...itinerary, ...entries]);
      setPasteOpen(false);
      setPasteText("");
    } finally { setPasteBusy(false); }
  }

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
        action={isOwner && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn secondary" onClick={() => setPasteOpen(true)} style={{ fontSize: 12 }}>
              📋 Paste plan
            </button>
            <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add activity</button>
          </div>
        )} />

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
                {date ? new Date(date + "T00:00:00").getDate() : "?"}
              </div>
              <div>
                <div style={{ fontWeight: 800, fontSize: 14 }}>
                  {date ? new Date(date + "T00:00:00").toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" }) : "Date TBD"}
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

      {/* Paste plan modal */}
      {pasteOpen && createPortal(
        <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) { setPasteOpen(false); setPasteText(""); } }}>
          <div className="modalbox" style={{ width: "min(620px, 100%)", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>📋 Paste Day-by-Day Plan</h2>
              <button onClick={() => { setPasteOpen(false); setPasteText(""); }}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}>
                <IconClose />
              </button>
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 12px", lineHeight: 1.5 }}>
              Paste your itinerary text below. Each line becomes an activity card.
              Days are detected from <code>Day N – Month Day, Year</code> headers.
            </p>
            <textarea
              value={pasteText}
              onChange={(e) => setPasteText(e.target.value)}
              rows={16}
              placeholder={"Day 1 – November 1, 2026 (Sunday)\nDeparture from the Philippines\nDepart Manila at 11:35 PM on Cebu Pacific flight 5J310.\n\nDay 2 – November 2, 2026 (Monday)\nArrive in Taipei at 2:00 AM.\n..."}
              style={{ width: "100%", fontFamily: "monospace", fontSize: 12, resize: "vertical" }}
              autoFocus
            />
            {pasteText.trim() && (
              <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 6, fontWeight: 600 }}>
                ~{parseDayByDayText(pasteText).length} activities detected
              </div>
            )}
            <div className="modalactions">
              <button className="btn secondary" onClick={() => { setPasteOpen(false); setPasteText(""); }}>Cancel</button>
              <button className="btn primary" disabled={pasteBusy || !pasteText.trim()} onClick={handlePasteImport}>
                {pasteBusy ? "Importing…" : `Import ${pasteText.trim() ? parseDayByDayText(pasteText).length : 0} activities`}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      <ConfirmDialog open={!!delTarget} danger title="Remove this activity?"
        message={delTarget ? `"${delTarget.activity}" will be removed from the itinerary.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(itinerary.filter((a) => a.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── TRAINS ───────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function TrainModal({ open, initial, onSave, onClose }) {
  const blank = {
    passengerName: "", bookingNumber: "", trainNumber: "",
    fromCity: "", toCity: "",
    departureDate: "", departureTime: "", arrivalDate: "", arrivalTime: "",
    seat: "", notes: "",
  };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;
  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  async function submit() {
    if (!form.fromCity.trim() || !form.toCity.trim()) { setErr("Fill in From and To cities."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); } catch (er) { setErr(er.message); } finally { setBusy(false); }
  }
  return (
    <ModalShell title={initial ? "Edit train booking" : "Add train booking"} onClose={onClose} wide>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="formgrid">
        <div className="field full"><label>Passenger Name</label>
          <input value={form.passengerName} onChange={(e) => f("passengerName", e.target.value)} placeholder="As on booking" />
        </div>
        <div className="field"><label>From City</label>
          <input value={form.fromCity} onChange={(e) => f("fromCity", e.target.value)} placeholder="Taipei" />
        </div>
        <div className="field"><label>To City</label>
          <input value={form.toCity} onChange={(e) => f("toCity", e.target.value)} placeholder="Taichung" />
        </div>
        <div className="field"><label>Train Number</label>
          <input value={form.trainNumber} onChange={(e) => f("trainNumber", e.target.value)} placeholder="207" />
        </div>
        <div className="field"><label>Booking Number</label>
          <input value={form.bookingNumber} onChange={(e) => f("bookingNumber", e.target.value)} placeholder="D4CAZKAJ" />
        </div>
        <div className="field"><label>Departure Date</label>
          <input type="date" value={form.departureDate} onChange={(e) => f("departureDate", e.target.value)} />
        </div>
        <div className="field"><label>Departure Time</label>
          <input type="time" value={form.departureTime} onChange={(e) => f("departureTime", e.target.value)} />
        </div>
        <div className="field"><label>Arrival Date</label>
          <input type="date" value={form.arrivalDate} onChange={(e) => f("arrivalDate", e.target.value)} />
        </div>
        <div className="field"><label>Arrival Time</label>
          <input type="time" value={form.arrivalTime} onChange={(e) => f("arrivalTime", e.target.value)} />
        </div>
        <div className="field full"><label>Seat</label>
          <input value={form.seat} onChange={(e) => f("seat", e.target.value)} placeholder="Car3/12B" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2} style={{ resize: "vertical" }} placeholder="Any extra info…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add booking"}
        </button>
      </div>
    </ModalShell>
  );
}

function TrainCard({ train, isOwner, onEdit, onDelete }) {
  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
      overflow: "hidden", marginBottom: 14, boxShadow: "var(--shadow-sm)",
      transition: "box-shadow .2s, transform .15s var(--ease)",
    }}
    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>
      <div style={{ background: "linear-gradient(135deg,#0891b2,#22d3ee)", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{ color: "white", opacity: .9 }}><IcoTrain size={16} /></div>
          <span style={{ color: "white", fontWeight: 800, fontSize: 11, textTransform: "uppercase", letterSpacing: ".1em" }}>
            {train.fromCity} → {train.toCity}
          </span>
          {train.trainNumber && <span style={{ color: "rgba(255,255,255,.75)", fontSize: 11 }}>· Train {train.trainNumber}</span>}
        </div>
        {isOwner && (
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={onEdit} style={{ background: "rgba(255,255,255,.22)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "3px 10px", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <IconEdit size={11} /> Edit
            </button>
            <button onClick={onDelete} style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 8px", display: "flex", alignItems: "center" }}>
              <IconClose size={11} />
            </button>
          </div>
        )}
      </div>
      <div style={{ padding: "18px 24px" }}>
        {train.passengerName && (
          <div style={{ marginBottom: 12, fontSize: 13, fontWeight: 700, color: "var(--text)" }}>
            👤 {train.passengerName}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(110px,1fr))", gap: 12 }}>
          {train.departureDate && (
            <div>
              <div style={labelStyle}>Departure</div>
              <div style={valueStyle}>{fmtDateShort(train.departureDate)}</div>
              {train.departureTime && <div style={{ fontSize: 12, fontWeight: 700, color: "#0891b2" }}>{train.departureTime}</div>}
            </div>
          )}
          {train.arrivalDate && (
            <div>
              <div style={labelStyle}>Arrival</div>
              <div style={valueStyle}>{fmtDateShort(train.arrivalDate)}</div>
              {train.arrivalTime && <div style={{ fontSize: 12, fontWeight: 700, color: "#0891b2" }}>{train.arrivalTime}</div>}
            </div>
          )}
          {train.seat && <div><div style={labelStyle}>Seat</div><div style={valueStyle}>{train.seat}</div></div>}
          {train.bookingNumber && <div><div style={labelStyle}>Booking Ref</div><div style={{ ...valueStyle, letterSpacing: ".06em" }}>{train.bookingNumber}</div></div>}
        </div>
        {train.notes && (
          <div style={{ marginTop: 12, padding: "10px 14px", background: "var(--accent-bg)", borderRadius: 10, fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
            {train.notes}
          </div>
        )}
      </div>
    </div>
  );
}

function TrainsSection({ trains, isOwner, onSave }) {
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  function openAdd() { setEditing(null); setModal(true); }
  function openEdit(t) { setEditing(t); setModal(true); }
  async function handleSave(data) {
    if (editing) await onSave(trains.map((t) => t.id === editing.id ? { ...editing, ...data } : t));
    else         await onSave([...trains, { id: genId(), ...data }]);
  }
  const sorted = useMemo(() => [...trains].sort((a, b) => (a.departureDate || "").localeCompare(b.departureDate || "") || (a.departureTime || "").localeCompare(b.departureTime || "")), [trains]);
  return (
    <div>
      <SectionHeader icon={<IcoTrain size={22} />} color="#0891b2" title="Trains"
        badge={`${trains.length} booking${trains.length !== 1 ? "s" : ""}`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add booking</button>} />
      {sorted.length === 0 ? (
        <EmptyState icon={<IcoTrain size={36} />} color="#0891b2" heading="No train bookings yet"
          sub="Add your rail bookings — TSHR, Shinkansen, MRT, and more." />
      ) : (
        <>
          {sorted.map((t) => <TrainCard key={t.id} train={t} isOwner={isOwner} onEdit={() => openEdit(t)} onDelete={() => setDelTarget(t)} />)}
          {isOwner && <button className="btn secondary" style={{ marginTop: 2 }} onClick={openAdd}><IconPlus size={13} /> Add another booking</button>}
        </>
      )}
      <TrainModal open={modal} initial={editing} onSave={handleSave} onClose={() => { setModal(false); setEditing(null); }} />
      <ConfirmDialog open={!!delTarget} danger title="Remove this booking?"
        message={delTarget ? `${delTarget.fromCity} → ${delTarget.toCity} (Train ${delTarget.trainNumber || "—"}) will be removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(trains.filter((t) => t.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── HOTELS ───────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function HotelModal({ open, initial, onSave, onClose }) {
  const blank = {
    name: "", address: "", contactNumber: "",
    checkIn: "", checkOut: "", roomType: "",
    bookingRefNumber: "", referenceNumber: "", notes: "",
  };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;
  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  async function submit() {
    if (!form.name.trim()) { setErr("Hotel name is required."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); } catch (er) { setErr(er.message); } finally { setBusy(false); }
  }
  return (
    <ModalShell title={initial ? "Edit hotel" : "Add hotel"} onClose={onClose} wide>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="formgrid">
        <div className="field full"><label>Hotel Name</label>
          <input autoFocus value={form.name} onChange={(e) => f("name", e.target.value)} placeholder="e.g. Rechange Hotel" required />
        </div>
        <div className="field full"><label>Address</label>
          <input value={form.address} onChange={(e) => f("address", e.target.value)} placeholder="Full address" />
        </div>
        <div className="field"><label>Contact Number</label>
          <input value={form.contactNumber} onChange={(e) => f("contactNumber", e.target.value)} placeholder="+886 2 2311 6388" />
        </div>
        <div className="field"><label>Room Type</label>
          <input value={form.roomType} onChange={(e) => f("roomType", e.target.value)} placeholder="Standard Double Room" />
        </div>
        <div className="field"><label>Check-in Date</label>
          <input type="date" value={form.checkIn} onChange={(e) => f("checkIn", e.target.value)} />
        </div>
        <div className="field"><label>Check-out Date</label>
          <input type="date" value={form.checkOut} onChange={(e) => f("checkOut", e.target.value)} />
        </div>
        <div className="field"><label>Booking Reference No.</label>
          <input value={form.bookingRefNumber} onChange={(e) => f("bookingRefNumber", e.target.value)} placeholder="2001785492237837" />
        </div>
        <div className="field"><label>Reference Number</label>
          <input value={form.referenceNumber} onChange={(e) => f("referenceNumber", e.target.value)} placeholder="1755798712" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2} style={{ resize: "vertical" }} placeholder="Amenities, special requests, directions…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add hotel"}
        </button>
      </div>
    </ModalShell>
  );
}

function HotelCard({ hotel, isOwner, onEdit, onDelete }) {
  const nights = hotel.checkIn && hotel.checkOut
    ? Math.round((new Date(hotel.checkOut) - new Date(hotel.checkIn)) / 86400000)
    : null;
  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
      overflow: "hidden", marginBottom: 14, boxShadow: "var(--shadow-sm)",
      transition: "box-shadow .2s, transform .15s var(--ease)",
    }}
    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>
      <div style={{ background: "linear-gradient(135deg,#7c3aed,#a78bfa)", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{ color: "white", opacity: .9 }}><IcoHotelBuilding size={16} /></div>
          <span style={{ color: "white", fontWeight: 800, fontSize: 13 }}>{hotel.name}</span>
          {nights !== null && <span style={{ color: "rgba(255,255,255,.75)", fontSize: 11 }}>· {nights} night{nights !== 1 ? "s" : ""}</span>}
        </div>
        {isOwner && (
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={onEdit} style={{ background: "rgba(255,255,255,.22)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "3px 10px", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <IconEdit size={11} /> Edit
            </button>
            <button onClick={onDelete} style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 8px", display: "flex", alignItems: "center" }}>
              <IconClose size={11} />
            </button>
          </div>
        )}
      </div>
      <div style={{ padding: "18px 24px" }}>
        {hotel.address && (
          <div style={{ display: "flex", alignItems: "flex-start", gap: 6, marginBottom: 14, fontSize: 12, color: "var(--muted)", lineHeight: 1.5 }}>
            <IcoMapPin size={13} style={{ flexShrink: 0, marginTop: 1 }} /> {hotel.address}
          </div>
        )}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px,1fr))", gap: 12 }}>
          {hotel.checkIn  && <div><div style={labelStyle}>Check-in</div><div style={valueStyle}>{fmtDateShort(hotel.checkIn)}</div></div>}
          {hotel.checkOut && <div><div style={labelStyle}>Check-out</div><div style={valueStyle}>{fmtDateShort(hotel.checkOut)}</div></div>}
          {hotel.roomType && <div><div style={labelStyle}>Room Type</div><div style={valueStyle}>{hotel.roomType}</div></div>}
          {hotel.contactNumber && <div><div style={labelStyle}>Contact</div><div style={{ ...valueStyle, fontSize: 12 }}>{hotel.contactNumber}</div></div>}
          {hotel.bookingRefNumber && <div><div style={labelStyle}>Booking Ref</div><div style={{ ...valueStyle, fontSize: 11, letterSpacing: ".04em" }}>{hotel.bookingRefNumber}</div></div>}
          {hotel.referenceNumber && <div><div style={labelStyle}>Ref No.</div><div style={{ ...valueStyle, fontSize: 12 }}>{hotel.referenceNumber}</div></div>}
        </div>
        {hotel.notes && (
          <div style={{ marginTop: 12, padding: "10px 14px", background: "var(--accent-bg)", borderRadius: 10, fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
            {hotel.notes}
          </div>
        )}
      </div>
    </div>
  );
}

function HotelsSection({ hotels, isOwner, onSave }) {
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  function openAdd() { setEditing(null); setModal(true); }
  function openEdit(h) { setEditing(h); setModal(true); }
  async function handleSave(data) {
    if (editing) await onSave(hotels.map((h) => h.id === editing.id ? { ...editing, ...data } : h));
    else         await onSave([...hotels, { id: genId(), ...data }]);
  }
  return (
    <div>
      <SectionHeader icon={<IcoHotelBuilding size={22} />} color="#7c3aed" title="Hotels"
        badge={`${hotels.length} hotel${hotels.length !== 1 ? "s" : ""}`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add hotel</button>} />
      {hotels.length === 0 ? (
        <EmptyState icon={<IcoHotelBuilding size={36} />} color="#7c3aed" heading="No hotels yet"
          sub="Add your accommodation details — name, address, check-in and check-out dates." />
      ) : (
        <>
          {hotels.map((h) => <HotelCard key={h.id} hotel={h} isOwner={isOwner} onEdit={() => openEdit(h)} onDelete={() => setDelTarget(h)} />)}
          {isOwner && <button className="btn secondary" style={{ marginTop: 2 }} onClick={openAdd}><IconPlus size={13} /> Add another hotel</button>}
        </>
      )}
      <HotelModal open={modal} initial={editing} onSave={handleSave} onClose={() => { setModal(false); setEditing(null); }} />
      <ConfirmDialog open={!!delTarget} danger title="Remove this hotel?"
        message={delTarget ? `"${delTarget.name}" will be removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(hotels.filter((h) => h.id !== delTarget.id)); setDelTarget(null); }}
        onCancel={() => setDelTarget(null)} />
    </div>
  );
}

// ═════════════════════════════════════════════════════════════════════════════
// ── TOURS ────────────────────────────────────────────────────────────────────
// ═════════════════════════════════════════════════════════════════════════════

function TourModal({ open, initial, onSave, onClose }) {
  const blank = {
    operator: "", meetingPlace: "", date: "",
    meetingTime: "", departureTime: "", arrivalTime: "",
    placesToVisit: "", notes: "",
  };
  const [form, setForm] = useState(blank);
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  useMemo(() => { if (open) { setForm(initial || blank); setErr(""); } }, [open]); // eslint-disable-line
  if (!open) return null;
  const f = (k, v) => setForm((p) => ({ ...p, [k]: v }));
  async function submit() {
    if (!form.operator.trim()) { setErr("Tour operator name is required."); return; }
    setBusy(true);
    try { await onSave(form); onClose(); } catch (er) { setErr(er.message); } finally { setBusy(false); }
  }
  return (
    <ModalShell title={initial ? "Edit tour" : "Add tour"} onClose={onClose} wide>
      {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
      <div className="formgrid">
        <div className="field full"><label>Tour Operator</label>
          <input autoFocus value={form.operator} onChange={(e) => f("operator", e.target.value)} placeholder="e.g. MyProGuide Taiwan" required />
        </div>
        <div className="field"><label>Tour Date</label>
          <input type="date" value={form.date} onChange={(e) => f("date", e.target.value)} />
        </div>
        <div className="field"><label>Meeting Place</label>
          <input value={form.meetingPlace} onChange={(e) => f("meetingPlace", e.target.value)} placeholder="e.g. Taipei Main Station (Gate 3)" />
        </div>
        <div className="field"><label>Meeting Time</label>
          <input type="time" value={form.meetingTime} onChange={(e) => f("meetingTime", e.target.value)} />
        </div>
        <div className="field"><label>Departure Time</label>
          <input type="time" value={form.departureTime} onChange={(e) => f("departureTime", e.target.value)} />
        </div>
        <div className="field"><label>Arrival / End Time</label>
          <input type="time" value={form.arrivalTime} onChange={(e) => f("arrivalTime", e.target.value)} />
        </div>
        <div className="field full"><label>Places to Visit</label>
          <input value={form.placesToVisit} onChange={(e) => f("placesToVisit", e.target.value)} placeholder="e.g. Yehliu, Shifen, Jiufen" />
        </div>
        <div className="field full"><label>Notes</label>
          <textarea value={form.notes} onChange={(e) => f("notes", e.target.value)} rows={2} style={{ resize: "vertical" }} placeholder="Inclusions, what to bring, payment details…" />
        </div>
      </div>
      <div className="modalactions">
        <button className="btn secondary" onClick={onClose}>Cancel</button>
        <button className="btn primary" disabled={busy} onClick={submit}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add tour"}
        </button>
      </div>
    </ModalShell>
  );
}

function TourCard({ tour, isOwner, onEdit, onDelete }) {
  return (
    <div style={{
      background: "var(--card)", border: "1px solid var(--line)", borderRadius: 20,
      overflow: "hidden", marginBottom: 14, boxShadow: "var(--shadow-sm)",
      transition: "box-shadow .2s, transform .15s var(--ease)",
    }}
    onMouseEnter={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-md)"; e.currentTarget.style.transform = "translateY(-2px)"; }}
    onMouseLeave={(e) => { e.currentTarget.style.boxShadow = "var(--shadow-sm)"; e.currentTarget.style.transform = "none"; }}>
      <div style={{ background: "linear-gradient(135deg,#059669,#34d399)", padding: "10px 20px", display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
          <div style={{ color: "white", opacity: .9 }}><IcoTour size={16} /></div>
          <span style={{ color: "white", fontWeight: 800, fontSize: 13 }}>{tour.operator}</span>
          {tour.date && <span style={{ color: "rgba(255,255,255,.75)", fontSize: 11 }}>· {fmtDateShort(tour.date)}</span>}
        </div>
        {isOwner && (
          <div style={{ display: "flex", gap: 6 }}>
            <button onClick={onEdit} style={{ background: "rgba(255,255,255,.22)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "3px 10px", fontSize: 11, fontWeight: 600, display: "flex", alignItems: "center", gap: 4 }}>
              <IconEdit size={11} /> Edit
            </button>
            <button onClick={onDelete} style={{ background: "rgba(255,255,255,.12)", border: "none", borderRadius: 8, cursor: "pointer", color: "white", padding: "4px 8px", display: "flex", alignItems: "center" }}>
              <IconClose size={11} />
            </button>
          </div>
        )}
      </div>
      <div style={{ padding: "18px 24px" }}>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px,1fr))", gap: 12, marginBottom: 12 }}>
          {tour.meetingPlace && <div style={{ gridColumn: "1 / -1" }}><div style={labelStyle}>Meeting Place</div><div style={valueStyle}>{tour.meetingPlace}</div></div>}
          {tour.meetingTime  && <div><div style={labelStyle}>Meeting Time</div><div style={{ ...valueStyle, color: "#059669" }}>{tour.meetingTime}</div></div>}
          {tour.departureTime && <div><div style={labelStyle}>Departure</div><div style={{ ...valueStyle, color: "#059669" }}>{tour.departureTime}</div></div>}
          {tour.arrivalTime  && <div><div style={labelStyle}>End Time</div><div style={{ ...valueStyle, color: "#059669" }}>{tour.arrivalTime}</div></div>}
        </div>
        {tour.placesToVisit && (
          <div style={{ padding: "10px 14px", background: "#ecfdf5", borderRadius: 10, fontSize: 12, color: "#065f46", lineHeight: 1.6, marginBottom: tour.notes ? 10 : 0 }}>
            📍 <strong>Places:</strong> {tour.placesToVisit}
          </div>
        )}
        {tour.notes && (
          <div style={{ padding: "10px 14px", background: "var(--accent-bg)", borderRadius: 10, fontSize: 12, color: "var(--muted)", lineHeight: 1.6 }}>
            {tour.notes}
          </div>
        )}
      </div>
    </div>
  );
}

function ToursSection({ tours, isOwner, onSave }) {
  const [modal, setModal] = useState(false);
  const [editing, setEditing] = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  function openAdd() { setEditing(null); setModal(true); }
  function openEdit(t) { setEditing(t); setModal(true); }
  async function handleSave(data) {
    if (editing) await onSave(tours.map((t) => t.id === editing.id ? { ...editing, ...data } : t));
    else         await onSave([...tours, { id: genId(), ...data }]);
  }
  return (
    <div>
      <SectionHeader icon={<IcoTour size={22} />} color="#059669" title="Tours"
        badge={`${tours.length} tour${tours.length !== 1 ? "s" : ""}`}
        action={isOwner && <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add tour</button>} />
      {tours.length === 0 ? (
        <EmptyState icon={<IcoTour size={36} />} color="#059669" heading="No tours yet"
          sub="Add day tours, guided trips, or group excursions." />
      ) : (
        <>
          {tours.map((t) => <TourCard key={t.id} tour={t} isOwner={isOwner} onEdit={() => openEdit(t)} onDelete={() => setDelTarget(t)} />)}
          {isOwner && <button className="btn secondary" style={{ marginTop: 2 }} onClick={openAdd}><IconPlus size={13} /> Add another tour</button>}
        </>
      )}
      <TourModal open={modal} initial={editing} onSave={handleSave} onClose={() => { setModal(false); setEditing(null); }} />
      <ConfirmDialog open={!!delTarget} danger title="Remove this tour?"
        message={delTarget ? `"${delTarget.operator}" tour will be removed.` : ""}
        confirmLabel="Remove" onConfirm={() => { onSave(tours.filter((t) => t.id !== delTarget.id)); setDelTarget(null); }}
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
    mobileNumber: "",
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
        <div className="field"><label>Mobile Number</label>
          <input value={form.mobileNumber ?? ""} onChange={(e) => f("mobileNumber", e.target.value)} placeholder="+63 9XX XXX XXXX" />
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
          {traveller.mobileNumber && (
            <div style={{ fontSize: 12, color: "rgba(255,255,255,.75)", marginTop: 2 }}>
              📱 {traveller.mobileNumber}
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

// ── OOTD table parser (tab-separated spreadsheet format) ─────────────────────
// Columns = days (Day 0 … Day N), rows = clothing fields per person.
// startDate = ISO date for Day 0 (the check-in / departure day).
function parseOOTDTable(text, startDate) {
  if (!startDate) return [];

  // Auto-detect delimiter: tab or 2+ consecutive spaces (handles copy-paste from chat)
  function splitRow(line) {
    if (line.includes("\t")) return line.split("\t").map((c) => c.trim());
    return line.split(/[ ]{2,}/).map((c) => c.trim());
  }

  const rows = text.split("\n")
    .map(splitRow)
    .filter((r) => r.some((c) => c));

  // Find "Place" row to know how many days there are
  const placeRow = rows.find((r) => r[0].toLowerCase() === "place");
  if (!placeRow) return [];
  const numDays = placeRow.length - 1;
  const places  = placeRow.slice(1);

  // Themes
  const themeRow = rows.find((r) => r[0].toLowerCase() === "theme") || [];
  const themes   = themeRow.slice(1);

  // Build date list from startDate
  const dates = [];
  for (let i = 0; i < numDays; i++) {
    const d = new Date(startDate + "T00:00:00");
    d.setDate(d.getDate() + i);
    dates.push(d.toISOString().slice(0, 10));
  }

  const entries  = [];
  const SKIP     = new Set(["place","theme","outside","inside",""]);
  const CLOTHING = ["top","jacket","bottom","shoes","bag"];

  let person = null;
  let data   = {};

  function flush() {
    if (!person) return;
    for (let d = 0; d < numDays; d++) {
      const top    = data.top?.[d]    || "";
      const jacket = data.jacket?.[d] || "";
      const bottom = data.bottom?.[d] || "";
      const shoes  = data.shoes?.[d]  || "";
      const bag    = data.bag?.[d]    || "";

      const outfitParts = [];
      if (top    && top    !== "-") outfitParts.push(`Top: ${top}`);
      if (jacket && jacket !== "-") outfitParts.push(`Jacket: ${jacket}`);
      if (bottom && bottom !== "-") outfitParts.push(`Bottom: ${bottom}`);

      entries.push({
        id:          genId(),
        date:        dates[d] || "",
        mood:        "casual",
        outfit:      outfitParts.join(" · ") || "—",
        accessories: bag   !== "-" ? bag   : "",
        shoes:       shoes !== "-" ? shoes : "",
        weather:     "",
        notes:       [`Day ${d}`, person, places[d], themes[d] ? `Theme: ${themes[d]}` : ""].filter(Boolean).join(" · "),
      });
    }
    person = null;
    data   = {};
  }

  for (const row of rows) {
    const label     = (row[0] || "").toLowerCase().trim();
    const firstWord = label.split(/\s/)[0];

    // Skip header / separator rows and "Day N" lines
    if (SKIP.has(label) || /^day\s*\d/.test(label)) continue;

    // Person header — match first word
    if (firstWord === "paul")    { flush(); person = "Paul";    data = {}; continue; }
    if (firstWord === "lorelee") { flush(); person = "Lorelee"; data = {}; continue; }

    // Clothing rows
    if (CLOTHING.includes(label) && person) {
      const vals = row.slice(1);
      // Pad to numDays so trailing empty cells never get dropped
      while (vals.length < numDays) vals.push("-");
      data[label] = vals.map((v) => v.trim() || "-");
    }
  }
  flush();

  return entries;
}

function OOTDSection({ ootd, isOwner, onSave }) {
  const [modal,     setModal]     = useState(false);
  const [editing,   setEditing]   = useState(null);
  const [delTarget, setDelTarget] = useState(null);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState("");
  const [pasteDate, setPasteDate] = useState("");
  const [pasteBusy, setPasteBusy] = useState(false);

  function openAdd()   { setEditing(null); setModal(true); }
  function openEdit(o) { setEditing(o); setModal(true); }

  async function handleOOTDPaste() {
    if (!pasteText.trim() || !pasteDate) return;
    setPasteBusy(true);
    try {
      const entries = parseOOTDTable(pasteText, pasteDate);
      if (entries.length) await onSave([...ootd, ...entries]);
      setPasteOpen(false);
      setPasteText("");
    } finally { setPasteBusy(false); }
  }

  async function handleSave(data) {
    if (editing) await onSave(ootd.map((o) => o.id === editing.id ? { ...editing, ...data } : o));
    else         await onSave([...ootd, { id: genId(), ...data }]);
  }

  const sorted = useMemo(() => [...ootd].sort((a, b) => (a.date || "").localeCompare(b.date || "")), [ootd]);

  return (
    <div>
      <SectionHeader icon={<IcoOOTD size={22} />} color="#db2777" title="OOTD Planner"
        badge={`${ootd.length} outfit${ootd.length !== 1 ? "s" : ""} planned`}
        action={isOwner && (
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn secondary" onClick={() => setPasteOpen(true)} style={{ fontSize: 12 }}>
              📋 Paste outfits
            </button>
            <button className="btn primary" onClick={openAdd}><IconPlus size={13} /> Add OOTD</button>
          </div>
        )} />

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

      {/* Paste outfits modal */}
      {pasteOpen && createPortal(
        <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) { setPasteOpen(false); setPasteText(""); } }}>
          <div className="modalbox" style={{ width: "min(640px, 100%)", maxHeight: "90vh", overflowY: "auto" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
              <h2 style={{ margin: 0 }}>👗 Paste OOTD Table</h2>
              <button onClick={() => { setPasteOpen(false); setPasteText(""); }}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}>
                <IconClose />
              </button>
            </div>
            <p style={{ fontSize: 13, color: "var(--muted)", margin: "0 0 14px", lineHeight: 1.5 }}>
              Copy your outfit table from a spreadsheet (tab-separated) and paste below.
              Columns = days, rows = clothing items. Person names (<strong>Paul</strong>, <strong>Lorelee</strong>) mark separate sections.
            </p>
            <div className="formgrid">
              <div className="field full">
                <label>Day 0 date (departure / check-in day)</label>
                <input type="date" value={pasteDate} onChange={(e) => setPasteDate(e.target.value)} />
              </div>
              <div className="field full">
                <label>Outfit table (paste from spreadsheet)</label>
                <textarea
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={14}
                  style={{ fontFamily: "monospace", fontSize: 11, resize: "vertical", width: "100%" }}
                  placeholder={"Place\tAirport\tCentral Taipei\t...\nTheme\tBlack, Gray\tWhite, Blue\t...\nPaul\nTop\tBlack Penshoppe Polo\tWhite Uniqlo Shirt\t...\nBottom\tDark Gray Penshoppe Pants\t..."}
                  autoFocus
                />
              </div>
            </div>
            {pasteText.trim() && pasteDate && (
              <div style={{ fontSize: 12, color: "var(--accent)", marginTop: 6, fontWeight: 600 }}>
                {parseOOTDTable(pasteText, pasteDate).length} outfit entries detected
              </div>
            )}
            <div className="modalactions">
              <button className="btn secondary" onClick={() => { setPasteOpen(false); setPasteText(""); }}>Cancel</button>
              <button className="btn primary"
                disabled={pasteBusy || !pasteText.trim() || !pasteDate}
                onClick={handleOOTDPaste}>
                {pasteBusy ? "Importing…" : `Import ${pasteDate && pasteText.trim() ? parseOOTDTable(pasteText, pasteDate).length : 0} outfits`}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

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

// ── CSV parser for the custom travel info format ──────────────────────────────
function parseTravelCSV(csvText) {
  // ── Proper quoted-CSV line parser (handles commas inside "…") ──
  function parseCSVLine(line) {
    const cells = [];
    let inQuote = false, cell = "";
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuote && line[i + 1] === '"') { cell += '"'; i++; }
        else { inQuote = !inQuote; }
      } else if (ch === "," && !inQuote) { cells.push(cell.trim()); cell = ""; }
      else { cell += ch; }
    }
    cells.push(cell.trim());
    return cells;
  }

  const lines  = csvText.split(/\r?\n/).map(parseCSVLine);
  const result = { flights: [], travellers: [], trains: [], hotels: [], tours: [], itinerary: [], ootd: [] };

  const MONTHS = { jan:1,feb:2,mar:3,apr:4,may:5,jun:6,jul:7,aug:8,sep:9,oct:10,nov:11,dec:12 };

  function toISO(str) {
    if (!str) return "";
    str = str.trim().replace(/\(.*?\)/g, "").trim();
    // "01 Nov 2026"
    const m1 = str.match(/(\d{1,2})\s+([A-Za-z]+)\s+(\d{4})/);
    if (m1) { const mo = MONTHS[m1[2].toLowerCase().slice(0,3)]; if (mo) return `${m1[3]}-${String(mo).padStart(2,"0")}-${m1[1].padStart(2,"0")}`; }
    // "November 1, 2026"
    const m2 = str.match(/([A-Za-z]+)\s+(\d{1,2}),?\s+(\d{4})/);
    if (m2) { const mo = MONTHS[m2[1].toLowerCase().slice(0,3)]; if (mo) return `${m2[3]}-${String(mo).padStart(2,"0")}-${m2[2].padStart(2,"0")}`; }
    // "12/10/1998" MM/DD/YYYY
    const m3 = str.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
    if (m3) return `${m3[3]}-${m3[1].padStart(2,"0")}-${m3[2].padStart(2,"0")}`;
    return "";
  }

  function to24(str) {
    if (!str) return "";
    str = str.trim();
    // "11:35 PM" / "3:15 AM"
    const m1 = str.match(/^(\d{1,2}):(\d{2})\s*(AM|PM)$/i);
    if (m1) {
      let h = parseInt(m1[1], 10);
      if (m1[3].toUpperCase() === "PM" && h !== 12) h += 12;
      if (m1[3].toUpperCase() === "AM" && h === 12) h = 0;
      return `${String(h).padStart(2,"0")}:${m1[2]}`;
    }
    // "9.46" TSHR dot notation
    const m2 = str.match(/^(\d{1,2})\.(\d{2})$/);
    if (m2) return `${m2[1].padStart(2,"0")}:${m2[2]}`;
    // "5:39" plain
    const m3 = str.match(/^(\d{1,2}):(\d{2})$/);
    if (m3) return `${m3[1].padStart(2,"0")}:${m3[2]}`;
    return str;
  }

  let section = "";
  let outFlight = {}, retFlight = {};
  const travMap   = {}; // keyed by name — deduplicates
  const leftTrain  = []; // Taipei → Taichung, one entry per passenger
  const rightTrain = []; // Taichung → Taipei, one entry per passenger
  let tshrIdx = -1;
  let hotelData = {}, tourData = {};

  const TRAV_SKIP = new Set(["name","details","detail","birthday","passport no.","mobile number",""]);

  for (let i = 0; i < lines.length; i++) {
    const row = lines[i];
    const c1  = (row[1]  || "").trim();
    const c2  = (row[2]  || "").trim();
    const c5  = (row[5]  || "").trim();
    const lbl = c1.toLowerCase();
    const rowStr = row.join(",").toLowerCase();

    // ── Section detection ──
    if (rowStr.includes("flight information")) { section = "flight"; continue; }
    if (rowStr.includes("tshr information"))   { section = "tshr";   tshrIdx = -1; continue; }
    if (rowStr.includes("hotel information"))  { section = "hotel";  continue; }
    if (rowStr.includes("tour information"))   { section = "tour";   continue; }

    // ── Traveller side-columns (cols 7–10) — always process, before any skips ──
    const tName = (row[7] || "").trim();
    if (tName && !TRAV_SKIP.has(tName.toLowerCase()) && !travMap[tName]) {
      travMap[tName] = {
        id: genId(), fullName: tName,
        dateOfBirth:    toISO((row[8]  || "").trim()),
        passportNumber: (row[9]  || "").trim(),
        mobileNumber:   (row[10] || "").trim(),
        nationality:    "Filipino",
      };
    }

    // ── Skip pure header / separator rows ──
    if (!c1 && !c2) continue;
    if (lbl === "detail" || lbl === "mnl - tpe" || lbl === "tpe - mnl") continue;
    if (lbl === "taipei - taichung" || (c1.toLowerCase().includes("taipei") && c1.toLowerCase().includes("taichung"))) continue;

    // ── FLIGHTS ──
    if (section === "flight") {
      if (lbl === "passenger name"       && !outFlight.passengerName) { outFlight.passengerName = c2; retFlight.passengerName = c5; }
      if (lbl === "airline"              && !outFlight.airline)        { outFlight.airline = c2;       retFlight.airline = c5; }
      if (lbl === "booking number (pnr)" && !outFlight.bookingRef)     { outFlight.bookingRef = c2;    retFlight.bookingRef = c5; }
      if (lbl === "flight number"        && !outFlight.flightNumber)   { outFlight.flightNumber = c2;  retFlight.flightNumber = c5; }
      if (lbl === "from"                 && !outFlight.departureCity)  { outFlight.departureCity = c2; retFlight.departureCity = c5; }
      if (lbl === "to"                   && !outFlight.arrivalCity)    { outFlight.arrivalCity = c2;   retFlight.arrivalCity = c5; }
      if (lbl === "departure date"       && !outFlight.departureDate)  { outFlight.departureDate = toISO(c2); retFlight.departureDate = toISO(c5); }
      if (lbl === "departure time"       && !outFlight.departureTime)  { outFlight.departureTime = to24(c2);  retFlight.departureTime = to24(c5); }
      if (lbl === "arrival date"         && !outFlight.arrivalDate)    { outFlight.arrivalDate = toISO(c2);   retFlight.arrivalDate = toISO(c5); }
      if (lbl === "arrival time"         && !outFlight.arrivalTime)    { outFlight.arrivalTime = to24(c2);    retFlight.arrivalTime = to24(c5); }
      if (lbl === "seat"                 && !outFlight.seat)           { outFlight.seat = c2;          retFlight.seat = c5; }
      if (lbl === "baggage"              && !outFlight.baggage)        { outFlight.baggage = c2;       retFlight.baggage = c5; }
    }

    // ── TSHR — 2 passengers × 2 directions = 4 entries ──
    // c2 = Taipei→Taichung column, c5 = Taichung→Taipei column
    if (section === "tshr") {
      if (lbl === "passenger name") {
        tshrIdx++;
        leftTrain[tshrIdx]  = { id: genId(), fromCity: "Taipei",   toCity: "Taichung", passengerName: c2 };
        rightTrain[tshrIdx] = { id: genId(), fromCity: "Taichung", toCity: "Taipei",   passengerName: c5 };
      } else if (tshrIdx >= 0 && leftTrain[tshrIdx]) {
        const lt = leftTrain[tshrIdx], rt = rightTrain[tshrIdx];
        if (lbl === "booking number") { lt.bookingNumber = c2; rt.bookingNumber = c5; }
        if (lbl === "train number")   { lt.trainNumber   = c2; rt.trainNumber   = c5; }
        if (lbl === "departure date") { lt.departureDate = toISO(c2); rt.departureDate = toISO(c5); }
        if (lbl === "departure time") { lt.departureTime = to24(c2);  rt.departureTime = to24(c5); }
        if (lbl === "seat")           { lt.seat = c2; rt.seat = c5; }
      }
    }

    // ── HOTEL ──
    if (section === "hotel") {
      if (lbl === "name")                     hotelData.name             = c2;
      if (lbl === "address")                  hotelData.address          = c2;
      if (lbl === "contact number")           hotelData.contactNumber    = c2;
      if (lbl === "arrival")                  hotelData.checkIn          = toISO(c2);
      if (lbl === "departure")                hotelData.checkOut         = toISO(c2);
      if (lbl === "room type")                hotelData.roomType         = c2;
      if (lbl === "booking reference number") hotelData.bookingRefNumber = c2;
      if (lbl === "reference number")         hotelData.referenceNumber  = c2;
    }

    // ── TOUR ──
    if (section === "tour") {
      if (lbl === "name")            tourData.operator      = c2;
      if (lbl === "meeting place")   tourData.meetingPlace  = c2;
      if (lbl === "meeting time")    tourData.meetingTime   = to24(c2);
      if (lbl === "departure time")  tourData.departureTime = to24(c2);
      if (lbl === "arrival time")    tourData.arrivalTime   = to24(c2);
      if (lbl === "places to visit") tourData.placesToVisit = c2;
    }
  }

  // ── Build results ──
  if (outFlight.departureDate) result.flights.push({ id: genId(), type: "outbound", departureAirport: "MNL", arrivalAirport: "TPE", departureCity: outFlight.departureCity || "Manila", arrivalCity: outFlight.arrivalCity || "Taipei",  ...outFlight });
  if (retFlight.departureDate) result.flights.push({ id: genId(), type: "return",   departureAirport: "TPE", arrivalAirport: "MNL", departureCity: retFlight.departureCity || "Taipei", arrivalCity: retFlight.arrivalCity  || "Manila", ...retFlight });

  result.travellers = Object.values(travMap);
  result.trains     = [...leftTrain, ...rightTrain].filter(Boolean);
  if (hotelData.name)    result.hotels.push({ id: genId(), ...hotelData });
  if (tourData.operator) result.tours.push({ id: genId(), ...tourData });

  // ── Auto-populate itinerary ──────────────────────────────────────────────
  // Hotel check-in
  if (hotelData.name && hotelData.checkIn) {
    result.itinerary.push({ id: genId(), date: hotelData.checkIn, time: "", category: "accommodation",
      activity: `Check in — ${hotelData.name}`, location: hotelData.address || "",
      notes: hotelData.roomType ? `Room: ${hotelData.roomType}` : "", done: false });
  }
  // Hotel check-out
  if (hotelData.name && hotelData.checkOut) {
    result.itinerary.push({ id: genId(), date: hotelData.checkOut, time: "", category: "accommodation",
      activity: `Check out — ${hotelData.name}`, location: hotelData.address || "",
      notes: "", done: false });
  }
  // Train journeys — one itinerary entry per unique date + route (not per passenger)
  const seenRoutes = new Set();
  [...leftTrain, ...rightTrain].filter(Boolean).forEach((t) => {
    const key = `${t.departureDate}-${t.fromCity}-${t.toCity}`;
    if (!seenRoutes.has(key)) {
      seenRoutes.add(key);
      result.itinerary.push({ id: genId(), date: t.departureDate || "", time: t.departureTime || "",
        category: "transport", activity: `Train: ${t.fromCity} → ${t.toCity}`,
        location: t.fromCity, notes: t.trainNumber ? `Train ${t.trainNumber}` : "", done: false });
    }
  });
  // Tour (date not in CSV — user can fill it in)
  if (tourData.operator) {
    result.itinerary.push({ id: genId(), date: "", time: tourData.meetingTime || "",
      category: "activity", activity: tourData.operator,
      location: tourData.meetingPlace || "",
      notes: tourData.placesToVisit ? `Places: ${tourData.placesToVisit}` : "", done: false });
  }

  // ── Auto-populate OOTD (one entry per trip day) ──────────────────────────
  if (hotelData.checkIn && hotelData.checkOut) {
    // Build a lookup: date → activity label
    const dayEvents = {};
    if (hotelData.checkIn)  dayEvents[hotelData.checkIn]  = (dayEvents[hotelData.checkIn]  || []).concat("Hotel check-in");
    if (hotelData.checkOut) dayEvents[hotelData.checkOut] = (dayEvents[hotelData.checkOut] || []).concat("Hotel check-out");
    [...leftTrain, ...rightTrain].filter(Boolean).forEach((t) => {
      if (t.departureDate) {
        dayEvents[t.departureDate] = (dayEvents[t.departureDate] || []).concat(`${t.fromCity} → ${t.toCity}`);
      }
    });

    const start = new Date(hotelData.checkIn  + "T00:00:00");
    const end   = new Date(hotelData.checkOut + "T00:00:00");
    let cur = new Date(start), dayNum = 0;

    while (cur <= end) {
      const dateStr = cur.toISOString().slice(0, 10);
      const events  = dayEvents[dateStr];
      const notes   = events ? events.join(" · ") : "";
      const isFirst = dateStr === hotelData.checkIn;
      const isLast  = dateStr === hotelData.checkOut;
      const label   = isFirst ? "Day 0 — Arrival"
                    : isLast  ? `Day ${dayNum} — Departure`
                    : `Day ${dayNum}`;

      result.ootd.push({
        id:          genId(),
        date:        dateStr,
        mood:        "casual",
        outfit:      "",
        accessories: "",
        shoes:       "",
        weather:     "",
        notes:       notes ? `${label} · ${notes}` : label,
      });

      cur.setDate(cur.getDate() + 1);
      dayNum++;
    }
  }

  return result;
}

export default function TravelPlanner({ tripId, tripName, isOwner, onBack }) {
  const { planner, plannerLoading, saveSection } = useTripPlanner(tripId);
  const [activeTab, setActiveTab] = useState("flights");
  const [importing,    setImporting]    = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [clearing,     setClearing]     = useState(false);

  const flights    = planner?.flights    || [];
  const itinerary  = planner?.itinerary  || [];
  const travellers = planner?.travellers || [];
  const ootd       = planner?.ootd       || [];
  const reminders  = planner?.reminders  || [];
  const trains     = planner?.trains     || [];
  const hotels     = planner?.hotels     || [];
  const tours      = planner?.tours      || [];

  const saveFlight     = useCallback((items) => saveSection("flights",    items), [saveSection]);
  const saveItinerary  = useCallback((items) => saveSection("itinerary",  items), [saveSection]);
  const saveTravellers = useCallback((items) => saveSection("travellers", items), [saveSection]);
  const saveOOTD       = useCallback((items) => saveSection("ootd",       items), [saveSection]);
  const savePacking    = useCallback((items) => saveSection("reminders",  items), [saveSection]);
  const saveTrains     = useCallback((items) => saveSection("trains",     items), [saveSection]);
  const saveHotels     = useCallback((items) => saveSection("hotels",     items), [saveSection]);
  const saveTours      = useCallback((items) => saveSection("tours",      items), [saveSection]);

  async function handleClearAll() {
    setClearing(true);
    try {
      await Promise.all([
        "flights","itinerary","travellers","ootd","reminders","trains","hotels","tours",
      ].map((s) => saveSection(s, [])));
    } finally {
      setClearing(false);
      setConfirmClear(false);
    }
  }

  async function handleImportCSV(e) {    const file = e.target.files?.[0];
    if (!file) return;
    setImporting(true);
    try {
      const text = await file.text();
      const parsed = parseTravelCSV(text);
      if (parsed.flights.length)    await saveSection("flights",    [...flights,    ...parsed.flights]);
      if (parsed.travellers.length) await saveSection("travellers", [...travellers, ...parsed.travellers]);
      if (parsed.trains.length)     await saveSection("trains",     [...trains,     ...parsed.trains]);
      if (parsed.hotels.length)     await saveSection("hotels",     [...hotels,     ...parsed.hotels]);
      if (parsed.tours.length)      await saveSection("tours",      [...tours,      ...parsed.tours]);
      if (parsed.itinerary.length)  await saveSection("itinerary",  [...itinerary,  ...parsed.itinerary]);
      if (parsed.ootd.length)       await saveSection("ootd",       [...ootd,       ...parsed.ootd]);
    } finally {
      setImporting(false);
      e.target.value = "";
    }
  }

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

      {/* CSV import + clear toolbar */}
      {isOwner && (
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 14, flexWrap: "wrap" }}>
          <button
            className="btn secondary"
            disabled={importing}
            onClick={() => document.getElementById("csv-import-input")?.click()}
            style={{ fontSize: 12 }}
          >
            {importing ? "Importing…" : "📂 Import from CSV"}
          </button>
          <button
            className="btn secondary"
            disabled={clearing}
            onClick={() => setConfirmClear(true)}
            style={{ fontSize: 12, color: "var(--danger)", borderColor: "var(--danger)" }}
          >
            🗑️ Clear all data
          </button>
          <span style={{ fontSize: 11, color: "var(--muted)" }}>
            Import supports flights, travellers, trains, hotels, tours &amp; itinerary
          </span>
        </div>
      )}

      {/* Hidden CSV import input */}
      {isOwner && (
        <input id="csv-import-input" type="file" accept=".csv" style={{ display: "none" }}
          onChange={handleImportCSV} />
      )}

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
          {activeTab === "trains"     && <TrainsSection     trains={trains}         isOwner={isOwner} onSave={saveTrains}     />}
          {activeTab === "hotels"     && <HotelsSection     hotels={hotels}         isOwner={isOwner} onSave={saveHotels}     />}
          {activeTab === "tours"      && <ToursSection      tours={tours}           isOwner={isOwner} onSave={saveTours}      />}
        </div>
      )}

      <ConfirmDialog
        open={confirmClear}
        danger
        title="Clear all planner data?"
        message="This will permanently remove all flights, itinerary, travellers, trains, hotels, tours, OOTD, and packing items for this trip. This cannot be undone."
        confirmLabel={clearing ? "Clearing…" : "Clear everything"}
        onConfirm={handleClearAll}
        onCancel={() => setConfirmClear(false)}
      />
    </div>
  );
}
