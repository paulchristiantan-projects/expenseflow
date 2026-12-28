import { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import {
  collection, addDoc, updateDoc, deleteDoc, getDocs, writeBatch,
  doc, onSnapshot, query, where, serverTimestamp,
} from "firebase/firestore";
import { money } from "../helpers";
import ConfirmDialog from "./ConfirmDialog";
import { IconPlus, IconEdit, IconTrash } from "./Icons";


// --- Constants ----------------------------------------------------------------

const TABS = [
  { key: "meralco",          label: "Meralco",          unit: "kWh", color: "#f59e0b", icon: null },
  { key: "water",            label: "Water",            unit: "m\u00b3",  color: "#0ea5e9", icon: null },
  { key: "internet",         label: "Internet",         unit: null,  color: "#a78bfa", icon: null },
  { key: "house-payment",    label: "House Payment",    unit: null,  color: "#f97316", icon: null },
  { key: "association-dues", label: "Association Dues", unit: null,  color: "#10b981", icon: null },
];

// --- Historical seed data -----------------------------------------------------

const MERALCO_SEED = [
  { date: "2023-10-23", consumption: 800,  rate: 13.03, amount: 10427.01 },
  { date: "2023-11-23", consumption: 622,  rate: 13.26, amount: 8247.01  },
  { date: "2023-12-23", consumption: 703,  rate: 12.44, amount: 8762.15  },
  { date: "2024-01-24", consumption: 709,  rate: 12.51, amount: 8871.66  },
  { date: "2024-02-23", consumption: 489,  rate: 13.13, amount: 6421.22  },
  { date: "2024-03-23", consumption: 608,  rate: 13.14, amount: 7991.99  },
  { date: "2024-04-23", consumption: 489,  rate: 12.16, amount: 9596.49  },
  { date: "2024-05-24", consumption: 831,  rate: 12.63, amount: 10494.45 },
  { date: "2024-06-30", consumption: 805,  rate: 10.66, amount: 8581.12  },
  { date: "2024-07-26", consumption: 637,  rate: 12.80, amount: 8155.82  },
  { date: "2024-08-13", consumption: 639,  rate: 12.84, amount: 8202.34  },
  { date: "2024-09-23", consumption: 691,  rate: 12.99, amount: 8978.90  },
  { date: "2024-10-25", consumption: 597,  rate: 12.63, amount: 7542.43  },
  { date: "2024-11-24", consumption: 538,  rate: 13.06, amount: 7027.76  },
  { date: "2024-12-24", consumption: 502,  rate: 13.17, amount: 6661.88  },
  { date: "2025-01-24", consumption: 452,  rate: 12.92, amount: 5841.00  },
  { date: "2025-02-23", consumption: 525,  rate: 13.23, amount: 6947.61  },
  { date: "2025-03-23", consumption: 518,  rate: 13.50, amount: 6992.22  },
  { date: "2025-04-24", consumption: 646,  rate: 14.21, amount: 9182.01  },
  { date: "2025-05-25", consumption: 670,  rate: 13.46, amount: 9020.70  },
  { date: "2025-06-25", consumption: 692,  rate: 13.36, amount: 9243.56  },
  { date: "2025-07-25", consumption: 626,  rate: 13.84, amount: 8666.83  },
  { date: "2025-08-23", consumption: 580,  rate: 14.48, amount: 8396.02  },
  { date: "2025-09-24", consumption: 543,  rate: 14.29, amount: 7761.18  },
  { date: "2025-10-25", consumption: 537,  rate: 14.53, amount: 7801.07  },
  { date: "2025-11-23", consumption: 650,  rate: 14.67, amount: 9539.65  },
  { date: "2025-12-24", consumption: 528,  rate: 14.32, amount: 7562.89  },
  { date: "2026-01-23", consumption: 517,  rate: 14.12, amount: 7302.54  },
  { date: "2026-02-22", consumption: 483,  rate: 14.39, amount: 6948.82  },
  { date: "2026-03-24", consumption: 568,  rate: 15.02, amount: 8533.29  },
  { date: "2026-04-25", consumption: 697,  rate: 15.56, amount: 10843.27 },
  { date: "2026-05-27", consumption: 766,  rate: 15.55, amount: 10327.18 },
  { date: "2026-06-24", consumption: 828,  rate: 15.70, amount: 12927.51 },
  { date: "2026-07-25", consumption: 661,  rate: 16.06, amount: 10587.05 },
  { date: "2026-08-23", consumption: 571,  rate: 15.99, amount: 9132.18  },
  { date: "2026-09-26", consumption: 453,  rate: 15.96, amount: 7231.56  },
  { date: "2026-10-27", consumption: 607,  rate: 16.27, amount: 9876.04  },
  { date: "2026-11-26", consumption: 655,  rate: 16.76, amount: 10978.81 },
  { date: "2026-12-26", consumption: 489,  rate: 16.82, amount: 8222.13  },
];

const WATER_SEED = [
  { date: "2024-01-20", consumption: 39,   amount: 1923.00  },
  { date: "2024-02-20", consumption: 26,   amount: 1139.70  },
  { date: "2024-03-20", consumption: 34,   amount: 1611.40  },
  { date: "2024-04-21", consumption: 55,   amount: 3016.90  },
  { date: "2024-05-21", consumption: 54,   amount: 2948.60  },
  { date: "2024-06-21", consumption: 50,   amount: 2673.50  },
  { date: "2024-07-21", consumption: 44,   amount: 2234.20  },
  { date: "2024-08-21", consumption: 39,   amount: 1922.40  },
  { date: "2024-09-21", consumption: 47,   amount: 2466.50  },
  { date: "2024-10-21", consumption: 41,   amount: 2054.30  },
  { date: "2024-11-21", consumption: 43,   amount: 2328.80  },
  { date: "2024-12-21", consumption: 40,   amount: 1985.30  },
  { date: "2025-01-21", consumption: 45,   amount: 2328.80  },
  { date: "2025-02-21", consumption: 59,   amount: 3292.50  },
  { date: "2025-03-22", consumption: null, amount: 4118.30  },
  { date: "2025-04-22", consumption: 42,   amount: 2123.00  },
  { date: "2025-05-22", consumption: 43,   amount: 2191.90  },
  { date: "2025-06-22", consumption: 41,   amount: 2054.20  },
  { date: "2025-07-22", consumption: 52,   amount: 2810.30  },
  { date: "2025-08-22", consumption: 43,   amount: 2191.90  },
  { date: "2025-09-22", consumption: 42,   amount: 2123.50  },
  { date: "2025-10-23", consumption: 47,   amount: 2466.60  },
  { date: "2025-11-21", consumption: 44,   amount: 3884.60  },
  { date: "2025-12-20", consumption: 45,   amount: 3395.90  },
  { date: "2026-01-01", consumption: 47,   amount: 3582.36  },
  { date: "2026-02-20", consumption: 46,   amount: 3488.74  },
  { date: "2026-03-22", consumption: 47,   amount: 3582.20  },
  { date: "2026-04-22", consumption: 52,   amount: 4047.06  },
  { date: "2026-05-22", consumption: 44,   amount: 3302.28  },
  { date: "2026-06-22", consumption: 46,   amount: 3488.66  },
  { date: "2026-07-22", consumption: 37,   amount: 2679.37  },
  { date: "2026-08-22", consumption: 37,   amount: 2679.07  },
  { date: "2026-09-22", consumption: 38,   amount: 2762.51  },
  { date: "2026-10-21", consumption: 37,   amount: 2679.22  },
  { date: "2026-11-21", consumption: 44,   amount: 3302.43  },
  { date: "2026-12-21", consumption: 39,   amount: 2849.60  },
];

const MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];

