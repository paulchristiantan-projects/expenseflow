import { money, byDateDesc } from "../helpers";
import { IconChevronRight } from "./Icons";

// ─── Shared category color palette ───────────────────────────────────────────
export const CAT_PALETTE = [
  "#f97316", "#3b82f6", "#a855f7", "#ef4444",
  "#10b981", "#f59e0b", "#6366f1", "#ec4899",
  "#14b8a6", "#84cc16", "#0ea5e9", "#64748b",
];
export function catColor(idx) { return CAT_PALETTE[idx % CAT_PALETTE.length]; }

// ─── Dashboard ────────────────────────────────────────────────────────────────
export default function Dashboard({ tx, others, onView, onDelete }) {
  const daily  = tx.reduce((s, x) => s + x.amount, 0);
  const oth    = others.reduce((s, x) => s + x.amount, 0);
  const total  = daily + oth;

  // Category breakdown
  const catMap = {};
  tx.forEach((x) => { catMap[x.cat] = (catMap[x.cat] || 0) + x.amount; });
  const cats        = Object.entries(catMap).sort((a, b) => b[1] - a[1]);
  const catColorMap = Object.fromEntries(cats.map(([n], i) => [n, catColor(i)]));

  // Misc stats
  const activeDays = new Set(tx.map((x) => x.date)).size;
  const avgPerDay  = activeDays ? daily / activeDays : 0;
  const avgPerTx   = tx.length  ? daily / tx.length  : 0;
  const topCat     = cats[0];
  const recent     = byDateDesc(tx).slice(0, 6);

  return (
    <>
      {/* ── 4 KPI cards ── */}
      <div className="grid" style={{ marginBottom: 18 }}>
        <div className="card kpi kpi-accent">
          <div className="label">Total expenses</div>
          <div className="value">{money(total)}</div>
          <small>daily + other</small>
        </div>
        <div className="card kpi">
          <div className="label">Daily spending</div>
          <div className="value">{money(daily)}</div>
          <small>{tx.length} transaction{tx.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Other expenses</div>
          <div className="value">{money(oth)}</div>
          <small>{others.length} item{others.length !== 1 ? "s" : ""}</small>
        </div>
        <div className="card kpi">
          <div className="label">Avg / active day</div>
          <div className="value">{money(avgPerDay)}</div>
          <small>{activeDays} active day{activeDays !== 1 ? "s" : ""}</small>
        </div>
      </div>

      {/* ── Category breakdown ── */}
      <div className="card dash-section-card" style={{ marginBottom: 16 }}>
        <div className="section-header dash-section-head">
          <h2>Expense breakdown</h2>
          <span className="badge">{cats.length} categories</span>
        </div>
        {cats.length ? (
          cats.map(([name, amount], i) => {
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
          <div className="empty" style={{ padding: "24px 16px" }}>No transactions yet.</div>
        )}
      </div>

      {/* ── Stat chips ── */}
      {topCat && (
        <div className="dash-stat-row">
          <div className="card dash-stat-chip">
            <div className="dash-stat-icon" style={{ background: catColorMap[topCat[0]] + "22", color: catColorMap[topCat[0]] }}>
              ★
            </div>
            <div className="dash-stat-text">
              <div className="dash-stat-label">Top category</div>
              <div className="dash-stat-val">{topCat[0]}</div>
              <div className="dash-stat-sub">{money(topCat[1])}</div>
            </div>
          </div>
          <div className="card dash-stat-chip">
            <div className="dash-stat-icon">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <rect x="1.5" y="3" width="12" height="10" rx="1.5"/>
                <path d="M1.5 6.5h12M5 3V1.5M10 3V1.5"/>
              </svg>
            </div>
            <div className="dash-stat-text">
              <div className="dash-stat-label">Avg. transaction</div>
              <div className="dash-stat-val">{money(avgPerTx)}</div>
              <div className="dash-stat-sub">{tx.length} transactions</div>
            </div>
          </div>
          <div className="card dash-stat-chip">
            <div className="dash-stat-icon">
              <svg width="15" height="15" viewBox="0 0 15 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="6.5" cy="6.5" r="4"/><path d="M12 12l-2.5-2.5"/>
              </svg>
            </div>
            <div className="dash-stat-text">
              <div className="dash-stat-label">Categories used</div>
              <div className="dash-stat-val">{cats.length}</div>
              <div className="dash-stat-sub">this month</div>
            </div>
          </div>
        </div>
      )}

      {/* ── Recent transactions ── */}
      <div className="card dash-section-card" style={{ marginTop: topCat ? 0 : 0 }}>
        <div className="section-header dash-section-head">
          <h2>Recent transactions</h2>
          <button
            className="btn secondary"
            style={{ fontSize: 12, padding: "7px 12px", display: "inline-flex", alignItems: "center", gap: 4 }}
            onClick={() => onView("transactions")}
          >
            View all <IconChevronRight />
          </button>
        </div>
        {recent.length ? (
          recent.map((x) => {
            const color = catColorMap[x.cat] || "var(--accent)";
            return (
              <div key={x.id} className="dash-tx-row">
                <div className="dash-tx-icon" style={{ background: color + "1a", color }}>
                  {(x.cat || "?")[0].toUpperCase()}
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
          <div className="empty" style={{ padding: "24px 16px" }}>No transactions yet.</div>
        )}
      </div>
    </>
  );
}
