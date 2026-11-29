import { useState, useMemo } from "react";
import { createPortal } from "react-dom";
import { money, byDateDesc, cat, monthLabel, toCSV, downloadFile, CATEGORIES } from "../helpers";
import { IconPlus, IconImport, IconClose, getCatIcon } from "./Icons";
import { useToast } from "./Toast";

// ─── Shared palette (also used by Dashboard / YearSummary) ───────────────────
const CAT_PALETTE = [
  "#f97316", "#3b82f6", "#a855f7", "#ef4444",
  "#10b981", "#f59e0b", "#6366f1", "#ec4899",
  "#14b8a6", "#84cc16", "#0ea5e9", "#64748b",
];
function catColor(idx) { return CAT_PALETTE[idx % CAT_PALETTE.length]; }

const MONTHS_LONG = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

// ─── Section divider ─────────────────────────────────────────────────────────
function SectionDivider({ label, right }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "26px 0 14px" }}>
      <span style={{
        fontSize: 11, fontWeight: 700, color: "var(--muted)",
        textTransform: "uppercase", letterSpacing: ".08em", whiteSpace: "nowrap",
      }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: "var(--accent-soft)" }} />
      {right}
    </div>
  );
}

// ─── PersonalPage ─────────────────────────────────────────────────────────────
export default function PersonalPage({
  month, monthTx, monthOthers,
  allTx, allOthers,
  onDelete, onDeleteOther, onAddOther,
  categories = CATEGORIES,
}) {
  const [q,         setQ]         = useState("");
  const [catFilter, setCatFilter] = useState("");
  const [txModalOpen, setTxModalOpen] = useState(false);
  const toast = useToast();

  const PAGE_SIZE = 5;

  const year = month.slice(0, 4);

  // ── Current month ──────────────────────────────────────────────────────────
  const daily  = monthTx.reduce((s, x) => s + x.amount, 0);
  const oth    = monthOthers.reduce((s, x) => s + x.amount, 0);
  const total  = daily + oth;

  const catMap = {};
  monthTx.forEach((x) => { catMap[x.cat] = (catMap[x.cat] || 0) + x.amount; });
  const cats        = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  const catColorMap = Object.fromEntries(cats.map(([n], i) => [n, catColor(i)]));

  const activeDays = new Set(monthTx.map((x) => x.date)).size;
  const avgPerDay  = activeDays ? daily / activeDays : 0;

  // ── Year view ──────────────────────────────────────────────────────────────
  const allForYear = useMemo(() => {
    const combined = [
      ...allTx,
      ...allOthers.map((o) => ({ ...o, date: o.date || (o.month ? o.month + "-01" : "") })),
    ];
    return combined.filter((x) => (x.date || x.month || "").startsWith(year));
  }, [allTx, allOthers, year]);

  const yearTotal    = allForYear.reduce((s, x) => s + Number(x.amount || 0), 0);
  const yearMonthMap = {};
  allForYear.forEach((x) => {
    const m = (x.date || x.month || "").slice(0, 7);
    if (m) yearMonthMap[m] = (yearMonthMap[m] || 0) + Number(x.amount || 0);
  });

  // 12 rows Dec → Jan
  const monthRows = useMemo(() => Array.from({ length: 12 }, (_, i) => {
    const key   = `${year}-${String(i + 1).padStart(2, "0")}`;
    const count = allForYear.filter((x) => (x.date || x.month || "").startsWith(key)).length;
    return { key, label: MONTHS_LONG[i], total: yearMonthMap[key] || 0, count, isCurrent: key === month };
  }).reverse(), [allForYear, year, month]); // eslint-disable-line

  const activeMonths = monthRows.filter((r) => r.total > 0);
  const avgPerMonth  = activeMonths.length ? yearTotal / activeMonths.length : 0;
  const topMonth     = [...monthRows].sort((a, b) => b.total - a.total)[0];
  const maxMonth     = Math.max(...monthRows.map((r) => r.total), 1);

  // ── Transactions filter ────────────────────────────────────────────────────
  const txRows = byDateDesc(monthTx).filter(
    (x) => (!q || x.desc.toLowerCase().includes(q.toLowerCase())) && (!catFilter || x.cat === catFilter),
  );

  const previewRows = txRows.slice(0, PAGE_SIZE);

  function handleFilterChange(newQ, newCat) {
    setQ(newQ);
    setCatFilter(newCat);
  }

  function exportCsv() {
    if (!txRows.length) { toast.info("Nothing to export."); return; }
    const csv = toCSV(
      [{ key: "date", label: "Date" }, { key: "desc", label: "Description" }, { key: "cat", label: "Category" }, { key: "amount", label: "Amount" }],
      txRows,
    );
    downloadFile(`transactions-${month}.csv`, csv);
    toast.success(`Exported ${txRows.length} transactions.`);
  }

  const monthName = new Date(month + "-01").toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <>
      {/* ══════════════════════════════════════════════════════════
          SECTION 1 — Monthly overview
      ══════════════════════════════════════════════════════════ */}
      <SectionDivider label={monthName} />

      {/* KPI cards */}
      <div className="grid" style={{ marginBottom: 18 }}>
        <div className="card kpi kpi-accent">
          <div className="label">Total expenses</div>
          <div className="value">{money(total)}</div>
          <small>daily + other</small>
        </div>
        <div className="card kpi">
          <div className="label">Daily spending</div>
          <div className="value">{money(daily)}</div>
          <small>{monthTx.length} transaction{monthTx.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Other expenses</div>
          <div className="value">{money(oth)}</div>
          <small>{monthOthers.length} item{monthOthers.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Avg / active day</div>
          <div className="value">{money(avgPerDay)}</div>
          <small>{activeDays} active day{activeDays !== 1 ? "s" : ""}</small>
        </div>
      </div>

      {/* Category breakdown */}
      {cats.length > 0 && (
        <div className="card dash-section-card" style={{ marginBottom: 0 }}>
          <div className="section-header dash-section-head">
            <h2>Expense breakdown</h2>
            <span className="badge">{cats.length} categories</span>
          </div>
          {cats.map(([name, amount], i) => {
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
          })}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          SECTION 2 — Expenses & transactions
      ══════════════════════════════════════════════════════════ */}
      <SectionDivider label="Expenses" />

      {/* Other Expenses */}
      <div className="card dash-section-card" style={{ marginBottom: 16 }}>
        <div className="section-header dash-section-head">
          <h2>Other Expenses</h2>
          <button className="btn primary" style={{ fontSize: 12, padding: "7px 12px" }} onClick={onAddOther}>
            <IconPlus size={13} /> Add
          </button>
        </div>
        {monthOthers.length ? (
          monthOthers.map((x) => (
            <div key={x.id} className="dash-tx-row">
              <div className="dash-tx-icon" style={{ background: "var(--accent-bg)", color: "var(--accent)" }}>
                {getCatIcon(x.cat, 16)}
              </div>
              <div className="dash-tx-body">
                <div className="dash-tx-desc">{x.desc}</div>
                <div className="dash-tx-meta">
                  <span className="tag" style={{ padding: "2px 7px", fontSize: 10 }}>{x.cat || "Other"}</span>
                </div>
              </div>
              <div className="dash-tx-right">
                <span className="dash-tx-amt">{money(x.amount)}</span>
                <button className="tx-delete-btn" onClick={() => onDeleteOther(x.id)} title="Delete">
                  <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                    <line x1="2.5" y1="2.5" x2="10.5" y2="10.5"/>
                    <line x1="10.5" y1="2.5" x2="2.5" y2="10.5"/>
                  </svg>
                </button>
              </div>
            </div>
          ))
        ) : (
          <div className="empty" style={{ padding: "16px", fontSize: 13 }}>No other expenses this month.</div>
        )}
      </div>

      {/* Transactions */}
      <div className="card dash-section-card">
        <div className="section-header dash-section-head">
          <h2>Transactions</h2>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <span className="badge">
              {txRows.length}{txRows.length !== monthTx.length ? ` of ${monthTx.length}` : ""}
            </span>
            <button className="btn secondary" style={{ fontSize: 12, padding: "7px 12px" }} onClick={exportCsv}>
              <IconImport size={13} /> Export
            </button>
          </div>
        </div>

        {/* Filter bar */}
        <div className="filters" style={{ padding: "10px 16px 10px", borderBottom: "1px solid var(--line)" }}>
          <input
            placeholder="Search description…"
            value={q}
            onChange={(e) => handleFilterChange(e.target.value, catFilter)}
          />
          <select value={catFilter} onChange={(e) => handleFilterChange(q, e.target.value)}>
            <option value="">All categories</option>
            {categories.filter((x) => x !== "House Payment").map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        </div>

        {/* Transaction rows — first 5 */}
        {txRows.length ? (
          <>
            {previewRows.map((x) => {
              const color = catColorMap[x.cat] || "var(--accent)";
              return (
                <div key={x.id} className="dash-tx-row">
                  <div className="dash-tx-icon" style={{ background: color + "1a", color }}>
                    {getCatIcon(x.cat, 16)}
                  </div>
                  <div className="dash-tx-body">
                    <div className="dash-tx-desc">{x.desc}</div>
                    <div className="dash-tx-meta">
                      <span className="tag" style={{ padding: "2px 7px", fontSize: 10 }}>{x.cat}</span>
                      <span style={{ fontSize: 11, color: "var(--muted)" }}>{x.date}</span>
                    </div>
                  </div>
                  <div className="dash-tx-right">
                    <span className="dash-tx-amt">{money(x.amount)}</span>
                    <button className="tx-delete-btn" onClick={() => onDelete(x.id)} title="Delete">
                      <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                        <line x1="2.5" y1="2.5" x2="10.5" y2="10.5"/>
                        <line x1="10.5" y1="2.5" x2="2.5" y2="10.5"/>
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}

            {/* View all → modal */}
            {txRows.length > PAGE_SIZE && (
              <button className="cc-see-more" onClick={() => setTxModalOpen(true)}>
                View all {txRows.length} transactions
              </button>
            )}
          </>
        ) : (
          <div className="empty" style={{ padding: "24px 16px" }}>
            {monthTx.length === 0 ? "No transactions this month." : "No results match your filter."}
          </div>
        )}
      </div>

      {/* ── All-transactions modal ── */}
      {txModalOpen && createPortal(
        <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) setTxModalOpen(false); }}>
          <div className="modalbox" style={{ width: "min(640px, 100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", padding: "20px 20px 0" }}>
            {/* Header */}
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14, flexShrink: 0 }}>
              <div>
                <h2 style={{ margin: 0 }}>All Transactions</h2>
                <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--muted)" }}>
                  {monthName} · {txRows.length} transaction{txRows.length !== 1 ? "s" : ""}
                  {txRows.length !== monthTx.length && ` (filtered from ${monthTx.length})`}
                </p>
              </div>
              <button
                onClick={() => setTxModalOpen(false)}
                style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4, flexShrink: 0 }}
                aria-label="Close"
              >
                <IconClose />
              </button>
            </div>

            {/* Filter bar */}
            <div className="filters" style={{ marginBottom: 8, flexShrink: 0 }}>
              <input
                placeholder="Search description…"
                value={q}
                onChange={(e) => handleFilterChange(e.target.value, catFilter)}
              />
              <select value={catFilter} onChange={(e) => handleFilterChange(q, e.target.value)}>
                <option value="">All categories</option>
                {categories.filter((x) => x !== "House Payment").map((x) => (
                  <option key={x}>{x}</option>
                ))}
              </select>
            </div>

            {/* Scrollable transaction list */}
            <div style={{ overflowY: "auto", flex: 1, minHeight: 0, margin: "0 -20px" }}>
              {txRows.length ? (
                txRows.map((x) => {
                  const color = catColorMap[x.cat] || "var(--accent)";
                  return (
                    <div key={x.id} className="dash-tx-row" style={{ padding: "11px 20px" }}>
                      <div className="dash-tx-icon" style={{ background: color + "1a", color }}>
                        {getCatIcon(x.cat, 16)}
                      </div>
                      <div className="dash-tx-body">
                        <div className="dash-tx-desc">{x.desc}</div>
                        <div className="dash-tx-meta">
                          <span className="tag" style={{ padding: "2px 7px", fontSize: 10 }}>{x.cat}</span>
                          <span style={{ fontSize: 11, color: "var(--muted)" }}>{x.date}</span>
                        </div>
                      </div>
                      <div className="dash-tx-right">
                        <span className="dash-tx-amt">{money(x.amount)}</span>
                        <button className="tx-delete-btn" onClick={() => onDelete(x.id)} title="Delete">
                          <svg width="13" height="13" viewBox="0 0 13 13" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round">
                            <line x1="2.5" y1="2.5" x2="10.5" y2="10.5"/>
                            <line x1="10.5" y1="2.5" x2="2.5" y2="10.5"/>
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="empty" style={{ padding: "24px 20px" }}>No results match your filter.</div>
              )}
            </div>

            {/* Footer */}
            <div style={{ borderTop: "1px solid var(--line)", margin: "0 -20px", padding: "12px 20px", flexShrink: 0, display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>
                {txRows.length} transaction{txRows.length !== 1 ? "s" : ""} ·{" "}
                <strong style={{ color: "var(--accent)" }}>{money(txRows.reduce((s, x) => s + x.amount, 0))}</strong>
              </span>
              <button className="btn secondary" style={{ fontSize: 12, padding: "7px 12px" }} onClick={exportCsv}>
                <IconImport size={13} /> Export CSV
              </button>
            </div>
          </div>
        </div>,
        document.body,
      )}

      {/* ══════════════════════════════════════════════════════════
          SECTION 3 — Year at a glance
      ══════════════════════════════════════════════════════════ */}
      <SectionDivider label={`${year} — Year at a glance`} />

      {/* Year KPIs */}
      <div className="grid grid-3" style={{ marginBottom: 18 }}>
        <div className="card kpi">
          <div className="label">{year} total</div>
          <div className="value">{money(yearTotal)}</div>
          <small>{activeMonths.length} active month{activeMonths.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Avg / active month</div>
          <div className="value">{money(avgPerMonth)}</div>
          <small>of {activeMonths.length} months</small>
        </div>
        <div className="card kpi kpi-accent">
          <div className="label">Highest month</div>
          <div className="value">{topMonth?.total ? money(topMonth.total) : "—"}</div>
          <small>{topMonth?.total ? monthLabel(topMonth.key, { month: "long" }) : "—"}</small>
        </div>
      </div>

      {/* Monthly breakdown table */}
      <div className="card dash-section-card">
        <div className="ys-year-head">
          <span style={{ fontWeight: 800, fontSize: 15 }}>{year} — Monthly</span>
          <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
            {allForYear.length} records
          </span>
        </div>
        <div className="ys-col-head">
          <span>Month</span>
          <span className="ys-col-count">Txns</span>
          <span className="ys-col-bar" />
          <span style={{ textAlign: "right" }}>Total</span>
        </div>
        {monthRows.map((row) => (
          <div key={row.key}
            className={`ys-month-row${row.total === 0 ? " ys-month-empty" : ""}${row.isCurrent ? " ys-month-current" : ""}`}
          >
            <div className="ys-month-left">
              <span className="ys-month-name">
                {row.label}
                {row.isCurrent && (
                  <span style={{
                    fontSize: 10, fontWeight: 700, color: "var(--accent)",
                    background: "var(--accent-bg)", padding: "1px 6px",
                    borderRadius: 10, marginLeft: 7, verticalAlign: "middle",
                  }}>
                    viewing
                  </span>
                )}
              </span>
              {row.count > 0 && <span className="ys-month-count">{row.count} txn{row.count !== 1 ? "s" : ""}</span>}
            </div>
            <span className="ys-col-count ys-count-cell" style={{ fontSize: 12, color: "var(--muted)" }}>
              {row.count > 0 ? row.count : "—"}
            </span>
            <div className="ys-col-bar ys-bar-track">
              {row.total > 0 && (
                <div className="ys-bar-fill" style={{
                  width: `${(row.total / maxMonth) * 100}%`,
                  background: row.isCurrent ? "var(--accent)" : undefined,
                }} />
              )}
            </div>
            <span className="ys-month-amt">{row.total ? money(row.total) : "—"}</span>
          </div>
        ))}
        {yearTotal > 0 && (
          <div className="ys-total-row">
            <span>Total · {allForYear.length} records</span>
            <span className="ys-total-amt">{money(yearTotal)}</span>
          </div>
        )}
      </div>
    </>
  );
}
