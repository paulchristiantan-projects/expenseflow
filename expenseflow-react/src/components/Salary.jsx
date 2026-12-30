import { useState, useMemo, useEffect, useRef } from "react";
import { money, monthlySalary, salaryProgression, todayISO } from "../helpers";
import { estimatePHDeductions } from "../phDeductions";
import { IconPlus, IconEdit, IconTrash, IconClose, IconSalary, IconImport } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./Toast";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const FREQUENCIES = [
  { value: "monthly",  label: "Monthly" },
  { value: "annual",   label: "Annual" },
  { value: "biweekly", label: "Bi-weekly" },
  { value: "weekly",   label: "Weekly" },
  { value: "hourly",   label: "Hourly" },
];

const CHANGE_TYPES = ["Raise", "Promotion", "New job", "Adjustment", "Bonus base"];

// ─── Eye icon (open / closed) ─────────────────────────────────────────────────
function EyeIcon({ visible, size = 14 }) {
  if (visible) return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7z"/>
      <circle cx="12" cy="12" r="3"/>
    </svg>
  );
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"/>
      <line x1="1" y1="1" x2="23" y2="23"/>
    </svg>
  );
}

// ─── Salary Progression modal ─────────────────────────────────────────────────
function SalaryModal({ initial, onSave, onClose }) {
  const [amount, setAmount]         = useState(initial?.amount != null ? String(initial.amount) : "");
  const [allowance, setAllowance]   = useState(initial?.allowance != null ? String(initial.allowance) : "");
  const [allowanceFreq, setAllowanceFreq] = useState(initial?.allowanceFreq ?? "monthly");
  const [allowanceLabel, setAllowanceLabel] = useState(initial?.allowanceLabel ?? "");
  const [allowanceTaxable, setAllowanceTaxable] = useState(initial?.allowanceTaxable !== false);
  const [sss, setSss]               = useState(initial?.sss != null ? String(initial.sss) : "");
  const [philhealth, setPhilhealth] = useState(initial?.philhealth != null ? String(initial.philhealth) : "");
  const [pagibig, setPagibig]       = useState(initial?.pagibig != null ? String(initial.pagibig) : "");
  const [tax, setTax]               = useState(initial?.tax != null ? String(initial.tax) : "");
  const [effectiveDate, setDate]    = useState(initial?.effectiveDate ?? todayISO());
  const [frequency, setFrequency]   = useState(initial?.frequency ?? "annual");
  const [employer, setEmployer]     = useState(initial?.employer ?? "");
  const [title, setTitle]           = useState(initial?.title ?? "");
  const [changeType, setChangeType] = useState(initial?.changeType ?? "");
  const [note, setNote]             = useState(initial?.note ?? "");
  const [busy, setBusy]             = useState(false);
  const [err, setErr]               = useState("");
  const [estNote, setEstNote]       = useState("");

  function autoEstimate() {
    const baseMonthly  = monthlySalary(Number(amount) || 0, frequency);
    const allowMonthly = monthlySalary(Number(allowance) || 0, allowanceFreq);
    if (!(baseMonthly + allowMonthly > 0)) { setErr("Enter an amount first so I can estimate the deductions."); return; }
    const est = estimatePHDeductions(baseMonthly, effectiveDate, allowMonthly, allowanceTaxable);
    const perFreq = (monthlyVal) => {
      switch (frequency) {
        case "annual":   return monthlyVal * 12;
        case "biweekly": return (monthlyVal * 12) / 26;
        case "weekly":   return (monthlyVal * 12) / 52;
        case "hourly":   return monthlyVal / 160;
        default:         return monthlyVal;
      }
    };
    const r2 = (n) => Math.round(n * 100) / 100;
    setSss(String(r2(perFreq(est.sss))));
    setPhilhealth(String(r2(perFreq(est.philhealth))));
    setPagibig(String(r2(perFreq(est.pagibig))));
    setTax(String(r2(perFreq(est.tax))));
    setErr("");
    setEstNote(`Estimated using ${est.year} PH rates${allowMonthly > 0 ? ` (contributions on basic pay; tax on basic${allowanceTaxable ? " + allowance" : ", allowance excluded"})` : ""}. Adjust to match your payslip if needed.`);
  }

  async function submit(e) {
    e.preventDefault();
    if (!(Number(amount) > 0)) { setErr("Enter a salary amount greater than zero."); return; }
    if (!effectiveDate)        { setErr("Pick the date this salary takes effect."); return; }
    setBusy(true);
    try {
      await onSave({
        amount: Number(amount),
        allowance: Number(allowance) || 0,
        allowanceFreq,
        allowanceLabel: allowanceLabel.trim(),
        allowanceTaxable,
        sss: Number(sss) || 0,
        philhealth: Number(philhealth) || 0,
        pagibig: Number(pagibig) || 0,
        tax: Number(tax) || 0,
        effectiveDate, frequency,
        employer: employer.trim(), title: title.trim(),
        changeType, note: note.trim(),
      });
      onClose();
    } catch (e2) {
      setErr("Could not save: " + (e2?.message || "unknown error"));
      setBusy(false);
    }
  }

  return (
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(480px, 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>{initial ? "Edit salary entry" : "Add salary entry"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }} aria-label="Close"><IconClose /></button>
        </div>

        {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}

        <form onSubmit={submit}>
          <div className="formgrid">
            <div className="field">
              <label>Amount (PHP)</label>
              <input type="number" step="0.01" min="0" autoFocus value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" />
              {Number(amount) > 0 && frequency !== "monthly" && (
                <small style={{ color: "var(--muted)", fontSize: 11 }}>≈ {money(monthlySalary(Number(amount), frequency))}/mo</small>
              )}
            </div>
            <div className="field">
              <label>Pay rate</label>
              <select value={frequency} onChange={(e) => setFrequency(e.target.value)}>
                {FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Effective date</label>
              <input type="date" value={effectiveDate} onChange={(e) => setDate(e.target.value)} />
            </div>
            <div className="field">
              <label>Change type</label>
              <select value={changeType} onChange={(e) => setChangeType(e.target.value)}>
                <option value="">—</option>
                {CHANGE_TYPES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </div>
            <div className="field">
              <label>Allowance (PHP, optional)</label>
              <input type="number" step="0.01" min="0" value={allowance} onChange={(e) => setAllowance(e.target.value)} placeholder="0.00" />
              {Number(allowance) > 0 && allowanceFreq !== "monthly" && (
                <small style={{ color: "var(--muted)", fontSize: 11 }}>≈ {money(monthlySalary(Number(allowance), allowanceFreq))}/mo</small>
              )}
            </div>
            <div className="field">
              <label>Allowance rate</label>
              <select value={allowanceFreq} onChange={(e) => setAllowanceFreq(e.target.value)}>
                {FREQUENCIES.map((f) => <option key={f.value} value={f.value}>{f.label}</option>)}
              </select>
            </div>
            <div className="field full">
              <label>Allowance type</label>
              <input value={allowanceLabel} onChange={(e) => setAllowanceLabel(e.target.value)} placeholder="e.g. Transport, Meal, Housing" />
            </div>
            <div className="field full">
              <label style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", fontWeight: 500 }}>
                <input
                  type="checkbox"
                  checked={allowanceTaxable}
                  onChange={(e) => setAllowanceTaxable(e.target.checked)}
                  style={{ width: "auto", margin: 0 }}
                />
                Allowance is taxable (included in withholding tax base)
              </label>
              <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 4 }}>
                Uncheck only for non-taxable / de-minimis allowances. Statutory contributions are always based on basic pay.
              </div>
            </div>

            <div className="field full">
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, flexWrap: "wrap" }}>
                <label style={{ fontSize: 12, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em", margin: 0 }}>
                  Government-mandated deductions ({(FREQUENCIES.find((f) => f.value === frequency) || {}).label?.toLowerCase() || "per period"})
                </label>
                <button type="button" className="btn secondary" style={{ fontSize: 12, padding: "5px 10px" }} onClick={autoEstimate}>
                  Auto-estimate (PH)
                </button>
              </div>
              {estNote && <div style={{ fontSize: 11, color: "var(--muted)", marginTop: 6 }}>{estNote}</div>}
            </div>
            <div className="field">
              <label>SSS</label>
              <input type="number" step="0.01" min="0" value={sss} onChange={(e) => setSss(e.target.value)} placeholder="0.00" />
            </div>
            <div className="field">
              <label>PhilHealth</label>
              <input type="number" step="0.01" min="0" value={philhealth} onChange={(e) => setPhilhealth(e.target.value)} placeholder="0.00" />
            </div>
            <div className="field">
              <label>Pag-IBIG</label>
              <input type="number" step="0.01" min="0" value={pagibig} onChange={(e) => setPagibig(e.target.value)} placeholder="0.00" />
            </div>
            <div className="field">
              <label>Withholding tax</label>
              <input type="number" step="0.01" min="0" value={tax} onChange={(e) => setTax(e.target.value)} placeholder="0.00" />
            </div>

            <div className="field full">
              <label>Employer (optional)</label>
              <input value={employer} onChange={(e) => setEmployer(e.target.value)} placeholder="e.g. Acme Corp" />
            </div>
            <div className="field full">
              <label>Job title (optional)</label>
              <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g. Senior Engineer" />
            </div>
            <div className="field full">
              <label>Note (optional)</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. annual merit increase" />
            </div>
            {Number(amount) > 0 && (() => {
              const mBase  = monthlySalary(Number(amount), frequency);
              const mAllow = monthlySalary(Number(allowance) || 0, allowanceFreq);
              const mDed   = monthlySalary(Number(sss) || 0, frequency) + monthlySalary(Number(philhealth) || 0, frequency)
                           + monthlySalary(Number(pagibig) || 0, frequency) + monthlySalary(Number(tax) || 0, frequency);
              const mNet   = mBase + mAllow - mDed;
              return (
                <div className="field full">
                  <div style={{ display: "flex", flexDirection: "column", gap: 4, fontSize: 12.5, background: "var(--accent-bg)", borderRadius: 8, padding: "10px 12px" }}>
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--muted)" }}>Basic / month</span>
                      <span style={{ fontWeight: 700 }}>{money(mBase)}</span>
                    </div>
                    {mAllow > 0 && (
                      <div style={{ display: "flex", justifyContent: "space-between" }}>
                        <span style={{ color: "var(--muted)" }}>Allowance / month{allowanceTaxable ? "" : " (non-taxable)"}</span>
                        <span style={{ fontWeight: 700 }}>{money(mAllow)}</span>
                      </div>
                    )}
                    <div style={{ display: "flex", justifyContent: "space-between" }}>
                      <span style={{ color: "var(--muted)" }}>Deductions / month</span>
                      <span style={{ fontWeight: 700, color: "var(--danger)" }}>− {money(mDed)}</span>
                    </div>
                    <div style={{ display: "flex", justifyContent: "space-between", borderTop: "1px solid var(--accent-soft)", paddingTop: 4, marginTop: 2 }}>
                      <span style={{ color: "var(--text)", fontWeight: 700 }}>Net take-home</span>
                      <span style={{ fontWeight: 800, color: "var(--accent)" }}>{money(mNet)}</span>
                    </div>
                  </div>
                </div>
              );
            })()}
          </div>
          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn primary" disabled={busy}>{busy ? "Saving…" : initial ? "Save changes" : "Add entry"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Actual Income modal ──────────────────────────────────────────────────────
function IncomeModal({ initial, defaultMonth, onSave, onClose }) {
  const [month,  setMonth]  = useState(initial?.month  ?? defaultMonth ?? "");
  const [amount, setAmount] = useState(initial?.amount ? String(initial.amount) : "");
  const [note,   setNote]   = useState(initial?.note   ?? "");
  const [busy,   setBusy]   = useState(false);
  const [err,    setErr]    = useState("");

  async function submit(e) {
    e.preventDefault();
    if (!month)                    { setErr("Select a month.");                       return; }
    if (!(Number(amount) > 0))     { setErr("Enter an amount greater than zero.");    return; }
    setBusy(true);
    try {
      await onSave({ month, amount: Number(amount), note: note.trim() });
      onClose();
    } catch (e2) {
      setErr("Could not save: " + (e2?.message || "unknown error"));
      setBusy(false);
    }
  }

  return (
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(380px, 100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0 }}>{initial ? "Edit income entry" : "Add income entry"}</h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }} aria-label="Close">
            <IconClose />
          </button>
        </div>
        {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}
        <form onSubmit={submit}>
          <div className="formgrid">
            <div className="field full">
              <label>Month</label>
              <input type="month" value={month} onChange={(e) => setMonth(e.target.value)} autoFocus={!initial} />
            </div>
            <div className="field full">
              <label>Amount (PHP)</label>
              <input
                type="number" step="0.01" min="0"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus={!!initial}
              />
            </div>
            <div className="field full">
              <label>Note (optional)</label>
              <input value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. includes 13th month pay" />
            </div>
          </div>
          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
            <button type="submit" className="btn primary" disabled={busy}>
              {busy ? "Saving…" : initial ? "Save changes" : "Add entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

// ─── Bulk income parser ───────────────────────────────────────────────────────
const MONTH_MAP = {
  january: 1, february: 2, march: 3, april: 4, may: 5, june: 6,
  july: 7, august: 8, september: 9, october: 10, november: 11, december: 12,
};

function parseBulkIncome(text, year) {
  const rows = [];
  let currentMonthNum = null;
  let breakdown = [];

  function flush() {
    if (currentMonthNum === null || breakdown.length === 0) return;
    const total = Math.round(breakdown.reduce((s, v) => s + v, 0) * 100) / 100;
    if (total > 0) {
      rows.push({
        month: `${year}-${String(currentMonthNum).padStart(2, "0")}`,
        amount: total,
        breakdown: [...breakdown],
      });
    }
    currentMonthNum = null;
    breakdown = [];
  }

  for (const rawLine of text.split("\n")) {
    const line = rawLine.trim();
    if (!line) continue;

    const monthNum = MONTH_MAP[line.toLowerCase()];
    if (monthNum) { flush(); currentMonthNum = monthNum; breakdown = []; continue; }

    // Parse as a number — strip commas, spaces, currency symbols
    const num = parseFloat(line.replace(/[₱,\s]/g, ""));
    if (!isNaN(num) && num > 0 && currentMonthNum !== null) {
      breakdown.push(Math.round(num * 100) / 100);
    }
  }
  flush();
  return rows;
}

// ─── Bulk income modal ────────────────────────────────────────────────────────
function BulkIncomeModal({ onImport, onClose, existingMonths }) {
  const [year, setYear]   = useState(String(new Date().getFullYear()));
  const [text, setText]   = useState("");
  const [busy, setBusy]   = useState(false);
  const [err,  setErr]    = useState("");

  const parsed = useMemo(() => (text.trim() ? parseBulkIncome(text, year) : []), [text, year]);
  const toImport = useMemo(() => parsed.filter((p) => !existingMonths.has(p.month)), [parsed, existingMonths]);
  const dupCount = parsed.length - toImport.length;

  async function submit() {
    if (toImport.length === 0) { setErr("No new months to import."); return; }
    setBusy(true);
    try { await onImport(toImport); onClose(); }
    catch (e) { setErr("Import failed: " + (e?.message || "unknown error")); setBusy(false); }
  }

  return (
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(580px, 100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", padding: "20px 20px 0" }}>
        {/* Header */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16, flexShrink: 0 }}>
          <div>
            <h2 style={{ margin: 0 }}>Bulk Import Income</h2>
            <p style={{ margin: "3px 0 0", fontSize: 12, color: "var(--muted)" }}>
              Paste month names followed by payslip amounts — multiple amounts per month are summed automatically.
            </p>
          </div>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4, flexShrink: 0 }} aria-label="Close">
            <IconClose />
          </button>
        </div>

        {/* Scrollable body */}
        <div style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: 4 }}>
          {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}

          <div className="formgrid">
            <div className="field" style={{ maxWidth: 160 }}>
              <label>Year</label>
              <input type="number" value={year} min="2000" max="2100" onChange={(e) => setYear(e.target.value)} />
            </div>
            <div className="field full">
              <label>Income data</label>
              <textarea
                value={text}
                onChange={(e) => { setText(e.target.value); setErr(""); }}
                placeholder={"January\n28,088.24\n67,052.76\n\nFebruary\n26,104.24\n22,716.91"}
                style={{ minHeight: 160, fontFamily: "var(--font-mono, monospace)", fontSize: 13, resize: "vertical" }}
                autoFocus
              />
              <small style={{ color: "var(--muted)", fontSize: 11 }}>
                Month name on its own line, then one or more amounts below it.
              </small>
            </div>
          </div>

          {/* Live preview */}
          {parsed.length > 0 && (
            <div style={{ marginTop: 16 }}>
              <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>
                Preview — {parsed.length} month{parsed.length !== 1 ? "s" : ""} parsed
                {dupCount > 0 && <span style={{ color: "var(--danger)", marginLeft: 8 }}>{dupCount} already exist (will skip)</span>}
              </div>
              <div className="card income-table">
                <div className="income-col-head" style={{ gridTemplateColumns: "120px 1fr 120px" }}>
                  <span><em className="income-col-type">Aa</em> Month</span>
                  <span>Breakdown</span>
                  <span style={{ textAlign: "right" }}><em className="income-col-type">#</em> Total</span>
                </div>
                {parsed.map((p) => {
                  const isDup   = existingMonths.has(p.month);
                  const mLabel  = new Date(p.month + "-01").toLocaleString("en-US", { month: "long" });
                  return (
                    <div key={p.month} className={`income-entry-row${isDup ? " income-entry-row--empty" : ""}`}
                      style={{ gridTemplateColumns: "120px 1fr 120px" }}>
                      <div className="income-entry-month">
                        <span className="income-page-icon"><IconPage /></span>
                        <span>{mLabel}</span>
                      </div>
                      <div style={{ fontSize: 11.5, color: "var(--muted)", paddingRight: 12 }}>
                        {p.breakdown.map((v) => money(v)).join(" + ")}
                        {isDup && <span style={{ marginLeft: 6, fontStyle: "italic" }}>(exists)</span>}
                      </div>
                      <div className="income-entry-right">
                        <span className="income-entry-amt" style={{ color: isDup ? "var(--muted)" : "var(--accent)", minWidth: 0 }}>
                          {money(p.amount)}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="modalactions" style={{ borderTop: "1px solid var(--line)", margin: "0 -20px", padding: "12px 20px", flexShrink: 0 }}>
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button type="button" className="btn primary" onClick={submit} disabled={busy || toImport.length === 0}>
            {busy ? "Importing…" : toImport.length > 0 ? `Import ${toImport.length} month${toImport.length !== 1 ? "s" : ""}` : "Nothing to import"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Growth pill (Salary Progression) ────────────────────────────────────────
function GrowthPill({ pct }) {
  if (pct == null) {
    return <span style={{ fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20, color: "var(--muted)", background: "var(--accent-bg)" }}>Starting point</span>;
  }
  const up = pct >= 0;
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "3px 10px", borderRadius: 20,
      color: up ? "var(--good)" : "var(--danger)",
      background: up ? "var(--good-bg, #e6f7ef)" : "#fdeaea",
    }}>
      {up ? "↑" : "↓"} {Math.abs(pct).toFixed(1)}%
    </span>
  );
}

function dateLabel(iso) {
  if (!iso) return "—";
  return new Date(iso + "T00:00:00").toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
}

// ─── Salary Progression row (premium redesign) ───────────────────────────────
function SalaryRow({ entry, isLatest, onEdit, onDelete, showSalary }) {
  const freqLabel = (FREQUENCIES.find((f) => f.value === entry.frequency) || {}).label || "Monthly";
  return (
    <div
      className="salary-entry-card"
      style={{ borderLeftColor: isLatest ? "var(--accent)" : "var(--accent-soft)" }}
    >
      {/* ── Top: amount + badges + actions ── */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, flexWrap: "wrap" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
          <span style={{ fontWeight: 800, fontSize: 20, letterSpacing: "-.02em" }}>
            {showSalary ? money(entry.amount) : "•••••"}
          </span>
          <span style={{ fontSize: 12, color: "var(--muted)" }}>/ {freqLabel.toLowerCase()}</span>
          {entry.allowance > 0 && (
            <span style={{ fontSize: 11, fontWeight: 600, color: "var(--accent)", background: "var(--accent-bg)", padding: "2px 8px", borderRadius: 20 }}>
              + {showSalary ? money(entry.allowance) : "•••••"} {entry.allowanceLabel || "allowance"}
            </span>
          )}
          {isLatest && (
            <span style={{ fontSize: 10, fontWeight: 700, color: "#fff", background: "var(--accent)", padding: "2px 8px", borderRadius: 20, letterSpacing: ".04em" }}>
              CURRENT
            </span>
          )}
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexShrink: 0 }}>
          <GrowthPill pct={entry.growthPct} />
          <button className="tx-delete-btn" title="Edit"   onClick={() => onEdit(entry)}><IconEdit  size={14}/></button>
          <button className="tx-delete-btn" title="Delete" onClick={() => onDelete(entry)}><IconTrash size={14}/></button>
        </div>
      </div>

      {/* ── Meta: date · change type · title · employer · growth amount ── */}
      <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, color: "var(--muted)" }}>{dateLabel(entry.effectiveDate)}</span>
        {entry.changeType && (
          <span style={{ fontSize: 11, fontWeight: 600, color: "var(--muted)", background: "var(--accent-bg)", padding: "1px 7px", borderRadius: 10 }}>
            {entry.changeType}
          </span>
        )}
        {entry.title    && <span style={{ fontSize: 12, color: "var(--muted)" }}>· {entry.title}</span>}
        {entry.employer && <span style={{ fontSize: 12, color: "var(--muted)" }}>· {entry.employer}</span>}
        {entry.growthAmount != null && entry.growthAmount !== 0 && (
          <span style={{ fontSize: 11, fontWeight: 700, color: entry.growthAmount > 0 ? "var(--good)" : "var(--danger)", marginLeft: 2 }}>
            {showSalary
              ? `${entry.growthAmount > 0 ? "+" : ""}${money(entry.growthAmount)}/mo`
              : "•••"}
          </span>
        )}
      </div>

      {/* ── Net breakdown (only if deductions present) ── */}
      {entry.monthlyDeductions > 0 && (
        <div style={{ display: "flex", alignItems: "center", gap: 20, flexWrap: "wrap", paddingTop: 10, borderTop: "1px solid var(--line)" }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".05em" }}>
              Net take-home
            </div>
            <div style={{ fontSize: 15, fontWeight: 800, color: "var(--accent)" }}>
              {showSalary ? money(entry.monthlyNet) : "•••••"}
              <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 500 }}>/mo</span>
            </div>
          </div>
          {showSalary && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: "3px 12px", fontSize: 11, color: "var(--muted)" }}>
              {entry.monthlySSS        > 0 && <span>SSS {money(entry.monthlySSS)}</span>}
              {entry.monthlyPhilhealth > 0 && <span>PhilHealth {money(entry.monthlyPhilhealth)}</span>}
              {entry.monthlyPagibig    > 0 && <span>Pag-IBIG {money(entry.monthlyPagibig)}</span>}
              {entry.monthlyTax        > 0 && <span>Tax {money(entry.monthlyTax)}</span>}
            </div>
          )}
        </div>
      )}

      {entry.note && <div style={{ fontSize: 12, color: "var(--muted)", fontStyle: "italic" }}>{entry.note}</div>}
    </div>
  );
}

