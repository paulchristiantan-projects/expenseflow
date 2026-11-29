import { useState } from "react";
import { money, cat, monthLabel } from "../helpers";
import { catColor } from "./Dashboard";

const MONTHS_LONG = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

export default function YearSummary({ tx, others }) {
  const all = [
    ...tx,
    ...others.map((o) => ({ ...o, date: o.date || (o.month ? o.month + "-01" : "") })),
  ];

  const years = [
    ...new Set(all.map((x) => (x.date || x.month || "").slice(0, 4)).filter(Boolean)),
  ].sort().reverse();

  const [picked, setPicked] = useState(null);
  const year = (picked && years.includes(picked) ? picked : years[0]) || String(new Date().getFullYear());

  const yearTx = all.filter((x) => (x.date || x.month || "").slice(0, 4) === year);
  const total  = yearTx.reduce((s, x) => s + Number(x.amount || 0), 0);

  // Aggregate
  const catMap   = {};
  const monthMap = {};
  yearTx.forEach((x) => {
    const c = /deca payment/i.test(x.desc || "") ? "House Payment" : (x.cat || cat(x.desc || ""));
    catMap[c] = (catMap[c] || 0) + Number(x.amount || 0);
    const m = (x.date || x.month || "").slice(0, 7);
    if (m) monthMap[m] = (monthMap[m] || 0) + Number(x.amount || 0);
  });

  // 12 rows December → January
  const rows = Array.from({ length: 12 }, (_, i) => {
    const key   = `${year}-${String(i + 1).padStart(2, "0")}`;
    const count = yearTx.filter((x) => (x.date || x.month || "").startsWith(key)).length;
    return { key, label: MONTHS_LONG[i], total: monthMap[key] || 0, count };
  }).reverse();

  const active   = rows.filter((r) => r.total > 0);
  const avg      = active.length ? total / active.length : 0;
  const topMonth = [...rows].sort((a, b) => b.total - a.total)[0];
  const topCat   = Object.entries(catMap).sort((a, b) => b[1] - a[1])[0];
  const maxMonth = Math.max(...rows.map((r) => r.total), 1);

  const sortedCats = Object.entries(catMap).sort((a, b) => b[1] - a[1]);

  return (
    <>
      {/* ── Year picker header ── */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18, flexWrap: "wrap", gap: 10 }}>
        <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>Monthly Summary</h2>
        <select value={year} onChange={(e) => setPicked(e.target.value)} disabled={!years.length} style={{ minWidth: 90 }}>
          {(years.length ? years : [year]).map((y) => <option key={y} value={y}>{y}</option>)}
        </select>
      </div>

      {/* ── 4 KPI cards ── */}
      <div className="grid" style={{ marginBottom: 18 }}>
        <div className="card kpi kpi-accent">
          <div className="label">Year total</div>
          <div className="value">{money(total)}</div>
          <small>{year} · all expenses</small>
        </div>
        <div className="card kpi">
          <div className="label">Avg / active month</div>
          <div className="value">{money(avg)}</div>
          <small>{active.length} active month{active.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Highest month</div>
          <div className="value">{topMonth?.total ? money(topMonth.total) : "—"}</div>
          <small>{topMonth ? monthLabel(topMonth.key, { month: "long" }) : "—"}</small>
        </div>
        <div className="card kpi">
          <div className="label">Top category</div>
          <div className="value" style={{ fontSize: 16, letterSpacing: "-.01em" }}>{topCat ? topCat[0] : "—"}</div>
          <small>{topCat ? money(topCat[1]) : "No data"}</small>
        </div>
      </div>

      {/* ── Monthly breakdown table (Dec → Jan) ── */}
      <div className="card dash-section-card" style={{ marginBottom: 16 }}>
        {/* Table header */}
        <div className="ys-year-head">
          <span style={{ fontWeight: 800, fontSize: 15 }}>{year} — Monthly</span>
          <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
            {yearTx.length} records
          </span>
        </div>
        <div className="ys-col-head">
          <span>Month</span>
          <span className="ys-col-count">Txns</span>
          <span className="ys-col-bar" />
          <span style={{ textAlign: "right" }}>Total</span>
        </div>

        {rows.map((row) => (
          <div key={row.key} className={`ys-month-row${row.total === 0 ? " ys-month-empty" : ""}`}>
            <div className="ys-month-left">
              <span className="ys-month-name">{row.label}</span>
              {row.count > 0 && <span className="ys-month-count">{row.count} txn{row.count !== 1 ? "s" : ""}</span>}
            </div>
            <span className="ys-col-count ys-count-cell" style={{ fontSize: 12, color: "var(--muted)" }}>
              {row.count > 0 ? row.count : "—"}
            </span>
            <div className="ys-col-bar ys-bar-track">
              {row.total > 0 && <div className="ys-bar-fill" style={{ width: `${(row.total / maxMonth) * 100}%` }} />}
            </div>
            <span className="ys-month-amt">{row.total ? money(row.total) : "—"}</span>
          </div>
        ))}

        {/* Year total footer */}
        {total > 0 && (
          <div className="ys-total-row">
            <span>Total · {yearTx.length} records</span>
            <span className="ys-total-amt">{money(total)}</span>
          </div>
        )}
      </div>

      {/* ── Category breakdown ── */}
      <div className="card dash-section-card">
        <div className="section-header dash-section-head">
          <h2>Category breakdown</h2>
          <span className="badge">{sortedCats.length} categories</span>
        </div>
        {sortedCats.length ? (
          sortedCats.map(([name, amount], i) => {
            const color = catColor(i);
            const pct   = total > 0 ? (amount / total) * 100 : 0;
            return (
              <div key={name} className="dash-cat-row">
                <div className="dash-cat-left">
                  <span className="dash-cat-dot" style={{ background: color }} />
                  <span className="dash-cat-name">{name}</span>
                </div>
                <div className="dash-cat-track">
                  <div className="dash-cat-fill" style={{ width: `${pct}%`, background: color }} />
                </div>
                <div className="dash-cat-right">
                  <span className="dash-cat-amt">{money(amount)}</span>
                  <span className="dash-cat-pct">{Math.round(pct)}%</span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="empty" style={{ padding: "24px 16px" }}>No expenses yet.</div>
        )}
      </div>
    </>
  );
}