// --- Helpers ------------------------------------------------------------------

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function fmtDate(iso) {
  const [y, m, d] = iso.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short", day: "numeric", year: "numeric",
  });
}

function fmtMonthShort(iso) {
  const [y, m] = iso.split("-").map(Number);
  return `${MONTHS[m - 1]} ${String(y).slice(2)}`;
}


// --- Responsive helper --------------------------------------------------------

function useIsMobile() {
  const [mobile, setMobile] = useState(
    () => typeof window !== "undefined" && window.innerWidth < 640
  );
  useEffect(() => {
    const fn = () => setMobile(window.innerWidth < 640);
    window.addEventListener("resize", fn, { passive: true });
    return () => window.removeEventListener("resize", fn);
  }, []);
  return mobile;
}

// --- SVG bar + line chart -----------------------------------------------------

function BillChart({ bills, color, unit, tab }) {
  const [hovered, setHovered] = useState(null);

  if (bills.length < 2) return null;

  const data     = [...bills].sort((a, b) => a.date.localeCompare(b.date));
  const maxAmt   = Math.max(...data.map(e => e.amount));
  const avgAmt   = data.reduce((s, e) => s + e.amount, 0) / data.length;
  const withCons = data.filter(e => e.consumption != null);
  const maxCons  = withCons.length ? Math.max(...withCons.map(e => e.consumption)) : 0;

  const W = 560, H = 230;
  const P = { top: 24, right: 52, bottom: 44, left: 58 };
  const cW = W - P.left - P.right;
  const cH = H - P.top - P.bottom;

  const slotW = cW / data.length;
  const barW  = Math.max(slotW * 0.54, 6);
  const bx    = i => P.left + i * slotW + (slotW - barW) / 2;
  const amtY  = v => P.top + cH * (1 - v / maxAmt);
  const amtH  = v => cH * (v / maxAmt);
  const consY = v => maxCons > 0 ? P.top + cH * (1 - v / maxCons) : P.top + cH;

  const amtCeil  = Math.ceil(maxAmt / 2000) * 2000;
  const amtTicks = [0.25, 0.5, 0.75, 1].map(f => Math.round(amtCeil * f / 1000) * 1000).filter(t => t > 0);
  const avgY     = amtY(avgAmt);

  const consColor = tab === "meralco" ? "#818cf8" : "#34d399";
  const consPts   = data.map((e, i) =>
    e.consumption != null ? { x: bx(i) + barW / 2, y: consY(e.consumption), i } : null
  );

  const hovBill = hovered !== null ? data[hovered] : null;
  const tipPct  = hovered !== null ? ((bx(hovered) + barW / 2) / W) * 100 : 50;
  const tipW    = tab === "meralco" ? 162 : 140;

  // X-axis label density ? skip month labels when bars are too narrow
  const labelInterval = slotW >= 25 ? 1 : slotW >= 15 ? 2 : 3;
  const yearLabelSet  = (() => {
    const s = new Set();
    let lastX = -Infinity;
    data.forEach((e, i) => {
      const prevY = i > 0 ? data[i - 1].date.slice(0, 4) : null;
      const curY  = e.date.slice(0, 4);
      if (i === 0 || prevY !== curY) {
        const cx = bx(i) + barW / 2;
        if (cx - lastX >= 34) { s.add(i); lastX = cx; }
      }
    });
    return s;
  })();

  return (
    <div style={{ position: "relative" }}>
      <svg viewBox={`0 0 ${W} ${H}`} style={{ width: "100%", display: "block", overflow: "visible" }}
           aria-label="Bill trend chart" role="img">
        <defs>
          <linearGradient id="bm-bar" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={color} stopOpacity="1"   />
            <stop offset="100%" stopColor={color} stopOpacity="0.45"/>
          </linearGradient>
          <linearGradient id="bm-bar-hov" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%"   stopColor={color} stopOpacity="1"   />
            <stop offset="100%" stopColor={color} stopOpacity="0.72"/>
          </linearGradient>
        </defs>

        {/* Chart background tint */}
        <rect x={P.left} y={P.top} width={cW} height={cH}
          rx="6" fill="var(--accent-bg)" opacity="0.35" />

        {/* Grid lines + left Y labels (amount) */}
        {amtTicks.map(t => (
          <g key={t}>
            <line x1={P.left} y1={amtY(t)} x2={W - P.right} y2={amtY(t)}
              stroke="var(--line)" strokeWidth="1" strokeDasharray="4 3" />
            <text x={P.left - 6} y={amtY(t) + 3.5} textAnchor="end"
              fontSize="9" fill="var(--muted)" fontFamily="inherit">
              {t >= 1000 ? `${(t / 1000).toFixed(0)}k` : t}
            </text>
          </g>
        ))}

        {/* Right Y labels (consumption) */}
        {maxCons > 0 && [0.33, 0.66, 1].map(f => {
          const v = Math.round(maxCons * f / 10) * 10;
          return (
            <text key={`cr${f}`} x={W - P.right + 6} y={consY(v) + 3.5}
              textAnchor="start" fontSize="8.5" fill={consColor} fontFamily="inherit" opacity="0.75">
              {v}
            </text>
          );
        })}

        {/* Average dashed line */}
        <line x1={P.left} y1={avgY} x2={W - P.right} y2={avgY}
          stroke={color} strokeWidth="1.5" strokeDasharray="5 3" opacity="0.35" />
        <text x={W - P.right - 2} y={avgY - 4} textAnchor="end"
          fontSize="8" fill={color} fontFamily="inherit" opacity="0.6">avg</text>

        {/* Hover column highlight */}
        {hovered !== null && (
          <rect x={P.left + hovered * slotW} y={P.top} width={slotW} height={cH}
            rx="4" fill={color} opacity="0.07" />
        )}

        {/* Amount bars */}
        {data.map((e, i) => (
          <rect key={e.id || e.date}
            x={bx(i)} y={amtY(e.amount)} width={barW} height={amtH(e.amount)}
            rx="4" fill={hovered === i ? "url(#bm-bar-hov)" : "url(#bm-bar)"} />
        ))}

        {/* Consumption line + dots */}
        {maxCons > 0 && (
          <>
            {consPts.map((pt, idx) => {
              if (!pt || idx === 0) return null;
              const prev = consPts[idx - 1];
              if (!prev || pt.i - prev.i !== 1) return null;
              return (
                <line key={`cl${idx}`} x1={prev.x} y1={prev.y} x2={pt.x} y2={pt.y}
                  stroke={consColor} strokeWidth="2" opacity="0.7" strokeLinecap="round" />
              );
            })}
            {consPts.map((pt, idx) => pt && (
              <circle key={`cd${idx}`} cx={pt.x} cy={pt.y}
                r={hovered === pt.i ? 5 : 3.5}
                fill={consColor} stroke="var(--card)" strokeWidth="1.5" />
            ))}
          </>
        )}

        {/* X axis */}
        <line x1={P.left} y1={P.top + cH} x2={W - P.right} y2={P.top + cH}
          stroke="var(--line)" strokeWidth="1" />

        {/* X labels + year markers ? density adapts to bar count */}
        {data.map((e, i) => {
          const showMo = i % labelInterval === 0;
          const showYr = yearLabelSet.has(i);
          const cx     = bx(i) + barW / 2;
          if (!showMo && !showYr) return null;
          return (
            <g key={`xl${i}`}>
              {showMo && (
                <text x={cx} y={H - 26} textAnchor="middle" fontSize="8.5"
                  fill={hovered === i ? "var(--text)" : "var(--muted)"}
                  fontFamily="inherit" fontWeight={hovered === i ? "700" : "400"}>
                  {MONTHS[Number(e.date.slice(5, 7)) - 1]}
                </text>
              )}
              {showYr && (
                <text x={cx} y={H - 13} textAnchor="middle" fontSize="7.5"
                  fill={color} fontFamily="inherit" fontWeight="700" opacity="0.75">
                  {e.date.slice(0, 4)}
                </text>
              )}
            </g>
          );
        })}

        {/* Hover zones ? on top so they capture mouse events */}
        {data.map((e, i) => (
          <rect key={`hz${i}`}
            x={P.left + i * slotW} y={P.top} width={slotW} height={cH}
            fill="transparent" style={{ cursor: "crosshair" }}
            onMouseEnter={() => setHovered(i)}
            onMouseLeave={() => setHovered(null)}
            onTouchStart={ev => { ev.preventDefault(); setHovered(hovered === i ? null : i); }}
            onTouchEnd={ev => ev.preventDefault()}
          />
        ))}
      </svg>

      {/* Tooltip */}
      {hovBill && (
        <div style={{
          position:      "absolute",
          top:           "4px",
          left:          tipPct > 65 ? "auto" : `${tipPct}%`,
          right:         tipPct > 65 ? `${100 - tipPct}%` : "auto",
          transform:     tipPct > 65 ? "translateX(8%)" : tipPct < 20 ? "translateX(-4%)" : "translateX(-50%)",
          width:         tipW,
          background:    "var(--card)",
          border:        "1px solid var(--accent-soft)",
          borderRadius:  12,
          padding:       "12px 14px 10px",
          boxShadow:     "var(--shadow-md)",
          pointerEvents: "none",
          zIndex:        20,
        }}>
          <div style={{ fontWeight: 700, fontSize: 12, marginBottom: 8, color: "var(--text)", borderBottom: "1px solid var(--line)", paddingBottom: 7 }}>
            {MONTHS[Number(hovBill.date.slice(5, 7)) - 1]} {hovBill.date.slice(0, 4)}
            <span style={{ fontSize: 10, fontWeight: 400, color: "var(--muted)", marginLeft: 5 }}>
              day {Number(hovBill.date.slice(8, 10))}
            </span>
          </div>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: 5 }}>
            <span style={{ fontSize: 11, color: "var(--muted)" }}>Amount</span>
            <span style={{ fontWeight: 800, fontSize: 15, color: color, letterSpacing: "-.02em" }}>
              {money(hovBill.amount)}
            </span>
          </div>
          {unit && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline", marginBottom: tab === "meralco" && hovBill.rate ? 5 : 0 }}>
              <span style={{ fontSize: 11, color: "var(--muted)" }}>Usage ({unit})</span>
              <span style={{ fontWeight: 600, fontSize: 13, color: consColor }}>
                {hovBill.consumption != null ? hovBill.consumption.toLocaleString() : "?"}
              </span>
            </div>
          )}
          {tab === "meralco" && hovBill.rate != null && (
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "baseline" }}>
              <span style={{ fontSize: 11, color: "var(--muted)" }}>Rate</span>
              <span style={{ fontWeight: 500, fontSize: 12, color: "var(--text)" }}>
                &#8369;{hovBill.rate.toFixed(2)}/kWh
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

// --- Main component -----------------------------------------------------------

export default function BillMonitor({ houseId, ownerUid, isOwner }) {
  const isMobile = useIsMobile();
  const [tab,        setTab]        = useState("meralco");
  const [bills,      setBills]      = useState([]);
  const [modal,      setModal]      = useState(null);
  const [form,       setForm]       = useState({});
  const [editId,     setEditId]     = useState(null);
  const [busy,       setBusy]       = useState(false);
  const [confirmDel, setConfirmDel] = useState(null);
  const [viewAll,      setViewAll]      = useState(false);
  const [selectedYear, setSelectedYear] = useState("all");
  const [chartYear,    setChartYear]    = useState("all");

  const tabMeta = TABS.find(t => t.key === tab);

  // Firestore listener ? scoped to the shared house
  useEffect(() => {
    setBills([]);
    if (!houseId) return;
    const q = query(
      collection(db, "utilityBills"),
      where("houseId", "==", houseId),
      where("type",    "==", tab),
    );
    return onSnapshot(q, snap => {
      const rows = snap.docs
        .map(d => ({ id: d.id, ...d.data() }))
        .sort((a, b) => a.date.localeCompare(b.date));
      setBills(rows);
    });
  }, [houseId, tab]);

  // Migration: copy ALL personal (uid-scoped) bills into the house in one shot
  const [migrating,     setMigrating]     = useState(false);
  const [personalCount, setPersonalCount] = useState(null); // null=unchecked, 0=none, N=has bills

  useEffect(() => {
    if (!isOwner || !ownerUid) return;
    getDocs(query(collection(db, "utilityBills"), where("uid", "==", ownerUid)))
      .then(snap => setPersonalCount(snap.size))
      .catch(() => setPersonalCount(0));
  }, [isOwner, ownerUid]);

  async function handleMigrateAll() {
    if (!ownerUid || !houseId || migrating) return;
    setMigrating(true);
    try {
      const ALL_TYPES = ["meralco", "water", "internet", "house-payment", "association-dues"];
      const batch = writeBatch(db);
      let count = 0;
      for (const type of ALL_TYPES) {
        const snap = await getDocs(
          query(collection(db, "utilityBills"), where("uid", "==", ownerUid), where("type", "==", type))
        );
        snap.docs.forEach(d => {
          const { uid: _uid, ...rest } = d.data();
          const ref = doc(collection(db, "utilityBills"));
          batch.set(ref, { ...rest, houseId, createdBy: ownerUid, createdAt: serverTimestamp() });
          count++;
        });
      }
      if (count > 0) await batch.commit();
    } finally { setMigrating(false); }
  }

  function openNew() {
    setForm({ date: todayISO(), consumption: "", rate: "", amount: "" });
    setEditId(null);
    setModal("new");
  }

  // Seed historical data directly into the house
  async function handleSeed() {
    if (!houseId || !ownerUid || busy) return;
    const rows = tab === "meralco" ? MERALCO_SEED : WATER_SEED;
    if (!rows) return;
    setBusy(true);
    try {
      const batch = writeBatch(db);
      rows.forEach(row => {
        const ref = doc(collection(db, "utilityBills"));
        batch.set(ref, { houseId, createdBy: ownerUid, type: tab, ...row, createdAt: serverTimestamp() });
      });
      await batch.commit();
    } finally { setBusy(false); }
  }

  // Import from existing sharedHouseBills for Internet / House Payment / Association Dues
  const CAT_FOR_TAB = {
    "internet":          "Internet",
    "house-payment":     "House Payment",
    "association-dues":  "Association Dues",
  };
  async function handleImportFromHouseBills() {
    const cat = CAT_FOR_TAB[tab];
    if (!cat || !houseId || !ownerUid || busy) return;
    setBusy(true);
    try {
      const snap = await getDocs(
        query(collection(db, "sharedHouseBills"),
          where("houseId", "==", houseId),
          where("cat",     "==", cat))
      );
      if (!snap.empty) {
        const batch = writeBatch(db);
        snap.docs.forEach(d => {
          const data = d.data();
          const ref  = doc(collection(db, "utilityBills"));
          batch.set(ref, {
            houseId,
            createdBy:   ownerUid,
            type:        tab,
            date:        `${data.month}-01`,
            amount:      data.amount,
            consumption: data.usage ?? null,
            createdAt:   serverTimestamp(),
          });
        });
        await batch.commit();
      }
    } finally { setBusy(false); }
  }

  function openEdit(bill) {
    setForm({
      date:        bill.date,
      consumption: bill.consumption != null ? String(bill.consumption) : "",
      rate:        bill.rate        != null ? String(bill.rate)        : "",
      amount:      String(bill.amount),
    });
    setEditId(bill.id);
    setModal("edit");
  }

  async function handleSave() {
    if (!form.date || !form.amount) return;
    setBusy(true);
    try {
      const payload = {
        date:        form.date,
        consumption: form.consumption !== "" ? Number(form.consumption) : null,
        amount:      Number(form.amount),
        type:        tab,
      };
      if (tab === "meralco") {
        payload.rate = form.rate !== "" ? Number(form.rate) : null;
      }
      if (modal === "new") {
        await addDoc(collection(db, "utilityBills"), {
          houseId, createdBy: ownerUid, ...payload, createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, "utilityBills", editId), payload);
      }
      setModal(null);
    } finally { setBusy(false); }
  }

  async function handleDelete() {
    await deleteDoc(doc(db, "utilityBills", confirmDel.id));
    setConfirmDel(null);
  }

  const stats = useMemo(() => {
    if (!bills.length) return null;
    const latest  = bills[bills.length - 1];
    const avg     = bills.reduce((s, b) => s + b.amount, 0) / bills.length;
    const highest = bills.reduce((h, b) => b.amount > h.amount ? b : h, bills[0]);
    const lowest  = bills.reduce((l, b) => b.amount < l.amount ? b : l, bills[0]);
    return { latest, avg, highest, lowest };
  }, [bills]);

  const yearGroups = useMemo(() => {
    const map = {};
    bills.forEach(b => {
      const y = b.date.slice(0, 4);
      if (!map[y]) map[y] = { year: y, count: 0, totalAmount: 0, totalConsumption: 0 };
      map[y].count++;
      map[y].totalAmount += b.amount;
      if (b.consumption != null) map[y].totalConsumption += b.consumption;
    });
    return Object.values(map).sort((a, b) => a.year.localeCompare(b.year));
  }, [bills]);

  const maxYearAvg = useMemo(
    () => Math.max(...yearGroups.map(g => g.totalAmount / g.count), 1),
    [yearGroups],
  );

  const availableYears = useMemo(
    () => [...new Set(bills.map(b => b.date.slice(0, 4)))].sort().reverse(),
    [bills],
  );

  const chartBills = useMemo(
    () => chartYear === "all" ? bills : bills.filter(b => b.date.startsWith(chartYear)),
    [bills, chartYear],
  );

  const filteredBills = useMemo(() => {
    const src = selectedYear === "all"
      ? [...bills]
      : bills.filter(b => b.date.startsWith(selectedYear));
    return src.reverse();
  }, [bills, selectedYear]);

  const displayedBills = viewAll ? filteredBills : filteredBills.slice(0, 15);

  const maxConsumption = useMemo(
    () => Math.max(...filteredBills.map(b => b.consumption || 0), 1),
    [filteredBills],
  );

  const yearTotals = useMemo(() => {
    if (!filteredBills.length) return null;
    const totalAmt  = filteredBills.reduce((s, b) => s + b.amount, 0);
    const withCons  = filteredBills.filter(b => b.consumption != null);
    const totalCons = withCons.reduce((s, b) => s + b.consumption, 0);
    return { totalAmt, totalCons: withCons.length ? totalCons : null, count: filteredBills.length };
  }, [filteredBills]);

  return (
    <div>

      {/* Page header */}
      <div className="ws-page-header">
        <div>
          <div className="ws-page-eyebrow">Shared House</div>
          <h1 className="ws-page-title">
            Bill Monitor
            {!isOwner && (
              <span style={{ fontSize: 12, fontWeight: 500, color: "var(--muted)", marginLeft: 10, verticalAlign: "middle" }}>
                read-only
              </span>
            )}
          </h1>
        </div>
        <div style={{ display: "flex", gap: 8 }}>
          {isOwner && (
            <button className="btn primary" onClick={openNew}>
              <IconPlus size={14} /> Add entry
            </button>
          )}
        </div>
      </div>

      {/* Global migration banner ? owner only, shown once if personal bills exist */}
      {isOwner && personalCount > 0 && (
        <div className="card" style={{
          padding: "14px 18px", marginBottom: 20,
          display: "flex", alignItems: "center", justifyContent: "space-between",
          gap: 12, flexWrap: "wrap",
          borderLeft: "3px solid var(--accent)",
        }}>
          <div>
            <div style={{ fontWeight: 600, fontSize: 13 }}>Import your personal bills into this house</div>
            <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
              {personalCount} personal bill{personalCount !== 1 ? "s" : ""} found across all categories.
              Copy them here so all members can see them.
            </div>
          </div>
          <button className="btn primary" onClick={handleMigrateAll} disabled={migrating} style={{ whiteSpace: "nowrap" }}>
            {migrating ? "Importing?" : `Import ${personalCount} bill${personalCount !== 1 ? "s" : ""}`}
          </button>
        </div>
      )}

      {/* Utility tabs */}
      <div className="ws-filter-pills" style={{ marginBottom: 24 }}>
        {TABS.map(t => (
          <button key={t.key}
            className={`ws-pill${tab === t.key ? " ws-pill--active" : ""}`}
            onClick={() => { setTab(t.key); setViewAll(false); setSelectedYear("all"); setChartYear("all"); }}
            style={tab === t.key
              ? { background: t.color + "1a", color: t.color, borderColor: t.color + "55" }
              : {}}>
            <span style={{ display: "inline-block", width: 8, height: 8, borderRadius: "50%", background: tab === t.key ? t.color : "var(--muted)", marginRight: 4, verticalAlign: "middle", opacity: tab === t.key ? 1 : 0.5 }} />
            {t.label}
            {tab === t.key && bills.length > 0 && (
              <span className="ws-pill-count">{bills.length}</span>
            )}
          </button>
        ))}
      </div>

      {/* Empty state */}
      {bills.length === 0 && (
        <div className="card" style={{ padding: "44px 24px", textAlign: "center", marginBottom: 24 }}>
          <div style={{ width: 48, height: 48, borderRadius: "50%", background: tabMeta.color + "22", border: `2px solid ${tabMeta.color}44`, margin: "0 auto 12px", display: "flex", alignItems: "center", justifyContent: "center" }}>
            <div style={{ width: 20, height: 20, borderRadius: "50%", background: tabMeta.color }} />
          </div>
          <div style={{ fontWeight: 600, fontSize: 15, marginBottom: 6 }}>
            No {tabMeta.label} bills yet
          </div>
          <div style={{ color: "var(--muted)", fontSize: 13, marginBottom: 22 }}>
            Add your first entry to start tracking.
          </div>
          {isOwner && (
            <div style={{ display: "flex", gap: 10, justifyContent: "center", flexWrap: "wrap" }}>
              <button className="btn primary" onClick={openNew}>
                <IconPlus size={14} /> Add entry
              </button>
              {(tab === "meralco" || tab === "water") && (
                <button className="btn secondary" onClick={handleSeed} disabled={busy}>
                  {busy ? "Loading..." : `Load ${tab === "meralco" ? MERALCO_SEED.length : WATER_SEED.length} historical entries`}
                </button>
              )}
              {(tab === "internet" || tab === "house-payment" || tab === "association-dues") && (
                <button className="btn secondary" onClick={handleImportFromHouseBills} disabled={busy}>
                  {busy ? "Importing..." : "Import from House Bills"}
                </button>
              )}
            </div>
          )}
        </div>
      )}

      {/* Stats row */}
      {stats && (
        <div className="tl-stats-row" style={{ marginBottom: 22 }}>
          <div className="tl-stat-card">
            <div className="tl-stat-label">Latest bill</div>
            <div className="tl-stat-value" style={{ color: tabMeta.color }}>{money(stats.latest.amount)}</div>
            <div className="tl-stat-sub">{fmtDate(stats.latest.date)}</div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-label">Monthly average</div>
            <div className="tl-stat-value">{money(stats.avg)}</div>
            <div className="tl-stat-sub">Over {bills.length} bills</div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-label">Highest bill</div>
            <div className="tl-stat-value" style={{ color: "var(--danger)" }}>{money(stats.highest.amount)}</div>
            <div className="tl-stat-sub">{fmtDate(stats.highest.date)}</div>
          </div>
          <div className="tl-stat-card">
            <div className="tl-stat-label">Lowest bill</div>
            <div className="tl-stat-value" style={{ color: "var(--good)" }}>{money(stats.lowest.amount)}</div>
            <div className="tl-stat-sub">{fmtDate(stats.lowest.date)}</div>
          </div>
        </div>
      )}

      {/* Trend chart */}
      {bills.length >= 2 && (
        <div className="card" style={{ padding: "18px 20px 14px", marginBottom: 20 }}>

          {/* Chart header */}
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, flexWrap: "wrap", gap: 10 }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>Bill trend</div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                {chartBills.length} entr{chartBills.length !== 1 ? "ies" : "y"}
                {chartYear !== "all" ? ` ? ${chartYear}` : " ? all time"}
              </div>
            </div>
            <div style={{ display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap" }}>
              {/* Legend */}
              <div style={{ display: "flex", gap: 12, alignItems: "center" }}>
                <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                  <div style={{ width: 12, height: 12, borderRadius: 3, background: tabMeta.color, opacity: 0.85 }} />
                  <span style={{ fontSize: 11, color: "var(--muted)" }}>Amount (?)</span>
                </div>
                {tabMeta.unit && (
                  <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
                    <div style={{ width: 12, height: 3, borderRadius: 2, background: tab === "meralco" ? "#818cf8" : "#34d399" }} />
                    <div style={{ width: 7, height: 7, borderRadius: "50%", background: tab === "meralco" ? "#818cf8" : "#34d399" }} />
                    <span style={{ fontSize: 11, color: "var(--muted)" }}>{tabMeta.unit}</span>
                  </div>
                )}
              </div>
              {/* Year dropdown */}
              <div style={{ position: "relative" }}>
                <select
                  value={chartYear}
                  onChange={e => setChartYear(e.target.value)}
                  style={{
                    appearance: "none", WebkitAppearance: "none",
                    background: "var(--accent-bg)", border: "1.5px solid var(--accent-soft)",
                    borderRadius: 10, padding: "7px 30px 7px 12px",
                    fontSize: 13, fontWeight: 600, color: "var(--accent)",
                    cursor: "pointer", outline: "none",
                  }}
                >
                  <option value="all">All years</option>
                  {availableYears.map(y => <option key={y} value={y}>{y}</option>)}
                </select>
                <svg style={{ position: "absolute", right: 9, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
                  width="11" height="11" viewBox="0 0 12 12" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
                  <path d="M2 4l4 4 4-4"/>
                </svg>
              </div>
            </div>
          </div>

          <div style={{ overflowX: "auto", overflowY: "visible", WebkitOverflowScrolling: "touch", margin: "0 -4px" }}>
            <div style={{ minWidth: 480, padding: "0 4px" }}>
              <BillChart bills={chartBills} color={tabMeta.color} unit={tabMeta.unit} tab={tab} />
            </div>
          </div>
        </div>
      )}

      {/* Year-by-year summary */}
      {yearGroups.length >= 2 && (
        <div className="card" style={{ padding: "18px 20px", marginBottom: 20 }}>
          <div style={{ fontWeight: 600, fontSize: 14, marginBottom: 14 }}>Year-by-year</div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(130px, 1fr))", gap: 10 }}>
            {yearGroups.map(yg => {
              const avg = yg.totalAmount / yg.count;
              const pct = (avg / maxYearAvg) * 100;
              return (
                <div key={yg.year} style={{ background: "var(--accent-bg)", borderRadius: 12, padding: "12px 14px" }}>
                  <div style={{ fontSize: 11, color: "var(--muted)", marginBottom: 2 }}>{yg.year}</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: tabMeta.color }}>{money(avg)}</div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginBottom: 7 }}>avg / bill</div>
                  <div style={{ height: 4, background: "var(--line)", borderRadius: 4 }}>
                    <div style={{ height: "100%", width: `${pct}%`, background: tabMeta.color, borderRadius: 4 }} />
                  </div>
                  <div style={{ fontSize: 10, color: "var(--muted)", marginTop: 5 }}>
                    {yg.count} bill{yg.count !== 1 ? "s" : ""}
                    {yg.totalConsumption > 0 && ` - ${yg.totalConsumption.toLocaleString()} ${tabMeta.unit}`}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* History table */}
      {bills.length > 0 && (
        <div className="card" style={{ overflow: "hidden", marginBottom: 24 }}>

          {/* Table header bar */}
          <div style={{
            display: "flex", justifyContent: "space-between", alignItems: "center",
            padding: "16px 20px", borderBottom: "1px solid var(--line)",
            gap: 12, flexWrap: "wrap",
          }}>
            <div>
              <div style={{ fontWeight: 700, fontSize: 15 }}>History</div>
              <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 1 }}>
                {filteredBills.length} entr{filteredBills.length !== 1 ? "ies" : "y"}
                {selectedYear !== "all" ? ` in ${selectedYear}` : " ? all time"}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {/* Year dropdown */}
              <div style={{ position: "relative" }}>
                <select
                  value={selectedYear}
                  onChange={e => { setSelectedYear(e.target.value); setViewAll(false); }}
                  style={{
                    appearance: "none", WebkitAppearance: "none",
                    background: "var(--accent-bg)",
                    border: "1.5px solid var(--accent-soft)",
                    borderRadius: 10, padding: "7px 32px 7px 12px",
                    fontSize: 13, fontWeight: 600, color: "var(--accent)",
                    cursor: "pointer", outline: "none",
                  }}
                >
                  <option value="all">All years</option>
                  {availableYears.map(y => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <svg style={{ position: "absolute", right: 10, top: "50%", transform: "translateY(-50%)", pointerEvents: "none" }}
                  width="12" height="12" viewBox="0 0 12 12" fill="none" stroke="var(--accent)" strokeWidth="2" strokeLinecap="round">
                  <path d="M2 4l4 4 4-4"/>
                </svg>
              </div>
              {filteredBills.length > 15 && (
                <button className="btn secondary" style={{ fontSize: 12, padding: "7px 12px" }}
                  onClick={() => setViewAll(v => !v)}>
                  {viewAll ? "Show less" : `Show all ${filteredBills.length}`}
                </button>
              )}
            </div>
          </div>

          {/* Rows ? card layout on mobile, full table on desktop */}
          {isMobile ? (
            <div>
              {displayedBills.map((bill, idx) => {
                const prev      = displayedBills[idx + 1];
                const change    = prev ? ((bill.amount - prev.amount) / prev.amount) * 100 : null;
                const isEven    = idx % 2 === 0;
                const isLast    = idx === displayedBills.length - 1;
                const isHighest = bill.id === stats?.highest?.id;
                const isLowest  = bill.id === stats?.lowest?.id;
                const [y, m, d] = bill.date.split("-");
                const monthName = MONTHS[Number(m) - 1];
                return (
                  <div key={bill.id} style={{
                    padding: "13px 16px",
                    borderBottom: isLast ? "none" : "1px solid var(--line)",
                    background: isEven ? "transparent" : "var(--card-2)",
                  }}>
                    {/* Top: date tile + amount */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 8 }}>
                      <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                        <div style={{
                          width: 38, height: 38, borderRadius: 9, flexShrink: 0,
                          background: tabMeta.color + "18",
                          display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
                        }}>
                          <span style={{ fontSize: 14, fontWeight: 800, color: tabMeta.color, lineHeight: 1 }}>{d}</span>
                          <span style={{ fontSize: 8, fontWeight: 700, color: tabMeta.color, opacity: 0.75, textTransform: "uppercase" }}>{monthName}</span>
                        </div>
                        <div>
                          <div style={{ fontWeight: 600, fontSize: 14 }}>{monthName} {y}</div>
                          <div style={{ fontSize: 11, color: "var(--muted)" }}>
                            {isHighest && <span style={{ color: "var(--danger)", fontWeight: 700 }}>highest</span>}
                            {isLowest  && <span style={{ color: "var(--good)",   fontWeight: 700 }}>lowest</span>}
                            {!isHighest && !isLowest && `billed ${Number(d)}`}
                          </div>
                        </div>
                      </div>
                      <div style={{ textAlign: "right" }}>
                        <div style={{ fontWeight: 800, fontSize: 17, color: isHighest ? "var(--danger)" : isLowest ? "var(--good)" : "var(--text)", letterSpacing: "-.02em" }}>
                          {money(bill.amount)}
                        </div>
                        {change !== null && (
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: 2,
                            padding: "2px 7px", borderRadius: 20, fontSize: 10, fontWeight: 700,
                            background: change > 0.5 ? "var(--danger-bg)" : change < -0.5 ? "var(--good-bg)" : "var(--accent-bg)",
                            color:      change > 0.5 ? "var(--danger)"    : change < -0.5 ? "var(--good)"    : "var(--muted)",
                          }}>
                            {change > 0.5 ? "?" : change < -0.5 ? "?" : "?"} {Math.abs(change).toFixed(1)}%
                          </span>
                        )}
                      </div>
                    </div>
                    {/* Bottom: consumption + actions */}
                    <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                      <span style={{ fontSize: 12, color: "var(--muted)" }}>
                        {tabMeta.unit
                          ? (bill.consumption != null
                              ? `${bill.consumption.toLocaleString()} ${tabMeta.unit}`
                              : "unknown")
                          : null}
                        {tab === "meralco" && bill.rate != null && ` ? ?${bill.rate.toFixed(2)}/kWh`}
                      </span>
                      <div style={{ display: "flex", gap: 4 }}>
                        {isOwner && <button className="sub-action-btn" onClick={() => openEdit(bill)} title="Edit"><IconEdit size={13} /></button>}
                        {isOwner && <button className="sub-action-btn sub-action-btn--del" onClick={() => setConfirmDel(bill)} title="Delete"><IconTrash size={13} /></button>}
                      </div>
                    </div>
                  </div>
                );
              })}
              {/* Mobile footer totals */}
              {yearTotals && (
                <div style={{ padding: "13px 16px", borderTop: "2px solid var(--accent-soft)", background: "var(--accent-bg)", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                  <div>
                    <div style={{ fontWeight: 700, fontSize: 11, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      {selectedYear === "all" ? "All time" : selectedYear} total
                    </div>
                    <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                      {yearTotals.count} bills ? avg {money(yearTotals.totalAmt / yearTotals.count)}
                    </div>
                  </div>
                  <div style={{ fontWeight: 800, fontSize: 18, color: tabMeta.color, letterSpacing: "-.02em" }}>
                    {money(yearTotals.totalAmt)}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ background: "var(--accent-bg)" }}>
                  <th style={{ padding: "11px 20px", textAlign: "left", fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase", borderBottom: "2px solid var(--accent-soft)", whiteSpace: "nowrap" }}>
                    Billing Date
                  </th>
                  {tabMeta.unit && (
                    <th style={{ padding: "11px 16px", textAlign: "right", fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase", borderBottom: "2px solid var(--accent-soft)", whiteSpace: "nowrap" }}>
                      {tab === "meralco" ? "Consumption (kWh)" : `Usage (${tabMeta.unit})`}
                    </th>
                  )}
                  {tab === "meralco" && (
                    <th style={{ padding: "11px 16px", textAlign: "right", fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase", borderBottom: "2px solid var(--accent-soft)", whiteSpace: "nowrap" }}>
                      Rate / kWh
                    </th>
                  )}
                  <th style={{ padding: "11px 20px", textAlign: "right", fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase", borderBottom: "2px solid var(--accent-soft)", whiteSpace: "nowrap" }}>
                    Amount
                  </th>
                  <th style={{ padding: "11px 16px", textAlign: "center", fontSize: 10, fontWeight: 700, color: "var(--muted)", letterSpacing: ".07em", textTransform: "uppercase", borderBottom: "2px solid var(--accent-soft)", whiteSpace: "nowrap" }}>
                    vs Prev
                  </th>
                  <th style={{ width: 72, borderBottom: "2px solid var(--accent-soft)" }} />
                </tr>
              </thead>
              <tbody>
                {displayedBills.map((bill, idx) => {
                  const prev        = displayedBills[idx + 1];
                  const change      = prev ? ((bill.amount - prev.amount) / prev.amount) * 100 : null;
                  const isEven      = idx % 2 === 0;
                  const consPct     = bill.consumption != null ? (bill.consumption / maxConsumption) * 100 : 0;
                  const isHighest   = bill.id === stats?.highest?.id;
                  const isLowest    = bill.id === stats?.lowest?.id;
                  const [y, m, d]   = bill.date.split("-");
                  const monthName   = MONTHS[Number(m) - 1];

                  return (
                    <tr key={bill.id}
                      style={{ background: isEven ? "transparent" : "var(--card-2)", transition: "background .15s" }}
                      onMouseEnter={e => e.currentTarget.style.background = "var(--accent-bg)"}
                      onMouseLeave={e => e.currentTarget.style.background = isEven ? "transparent" : "var(--card-2)"}
                    >
                      {/* Date */}
                      <td style={{ padding: "13px 20px", borderBottom: "1px solid var(--line)" }}>
                        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                          <div style={{
                            width: 42, height: 42, borderRadius: 10, flexShrink: 0,
                            background: tabMeta.color + "18",
                            display: "flex", flexDirection: "column",
                            alignItems: "center", justifyContent: "center",
                          }}>
                            <span style={{ fontSize: 16, fontWeight: 800, color: tabMeta.color, lineHeight: 1 }}>{d}</span>
                            <span style={{ fontSize: 9, fontWeight: 700, color: tabMeta.color, opacity: 0.75, textTransform: "uppercase", letterSpacing: ".05em" }}>{monthName}</span>
                          </div>
                          <div>
                            <div style={{ fontWeight: 600, fontSize: 13 }}>{monthName} {y}</div>
                            <div style={{ fontSize: 11, color: "var(--muted)" }}>
                              {isHighest && <span style={{ color: "var(--danger)", fontWeight: 700, marginRight: 4 }}>highest</span>}
                              {isLowest  && <span style={{ color: "var(--good)",   fontWeight: 700, marginRight: 4 }}>lowest</span>}
                              {!isHighest && !isLowest && `billed ${Number(d)} ${monthName}`}
                            </div>
                          </div>
                        </div>
                      </td>

                      {/* Consumption + bar ? only for types with a unit */}
                      {tabMeta.unit && (
                      <td style={{ padding: "13px 16px", textAlign: "right", borderBottom: "1px solid var(--line)" }}>
                        {bill.consumption != null ? (
                          <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: 5 }}>
                            <span style={{ fontSize: 13, fontWeight: 600, color: "var(--text)" }}>
                              {bill.consumption.toLocaleString()}
                              <span style={{ fontSize: 11, fontWeight: 400, color: "var(--muted)", marginLeft: 3 }}>{tabMeta.unit}</span>
                            </span>
                            <div style={{ width: 72, height: 4, background: "var(--line)", borderRadius: 4 }}>
                              <div style={{ height: "100%", width: `${consPct}%`, background: tabMeta.color, borderRadius: 4, opacity: 0.65 }} />
                            </div>
                          </div>
                        ) : (
                          <span style={{ fontSize: 11, fontStyle: "italic", color: "var(--muted)" }}>unknown</span>
                        )}
                      </td>
                      )}

                      {/* Rate ? Meralco only */}
                      {tab === "meralco" && (
                        <td style={{ padding: "13px 16px", textAlign: "right", borderBottom: "1px solid var(--line)" }}>
                          {bill.rate != null ? (
                            <span style={{ fontSize: 13, fontWeight: 500, color: "var(--text)" }}>
                              <span style={{ fontSize: 11, color: "var(--muted)" }}>&#8369;</span>
                              {bill.rate.toFixed(2)}
                            </span>
                          ) : <span style={{ color: "var(--muted)" }}>?</span>}
                        </td>
                      )}

                      {/* Amount */}
                      <td style={{ padding: "13px 20px", textAlign: "right", borderBottom: "1px solid var(--line)" }}>
                        <div style={{ fontWeight: 800, fontSize: 16, color: isHighest ? "var(--danger)" : isLowest ? "var(--good)" : "var(--text)", letterSpacing: "-.02em" }}>
                          {money(bill.amount)}
                        </div>
                      </td>

                      {/* Change badge */}
                      <td style={{ padding: "13px 16px", textAlign: "center", borderBottom: "1px solid var(--line)" }}>
                        {change !== null ? (
                          <span style={{
                            display: "inline-flex", alignItems: "center", gap: 3,
                            padding: "3px 8px", borderRadius: 20, fontSize: 11, fontWeight: 700,
                            background: change > 0.5 ? "var(--danger-bg)" : change < -0.5 ? "var(--good-bg)" : "var(--accent-bg)",
                            color:      change > 0.5 ? "var(--danger)"    : change < -0.5 ? "var(--good)"    : "var(--muted)",
                          }}>
                            {change > 0.5 ? "?" : change < -0.5 ? "?" : "?"}
                            {" "}{Math.abs(change).toFixed(1)}%
                          </span>
                        ) : (
                          <span style={{ color: "var(--line)", fontSize: 12 }}>?</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td style={{ padding: "13px 12px", borderBottom: "1px solid var(--line)" }}>
                        <div style={{ display: "flex", gap: 4, justifyContent: "flex-end" }}>
                          {isOwner && <button className="sub-action-btn" onClick={() => openEdit(bill)} title="Edit"><IconEdit size={13} /></button>}
                          {isOwner && <button className="sub-action-btn sub-action-btn--del" onClick={() => setConfirmDel(bill)} title="Delete"><IconTrash size={13} /></button>}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Footer totals */}
              {yearTotals && (
                <tfoot>
                  <tr style={{ background: "var(--accent-bg)" }}>
                    <td style={{ padding: "12px 20px", fontWeight: 700, fontSize: 12, color: "var(--muted)", borderTop: "2px solid var(--accent-soft)", textTransform: "uppercase", letterSpacing: ".06em" }}>
                      {selectedYear === "all" ? "All time" : selectedYear} total
                    </td>
                    <td style={{ padding: "12px 16px", textAlign: "right", fontWeight: 600, fontSize: 13, color: "var(--muted)", borderTop: "2px solid var(--accent-soft)" }}>
                      {yearTotals.totalCons != null
                        ? <>{yearTotals.totalCons.toLocaleString()} <span style={{ fontSize: 11 }}>{tabMeta.unit}</span></>
                        : "?"}
                    </td>
                    {tab === "meralco" && (
                      <td style={{ borderTop: "2px solid var(--accent-soft)" }} />
                    )}
                    <td style={{ padding: "12px 20px", textAlign: "right", fontWeight: 800, fontSize: 17, color: tabMeta.color, borderTop: "2px solid var(--accent-soft)", letterSpacing: "-.02em" }}>
                      {money(yearTotals.totalAmt)}
                    </td>
                    <td colSpan={2} style={{ padding: "12px 16px", textAlign: "center", fontSize: 12, color: "var(--muted)", borderTop: "2px solid var(--accent-soft)" }}>
                      {yearTotals.count} bills &middot; avg {money(yearTotals.totalAmt / yearTotals.count)}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
          )}
        </div>
      )}

      {/* Add / Edit modal */}
      {modal && createPortal(
        <div className="modal open" onClick={() => setModal(null)}>
          <div className="modalbox" style={{ maxWidth: 440 }} onClick={e => e.stopPropagation()}>
            <h2>{modal === "new" ? `Add ${tabMeta.label} bill` : `Edit ${tabMeta.label} bill`}</h2>
            <div className="formgrid">
              <div className="field full">
                <label>Billing date</label>
                <input autoFocus type="date" value={form.date}
                  onChange={e => setForm(f => ({ ...f, date: e.target.value }))} />
              </div>

              {/* Consumption ? Meralco and Water only */}
              {tabMeta.unit && (
                <div className="field">
                  <label>Consumption ({tabMeta.unit})</label>
                  <input type="number" value={form.consumption} min="0" step="0.01"
                    placeholder={tab === "water" ? "e.g. 45 (blank = unknown)" : "e.g. 650"}
                    onChange={e => setForm(f => ({ ...f, consumption: e.target.value }))} />
                </div>
              )}

              {/* Rate ? Meralco only / Amount ? Water and simple types */}
              {tab === "meralco" ? (
                <div className="field">
                  <label>Rate per kWh</label>
                  <input type="number" value={form.rate} min="0" step="0.01"
                    placeholder="e.g. 13.50"
                    onChange={e => setForm(f => ({ ...f, rate: e.target.value }))} />
                </div>
              ) : !tabMeta.unit ? (
                /* Simple types (Internet, House Payment, Association Dues) ? full-width amount */
                <div className="field full">
                  <label>Amount (?)</label>
                  <input type="number" value={form.amount} min="0" step="0.01"
                    placeholder="e.g. 1500.00"
                    onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
                </div>
              ) : (
                /* Water ? amount in second slot */
                <div className="field">
                  <label>Amount (?)</label>
                  <input type="number" value={form.amount} min="0" step="0.01"
                    placeholder="e.g. 2800.00"
                    onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
                </div>
              )}

              {/* Amount ? Meralco full width */}
              {tab === "meralco" && (
                <div className="field full">
                  <label>Amount (?)</label>
                  <input type="number" value={form.amount} min="0" step="0.01"
                    placeholder="e.g. 8500.00"
                    onChange={e => setForm(f => ({ ...f, amount: e.target.value }))} />
                </div>
              )}
            </div>
            {tab === "meralco" && form.consumption && form.amount && Number(form.consumption) > 0 && (
              <div style={{ background: "var(--accent-bg)", border: "1px solid var(--accent-soft)", borderRadius: 10, padding: "10px 14px", marginTop: 4, fontSize: 13, color: "var(--accent)", fontWeight: 500 }}>
                Effective rate: {(Number(form.amount) / Number(form.consumption)).toFixed(4)} / kWh
              </div>
            )}
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setModal(null)}>Cancel</button>
              <button className="btn primary" onClick={handleSave} disabled={busy || !form.date || !form.amount}>
                {busy ? "Saving..." : modal === "new" ? "Add bill" : "Save changes"}
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* Delete confirm */}
      {confirmDel && (
        <ConfirmDialog
          open danger
          title="Delete this bill?"
          message={`${tabMeta.label} bill for ${fmtDate(confirmDel.date)} (${money(confirmDel.amount)}) will be permanently removed.`}
          confirmLabel="Delete"
          onConfirm={handleDelete}
          onCancel={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