// ─── Page / document icon (Notion-style row indicator) ───────────────────────
function IconPage({ size = 13 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 13 13" fill="none"
      stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M2 1.5h5.5L10.5 4.5V11.5a.8.8 0 0 1-.8.8H2.8a.8.8 0 0 1-.8-.8V2.3a.8.8 0 0 1 .8-.8z"/>
      <path d="M7.5 1.5V5h3"/>
    </svg>
  );
}

// ─── Year income table (premium redesign) ────────────────────────────────────
function YearIncomeTable({ year, entries, onAdd, onEdit, onDelete, showSalary }) {
  const monthMap = useMemo(() => {
    const m = {};
    entries.forEach((e) => { m[e.month] = e; });
    return m;
  }, [entries]);

  const total = entries.reduce((s, e) => s + (Number(e.amount) || 0), 0);

  return (
    <div className="card income-yr-card">
      {/* ── Year header ── */}
      <div className="income-yr-head">
        <div className="income-yr-left">
          <span className="income-yr-dot" />
          <div>
            <div className="income-yr-num">{year}</div>
            <div className="income-yr-sub">{entries.length} of 12 months recorded</div>
          </div>
        </div>
        {total > 0 && (
          <div className="income-yr-right">
            <div className="income-yr-sum-label">Year Total</div>
            <div className="income-yr-sum-val">{showSalary ? money(total) : "•••••"}</div>
          </div>
        )}
      </div>

      {/* ── Month rows (December → January) ── */}
      {[...MONTH_NAMES].reverse().map((name, i) => {
        const monthIndex = 11 - i;
        const monthKey   = `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
        const entry      = monthMap[monthKey];

        return (
          <div key={monthKey} className={`income-mth-row${!entry ? " income-mth-row--empty" : ""}`}>
            {/* Month name + indicator dot */}
            <div className="income-mth-name">
              <span className="income-mth-indicator" />
              <span className="income-mth-label">{name}</span>
            </div>

            {/* Amount */}
            <div className="income-mth-amount">
              {entry
                ? <span className="income-mth-amt">{showSalary ? money(entry.amount) : "•••••"}</span>
                : <span className="income-mth-dash">—</span>}
            </div>

            {/* Actions */}
            <div className="income-mth-actions">
              {entry ? (
                <>
                  <button className="tx-delete-btn" title="Edit"   onClick={() => onEdit(entry)}><IconEdit  size={13}/></button>
                  <button className="tx-delete-btn" title="Delete" onClick={() => onDelete(entry)}><IconTrash size={13}/></button>
                </>
              ) : (
                <button className="tx-delete-btn income-mth-add-btn"
                  title={`Add income for ${name} ${year}`}
                  onClick={() => onAdd(monthKey)}>
                  <IconPlus size={13}/>
                </button>
              )}
            </div>
          </div>
        );
      })}

      {/* ── Year total footer ── */}
      {total > 0 && (
        <div className="income-yr-footer">
          <span>Total · {entries.length} month{entries.length !== 1 ? "s" : ""}</span>
          <span className="income-yr-footer-val">{showSalary ? money(total) : "•••••"}</span>
        </div>
      )}
    </div>
  );
}
// ─── Actual Income tab ────────────────────────────────────────────────────────
function ActualIncomeTab({ actualIncome, onAdd, onUpdate, onDelete, onBatchSeed, addRef, bulkRef, showSalary }) {
  const [modalOpen,     setModalOpen]     = useState(false);
  const [editing,       setEditing]       = useState(null);
  const [defaultMonth,  setDefaultMonth]  = useState("");
  const [pendingDelete, setPendingDelete] = useState(null);
  const [bulkOpen,      setBulkOpen]      = useState(false);
  const toast = useToast();

  // Expose handlers to parent via refs so it can trigger them from the tab bar
  useEffect(() => {
    if (addRef)  addRef.current  = (month = "") => { setEditing(null); setDefaultMonth(month); setModalOpen(true); };
    if (bulkRef) bulkRef.current = ()            => setBulkOpen(true);
  }, [addRef, bulkRef]);

  const currentYear = String(new Date().getFullYear());

  const existingMonths = useMemo(
    () => new Set(actualIncome.map((e) => e.month)),
    [actualIncome],
  );

  // Group by year (newest first), always include current year
  const byYear = useMemo(() => {
    const map = new Map();
    actualIncome.forEach((entry) => {
      const yr = entry.month.slice(0, 4);
      if (!map.has(yr)) map.set(yr, []);
      map.get(yr).push(entry);
    });
    if (!map.has(currentYear)) map.set(currentYear, []);
    return [...map.entries()].sort((a, b) => b[0].localeCompare(a[0]));
  }, [actualIncome, currentYear]);

  // KPI stats
  const stats = useMemo(() => {
    if (actualIncome.length === 0) return null;

    const grandTotal = actualIncome.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    // This year total
    const thisYearEntries = actualIncome.filter((e) => e.month.startsWith(currentYear));
    const thisYearTotal   = thisYearEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);

    // Previous year total (for YoY)
    const prevYear        = String(Number(currentYear) - 1);
    const prevYearEntries = actualIncome.filter((e) => e.month.startsWith(prevYear));
    const prevYearTotal   = prevYearEntries.reduce((s, e) => s + (Number(e.amount) || 0), 0);
    const yoyPct = prevYearTotal > 0
      ? ((thisYearTotal - prevYearTotal) / prevYearTotal) * 100
      : null;

    // Best single month
    const best = actualIncome.reduce((a, b) =>
      (Number(b.amount) || 0) > (Number(a.amount) || 0) ? b : a, actualIncome[0]);
    const bestLabel = best
      ? new Date(best.month + "-01").toLocaleString("en-US", { month: "short", year: "numeric" })
      : null;

    return { grandTotal, thisYearTotal, thisYearCount: thisYearEntries.length, yoyPct, best, bestLabel, totalMonths: actualIncome.length };
  }, [actualIncome, currentYear]);

  function openAdd(month = "") {
    setEditing(null);
    setDefaultMonth(month);
    setModalOpen(true);
  }

  function openEdit(entry) {
    setEditing(entry);
    setDefaultMonth(entry.month);
    setModalOpen(true);
  }

  async function handleSave(data) {
    if (editing) { await onUpdate(editing.id, data); toast.success("Income entry updated."); }
    else         { await onAdd(data);                toast.success("Income entry added."); }
  }

  async function handleBulkImport(rows) {
    await onBatchSeed(rows.map((r) => ({ month: r.month, amount: r.amount })));
    toast.success(`Imported ${rows.length} month${rows.length !== 1 ? "s" : ""}.`);
  }

  async function confirmDelete() {
    const e = pendingDelete;
    setPendingDelete(null);
    try { await onDelete(e.id); toast.success("Entry removed."); }
    catch (err) { toast.error("Delete failed: " + err.message); }
  }

  return (
    <>
      {/* ── KPI strip ── */}
      {stats && (
        <div className="grid income-kpis" style={{ marginBottom: 20 }}>
          <div className="card kpi">
            <div className="label">{currentYear} total</div>
            <div className="value">{showSalary ? money(stats.thisYearTotal) : "₱•••••"}</div>
            <small>
              {stats.thisYearCount} month{stats.thisYearCount !== 1 ? "s" : ""}
              {stats.yoyPct != null && showSalary && (
                <span style={{ marginLeft: 6, fontWeight: 700, color: stats.yoyPct >= 0 ? "var(--good)" : "var(--danger)" }}>
                  {stats.yoyPct >= 0 ? "▲" : "▼"} {Math.abs(stats.yoyPct).toFixed(1)}% YoY
                </span>
              )}
            </small>
          </div>
          <div className="card kpi kpi-accent">
            <div className="label">Best month</div>
            <div className="value">{showSalary ? money(Number(stats.best?.amount) || 0) : "₱•••••"}</div>
            <small>{stats.bestLabel || "—"}</small>
          </div>
          <div className="card kpi">
            <div className="label">All-time total</div>
            <div className="value">{showSalary ? money(stats.grandTotal) : "₱•••••"}</div>
            <small>{stats.totalMonths} month{stats.totalMonths !== 1 ? "s" : ""} recorded</small>
          </div>
        </div>
      )}

      {/* ── Empty state ── */}
      {actualIncome.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ padding: "48px 20px" }}>
            <div style={{ marginBottom: 12, opacity: 0.4 }}><IconSalary size={40} /></div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>No income recorded yet</div>
            <div style={{ fontSize: 12, color: "var(--muted)" }}>
              Use the "Add month" button to log your monthly take-home pay.
            </div>
          </div>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          {byYear.map(([year, entries]) => (
            <YearIncomeTable
              key={year}
              year={year}
              entries={entries}
              onAdd={openAdd}
              onEdit={openEdit}
              onDelete={setPendingDelete}
              showSalary={showSalary}
            />
          ))}
        </div>
      )}

      {modalOpen && (
        <IncomeModal
          initial={editing}
          defaultMonth={defaultMonth}
          onSave={handleSave}
          onClose={() => { setModalOpen(false); setEditing(null); setDefaultMonth(""); }}
        />
      )}

      {bulkOpen && (
        <BulkIncomeModal
          existingMonths={existingMonths}
          onImport={handleBulkImport}
          onClose={() => setBulkOpen(false)}
        />
      )}

      <ConfirmDialog
        open={!!pendingDelete}
        danger
        title="Delete this income entry?"
        message="This removes the monthly income record. This cannot be undone."
        confirmLabel="Delete"
        onConfirm={confirmDelete}
        onCancel={() => setPendingDelete(null)}
      />
    </>
  );
}

// ─── Main Salary component ────────────────────────────────────────────────────
export default function Salary({ salaries, onAdd, onUpdate, onDelete, actualIncome, onAddIncome, onUpdateIncome, onDeleteIncome, onBatchSeedIncome }) {
  const [salaryTab, setSalaryTab] = useState(() => {
    const saved = localStorage.getItem("salaryTab");
    return ["progression", "income"].includes(saved) ? saved : "income";
  });
  const [modalOpen, setModalOpen]         = useState(false);
  const [editing, setEditing]             = useState(null);
  const [pendingDelete, setPendingDelete] = useState(null);
  const [showSalary, setShowSalary]       = useState(false);
  const toast = useToast();

  // Refs to call into ActualIncomeTab from the tab bar
  const incomeAddRef  = useRef(null);
  const incomeBulkRef = useRef(null);

  useEffect(() => { localStorage.setItem("salaryTab", salaryTab); }, [salaryTab]);

  const progression = useMemo(() => salaryProgression(salaries), [salaries]);
  const latest = progression[0] || null;

  const stats = useMemo(() => {
    if (progression.length === 0) return null;
    const first = progression[progression.length - 1];
    const totalGrowth = first.monthlyEquivalent > 0
      ? ((latest.monthlyEquivalent - first.monthlyEquivalent) / first.monthlyEquivalent) * 100
      : null;
    return {
      current: latest.monthlyEquivalent,
      base: latest.monthlyBase,
      allowance: latest.monthlyAllowance,
      gross: latest.monthlyGross,
      deductions: latest.monthlyDeductions,
      net: latest.monthlyNet,
      annual: latest.monthlyGross * 12,
      annualNet: latest.monthlyNet * 12,
      totalGrowth,
      raises: progression.length - 1,
    };
  }, [progression, latest]);

  function openAdd() { setEditing(null); setModalOpen(true); }
  function openEdit(s) { setEditing(s); setModalOpen(true); }

  async function handleSave(data) {
    if (editing) { await onUpdate(editing.id, data); toast.success("Salary entry updated."); }
    else { await onAdd(data); toast.success("Salary entry added."); }
  }

  async function confirmDelete() {
    const s = pendingDelete;
    setPendingDelete(null);
    try { await onDelete(s.id); toast.success("Entry removed."); }
    catch (e) { toast.error("Delete failed: " + e.message); }
  }

  return (
    <>
      {/* Page header */}
      <div className="salary-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Salary</h2>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>
            {salaryTab === "progression"
              ? "Log every pay change and watch your income grow over time."
              : "Track your monthly take-home pay across all years."}
          </p>
        </div>
        <button className="btn secondary" onClick={() => setShowSalary(p => !p)}
          style={{ display: "flex", alignItems: "center", gap: 6, flexShrink: 0 }}
          title={showSalary ? "Hide salary details" : "Show salary details"}>
          <EyeIcon visible={showSalary} size={14} />
          {showSalary ? "Hide all" : "Show all"}
        </button>
      </div>

      {/* Tab bar + right-aligned action buttons on the same row */}
      <div className="tab-actions-row">
        <div className="tab-bar">
          <button className={`tab-btn${salaryTab === "income" ? " active" : ""}`} onClick={() => setSalaryTab("income")}>
            Actual Income
          </button>
          <button className={`tab-btn${salaryTab === "progression" ? " active" : ""}`} onClick={() => setSalaryTab("progression")}>
            Salary Progression
          </button>
        </div>
        <div className="tab-bar-btns">
          {salaryTab === "income" && (
            <>
              <button className="btn secondary" onClick={() => incomeBulkRef.current?.()}>
                <IconImport size={14} /> Bulk Import
              </button>
              <button className="btn primary" onClick={() => incomeAddRef.current?.()}>
                <IconPlus /> Add month
              </button>
            </>
          )}
          {salaryTab === "progression" && (
            <button className="btn primary salary-add-btn" onClick={openAdd}>
              <IconPlus /> Add entry
            </button>
          )}
        </div>
      </div>

      {/* ── Salary Progression tab ── */}
      {salaryTab === "progression" && (
        <>
          {/* Current salary hero */}
          {latest && (
            <div style={{
              background: "var(--accent-bg)", border: "1px solid var(--accent-soft)",
              borderRadius: "var(--radius)", padding: "20px 24px", marginBottom: 18,
              display: "flex", justifyContent: "space-between", alignItems: "flex-start",
              gap: 16, flexWrap: "wrap",
            }}>
              <div>
                <div style={{ fontSize: 11, fontWeight: 700, color: "var(--accent)", textTransform: "uppercase", letterSpacing: ".06em", marginBottom: 8 }}>
                  Current salary
                </div>
                <div style={{ display: "flex", alignItems: "baseline", gap: 6, flexWrap: "wrap" }}>
                  <span style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-.03em" }}>
                    {showSalary ? money(latest.monthlyGross) : "•••••"}
                  </span>
                  <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 500 }}>/mo gross</span>
                </div>
                {latest.monthlyDeductions > 0 && (
                  <div style={{ fontSize: 13, color: "var(--muted)", marginTop: 6 }}>
                    Net take-home{" "}
                    <strong style={{ color: "var(--accent)", fontWeight: 800 }}>
                      {showSalary ? money(latest.monthlyNet) : "•••••"}/mo
                    </strong>
                    {showSalary && (
                      <span style={{ fontSize: 12 }}>{" "}(after {money(latest.monthlyDeductions)} deductions)</span>
                    )}
                  </div>
                )}
              </div>
              {stats?.totalGrowth != null && (
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".04em", marginBottom: 4 }}>
                    Total career growth
                  </div>
                  <div style={{ fontSize: 24, fontWeight: 800, letterSpacing: "-.02em", color: stats.totalGrowth >= 0 ? "var(--good)" : "var(--danger)" }}>
                    {stats.totalGrowth >= 0 ? "+" : ""}{stats.totalGrowth.toFixed(1)}%
                  </div>
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                    {stats.raises} change{stats.raises !== 1 ? "s" : ""} · {progression.length} entries
                  </div>
                </div>
              )}
            </div>
          )}

          {/* KPI strip */}
          {stats && (
            <div className="grid salary-kpis" style={{ marginBottom: 18 }}>
              <div className="card kpi">
                <div className="label">Basic + Allowance (monthly)</div>
                <div className="value" style={{ fontSize: 20 }}>
                  {showSalary ? money(stats.base) : "₱•••••"}
                  {stats.allowance > 0 && showSalary && (
                    <span style={{ fontSize: 14, color: "var(--muted)", fontWeight: 600 }}> + {money(stats.allowance)}</span>
                  )}
                </div>
                <small>{stats.allowance > 0 ? "basic + allowance" : "basic pay"}</small>
              </div>
              <div className="card kpi">
                <div className="label">Deductions (monthly)</div>
                <div className="value">
                  {showSalary ? (stats.deductions > 0 ? `− ${money(stats.deductions)}` : "—") : "₱•••••"}
                </div>
                <small>SSS · PhilHealth · Pag-IBIG · tax</small>
              </div>
              <div className="card kpi kpi-accent">
                <div className="label">Net take-home (monthly)</div>
                <div className="value">{showSalary ? money(stats.net) : "₱•••••"}</div>
                <small>{showSalary ? `≈ ${money(stats.annualNet)} / year` : "— / year"}</small>
              </div>
              <div className="card kpi">
                <div className="label">Annual gross</div>
                <div className="value">{showSalary ? money(stats.annual) : "₱•••••"}</div>
                <small>{progression.length} entries on record</small>
              </div>
            </div>
          )}

          {progression.length === 0 ? (
            <div className="card">
              <div className="empty" style={{ padding: "48px 20px" }}>
                <div style={{ marginBottom: 12, opacity: .4 }}><IconSalary size={40} /></div>
                <div style={{ fontWeight: 600, marginBottom: 6 }}>No salary history yet</div>
                <div style={{ fontSize: 12 }}>Add your current salary to start tracking progression over time.</div>
              </div>
            </div>
          ) : (
            <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
              {progression.map((entry, i) => (
                <SalaryRow key={entry.id} entry={entry} isLatest={i === 0} onEdit={openEdit} onDelete={setPendingDelete} showSalary={showSalary} />
              ))}
            </div>
          )}

          {modalOpen && (
            <SalaryModal initial={editing} onSave={handleSave} onClose={() => setModalOpen(false)} />
          )}

          <ConfirmDialog
            open={!!pendingDelete}
            danger
            title="Delete this salary entry?"
            message="This removes the entry from your progression history. This cannot be undone."
            confirmLabel="Delete"
            onConfirm={confirmDelete}
            onCancel={() => setPendingDelete(null)}
          />
        </>
      )}

      {/* ── Actual Income tab ── */}
      {salaryTab === "income" && (
        <ActualIncomeTab
          actualIncome={actualIncome ?? []}
          onAdd={onAddIncome}
          onUpdate={onUpdateIncome}
          onDelete={onDeleteIncome}
          onBatchSeed={onBatchSeedIncome}
          addRef={incomeAddRef}
          bulkRef={incomeBulkRef}
          showSalary={showSalary}
        />
      )}
    </>
  );
}
