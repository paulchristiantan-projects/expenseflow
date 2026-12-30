import { useState, useEffect, useMemo } from "react";
import { money, monthLabel, salaryProgression } from "../helpers";
import {
  IconChevronRight, IconBudget, IconHouse, IconTransactions,
  IconTravel, IconLoan, IconDebt, IconSalary, IconCreditCard,
  IconNotes, IconCalendar, IconTask, IconNotebook,
  IconTimelog, IconDailyReport, IconFocusTools, IconSubscription,
} from "./Icons";

// ─── Live clock ───────────────────────────────────────────────────────────────
function LiveClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);
  const pad = n => String(n).padStart(2, "0");
  const h   = now.getHours() % 12 || 12;
  const m   = pad(now.getMinutes());
  const s   = pad(now.getSeconds());
  const ap  = now.getHours() >= 12 ? "PM" : "AM";
  return (
    <div className="home-clock">
      <span className="home-clock-hm">{pad(h)}:{m}</span>
      <span className="home-clock-sep">:</span>
      <span className="home-clock-sec">{s}</span>
      <span className="home-clock-ampm">{ap}</span>
    </div>
  );
}

// ─── Helpers ─────────────────────────────────────────────────────────────────
function nextSoaDate(soaDay) {
  const today = new Date();
  const d = new Date(today.getFullYear(), today.getMonth(), soaDay);
  if (d <= today) d.setMonth(d.getMonth() + 1);
  return d;
}
// The most recent past SOA date — one month before the next one
function lastSoaDate(soaDay) {
  const next = nextSoaDate(soaDay);
  const last = new Date(next);
  last.setMonth(last.getMonth() - 1);
  return last;
}
function daysUntil(date) { return Math.ceil((date - new Date()) / 86400000); }
function ordinal(n) {
  const s = ["th","st","nd","rd"], v = n % 100;
  return n + (s[(v - 20) % 10] || s[v] || s[0]);
}
function fmt(n) { return "₱" + Number(n || 0).toLocaleString("en-PH", { minimumFractionDigits: 2, maximumFractionDigits: 2 }); }

const CC_GRADS = {
  indigo:  "linear-gradient(135deg,#5a6bf0,#7c8cff)",
  crimson: "linear-gradient(135deg,#be123c,#f43f5e)",
  ocean:   "linear-gradient(135deg,#0e7cc4,#38bdf8)",
  navy:    "linear-gradient(135deg,#1e3a5f,#2563eb)",
  violet:  "linear-gradient(135deg,#7c3aed,#a78bfa)",
  emerald: "linear-gradient(135deg,#0f9d6e,#34d399)",
  amber:   "linear-gradient(135deg,#d97706,#f59e0b)",
  teal:    "linear-gradient(135deg,#0d9488,#2dd4bf)",
  rose:    "linear-gradient(135deg,#e11d63,#fb7185)",
  slate:   "linear-gradient(135deg,#475569,#64748b)",
};

// ─── Section divider ──────────────────────────────────────────────────────────
function SectionDivider({ label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "4px 0 14px" }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".08em", whiteSpace: "nowrap" }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: "var(--accent-soft)" }} />
    </div>
  );
}

// ─── CC reminder row ──────────────────────────────────────────────────────────
function CcRow({ card, payment, onGo }) {
  const grad = CC_GRADS[card.color] || CC_GRADS.indigo;

  const fmtD = (iso) => {
    if (!iso) return "—";
    const [y, m, d] = iso.split("-");
    return `${["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"][+m-1]} ${+d}, ${y}`;
  };

  return (
    <div className="dash-tx-row" style={{ cursor: "pointer" }} onClick={onGo}>
      <div style={{ width: 36, height: 36, borderRadius: 9, background: grad, display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
        <svg width="16" height="16" viewBox="0 0 18 18" fill="none" stroke="#fff" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
          <rect x="1.5" y="4" width="15" height="10" rx="2"/>
          <path d="M1.5 7.5h15"/>
          <rect x="3.5" y="10" width="4" height="1.5" rx=".5" fill="#fff" stroke="none"/>
        </svg>
      </div>
      <div className="dash-tx-body">
        <div className="dash-tx-desc">{card.name}</div>
        <div className="dash-tx-meta">
          <span style={{ fontSize: 11, color: "var(--muted)" }}>Due {fmtD(payment.date)}</span>
          <span style={{ fontSize: 10, fontWeight: 700, color: "#b45309", background: "#fef3c7", padding: "1px 7px", borderRadius: 10 }}>
            IN PROGRESS
          </span>
        </div>
      </div>
      <div style={{ display: "flex", alignItems: "center", gap: 10, flexShrink: 0 }}>
        <span style={{ fontWeight: 800, fontSize: 14, fontVariantNumeric: "tabular-nums" }}>{fmt(payment.amount)}</span>
        <IconChevronRight size={13} />
      </div>
    </div>
  );
}

// ─── Quick access tile ────────────────────────────────────────────────────────
function QuickTile({ icon, title, sub, accent = "var(--accent)", onClick }) {
  return (
    <button onClick={onClick} className="home-quick-tile">
      <div className="home-quick-icon" style={{ background: accent + "1a", color: accent }}>
        {icon}
      </div>
      <div className="home-quick-title">{title}</div>
      <div className="home-quick-sub">{sub}</div>
    </button>
  );
}

// ─── Eye toggle button ───────────────────────────────────────────────────────
function EyeBtn({ visible, onToggle }) {
  return (
    <button
      onClick={onToggle}
      style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: "2px 3px", borderRadius: 5, lineHeight: 0, flexShrink: 0 }}
      title={visible ? "Hide value" : "Show value"}
    >
      {visible ? (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/>
          <circle cx="12" cy="12" r="3"/>
        </svg>
      ) : (
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
          <line x1="1" y1="1" x2="23" y2="23"/>
        </svg>
      )}
    </button>
  );
}

