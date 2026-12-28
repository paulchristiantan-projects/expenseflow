import { useState, useEffect, useMemo } from "react";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import { money } from "../helpers";
import { IconPlus, IconEdit, IconTrash } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./Toast";
import { SEED_LATEST_RATE } from "../meralcoData";

// ── Responsive helper ─────────────────────────────────────────────────────────
function useIsMobile(bp = 640) {
  const [mobile, setMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < bp
  );
  useEffect(() => {
    const fn = () => setMobile(window.innerWidth < bp);
    window.addEventListener("resize", fn, { passive: true });
    return () => window.removeEventListener("resize", fn);
  }, [bp]);
  return mobile;
}

// ── Preset appliances with typical wattage ────────────────────────────────────
const PRESETS = [
  { label: "Air Conditioner (1 HP)",    watts: 746  },
  { label: "Air Conditioner (1.5 HP)",  watts: 1119 },
  { label: "Air Conditioner (2 HP)",    watts: 1492 },
  { label: "Electric Fan",              watts: 60   },
  { label: "Refrigerator (small)",      watts: 100  },
  { label: "Refrigerator (large)",      watts: 200  },
  { label: "Washing Machine",           watts: 500  },
  { label: "Electric Water Heater",     watts: 1500 },
  { label: "TV — LED 32\"",             watts: 40   },
  { label: "TV — LED 55\"",             watts: 100  },
  { label: "LED Light Bulb",            watts: 9    },
  { label: "Fluorescent Lamp",          watts: 40   },
  { label: "Laptop",                    watts: 65   },
  { label: "Desktop Computer",          watts: 300  },
  { label: "Microwave / Oven Toaster",  watts: 1000 },
  { label: "Induction Cooker",          watts: 1500 },
  { label: "Rice Cooker",               watts: 400  },
  { label: "Electric Iron",             watts: 1000 },
  { label: "Hair Dryer",                watts: 1200 },
  { label: "Router / Modem",            watts: 10   },
  { label: "Custom",                    watts: null },
];

const DEFAULT_RATE = SEED_LATEST_RATE;
const DEFAULT_DAYS = 30;

// Donut segment colors — accent palette
const SEGMENT_COLORS = ["#4a5adf", "#7c8cff", "#f59e0b", "#10b981", "#f97316", "#c7ccf8"];

// ── Math helpers ──────────────────────────────────────────────────────────────
function kwhMonth(watts, hoursDay, qty, days) {
  return (watts * hoursDay * qty * days) / 1000;
}
function hrsMonth(hoursDay, qty, days) {
  return hoursDay * qty * days;
}

// ── Efficiency badge ──────────────────────────────────────────────────────────
function EfficiencyBadge({ pct }) {
  if (pct >= 25) {
    return (
      <span style={{
        fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20,
        background: "var(--danger-bg)", color: "var(--danger)",
        border: "1px solid #f3c0c0", whiteSpace: "nowrap", letterSpacing: ".02em",
      }}>
        High
      </span>
    );
  }
  if (pct >= 10) {
    return (
      <span style={{
        fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20,
        background: "#fff7ed", color: "#c2410c",
        border: "1px solid #fed7aa", whiteSpace: "nowrap", letterSpacing: ".02em",
      }}>
        Moderate
      </span>
    );
  }
  return (
    <span style={{
      fontSize: 10, fontWeight: 700, padding: "2px 7px", borderRadius: 20,
      background: "var(--good-bg)", color: "var(--good)",
      border: "1px solid #bbf7d0", whiteSpace: "nowrap", letterSpacing: ".02em",
    }}>
      Eco
    </span>
  );
}

// ── SVG donut chart ───────────────────────────────────────────────────────────
function polarToCart(cx, cy, r, angle) {
  return { x: cx + r * Math.cos(angle), y: cy + r * Math.sin(angle) };
}

function donutPath(cx, cy, R, r, startAngle, endAngle) {
  const GAP = 0.028;
  const s = startAngle + GAP / 2;
  const e = endAngle   - GAP / 2;
  if (e - s < 0.01) return "";
  const o1 = polarToCart(cx, cy, R, s);
  const o2 = polarToCart(cx, cy, R, e);
  const i1 = polarToCart(cx, cy, r, e);
  const i2 = polarToCart(cx, cy, r, s);
  const large = e - s > Math.PI ? 1 : 0;
  return `M ${o1.x} ${o1.y} A ${R} ${R} 0 ${large} 1 ${o2.x} ${o2.y} L ${i1.x} ${i1.y} A ${r} ${r} 0 ${large} 0 ${i2.x} ${i2.y} Z`;
}

