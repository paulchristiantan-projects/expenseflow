export function cat(s) {
  s = (s || "").toLowerCase();
  if (s.includes("savings")) return "Savings";
  if (/tiktokshop|lazada|uniqlo|kaia shirt|bench|caravan black|race photos|haircut/.test(s)) return "Shopping";
  if (/airbnb|hotel/.test(s)) return "Lodging";
  if (/mototaxi|angkas|grab\s*\(?car\)?|grab\s*car|mini bus|bus|uv|tricycle|beep|smart load|green gsm|grab food/.test(s)) return "Transport";
  if (/google one|netflix|spotify|youtube premium|icloud|subscription|esim/.test(s)) return "Subscription";
  if (/cess|ipad|iphone|laptop|gadget|earbuds|airpods|charger/.test(s)) return "Gadgets";
  if (/deca|aircon|tuition|contribution|inno share|adidas/.test(s)) return "Bills";
  if (/nanyang|lunch|chow|manam|mcdo|zus|merienda|komoro|hawker|energy|supermarket|food|kfc|lawson|tim ho|kiwami|yoshinoya|secret recipe|snacks|coffee|mercury|tokyo|ksph|dinner|mang inasal|shakeys|llao/.test(s)) return "Food & Dining";
  return "Other";
}

export function money(n) {
  return new Intl.NumberFormat("en-PH", { style: "currency", currency: "PHP" }).format(n || 0);
}

export function monthLabel(key, opts = { month: "long", year: "numeric" }) {
  return new Date(key + "-01").toLocaleString("en-US", opts);
}

// Returns a new array sorted by date descending (newest first).
// ISO "YYYY-MM-DD" strings compare correctly as plain strings.
export function byDateDesc(rows) {
  return rows.slice().sort((a, b) => (b.date || "").localeCompare(a.date || ""));
}

// Derive up-to-two-letter initials from a display name, falling back to email.
// "Paul Christian" -> "PC", "paul" -> "PA", "jane@x.com" -> "JA".
export function getInitials(displayName, email) {
  const name = (displayName || "").trim();
  if (name) {
    const parts = name.split(/\s+/).filter(Boolean);
    if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
    return parts[0].slice(0, 2).toUpperCase();
  }
  const local = (email || "").split("@")[0];
  if (local) return local.slice(0, 2).toUpperCase();
  return "?";
}

// Return today's date as YYYY-MM-DD in local time.
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

// Default date for a given month key ("YYYY-MM"): today if it falls inside that
// month, otherwise the first day of the month.
export function defaultDateForMonth(monthKey) {
  const today = todayISO();
  return today.startsWith(monthKey) ? today : `${monthKey}-01`;
}