// ─── Main Home component ──────────────────────────────────────────────────────
export default function Home({
  tx, others,
  allTx, allOthers,
  sharedTotal = 0, sharedPrev = 0, sharedHouseCount = 0,
  salaries = [], actualIncome = [],
  month, wallets = [], cards = [], payments = [],
  onView, displayName, greeting, today,
  navPrefs = {},
}) {
  // Personal total this month
  const personalTotal = useMemo(() =>
    tx.reduce((s, x) => s + x.amount, 0) + others.reduce((s, x) => s + x.amount, 0),
  [tx, others]);

  // Personal total last month (for trend)
  const lastMonth = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
  }, [month]);
  const lastPersonal = useMemo(() => {
    return (allTx || []).filter((x) => x.month === lastMonth).reduce((s, x) => s + x.amount, 0)
         + (allOthers || []).filter((x) => x.month === lastMonth).reduce((s, x) => s + x.amount, 0);
  }, [allTx, allOthers, lastMonth]);

  const trendPct = lastPersonal > 0 ? Math.round(((personalTotal - lastPersonal) / lastPersonal) * 100) : null;
  const trendUp  = trendPct !== null && trendPct > 0;

  // Savings
  const walletTotal = wallets.reduce((s, w) => s + w.balance, 0);
  const walletLastUpdated = useMemo(() => {
    const ts = Math.max(...wallets.map((w) => w.updatedAt || 0), 0);
    if (!ts) return null;
    return new Date(ts).toLocaleDateString("en-US", { month: "short", day: "numeric" });
  }, [wallets]);

  // Credit card reminders — only cards with an "IN PROGRESS" payment entry
  const ccReminders = useMemo(() => {
    return cards
      .map((card) => {
        const cardPayments = payments
          .filter((p) => p.cardId === card.id)
          .sort((a, b) => b.date.localeCompare(a.date));

        const inProgress = cardPayments.filter(
          (p) => (p.note || "").toLowerCase().includes("in progress")
        );

        if (inProgress.length === 0) return null;

        const days = daysUntil(nextSoaDate(card.soaDate));
        return { card, days, payment: inProgress[0] };
      })
      .filter(Boolean)
      .sort((a, b) => a.days - b.days);
  }, [cards, payments]);

  // Salary net take-home
  const salaryNet = useMemo(() => {
    const prog = salaryProgression(salaries);
    if (!prog.length) return null;
    const l = prog[0];
    return { net: l.monthlyNet || l.monthlyBase, hasNet: l.monthlyDeductions > 0 };
  }, [salaries]);

  // Latest December actual income — used as the take-home figure on the dashboard
  const latestDecIncome = useMemo(() => {
    const dec = (actualIncome || [])
      .filter(e => e.month?.endsWith("-12"))
      .sort((a, b) => b.month.localeCompare(a.month));
    if (!dec.length) return null;
    const entry = dec[0];
    return {
      amount: Number(entry.amount) || 0,
      label:  entry.month.slice(0, 4), // just the year, e.g. "2026"
    };
  }, [actualIncome]);

  const monthName = new Date(month + "-01").toLocaleString("en-US", { month: "long", year: "numeric" });

  // ── Per-card visibility (hidden by default) ───────────────────────────────
  const [revealed, setRevealed] = useState({});
  const toggle = (key) => (e) => { e.stopPropagation(); setRevealed(p => ({ ...p, [key]: !p[key] })); };
  const HIDDEN = "₱•••••";

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 0 }}>

      {/* ── Greeting + live clock ── */}
      <div className="home-greeting-row" style={{ marginBottom: 24 }}>
        <div>
          <div style={{ fontSize: 12, color: "var(--muted)", letterSpacing: ".04em", marginBottom: 4 }}>{today}</div>
          <h1 style={{ margin: 0, fontSize: 24, fontWeight: 800, letterSpacing: "-.02em" }}>{greeting}, {displayName}!</h1>
        </div>
        <LiveClock />
      </div>

      {/* ── Summary KPI strip ── */}
      <div className="grid" style={{ marginBottom: 28 }}>
        {/* Personal — always visible */}
        {navPrefs.personal !== false && (
          <div className="card kpi kpi-accent" style={{ cursor: "pointer" }} onClick={() => onView("personal")}>
            <div className="label">Personal expenses</div>
            <div className="value">{money(personalTotal)}</div>
            <small style={{ display: "flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
              <span>{monthName}</span>
              {trendPct !== null && (
                <span style={{ fontWeight: 700, color: trendUp ? "var(--danger)" : "var(--good)" }}>
                  {trendUp ? "↑" : "↓"} {Math.abs(trendPct)}% vs last mo
                </span>
              )}
            </small>
          </div>
        )}

        {/* Shared houses — always visible */}
        {navPrefs["shared-house"] !== false && (
          <div className="card kpi" style={{ cursor: "pointer" }} onClick={() => onView("shared-house")}>
            <div className="label">Shared expenses</div>
            <div className="value">{money(sharedTotal)}</div>
            <small>{sharedHouseCount > 0 ? `${sharedHouseCount} house${sharedHouseCount !== 1 ? "s" : ""} · ${monthName}` : "No shared houses yet"}</small>
          </div>
        )}

        {/* Savings */}
        {navPrefs.budget !== false && (
          <div className="card kpi" style={{ cursor: "pointer" }} onClick={() => onView("budget")}>
            <div className="label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Total savings</span>
              <EyeBtn visible={!!revealed.savings} onToggle={toggle("savings")} />
            </div>
            <div className="value">{revealed.savings ? money(walletTotal) : HIDDEN}</div>
            <small>
              {wallets.length} account{wallets.length !== 1 ? "s" : ""}
              {walletLastUpdated && <span style={{ marginLeft: 6 }}>· as of {walletLastUpdated}</span>}
            </small>
          </div>
        )}

        {/* Net take-home / Combined expenses */}
        {latestDecIncome && navPrefs.salary !== false ? (
          <div className="card kpi" style={{ cursor: "pointer" }} onClick={() => onView("salary")}>
            <div className="label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Net take-home</span>
              <EyeBtn visible={!!revealed.salary} onToggle={toggle("salary")} />
            </div>
            <div className="value">{revealed.salary ? money(latestDecIncome.amount) : HIDDEN}</div>
            <small>Dec {latestDecIncome.label} actual income</small>
          </div>
        ) : salaryNet && navPrefs.salary !== false ? (
          <div className="card kpi" style={{ cursor: "pointer" }} onClick={() => onView("salary")}>
            <div className="label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>{salaryNet.hasNet ? "Net take-home" : "Current salary"}</span>
              <EyeBtn visible={!!revealed.salary} onToggle={toggle("salary")} />
            </div>
            <div className="value">{revealed.salary ? money(salaryNet.net) : HIDDEN}</div>
            <small>monthly</small>
          </div>
        ) : (navPrefs.personal !== false || navPrefs["shared-house"] !== false) && (
          <div className="card kpi" style={{ cursor: "pointer" }} onClick={() => onView("personal")}>
            <div className="label" style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span>Combined expenses</span>
              <EyeBtn visible={!!revealed.combined} onToggle={toggle("combined")} />
            </div>
            <div className="value">{revealed.combined ? money(personalTotal + sharedTotal) : HIDDEN}</div>
            <small>personal + shared</small>
          </div>
        )}
      </div>

      {/* ── Credit card reminders — only unpaid cards ── */}
      {navPrefs.creditcards !== false && cards.length > 0 && (
        <div style={{ marginBottom: 28 }}>
          <SectionDivider label="Pending Credit Card Payments" />
          {ccReminders.length === 0 ? (
            <div className="card">
              <div className="empty" style={{ padding: "20px 16px" }}>
                <div style={{ fontWeight: 600, marginBottom: 4, color: "var(--good)" }}>✓ All cards paid</div>
                <div style={{ fontSize: 12, color: "var(--muted)" }}>No outstanding credit card payments this cycle.</div>
              </div>
            </div>
          ) : (
            <div className="card dash-section-card">
              <div className="section-header dash-section-head" style={{ cursor: "pointer" }} onClick={() => onView("creditcards")}>
                <h2>{ccReminders.length} card{ccReminders.length !== 1 ? "s" : ""} pending payment</h2>
                <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 12, color: "var(--accent)", fontWeight: 600 }}>
                  Manage <IconChevronRight size={13} />
                </div>
              </div>
              {ccReminders.map(({ card, payment }) => (
                <CcRow key={card.id} card={card} payment={payment} onGo={() => onView("creditcards")} />
              ))}
            </div>
          )}
        </div>
      )}

      {/* ── Quick Access ── */}
      <div>
        <SectionDivider label="Quick Access" />

        {["budget","creditcards","loans","debts","personal","salary","shared-house","subscriptions","travel"].some(k => navPrefs[k] !== false) && (
          <>
            <div className="home-sub-label">Finance</div>
            <div className="home-quick-grid" style={{ marginBottom: 24 }}>
              {navPrefs.personal      !== false && <QuickTile icon={<IconTransactions size={18}/>} title="Personal"        sub="Expenses & transactions"        accent="#4a5adf"  onClick={() => onView("personal")}       />}
              {navPrefs["shared-house"] !== false && <QuickTile icon={<IconHouse size={18}/>}      title="Shared House"    sub="Bills & shared costs"            accent="#0e7cc4"  onClick={() => onView("shared-house")}  />}
              {navPrefs.salary        !== false && <QuickTile icon={<IconSalary size={18}/>}       title="Salary"          sub="Income & progression"            accent="#0f9d6e"  onClick={() => onView("salary")}        />}
              {navPrefs.creditcards   !== false && <QuickTile icon={<IconCreditCard size={18}/>}   title="Credit Cards"    sub="SOA payments & rewards"          accent="#be123c"  onClick={() => onView("creditcards")}   />}
              {navPrefs.budget        !== false && <QuickTile icon={<IconBudget size={18}/>}       title="Debit / Savings" sub="Account balances"                accent="#0d9488"  onClick={() => onView("budget")}        />}
              {navPrefs.loans         !== false && <QuickTile icon={<IconLoan size={18}/>}         title="Loans"           sub="Installments & payoff"           accent="#d97706"  onClick={() => onView("loans")}         />}
              {navPrefs.debts         !== false && <QuickTile icon={<IconDebt size={18}/>}         title="Owed to Me"      sub="Track debts & repayments"        accent="#7c3aed"  onClick={() => onView("debts")}         />}
              {navPrefs.subscriptions !== false && <QuickTile icon={<IconSubscription size={18}/>} title="Subscriptions"   sub="Recurring services & billing"    accent="#6366f1"  onClick={() => onView("subscriptions")} />}
              {navPrefs.travel        !== false && <QuickTile icon={<IconTravel size={18}/>}       title="Travel"          sub="Trips & group expenses"          accent="#e11d63"  onClick={() => onView("travel")}        />}
            </div>
          </>
        )}

        {["calendar","dailyreport","focustools","notes","notebook","tasks","timelog"].some(k => navPrefs[k] !== false) && (
          <>
            <div className="home-sub-label">Productivity</div>
            <div className="home-quick-grid">
              {navPrefs.calendar    !== false && <QuickTile icon={<IconCalendar    size={18}/>} title="Calendar"     sub="All-in-one schedule & event planner"      accent="#0288D1" onClick={() => onView("calendar")}    />}
              {navPrefs.dailyreport !== false && <QuickTile icon={<IconDailyReport size={18}/>} title="Daily Report" sub="Journal your work, tasks & hours daily"   accent="#00897B" onClick={() => onView("dailyreport")} />}
              {navPrefs.focustools  !== false && <QuickTile icon={<IconFocusTools  size={18}/>} title="Focus Tools"  sub="Stopwatch, Pomodoro & countdown timer"    accent="#6366f1" onClick={() => onView("focustools")}  />}
              {navPrefs.notes       !== false && <QuickTile icon={<IconNotes       size={18}/>} title="Notes"        sub="Quick capture for ideas & reminders"      accent="#7B1FA2" onClick={() => onView("notes")}       />}
              {navPrefs.notebook    !== false && <QuickTile icon={<IconNotebook    size={18}/>} title="Notebook"     sub="Rich text editor with multiple notebooks" accent="#10B981" onClick={() => onView("notebook")}    />}
              {navPrefs.tasks       !== false && <QuickTile icon={<IconTask        size={18}/>} title="Tasks"        sub="Visual sticky-note to-do board"           accent="#F57C00" onClick={() => onView("tasks")}       />}
              {navPrefs.timelog     !== false && <QuickTile icon={<IconTimelog     size={18}/>} title="Time Log"     sub="Badge-style clock in & out tracker"       accent="#e11d48" onClick={() => onView("timelog")}     />}
            </div>
          </>
        )}
      </div>

    </div>
  );
}