function CostDonut({ segments, totalCost }) {
  const [hovered, setHovered] = useState(null);
  if (!segments.length || totalCost === 0) return null;

  const CX = 80, CY = 80, R = 68, r = 46;
  let angle = -Math.PI / 2;

  const paths = segments.map((seg, i) => {
    const sweep = (seg.cost / totalCost) * 2 * Math.PI;
    const start = angle;
    angle += sweep;
    return { ...seg, path: donutPath(CX, CY, R, r, start, angle), pct: seg.cost / totalCost };
  });

  return (
    <div style={{ display: "flex", gap: 20, alignItems: "center", flexWrap: "wrap" }}>
      {/* Ring */}
      <div style={{ position: "relative", flexShrink: 0 }}>
        <svg viewBox="0 0 160 160" style={{ width: 130, height: 130, display: "block" }}>
          {paths.map((p, i) => (
            <path
              key={i} d={p.path} fill={p.color}
              opacity={hovered === null || hovered === i ? 1 : 0.35}
              style={{ cursor: "pointer", transition: "opacity .18s" }}
              onMouseEnter={() => setHovered(i)}
              onMouseLeave={() => setHovered(null)}
            >
              <title>{p.name}: {(p.pct * 100).toFixed(1)}%</title>
            </path>
          ))}
          {/* Center: show hovered or total */}
          {hovered !== null ? (
            <>
              <text x="80" y="74" textAnchor="middle" fontSize="10" fontWeight="700"
                fill="var(--muted)" fontFamily="inherit" dominantBaseline="middle">
                {(paths[hovered].pct * 100).toFixed(0)}%
              </text>
              <text x="80" y="88" textAnchor="middle" fontSize="8.5" fill="var(--muted)"
                fontFamily="inherit">
                {paths[hovered].name.length > 14
                  ? paths[hovered].name.slice(0, 13) + "…"
                  : paths[hovered].name}
              </text>
            </>
          ) : (
            <>
              <text x="80" y="75" textAnchor="middle" fontSize="13" fontWeight="800"
                fill="var(--text)" fontFamily="inherit">
                {money(totalCost).replace("₱", "₱")}
              </text>
              <text x="80" y="90" textAnchor="middle" fontSize="8.5" fill="var(--muted)"
                fontFamily="inherit">
                /month
              </text>
            </>
          )}
        </svg>
      </div>

      {/* Legend */}
      <div style={{ display: "flex", flexDirection: "column", gap: 7, minWidth: 0, flex: 1 }}>
        {paths.map((p, i) => (
          <div
            key={i}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            style={{
              display: "flex", alignItems: "center", gap: 8, fontSize: 12,
              opacity: hovered === null || hovered === i ? 1 : 0.4,
              cursor: "default", transition: "opacity .15s",
            }}
          >
            <div style={{
              width: 10, height: 10, borderRadius: 3,
              background: p.color, flexShrink: 0,
            }} />
            <span style={{ color: "var(--text)", fontWeight: 600, flex: 1, minWidth: 0,
              overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
              {p.name}
            </span>
            <span style={{ color: "var(--muted)", fontWeight: 700, fontSize: 11,
              minWidth: 32, textAlign: "right" }}>
              {(p.pct * 100).toFixed(0)}%
            </span>
            <span style={{ color: "var(--accent)", fontWeight: 700, fontSize: 11,
              minWidth: 60, textAlign: "right",
              fontVariantNumeric: "tabular-nums" }}>
              {money(p.cost)}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Smart insights ────────────────────────────────────────────────────────────
function SmartInsights({ sorted, rate, totalCost, memberCount }) {
  if (sorted.length === 0 || totalCost === 0) return null;

  const top     = sorted[0];
  const topKwh  = kwhMonth(top.watts, top.hoursPerDay, top.qty, top.daysPerMonth ?? DEFAULT_DAYS);
  const topCost = topKwh * rate;
  const topPct  = (topCost / totalCost) * 100;

  // Saving from reducing top appliance by 1 h/day
  const save1h  = (top.watts / 1000) * top.qty * (top.daysPerMonth ?? DEFAULT_DAYS) * rate;

  const hasAC   = sorted.some((a) => /air.?con|aircon|\bac\b/i.test(a.name));

  const insights = [
    {
      icon: "⚡",
      text: (
        <>
          <strong>{top.name}</strong> is your top consumer at{" "}
          <strong style={{ color: "var(--accent)" }}>{topPct.toFixed(0)}%</strong> of
          the monthly bill. Cutting use by 1 hour/day saves{" "}
          <strong style={{ color: "var(--good)" }}>{money(save1h)}/mo</strong>.
        </>
      ),
    },
  ];

  if (hasAC) {
    insights.push({
      icon: "🌡️",
      text: "Raising your AC setpoint by 1°C reduces its energy draw by ~6% — a simple change that compounds over the month.",
    });
  }



  return (
    <div className="card" style={{
      padding: "14px 18px", marginBottom: 14,
      borderLeft: "3px solid var(--accent)",
      background: "var(--accent-bg)",
      border: "1px solid var(--accent-soft)",
      borderLeftWidth: 3,
    }}>
      <div style={{
        fontWeight: 800, fontSize: 13, marginBottom: 10,
        display: "flex", alignItems: "center", gap: 7, color: "var(--accent)",
      }}>
        💡 Smart Insights
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {insights.map((ins, i) => (
          <div key={i} style={{ display: "flex", gap: 9, fontSize: 12.5, color: "var(--text)", lineHeight: 1.5 }}>
            <span style={{ flexShrink: 0, marginTop: 1 }}>{ins.icon}</span>
            <span>{ins.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ── Add / edit appliance modal ────────────────────────────────────────────────
function ApplianceForm({ initial, onSave, onCancel }) {
  const [preset, setPreset] = useState(initial?.preset ?? "Custom");
  const [name,   setName]   = useState(initial?.name    ?? "");
  const [watts,  setWatts]  = useState(initial?.watts   ?? "");
  const [hours,  setHours]  = useState(initial?.hoursPerDay ?? "");
  const [qty,    setQty]    = useState(initial?.qty     ?? 1);
  const [days,   setDays]   = useState(initial?.daysPerMonth ?? DEFAULT_DAYS);
  const [busy,   setBusy]   = useState(false);

  const presetObj    = PRESETS.find((p) => p.label === preset);
  const resolvedName = preset !== "Custom" && !initial ? preset : name;

  function handlePresetChange(val) {
    setPreset(val);
    const p = PRESETS.find((x) => x.label === val);
    if (p && p.watts !== null) setWatts(String(p.watts));
    if (val !== "Custom") setName(val);
    else setName("");
  }

  async function handleSubmit(e) {
    e.preventDefault();
    const w = parseFloat(watts);
    const h = parseFloat(hours);
    const q = parseInt(qty, 10);
    const d = parseInt(days, 10);
    if (!resolvedName.trim() || isNaN(w) || w <= 0 || isNaN(h) || h <= 0 || isNaN(q) || q < 1) return;
    setBusy(true);
    try {
      await onSave({
        preset,
        name:         resolvedName.trim(),
        watts:        w,
        hoursPerDay:  h,
        qty:          q,
        daysPerMonth: d || DEFAULT_DAYS,
      });
    } finally {
      setBusy(false);
    }
  }

  const isCustom = preset === "Custom" || (presetObj && presetObj.watts === null);

  return (
    <form
      onSubmit={handleSubmit}
      className="card"
      style={{
        display: "flex", flexDirection: "column", gap: 12,
        padding: 18, marginTop: 12,
        background: "var(--card-2)",
        border: "1.5px solid var(--accent-soft)",
        boxShadow: "0 4px 20px rgba(74,90,223,.10)",
      }}
    >
      <div style={{ fontWeight: 800, fontSize: 14, marginBottom: 2, color: "var(--text)" }}>
        {initial ? "✏️ Edit appliance" : "➕ Add appliance"}
      </div>

      {/* Preset selector */}
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
          Appliance
        </label>
        <select value={preset} onChange={(e) => handlePresetChange(e.target.value)} style={{ width: "100%" }}>
          {PRESETS.map((p) => (
            <option key={p.label} value={p.label}>{p.label}</option>
          ))}
        </select>
      </div>

      {/* Custom name */}
      {isCustom && (
        <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
          <label style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
            Name
          </label>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Gaming PC"
            style={{ width: "100%" }}
            required
          />
        </div>
      )}

      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
        {[
          { label: "Wattage (W)", value: watts, onChange: setWatts, placeholder: "e.g. 746", min: "0.1", max: undefined },
          { label: "Hours / day", value: hours, onChange: setHours, placeholder: "e.g. 8",   min: "0.1", max: "24" },
          { label: "Quantity",    value: qty,   onChange: setQty,   placeholder: "",          min: "1",   max: undefined, step: "1" },
          { label: "Days / month",value: days,  onChange: setDays,  placeholder: "",          min: "1",   max: "31",      step: "1" },
        ].map(({ label, value, onChange, placeholder, min, max, step }) => (
          <div key={label} style={{ display: "flex", flexDirection: "column", gap: 4 }}>
            <label style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
              {label}
            </label>
            <input
              type="number"
              value={value}
              onChange={(e) => onChange(e.target.value)}
              placeholder={placeholder}
              min={min} max={max} step={step ?? "any"}
              style={{ width: "100%" }}
              required={label === "Wattage (W)" || label === "Hours / day"}
            />
          </div>
        ))}
      </div>

      {/* Live preview */}
      {watts && hours && qty && (
        <div style={{
          display: "flex", alignItems: "center", justifyContent: "space-between",
          background: "var(--accent-bg)", borderRadius: 10, padding: "10px 14px",
          fontSize: 12, color: "var(--muted)",
        }}>
          <span>Preview</span>
          <span style={{ fontWeight: 800, color: "var(--accent)", fontSize: 13 }}>
            {money(kwhMonth(parseFloat(watts) || 0, parseFloat(hours) || 0, parseInt(qty) || 1, parseInt(days) || DEFAULT_DAYS) * DEFAULT_RATE)}
            <span style={{ fontWeight: 500, fontSize: 11, color: "var(--muted)", marginLeft: 4 }}>/mo est.</span>
          </span>
        </div>
      )}

      <div style={{ display: "flex", gap: 8, marginTop: 2 }}>
        <button className="btn primary" type="submit" disabled={busy}>
          {busy ? "Saving…" : initial ? "Save changes" : "Add appliance"}
        </button>
        <button className="btn secondary" type="button" onClick={onCancel}>Cancel</button>
      </div>
    </form>
  );
}

// ── Main component ────────────────────────────────────────────────────────────
export default function ApplianceCalculator({ houseId, memberCount, utilityBills = [] }) {
  const isMobile = useIsMobile();
  const [appliances, setAppliances] = useState([]);
  const [loading,    setLoading]    = useState(true);

  // Derive latest Meralco rate from actual utility bills, fall back to seed default
  const latestMeralcoRate = useMemo(() => {
    const meralco = utilityBills
      .filter((b) => b.type === "meralco" && b.rate != null)
      .sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
    return meralco.length > 0 ? meralco[0].rate : DEFAULT_RATE;
  }, [utilityBills]);

  const [rate,          setRate]          = useState(latestMeralcoRate);
  const [editingRate,   setEditingRate]   = useState(false);
  const [rateInput,     setRateInput]     = useState(String(latestMeralcoRate));
  const [adding,        setAdding]        = useState(false);
  const [editingId,     setEditingId]     = useState(null);
  const [confirmDel,    setConfirmDel]    = useState(null);
  const [sortBy,        setSortBy]        = useState("cost"); // "cost" | "name" | "watts"
  const [rateOverridden, setRateOverridden] = useState(false);
  const toast = useToast();

  // Keep rate in sync with latest Meralco bill unless user manually edited it
  useEffect(() => {
    if (!rateOverridden) {
      setRate(latestMeralcoRate);
      setRateInput(String(latestMeralcoRate));
    }
  }, [latestMeralcoRate, rateOverridden]);

  // ── Firestore listener ───────────────────────────────────────────────────
  useEffect(() => {
    if (!houseId) return;
    setLoading(true);
    const q = query(collection(db, "houseAppliances"), where("houseId", "==", houseId));
    const unsub = onSnapshot(q, (snap) => {
      setAppliances(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [houseId]);

  // ── CRUD ─────────────────────────────────────────────────────────────────
  async function handleAdd(data) {
    await addDoc(collection(db, "houseAppliances"), {
      houseId,
      ...data,
      createdAt: serverTimestamp(),
    });
    setAdding(false);
    toast.success(`"${data.name}" added.`);
  }

  async function handleUpdate(id, data) {
    await updateDoc(doc(db, "houseAppliances", id), data);
    setEditingId(null);
    toast.success("Appliance updated.");
  }

  async function handleDelete(id) {
    const name = appliances.find((a) => a.id === id)?.name ?? "Appliance";
    await deleteDoc(doc(db, "houseAppliances", id));
    setConfirmDel(null);
    toast.success(`"${name}" removed.`);
  }

  // ── Totals ───────────────────────────────────────────────────────────────
  const totals = useMemo(() => {
    const totalKwh  = appliances.reduce(
      (s, a) => s + kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS), 0
    );
    const totalCost  = totalKwh * rate;
    const perMember  = memberCount > 1 ? totalCost / memberCount : null;
    const annualCost = totalCost * 12;
    return { totalKwh, totalCost, perMember, annualCost };
  }, [appliances, rate, memberCount]);

  // ── Sorted list ──────────────────────────────────────────────────────────
  const sorted = useMemo(() => {
    return [...appliances].sort((a, b) => {
      if (sortBy === "name")  return a.name.localeCompare(b.name);
      if (sortBy === "watts") return b.watts - a.watts;
      // default: cost
      const ca = kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS) * rate;
      const cb = kwhMonth(b.watts, b.hoursPerDay, b.qty, b.daysPerMonth ?? DEFAULT_DAYS) * rate;
      return cb - ca;
    });
  }, [appliances, rate, sortBy]);

  const maxCost = useMemo(
    () => Math.max(...sorted.map((a) =>
      kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS) * rate
    ), 1),
    [sorted, rate]
  );

  // ── Donut segments (top 5 + others) ─────────────────────────────────────
  const donutSegments = useMemo(() => {
    if (totals.totalCost === 0 || appliances.length === 0) return [];
    const TOP_N  = 5;
    const byCost = [...appliances].sort((a, b) => {
      const ca = kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS) * rate;
      const cb = kwhMonth(b.watts, b.hoursPerDay, b.qty, b.daysPerMonth ?? DEFAULT_DAYS) * rate;
      return cb - ca;
    });
    const segments = byCost.slice(0, TOP_N).map((a, i) => ({
      name:  a.name,
      cost:  kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS) * rate,
      color: SEGMENT_COLORS[i],
    }));
    if (byCost.length > TOP_N) {
      const otherCost = byCost.slice(TOP_N).reduce(
        (s, a) => s + kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS) * rate, 0
      );
      segments.push({ name: "Others", cost: otherCost, color: SEGMENT_COLORS[5] });
    }
    return segments;
  }, [appliances, rate, totals.totalCost]);

  if (loading) return <div className="loading">Loading appliances…</div>;

  const rateIsFromBill = !rateOverridden && utilityBills.some((b) => b.type === "meralco" && b.rate != null);

  return (
    <div style={{ paddingTop: 8 }}>

      {/* ── Page header ── */}
      <div className="ws-page-header" style={{ marginBottom: 20 }}>
        <div>
          <div className="ws-page-eyebrow">Shared House</div>
          <h1 className="ws-page-title" style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{
              display: "inline-flex", alignItems: "center", justifyContent: "center",
              width: 36, height: 36, borderRadius: 10,
              background: "var(--accent-grad)",
              boxShadow: "0 4px 14px rgba(74,90,223,.35)",
              fontSize: 18, flexShrink: 0,
            }}>⚡</span>
            Appliance Calculator
          </h1>
          <p style={{ margin: "6px 0 0", fontSize: 13, color: "var(--muted)", maxWidth: 480 }}>
            Estimate your monthly electricity bill and see which appliances cost the most.
          </p>
        </div>
      </div>

      {/* ── KPI bar ── */}
      <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr 1fr" : "repeat(4, 1fr)", gap: 14, marginBottom: 18 }}>
        <div className="card kpi">
          <div className="label">Monthly usage</div>
          <div className="value">{totals.totalKwh.toFixed(1)} <span style={{ fontSize: 14, fontWeight: 600 }}>kWh</span></div>
          <small>{appliances.length} appliance{appliances.length !== 1 ? "s" : ""} tracked</small>
        </div>
        <div className="card kpi kpi-accent">
          <div className="label">Est. electric bill</div>
          <div className="value">{money(totals.totalCost)}</div>
          <small>@ ₱{rate.toFixed(2)}/kWh</small>
        </div>
        <div className="card kpi">
          <div className="label">{memberCount > 1 ? "Cost per member" : "Annual projection"}</div>
          <div className="value">
            {memberCount > 1 ? money(totals.perMember) : money(totals.annualCost)}
          </div>
          <small>{memberCount > 1 ? `${memberCount} members` : "12-month estimate"}</small>
        </div>
        <div className="card kpi">
          <div className="label">{memberCount > 1 ? "Annual (per member)" : "Rate / kWh"}</div>
          <div className="value" style={{ fontSize: memberCount > 1 ? 20 : undefined }}>
            {memberCount > 1
              ? money(totals.annualCost / memberCount)
              : `₱${rate.toFixed(2)}`}
          </div>
          <small>{memberCount > 1 ? "per person / year" : "electricity rate"}</small>
        </div>
      </div>

      {/* ── Breakdown + rate editor row ── */}
      {appliances.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: isMobile ? "1fr" : "1fr auto", gap: 14, marginBottom: 14, alignItems: "start" }}>

          {/* Cost donut card */}
          <div className="card" style={{ padding: "18px 20px" }}>
            <div style={{
              fontWeight: 800, fontSize: 14, marginBottom: 14,
              display: "flex", alignItems: "center", gap: 7,
            }}>
              <span style={{
                display: "inline-flex", width: 22, height: 22, borderRadius: 6,
                background: "var(--accent-bg)", color: "var(--accent)",
                alignItems: "center", justifyContent: "center", fontSize: 12,
              }}>🥧</span>
              Cost Breakdown
            </div>
            <CostDonut segments={donutSegments} totalCost={totals.totalCost} />
          </div>

          {/* Rate editor — right column */}
          <div className="card" style={{ padding: "16px 18px", minWidth: 200, display: "flex", flexDirection: "column", gap: 10 }}>
            <div style={{ fontWeight: 700, fontSize: 12, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".07em" }}>
              Electricity Rate
            </div>
            {editingRate ? (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  const v = parseFloat(rateInput);
                  if (!isNaN(v) && v > 0) { setRate(v); setRateOverridden(true); }
                  setEditingRate(false);
                }}
                style={{ display: "flex", flexDirection: "column", gap: 8 }}
              >
                <input
                  autoFocus
                  type="number"
                  value={rateInput}
                  onChange={(e) => setRateInput(e.target.value)}
                  min="0.01" step="0.01"
                  style={{ width: "100%" }}
                />
                <div style={{ display: "flex", gap: 6 }}>
                  <button className="btn primary" type="submit" style={{ flex: 1, padding: "7px 10px", fontSize: 12 }}>Set</button>
                  <button className="btn secondary" type="button" onClick={() => setEditingRate(false)} style={{ padding: "7px 10px", fontSize: 12 }}>✕</button>
                </div>
              </form>
            ) : (
              <>
                <div style={{ display: "flex", alignItems: "baseline", gap: 4 }}>
                  <span style={{ fontWeight: 900, fontSize: 22, color: "var(--accent)", letterSpacing: "-.02em" }}>
                    ₱{rate.toFixed(2)}
                  </span>
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>/kWh</span>
                </div>
                {rateIsFromBill && (
                  <div style={{
                    fontSize: 10, color: "var(--good)", fontWeight: 600,
                    display: "flex", alignItems: "center", gap: 4,
                    background: "var(--good-bg)", borderRadius: 6, padding: "3px 7px",
                  }}>
                    ✓ From latest bill
                  </div>
                )}
                <button
                  onClick={() => { setRateInput(String(rate)); setEditingRate(true); }}
                  className="btn secondary"
                  style={{ fontSize: 12, padding: "6px 12px", marginTop: 2 }}
                >
                  Edit rate
                </button>
              </>
            )}
          </div>
        </div>
      )}

      {/* ── Smart insights ── */}
      {appliances.length > 0 && (
        <SmartInsights
          sorted={sorted}
          rate={rate}
          totalCost={totals.totalCost}
          memberCount={memberCount}
        />
      )}

      {/* ── Appliance list ── */}
      {sorted.length > 0 && (
        <div className="card dash-section-card" style={{ marginBottom: 14 }}>

          {/* List header + sort controls */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12, flexWrap: "wrap", gap: 10 }}>
            <span style={{ fontWeight: 800, fontSize: 15 }}>
              Appliances
              <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600, marginLeft: 8 }}>
                ({sorted.length})
              </span>
            </span>
            {/* Sort dropdown */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>Sort:</span>
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                style={{ fontSize: 12, padding: "4px 10px", borderRadius: 20, fontWeight: 600, cursor: "pointer" }}
              >
                <option value="cost">Cost</option>
                <option value="watts">Wattage</option>
                <option value="name">Name</option>
              </select>
            </div>
          </div>

          {/* ── Mobile card layout ── */}
          {isMobile ? (
            <div>
              {sorted.map((a) => {
                const kwh  = kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS);
                const cost = kwh * rate;
                const pct  = totals.totalCost > 0 ? (cost / totals.totalCost) * 100 : 0;
                return (
                  <div key={a.id}>
                    <div style={{ padding: "12px 2px", borderBottom: "1px solid var(--line)" }}>
                      {/* Name + cost */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 10, marginBottom: 6 }}>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--text)", marginBottom: 4,
                            whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                            {a.name}
                          </div>
                          <EfficiencyBadge pct={pct} />
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontWeight: 800, fontSize: 15, color: "var(--accent)" }}>{money(cost)}</div>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>{kwh.toFixed(1)} kWh/mo</div>
                        </div>
                      </div>
                      {/* Specs + actions */}
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginTop: 6 }}>
                        <div style={{ fontSize: 11, color: "var(--muted)", lineHeight: 1.7 }}>
                          <span>{a.watts}W · {a.hoursPerDay}h/day · ×{a.qty}</span><br />
                          <span>{pct.toFixed(1)}% of bill · {money(cost * 12)}/yr</span>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexShrink: 0 }}>
                          <button onClick={() => setEditingId(a.id)} title="Edit"
                            style={{ background: "var(--accent-bg)", border: "1px solid var(--accent-soft)",
                              color: "var(--accent)", padding: "7px 9px", borderRadius: 8, cursor: "pointer", lineHeight: 1 }}>
                            <IconEdit size={13} />
                          </button>
                          <button onClick={() => setConfirmDel(a.id)} title="Delete"
                            style={{ background: "var(--danger-bg)", border: "1px solid #f3c0c0",
                              color: "var(--danger)", padding: "7px 9px", borderRadius: 8, cursor: "pointer", lineHeight: 1 }}>
                            <IconTrash size={13} />
                          </button>
                        </div>
                      </div>
                    </div>
                    {editingId === a.id && (
                      <ApplianceForm initial={a} onSave={(data) => handleUpdate(a.id, data)} onCancel={() => setEditingId(null)} />
                    )}
                  </div>
                );
              })}
              {/* Mobile totals */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center",
                padding: "12px 2px 4px", borderTop: "1.5px solid var(--accent-soft)", marginTop: 2, fontWeight: 800 }}>
                <span style={{ fontSize: 13, color: "var(--text)" }}>Total ({sorted.length})</span>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 15, color: "var(--accent)" }}>{money(totals.totalCost)}</div>
                  <div style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600 }}>{totals.totalKwh.toFixed(1)} kWh/mo</div>
                </div>
              </div>
            </div>

          ) : (

          /* ── Desktop table layout ── */
          <div style={{ overflowX: "auto" }}>
            {/* Column headings */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "minmax(120px,1.5fr) 54px 64px 48px minmax(80px,1fr) minmax(90px,1.2fr) minmax(60px,0.8fr) 52px",
              gap: 8, padding: "0 10px 8px",
              borderBottom: "1.5px solid var(--accent-soft)",
              fontSize: 10, fontWeight: 700, color: "var(--muted)",
              textTransform: "uppercase", letterSpacing: ".06em",
              minWidth: 680,
            }}>
              <span>Appliance</span>
              <span style={{ textAlign: "center" }}>W</span>
              <span style={{ textAlign: "center" }}>hrs/day</span>
              <span style={{ textAlign: "center" }}>qty</span>
              <span style={{ textAlign: "center" }}>kWh/mo</span>
              <span style={{ textAlign: "center" }}>est. cost</span>
              <span style={{ textAlign: "center" }}>share</span>
              <span style={{ textAlign: "center" }}>actions</span>
            </div>

            {sorted.map((a) => {
              const kwh    = kwhMonth(a.watts, a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS);
              const cost   = kwh * rate;
              const pct    = totals.totalCost > 0 ? (cost / totals.totalCost) * 100 : 0;
              const barPct = (cost / maxCost) * 100;

              return (
                <div key={a.id} style={{ position: "relative", overflow: "hidden", minWidth: 680 }}>
                  <div style={{
                    position: "absolute", left: 0, top: 0, bottom: 0,
                    width: `${barPct}%`, background: "var(--accent-bg)", borderRadius: 4,
                    transition: "width .4s cubic-bezier(.4,0,.2,1)", zIndex: 0,
                  }} />
                  <div style={{
                    position: "relative", zIndex: 1,
                    display: "grid",
                    gridTemplateColumns: "minmax(120px,1.5fr) 54px 64px 48px minmax(80px,1fr) minmax(90px,1.2fr) minmax(60px,0.8fr) 52px",
                    gap: 8, padding: "11px 10px",
                    borderBottom: "1px solid var(--line)",
                    alignItems: "center", fontSize: 13,
                  }}>
                    <div style={{ minWidth: 0 }}>
                      <div style={{ color: "var(--text)", fontWeight: 600, fontSize: 13,
                        whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" }}>
                        {a.name}
                      </div>
                      <div style={{ marginTop: 3 }}><EfficiencyBadge pct={pct} /></div>
                    </div>
                    <span style={{ textAlign: "center", color: "var(--muted)", fontSize: 12 }}>{a.watts}</span>
                    <span style={{ textAlign: "center", color: "var(--muted)", fontSize: 12 }}>{a.hoursPerDay}h</span>
                    <span style={{ textAlign: "center", color: "var(--muted)", fontSize: 12 }}>×{a.qty}</span>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--text)", fontWeight: 600, fontSize: 12 }}>{kwh.toFixed(1)} kWh</div>
                      <div style={{ color: "var(--muted)", fontSize: 10 }}>
                        {hrsMonth(a.hoursPerDay, a.qty, a.daysPerMonth ?? DEFAULT_DAYS).toFixed(0)}h/mo
                      </div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--accent)", fontWeight: 800, fontSize: 13 }}>{money(cost)}</div>
                      <div style={{ color: "var(--muted)", fontSize: 10 }}>{money(cost * 12)}/yr</div>
                    </div>
                    <div style={{ textAlign: "center" }}>
                      <div style={{ color: "var(--text)", fontWeight: 700, fontSize: 12 }}>{pct.toFixed(1)}%</div>
                      <div style={{ marginTop: 4, height: 4, borderRadius: 4, background: "var(--line)", overflow: "hidden" }}>
                        <div style={{ height: "100%", borderRadius: 4, width: `${pct}%`,
                          background: "var(--accent-grad)", transition: "width .4s cubic-bezier(.4,0,.2,1)" }} />
                      </div>
                    </div>
                    <div style={{ display: "flex", justifyContent: "center", gap: 2 }}>
                      <button onClick={() => setEditingId(a.id)} title="Edit"
                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: "4px 5px", lineHeight: 1, borderRadius: 6, transition: "color .12s, background .12s" }}
                        onMouseEnter={(e) => { e.currentTarget.style.color = "var(--accent)"; e.currentTarget.style.background = "var(--accent-bg)"; }}
                        onMouseLeave={(e) => { e.currentTarget.style.color = "var(--muted)"; e.currentTarget.style.background = "none"; }}>
                        <IconEdit size={13} />
                      </button>
                      <button onClick={() => setConfirmDel(a.id)} title="Delete"
                        style={{ background: "none", border: "none", cursor: "pointer", color: "var(--danger)", padding: "4px 5px", lineHeight: 1, borderRadius: 6, transition: "background .12s" }}
                        onMouseEnter={(e) => e.currentTarget.style.background = "var(--danger-bg)"}
                        onMouseLeave={(e) => e.currentTarget.style.background = "none"}>
                        <IconTrash size={13} />
                      </button>
                    </div>
                  </div>
                  {editingId === a.id && (
                    <ApplianceForm initial={a} onSave={(data) => handleUpdate(a.id, data)} onCancel={() => setEditingId(null)} />
                  )}
                </div>
              );
            })}

            {/* Totals row */}
            <div style={{
              display: "grid",
              gridTemplateColumns: "minmax(120px,1.5fr) 54px 64px 48px minmax(80px,1fr) minmax(90px,1.2fr) minmax(60px,0.8fr) 52px",
              gap: 8, padding: "12px 10px 6px",
              fontWeight: 800, fontSize: 13,
              borderTop: "1.5px solid var(--accent-soft)", marginTop: 2, minWidth: 680,
            }}>
              <span style={{ color: "var(--text)" }}>Total</span>
              <span /><span /><span />
              <div style={{ textAlign: "center" }}>
                <div style={{ color: "var(--text)" }}>{totals.totalKwh.toFixed(1)} kWh</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <div style={{ color: "var(--accent)", fontSize: 14 }}>{money(totals.totalCost)}</div>
                <div style={{ color: "var(--muted)", fontSize: 10, fontWeight: 600 }}>{money(totals.annualCost)}/yr</div>
              </div>
              <div style={{ textAlign: "center" }}>
                <span style={{ color: "var(--muted)", fontSize: 12 }}>100%</span>
              </div>
              <span />
            </div>
          </div>
          )}
        </div>
      )}

      {/* ── Empty state ── */}
      {appliances.length === 0 && !adding && (
        <div className="card" style={{
          textAlign: "center", padding: "52px 20px",
          color: "var(--muted)", fontSize: 14,
          background: "linear-gradient(135deg, var(--accent-bg) 0%, var(--card) 100%)",
        }}>
          <div style={{
            width: 64, height: 64, borderRadius: 18,
            background: "var(--accent-grad)",
            display: "flex", alignItems: "center", justifyContent: "center",
            margin: "0 auto 16px",
            fontSize: 28,
            boxShadow: "0 8px 24px rgba(74,90,223,.30)",
          }}>
            🔌
          </div>
          <div style={{ fontWeight: 800, fontSize: 16, marginBottom: 8, color: "var(--text)" }}>
            No appliances yet
          </div>
          <div style={{ fontSize: 13, maxWidth: 300, margin: "0 auto 20px", lineHeight: 1.5 }}>
            Add your appliances to see a detailed breakdown of your monthly electricity costs.
          </div>
          <button className="btn primary" onClick={() => setAdding(true)} style={{ margin: "0 auto" }}>
            <IconPlus size={14} /> Add your first appliance
          </button>
        </div>
      )}

      {/* ── Add form ── */}
      {adding && (
        <ApplianceForm
          onSave={handleAdd}
          onCancel={() => setAdding(false)}
        />
      )}

      {/* ── Add button ── */}
      {!adding && appliances.length > 0 && (
        <button className="btn primary" onClick={() => setAdding(true)} style={{ marginTop: 4 }}>
          <IconPlus size={14} /> Add appliance
        </button>
      )}

      {/* ── Rate editor (no appliances yet) ── */}
      {appliances.length === 0 && !adding && (
        <div className="card" style={{ display: "flex", alignItems: "center", gap: 12, padding: "12px 16px", marginTop: 14 }}>
          <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 600, flexShrink: 0 }}>
            Electricity rate (₱ / kWh)
          </span>
          {editingRate ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const v = parseFloat(rateInput);
                if (!isNaN(v) && v > 0) { setRate(v); setRateOverridden(true); }
                setEditingRate(false);
              }}
              style={{ display: "flex", gap: 8, flex: 1 }}
            >
              <input autoFocus type="number" value={rateInput} onChange={(e) => setRateInput(e.target.value)} min="0.01" step="0.01" style={{ width: 100 }} />
              <button className="btn primary" type="submit" style={{ padding: "4px 12px", fontSize: 13 }}>Set</button>
              <button className="btn secondary" type="button" onClick={() => setEditingRate(false)} style={{ padding: "4px 10px", fontSize: 13 }}>Cancel</button>
            </form>
          ) : (
            <>
              <span style={{ fontWeight: 800, fontSize: 15, color: "var(--accent)" }}>₱{rate.toFixed(2)}</span>
              <button
                onClick={() => { setRateInput(String(rate)); setEditingRate(true); }}
                className="btn secondary"
                style={{ fontSize: 12, padding: "4px 12px", marginLeft: "auto" }}
              >
                Edit rate
              </button>
            </>
          )}
        </div>
      )}

      {/* ── Delete confirm ── */}
      <ConfirmDialog
        open={!!confirmDel}
        danger
        title="Remove appliance?"
        message={`Remove "${appliances.find((a) => a.id === confirmDel)?.name}" from the calculator?`}
        confirmLabel="Remove"
        onConfirm={() => handleDelete(confirmDel)}
        onCancel={() => setConfirmDel(null)}
      />
    </div>
  );
}