// Add `n` months to a "YYYY-MM" key and return a new "YYYY-MM".
export function addMonths(monthKey, n) {
  const [y, m] = monthKey.split("-").map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

// Whole months from month key A to month key B (B - A). Can be negative.
export function monthsBetween(a, b) {
  const [ay, am] = a.split("-").map(Number);
  const [by, bm] = b.split("-").map(Number);
  return (by - ay) * 12 + (bm - am);
}

// Compute live progress of an installment/loan against a reference month.
// Returns paid/remaining counts, amounts, end month, and status.
export function loanProgress(loan, refMonth) {
  const term = Math.max(0, Number(loan.termMonths) || 0);
  const monthly = Number(loan.monthlyAmount) || 0;
  const start = loan.startMonth;
  const endMonth = term > 0 ? addMonths(start, term - 1) : start;

  // Elapsed = how many monthly payments should have been made by refMonth.
  const elapsedRaw = monthsBetween(start, refMonth) + 1; // inclusive of start month
  const paid = Math.min(Math.max(0, elapsedRaw), term);
  const remaining = Math.max(0, term - paid);

  const notStarted = monthsBetween(start, refMonth) < 0;
  const done = term > 0 && remaining === 0 && !notStarted;

  const totalAmount = monthly * term;
  const paidAmount = monthly * paid;
  const remainingAmount = monthly * remaining;
  const pct = term > 0 ? Math.round((paid / term) * 100) : 0;

  return {
    term, monthly, start, endMonth,
    paid, remaining, notStarted, done,
    totalAmount, paidAmount, remainingAmount, pct,
  };
}

// Escape a single CSV field per RFC 4180.
function csvField(v) {
  const s = String(v ?? "");
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

// Build CSV text from an array of header keys and row objects.
export function toCSV(headers, rows) {
  const head = headers.map((h) => csvField(h.label)).join(",");
  const body = rows.map((r) => headers.map((h) => csvField(r[h.key])).join(",")).join("\n");
  return head + "\n" + body;
}

// Trigger a client-side file download of text content.
export function downloadFile(filename, text, mime = "text/csv;charset=utf-8") {
  const blob = new Blob([text], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export const CATEGORIES = [
  "Bills",
  "Food & Dining",
  "Gadgets",
  "House Payment",
  "Lodging",
  "Other",
  "Savings",
  "Shopping",
  "Subscription",
  "Transport",
];

// Merge the built-in categories with the user's custom ones (deduped,
// case-insensitive) and return a sorted list.
export function mergedCategories(customCats = []) {
  const seen = new Map();
  for (const c of CATEGORIES) seen.set(c.toLowerCase(), c);
  for (const c of customCats) {
    const name = (c?.name || "").trim();
    if (name && !seen.has(name.toLowerCase())) seen.set(name.toLowerCase(), name);
  }
  return [...seen.values()].sort((a, b) => a.localeCompare(b));
}

// Normalize a salary amount + frequency into an approximate monthly figure,
// so different pay cadences can be compared on the dashboard.
export function monthlySalary(amount, frequency = "monthly") {
  const n = Number(amount) || 0;
  switch (frequency) {
    case "annual":   return n / 12;
    case "biweekly": return (n * 26) / 12;
    case "weekly":   return (n * 52) / 12;
    case "hourly":   return n * 160; // ~40h/week
    case "monthly":
    default:         return n;
  }
}

// Strip HTML tags and known injection patterns from free-text before saving.
// React already escapes output, but this adds server-side defense-in-depth.
export function sanitizeText(str, maxLength = 500) {
  if (typeof str !== "string") return "";
  return str
    .replace(/<[^>]*>/g, "")          // strip HTML tags
    .replace(/javascript:/gi, "")     // strip js: pseudo-protocol
    .replace(/on\w+\s*=/gi, "")       // strip inline event handlers
    .slice(0, maxLength)
    .trim();
}

// Returns a warning string if the input looks like sensitive data that
// should not be stored (full card numbers, SSS, TIN, PhilHealth IDs).
// Returns null if no pattern is detected.
export function detectSensitivePattern(str) {
  if (!str) return null;
  // 16-digit card number (with optional spaces or dashes)
  if (/\b\d{4}[\s-]?\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/.test(str))
    return "Looks like a full card number — store only the last 4 digits.";
  // SSS number: XX-XXXXXXX-X
  if (/\b\d{2}-\d{7}-\d\b/.test(str))
    return "Looks like an SSS number — avoid storing government IDs.";
  // TIN: XXX-XXX-XXX or XXX-XXX-XXX-XXX
  if (/\b\d{3}-\d{3}-\d{3}(-\d{3})?\b/.test(str))
    return "Looks like a TIN — avoid storing government IDs.";
  // PhilHealth: XX-XXXXXXXXX-X
  if (/\b\d{2}-\d{9}-\d\b/.test(str))
    return "Looks like a PhilHealth ID — avoid storing government IDs.";
  // Passport: 2 letters + 7 digits (PH format)
  if (/\b[A-Z]{2}\d{7}\b/.test(str))
    return "Looks like a passport number — avoid storing government IDs.";
  return null;
}

// Given salary entries, return them sorted by effective date descending plus
// per-entry growth vs. the previous (older) salary, as monthly-equivalent.
// Growth is compared on total monthly pay (base + allowance).
export function salaryProgression(salaries = []) {
  const sorted = salaries
    .slice()
    .sort((a, b) => (a.effectiveDate || "").localeCompare(b.effectiveDate || ""));
  const grossOf = (s) => monthlySalary(s.amount, s.frequency) + monthlySalary(s.allowance, s.allowanceFreq || s.frequency);
  const withGrowth = sorted.map((s, i) => {
    const prev = sorted[i - 1];
    const base      = monthlySalary(s.amount, s.frequency);
    const allowance = monthlySalary(s.allowance, s.allowanceFreq || s.frequency);
    const gross     = base + allowance;
    // Mandatory deductions normalized to monthly
    const sss        = monthlySalary(s.sss, s.frequency);
    const philhealth = monthlySalary(s.philhealth, s.frequency);
    const pagibig    = monthlySalary(s.pagibig, s.frequency);
    const tax        = monthlySalary(s.tax, s.frequency);
    const deductions = sss + philhealth + pagibig + tax;
    const net        = gross - deductions;

    const old  = prev ? grossOf(prev) : null;
    const pct  = old && old > 0 ? ((gross - old) / old) * 100 : null;
    const diff = old != null ? gross - old : null;
    return {
      ...s,
      monthlyBase: base,
      monthlyAllowance: allowance,
      monthlyGross: gross,
      monthlyEquivalent: gross, // gross total: base + allowance
      monthlySSS: sss,
      monthlyPhilhealth: philhealth,
      monthlyPagibig: pagibig,
      monthlyTax: tax,
      monthlyDeductions: deductions,
      monthlyNet: net,
      growthPct: pct,
      growthAmount: diff,
    };
  });
  // Newest first for display
  return withGrowth.reverse();
}
