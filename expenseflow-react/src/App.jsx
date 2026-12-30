import { useMemo, useState, useEffect, useRef } from "react";
import { db } from "./firebase";
import {
  collection, addDoc, setDoc, getDoc, updateDoc, deleteDoc,
  doc, serverTimestamp, onSnapshot,
} from "firebase/firestore";
import { useStore } from "./useStore";
import { useAuth } from "./useAuth";
import { useSharedHouse, registerUserLookup } from "./useSharedHouse";
import { useTravel, resolveTravelInvites } from "./useTravel";
import { useCreditCards } from "./useCreditCards";
import { useSharedCalendar, resolveSharedCalendarInvites } from "./useSharedCalendar";
import { monthLabel, mergedCategories } from "./helpers";
import Home          from "./components/Home";
import Dashboard    from "./components/Dashboard";
import Transactions from "./components/Transactions";
import BulkImport   from "./components/BulkImport";
import YearSummary  from "./components/YearSummary";
import PersonalPage from "./components/PersonalPage";
import Budget       from "./components/Budget";
import Loans        from "./components/Loans";
import Debts        from "./components/Debts";
import Salary       from "./components/Salary";
import AddModal     from "./components/AddModal";
import OtherModal   from "./components/OtherModal";
import ConfirmDialog from "./components/ConfirmDialog";
import { useToast } from "./components/Toast";
import Login        from "./components/Login";
import Profile      from "./components/Profile";
import HouseExpenses, { HouseBulkImport, HouseMonthlySummary } from "./components/HouseExpenses";
import HouseDashboard from "./components/HouseDashboard";import SharedHouse  from "./components/SharedHouse";
import Travel        from "./components/Travel";
import CreditCards  from "./components/CreditCards";
import SavingsGoals  from "./components/SavingsGoals";
import FamilyExpenses from "./components/FamilyExpenses";
import Notes        from "./components/Notes";
import Tasks        from "./components/Tasks";
import CalendarPage from "./components/CalendarPage";
import Notebook     from "./components/Notebook";
import TimeLog      from "./components/TimeLog";
import DailyReport  from "./components/DailyReport";
import FocusTools   from "./components/FocusTools";
import Subscriptions from "./components/Subscriptions";
import { useSavingsGoals } from "./useSavingsGoals";
import { useFamilyLedgers } from "./useFamilyLedgers";
import { applyAccent, DEFAULT_ACCENT, ACCENTS } from "./accents";
import MonthPicker from "./components/MonthPicker";
import {
  IconHome, IconTransactions, IconYear,
  IconImport, IconProfile, IconLogout, IconLeaf, IconPlus, IconBudget, IconHouse, IconTravel, IconLoan, IconDebt, IconSalary, IconCreditCard, IconKuwi,
  IconNotes, IconCalendar, IconTask, IconNotebook, IconTimelog, IconDailyReport, IconFocusTools, IconSubscription, IconSavings, IconFamily,
} from "./components/Icons";

// ── Default nav preferences (all features visible) ───────────────────────────
const DEFAULT_NAV_PREFS = {
  budget: true, creditcards: true, loans: true, debts: true,
  personal: true, salary: true, "shared-house": true, subscriptions: true, travel: true,
  calendar: true, dailyreport: true, focustools: true,
  notes: true, notebook: true, tasks: true, timelog: true,
  savings: true, family: true,
};

// ── Default unified preferences ───────────────────────────────────────────────
const DEFAULT_PREFS = {
  navPrefs:    DEFAULT_NAV_PREFS,
  compact:     false,
  idleTimeout: 30,  // minutes; null = never sign out
};

// ── Session utilities ─────────────────────────────────────────────────────────
const SESSION_KEY = "kwSessionId";

function genSessionId() {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

function parseUA() {
  const ua = navigator.userAgent;
  let browser = "Unknown Browser";
  if (/Edg\//.test(ua))                                    browser = "Edge";
  else if (/OPR\/|Opera/.test(ua))                         browser = "Opera";
  else if (/CriOS/.test(ua))                               browser = "Chrome (iOS)";
  else if (/FxiOS/.test(ua))                               browser = "Firefox (iOS)";
  else if (/Chrome\//.test(ua) && !/Chromium/.test(ua))    browser = "Chrome";
  else if (/Firefox\//.test(ua))                           browser = "Firefox";
  else if (/Safari\//.test(ua) && !/Chrome/.test(ua))      browser = "Safari";

  let os = "Unknown OS";
  if      (/Windows NT/.test(ua))         os = "Windows";
  else if (/Android/.test(ua))            os = "Android";
  else if (/iPhone|iPad|iPod/.test(ua))   os = "iOS";
  else if (/Mac OS X/.test(ua))           os = "macOS";
  else if (/Linux/.test(ua))              os = "Linux";

  const device = /Mobi|Android|iPhone/.test(ua) ? "Mobile"
               : /iPad|Tablet/.test(ua)          ? "Tablet"
               : "Desktop";

  return { browser, os, device };
}

function getGreeting() {
  const h = new Date().getHours();
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

// ── Kuwi animated splash screen ──────────────────────────────────────────────
function KuwiSplash({ message }) {
  return (
    <div className="loading" style={{ background: "#fff", flexDirection: "column" }}>
      <div className="kuwi-outlined-wrap">
        <svg className="kuwi-outlined-owl" viewBox="0 0 300 420"
          fill="none" xmlns="http://www.w3.org/2000/svg"
          style={{ overflow: "visible" }}>

          {/* === BRANCH === */}
          <path d="M5 390 Q150 380 295 390" stroke="#7A4E2D" strokeWidth="18" strokeLinecap="round" fill="none"/>
          <path d="M5 390 Q150 384 295 390" stroke="#A0682A" strokeWidth="7" strokeLinecap="round" fill="none"/>

          {/* === LEGS connected to body === */}
          <path d="M134 358 L130 388" stroke="#E8841A" strokeWidth="8" strokeLinecap="round"/>
          <path d="M130 388 L114 402" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M130 388 L123 405" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M130 388 L133 404" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M130 388 L144 398" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M166 358 L170 388" stroke="#E8841A" strokeWidth="8" strokeLinecap="round"/>
          <path d="M170 388 L154 402" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M170 388 L163 405" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M170 388 L173 404" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>
          <path d="M170 388 L184 398" stroke="#E8841A" strokeWidth="5" strokeLinecap="round"/>

          {/* === LEFT WING — wider, more visible === */}
          <g style={{ transformOrigin: "88px 192px", transform: "rotate(4deg)" }}>
            <path d="M88 192 C58 218 44 278 50 330 C66 342 102 338 116 318 C120 278 112 226 88 192Z" fill="#6B3A2A"/>
            <path d="M62 254 Q82 240 112 244" stroke="#A05030" strokeWidth="2.8" fill="none" strokeLinecap="round"/>
            <path d="M58 284 Q79 270 110 274" stroke="#A05030" strokeWidth="2.6" fill="none" strokeLinecap="round"/>
            <path d="M60 314 Q81 300 111 304" stroke="#A05030" strokeWidth="2.4" fill="none" strokeLinecap="round"/>
          </g>

          {/* === RIGHT WING — animated === */}
          <g className="kuwi-wing-r">
            <path d="M212 192 C242 218 256 278 250 330 C234 342 198 338 184 318 C180 278 188 226 212 192Z" fill="#6B3A2A"/>
            <path d="M238 254 Q218 240 188 244" stroke="#A05030" strokeWidth="2.8" fill="none" strokeLinecap="round"/>
            <path d="M242 284 Q221 270 190 274" stroke="#A05030" strokeWidth="2.6" fill="none" strokeLinecap="round"/>
            <path d="M240 314 Q219 300 189 304" stroke="#A05030" strokeWidth="2.4" fill="none" strokeLinecap="round"/>
          </g>

          {/* === BODY — fat and round === */}
          <ellipse cx="150" cy="272" rx="84" ry="90" fill="#9B7050"/>

          {/* === BELLY === */}
          <ellipse cx="150" cy="296" rx="62" ry="62" fill="#EDD8BB"/>

          {/* Breast feather arcs */}
          <path d="M112 268 Q132 254 150 254 Q168 254 188 268" stroke="#8B6244" strokeWidth="3" fill="none" strokeLinecap="round"/>
          <path d="M108 292 Q129 278 150 278 Q171 278 192 292" stroke="#8B6244" strokeWidth="2.8" fill="none" strokeLinecap="round"/>
          <path d="M112 316 Q132 302 150 302 Q168 302 188 316" stroke="#8B6244" strokeWidth="2.6" fill="none" strokeLinecap="round"/>

          {/* === HEAD === */}
          <circle cx="150" cy="148" r="84" fill="#9B7050"/>

          {/* === EAR TUFTS === */}
          <path className="kuwi-ear-anim-l" d="M116 80 C110 58 110 40 114 30 C120 34 124 54 122 78Z" fill="#6B3A2A"/>
          <path className="kuwi-ear-anim-l" d="M128 78 C124 56 125 38 128 28 C134 32 136 52 132 76Z" fill="#6B3A2A" opacity=".78"/>
          <path className="kuwi-ear-anim-r" d="M184 80 C190 58 190 40 186 30 C180 34 176 54 178 78Z" fill="#6B3A2A"/>
          <path className="kuwi-ear-anim-r" d="M172 78 C176 56 175 38 172 28 C166 32 164 52 168 76Z" fill="#6B3A2A" opacity=".78"/>

          {/* === FACIAL DISC === */}
          <ellipse cx="150" cy="156" rx="64" ry="68" fill="#EDD8BB"/>

          {/* Small happy eyebrow marks — short, light, friendly */}
          <path d="M112 128 C118 122 128 120 136 122" stroke="#7A4E2D" strokeWidth="3" fill="none" strokeLinecap="round"/>
          <path d="M164 122 C172 120 182 122 188 128" stroke="#7A4E2D" strokeWidth="3" fill="none" strokeLinecap="round"/>

          {/* === LEFT EYE — both wink === */}
          <g className="kuwi-wink-outlined">
            <circle cx="126" cy="150" r="25" fill="white"/>
            <circle cx="126" cy="150" r="18" fill="#1A0800"/>
            <circle cx="134" cy="142" r="6" fill="white"/>
          </g>

          {/* === RIGHT EYE — both wink === */}
          <g className="kuwi-wink-outlined">
            <circle cx="174" cy="150" r="25" fill="white"/>
            <circle cx="174" cy="150" r="18" fill="#1A0800"/>
            <circle cx="182" cy="142" r="6" fill="white"/>
          </g>

          {/* === BEAK === */}
          <path d="M143 174 L150 188 L157 174 C154 170 146 170 143 174Z" fill="#E8841A"/>

        </svg>

        <div className="kuwi-outlined-title">Ku<span>wi</span></div>
        <div className="kuwi-outlined-tagline">Your finances and focus, all in one place.</div>
        <div className="kuwi-outlined-loader">
          <span className="kuwi-outlined-spinner" />
          {message}
        </div>
      </div>
    </div>
  );
}
export default function App() {
  // ── User preferences: Firestore-backed, localStorage as fast cache ─────────
  const [prefs, setPrefs] = useState(() => {
    try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem("userPrefs") || "{}") }; }
    catch { return { ...DEFAULT_PREFS }; }
  });

  // Derive individual prefs (with safe defaults)
  const navPrefs    = prefs.navPrefs    || DEFAULT_NAV_PREFS;
  const compact     = prefs.compact     ?? false;
  const idleTimeout = prefs.idleTimeout !== undefined ? prefs.idleTimeout : 30;

  const auth  = useAuth({ idleTimeoutMs: idleTimeout === null ? null : idleTimeout * 60_000 });
  const toast = useToast();
  const { user, authLoading, logout } = auth;
  const sharedHouseStore = useSharedHouse(user?.uid, user?.email);
  const travelStore      = useTravel(user?.uid, user?.email);
  const creditCardStore  = useCreditCards(user?.uid);
  const savingsStore     = useSavingsGoals(user?.uid);
  const ledgerStore      = useFamilyLedgers(user?.uid);
  const sharedCalendarStore = useSharedCalendar(user?.uid, user?.email);

  // Keep the splash visible for at least 3 s so the full animation plays
  const [splashDone, setSplashDone] = useState(false);
  useEffect(() => {
    const t = setTimeout(() => setSplashDone(true), 3000);
    return () => clearTimeout(t);
  }, []);

  // Register user lookup so invites-by-email resolve on next login
  useEffect(() => {
    if (user?.uid && user?.email) {
      registerUserLookup(user.uid, user.email);
      resolveTravelInvites(user.uid, user.email);
      resolveSharedCalendarInvites(user.uid, user.email);
    }
  }, [user?.uid, user?.email]);

  // Sync personal house writes to the selected shared house (owner only)
  const syncTarget = useMemo(() => {
    const h = sharedHouseStore.selectedHouse;
    if (h && h.ownerUid === user?.uid) return { houseId: h.id, ownerUid: h.ownerUid };
    return null;
  }, [sharedHouseStore.selectedHouse, user?.uid]);

  const store = useStore(user?.uid, syncTarget);
  const { tx, others, house, grocery, tuition, otherExpense, wallets, customCats, loading, error } = store;
  const categoryList = useMemo(() => mergedCategories(customCats), [customCats]);

  const VALID_VIEWS = ["dashboard", "budget", "creditcards", "loans", "debts", "salary", "personal", "shared-house", "travel", "subscriptions", "profile", "year", "notes", "tasks", "calendar", "notebook", "timelog", "dailyreport", "focustools", "savings", "family"];
  const [view,      setView]      = useState(() => {
    const saved = localStorage.getItem("view");
    return VALID_VIEWS.includes(saved) ? saved : "dashboard";
  });
  const [month,     setMonth]     = useState(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}`;
  });
  const [modalOpen, setModalOpen] = useState(false);
  const [otherOpen, setOtherOpen] = useState(false);
  const [bulkImportOpen, setBulkImportOpen] = useState(false);
  const [confirmMonth, setConfirmMonth] = useState(false);
  const [theme,     setTheme]     = useState(() => localStorage.getItem("theme") || "light");
  const [accent,    setAccent]    = useState(() => {
    const saved = localStorage.getItem("accent");
    return saved && ACCENTS[saved] ? saved : DEFAULT_ACCENT;
  });
  const [mobileNav, setMobileNav] = useState(false);
  const [personalTab, setPersonalTab] = useState("dashboard"); // kept for Home.jsx onView compat

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
    applyAccent(accent, theme);
  }, [theme]);

  useEffect(() => {
    localStorage.setItem("accent", accent);
    applyAccent(accent, theme);
  }, [accent, theme]);

  // ── Firestore user preferences sync ─────────────────────────────────────
  useEffect(() => {
    if (!user?.uid) return;
    return onSnapshot(doc(db, "userPreferences", user.uid), snap => {
      if (snap.exists()) {
        const data = snap.data();
        const merged = { ...DEFAULT_PREFS, ...data };
        setPrefs(merged);
        localStorage.setItem("userPrefs", JSON.stringify(merged));
      }
    });
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  async function updatePref(updates) {
    const updated = { ...prefs, ...updates };
    setPrefs(updated);
    localStorage.setItem("userPrefs", JSON.stringify(updated));
    if (user?.uid) {
      setDoc(doc(db, "userPreferences", user.uid), updated, { merge: true }).catch(() => {});
    }
  }

  function updateNavPref(key, value) {
    const updatedNav = { ...navPrefs, [key]: value };
    updatePref({ navPrefs: updatedNav });
    if (!value && view === key) setView("dashboard");
  }
  function resetNavPrefs() { updatePref({ navPrefs: DEFAULT_NAV_PREFS }); }

  // ── Compact mode: apply data-compact attribute ──────────────────────────
  useEffect(() => {
    document.documentElement.setAttribute("data-compact", compact ? "true" : "false");
  }, [compact]);

  // ── Session tracking ─────────────────────────────────────────────────────────
  const [currentSessionId, setCurrentSessionId] = useState(() => localStorage.getItem(SESSION_KEY) || null);
  const logoutRef = useRef(logout);
  useEffect(() => { logoutRef.current = logout; }, [logout]);

  // On login: create or verify session document, record login history
  useEffect(() => {
    if (!user?.uid) return;
    const existing = localStorage.getItem(SESSION_KEY);
    if (existing) {
      // Verify this session still exists (wasn't revoked)
      getDoc(doc(db, "sessions", existing)).then(snap => {
        if (!snap.exists()) {
          localStorage.removeItem(SESSION_KEY);
          setCurrentSessionId(null);
          logoutRef.current();
        } else {
          updateDoc(doc(db, "sessions", existing), { lastSeen: serverTimestamp() }).catch(() => {});
        }
      }).catch(() => {});
    } else {
      // Fresh login — create session + record history
      const { browser, os, device } = parseUA();
      const sid = genSessionId();
      localStorage.setItem(SESSION_KEY, sid);
      setCurrentSessionId(sid);
      setDoc(doc(db, "sessions", sid), {
        uid: user.uid, sessionId: sid,
        browser, os, device,
        createdAt: serverTimestamp(),
        lastSeen: serverTimestamp(),
      }).catch(() => {});
      addDoc(collection(db, "loginHistory"), {
        uid: user.uid, browser, os, device,
        createdAt: serverTimestamp(),
      }).catch(() => {});
    }
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Heartbeat: every 5 min — update lastSeen & check if revoked
  useEffect(() => {
    if (!user?.uid) return;
    const id = setInterval(() => {
      const sid = localStorage.getItem(SESSION_KEY);
      if (!sid) return;
      getDoc(doc(db, "sessions", sid)).then(snap => {
        if (!snap.exists()) {
          localStorage.removeItem(SESSION_KEY);
          setCurrentSessionId(null);
          logoutRef.current();
        } else {
          updateDoc(doc(db, "sessions", sid), { lastSeen: serverTimestamp() }).catch(() => {});
        }
      }).catch(() => {});
    }, 5 * 60 * 1000);
    return () => clearInterval(id);
  }, [user?.uid]); // eslint-disable-line react-hooks/exhaustive-deps

  // Wrapped logout — clean up session before signing out
  async function handleLogout() {
    const sid = localStorage.getItem(SESSION_KEY);
    if (sid) {
      try { await deleteDoc(doc(db, "sessions", sid)); } catch {}
      localStorage.removeItem(SESSION_KEY);
      setCurrentSessionId(null);
    }
    logout();
  }

  // Persist current view so a refresh keeps the user in place
  useEffect(() => { localStorage.setItem("view", view); }, [view]);

  // Global keyboard shortcut: press "n" to add an expense (ignored while typing)
  useEffect(() => {
    function onKey(e) {
      const el = e.target;
      const typing = el && (el.tagName === "INPUT" || el.tagName === "TEXTAREA" || el.tagName === "SELECT" || el.isContentEditable);
      if (typing || e.metaKey || e.ctrlKey || e.altKey) return;
      if (e.key === "n" || e.key === "N") { e.preventDefault(); setModalOpen(true); }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const months = useMemo(() => {
    const set = new Set([...tx, ...others, ...house, ...tuition, ...otherExpense].map((x) => x.month).filter(Boolean));
    set.add(month);
    return [...set].sort().reverse();
  }, [tx, others, house, month]);

  const monthTx      = useMemo(() => tx.filter((x)      => x.month === month), [tx,      month]);
  const monthOthers  = useMemo(() => others.filter((x)  => x.month === month), [others,  month]);
  const monthHouse   = useMemo(() => house.filter((x)   => x.month === month), [house,   month]);
  const monthGrocery = useMemo(() => grocery.filter((x) => x.month === month), [grocery, month]);
  const monthTuition = useMemo(() => tuition.filter((x) => x.month === month), [tuition, month]);
  const monthOtherExp= useMemo(() => otherExpense.filter((x) => x.month === month), [otherExpense, month]);

  // Shared expenses summary across ALL shared houses for the selected month
  const sharedMonthTotal = useMemo(() => {
    const sum = (arr) => (arr || []).filter((x) => x.month === month).reduce((s, x) => s + (Number(x.amount) || 0), 0);
    return sum(sharedHouseStore.allBills) + sum(sharedHouseStore.allGrocery)
         + sum(sharedHouseStore.allTuition) + sum(sharedHouseStore.allOther);
  }, [sharedHouseStore.allBills, sharedHouseStore.allGrocery, sharedHouseStore.allTuition, sharedHouseStore.allOther, month]);

  const sharedPrevTotal = useMemo(() => {
    const [y, m] = month.split("-").map(Number);
    const d = new Date(y, m - 2, 1);
    const prev = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const sum = (arr) => (arr || []).filter((x) => x.month === prev).reduce((s, x) => s + (Number(x.amount) || 0), 0);
    return sum(sharedHouseStore.allBills) + sum(sharedHouseStore.allGrocery)
         + sum(sharedHouseStore.allTuition) + sum(sharedHouseStore.allOther);
  }, [sharedHouseStore.allBills, sharedHouseStore.allGrocery, sharedHouseStore.allTuition, sharedHouseStore.allOther, month]);

  if (error === "config") return (
    <div className="loading">
      <div style={{ maxWidth: 520 }}>
        <div className="banner">
          Firebase isn't configured yet. Copy <code>.env.example</code> to{" "}
          <code>.env.local</code>, add your Firebase project keys, then restart <code>npm run dev</code>.
        </div>
      </div>
    </div>
  );

  if (!splashDone || authLoading) return <KuwiSplash message={authLoading ? "Loading…" : "Starting Kuwi…"} />;
  if (!user) return <Login auth={auth} />;
  if (!splashDone || loading) return <KuwiSplash message="Loading your data…" />;

  async function handleAddOther(data) {
    await store.addOther({ ...data, month });
    toast.success("Other expense added.");
  }

  function requestDeleteMonth() {
    const count = monthTx.length + monthOthers.length;
    if (!count) { toast.info(`No entries for ${monthLabel(month)}.`); return; }
    setConfirmMonth(true);
  }

  async function confirmDeleteMonth() {
    setConfirmMonth(false);
    try {
      const n = await store.deleteMonth(month);
      toast.success(`Deleted ${n} entr${n === 1 ? "y" : "ies"} for ${monthLabel(month)}.`);
    } catch (e) {
      toast.error("Delete failed: " + e.message);
    }
  }

  async function handleImport(txRows, otherRows) {
    const lastTx = txRows[txRows.length - 1];
    const targetMonth = lastTx ? lastTx.date.slice(0, 7) : otherRows.find((o) => o.month)?.month || month;
    await store.importMany(txRows, otherRows, targetMonth);
    setMonth(targetMonth);
  }

  const displayName = user.displayName || user.email?.split("@")[0] || "there";
  const today = new Date().toLocaleDateString("en-US", { weekday: "long", year: "numeric", month: "long", day: "numeric" });
  const isWorkspace = view === "notes" || view === "tasks" || view === "calendar" || view === "notebook";

  const hideTopBar = view === "profile" || view === "budget" || view === "dashboard"
    || view === "personal" || view === "shared-house" || view === "travel" || view === "loans" || view === "debts" || view === "salary" || view === "creditcards" || view === "savings" || view === "family"
    || view === "notes" || view === "tasks" || view === "calendar" || view === "notebook" || view === "timelog" || view === "dailyreport" || view === "focustools" || view === "subscriptions";

  const personalViews = ["personal"];

  function navTo(key) { setView(key); setMobileNav(false); }

  const SideNav = () => (
    <>
      <div className="brand brand--stacked">
        <div className="brand-icon"><IconKuwi size={58} /></div>
        <div className="brand-name">Ku<span>wi</span></div>
      </div>
      <div className="nav-section-label">Finance</div>
      <nav className="nav">
        <button className={view === "dashboard" ? "active" : ""} onClick={() => navTo("dashboard")}>
          <span className="nav-icon"><IconHome /></span><span>Home</span>
        </button>
        {navPrefs.budget !== false && (
          <button className={view === "budget" ? "active" : ""} onClick={() => navTo("budget")}>
            <span className="nav-icon"><IconBudget /></span><span>Debit / Savings</span>
          </button>
        )}
        {navPrefs.creditcards !== false && (
          <button className={view === "creditcards" ? "active" : ""} onClick={() => navTo("creditcards")}>
            <span className="nav-icon"><IconCreditCard /></span><span>Credit Cards</span>
            {creditCardStore.cards?.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {creditCardStore.cards.length}
              </span>
            )}
          </button>
        )}
        {navPrefs.loans !== false && (
          <button className={view === "loans" ? "active" : ""} onClick={() => navTo("loans")}>
            <span className="nav-icon"><IconLoan /></span>
            <span>Loans</span>
            {store.loans?.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {store.loans.length}
              </span>
            )}
          </button>
        )}
        {navPrefs.debts !== false && (
          <button className={view === "debts" ? "active" : ""} onClick={() => navTo("debts")}>
            <span className="nav-icon"><IconDebt /></span>
            <span>Owed to Me</span>
            {store.debts?.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {store.debts.length}
              </span>
            )}
          </button>
        )}
        {navPrefs.personal !== false && (
          <button className={view === "personal" ? "active" : ""} onClick={() => navTo("personal")}>
            <span className="nav-icon"><IconTransactions /></span><span>Personal</span>
          </button>
        )}
        {navPrefs.salary !== false && (
          <button className={view === "salary" ? "active" : ""} onClick={() => navTo("salary")}>
            <span className="nav-icon"><IconSalary /></span>
            <span>Salary</span>
            {store.salaries?.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {store.salaries.length}
              </span>
            )}
          </button>
        )}
        {navPrefs["shared-house"] !== false && (
          <button className={view === "shared-house" ? "active" : ""} onClick={() => navTo("shared-house")}>
            <span className="nav-icon"><IconHouse /></span>
            <span>Shared House</span>
            {sharedHouseStore.sharedHouses.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {sharedHouseStore.sharedHouses.length}
              </span>
            )}
          </button>
        )}
        {navPrefs.travel !== false && (
          <button className={view === "travel" ? "active" : ""} onClick={() => navTo("travel")}>
            <span className="nav-icon"><IconTravel /></span>
            <span>Travel</span>
            {travelStore.trips.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {travelStore.trips.length}
              </span>
            )}
          </button>
        )}
        {navPrefs.subscriptions !== false && (
          <button className={view === "subscriptions" ? "active" : ""} onClick={() => navTo("subscriptions")}>
            <span className="nav-icon"><IconSubscription /></span>
            <span>Subscriptions</span>
          </button>
        )}
        {navPrefs.savings !== false && (
          <button className={view === "savings" ? "active" : ""} onClick={() => navTo("savings")}>
            <span className="nav-icon"><IconSavings /></span>
            <span>Savings Goals</span>
            {savingsStore.goals?.length > 0 && (
              <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                {savingsStore.goals.length}
              </span>
            )}
          </button>
        )}
        {["calendar","dailyreport","focustools","notes","notebook","tasks","timelog"].some(k => navPrefs[k] !== false) && (
          <>
            <hr className="nav-divider" />
            <div className="nav-section-label">Productivity</div>
          </>
        )}
        {navPrefs.calendar !== false && (
          <button className={view === "calendar" ? "active" : ""} onClick={() => navTo("calendar")}>
            <span className="nav-icon"><IconCalendar /></span><span>Calendar</span>
          </button>
        )}
        {navPrefs.dailyreport !== false && (
          <button className={view === "dailyreport" ? "active" : ""} onClick={() => navTo("dailyreport")}>
            <span className="nav-icon"><IconDailyReport /></span><span>Daily Report</span>
          </button>
        )}
        {navPrefs.focustools !== false && (
          <button className={view === "focustools" ? "active" : ""} onClick={() => navTo("focustools")}>
            <span className="nav-icon"><IconFocusTools /></span><span>Focus Tools</span>
          </button>
        )}
        {navPrefs.notes !== false && (
          <button className={view === "notes" ? "active" : ""} onClick={() => navTo("notes")}>
            <span className="nav-icon"><IconNotes /></span><span>Notes</span>
          </button>
        )}
        {navPrefs.notebook !== false && (
          <button className={view === "notebook" ? "active" : ""} onClick={() => navTo("notebook")}>
            <span className="nav-icon"><IconNotebook /></span><span>Notebook</span>
          </button>
        )}
        {navPrefs.tasks !== false && (
          <button className={view === "tasks" ? "active" : ""} onClick={() => navTo("tasks")}>
            <span className="nav-icon"><IconTask /></span><span>Tasks</span>
          </button>
        )}
        {navPrefs.timelog !== false && (
          <button className={view === "timelog" ? "active" : ""} onClick={() => navTo("timelog")}>
            <span className="nav-icon"><IconTimelog /></span><span>Time Log</span>
          </button>
        )}
        {navPrefs.family !== false && (
          <>
            <hr className="nav-divider" />
            <div className="nav-section-label">Others</div>
            <button className={view === "family" ? "active" : ""} onClick={() => navTo("family")}>
              <span className="nav-icon"><IconFamily /></span>
              <span>Family Member's Ledger</span>
              {ledgerStore.ledgers?.length > 0 && (
                <span style={{ marginLeft: "auto", background: "var(--accent)", color: "#fff", borderRadius: 10, fontSize: 10, padding: "1px 6px", fontWeight: 700 }}>
                  {ledgerStore.ledgers.length}
                </span>
              )}
            </button>
          </>
        )}
        <hr className="nav-divider" />
        <div className="nav-section-label">Account</div>
        <button className={view === "profile" ? "active" : ""} onClick={() => navTo("profile")}>
          <span className="nav-icon"><IconProfile /></span><span>Profile</span>
        </button>
        <button className="nav-danger" onClick={handleLogout} title={user.email || ""}>
          <span className="nav-icon"><IconLogout /></span><span>Sign out</span>
        </button>
      </nav>
    </>
  );

  return (
    <div className="app">
      {/* ── Desktop sidebar ── */}
      <aside className="side">
        <SideNav />
      </aside>

      {/* ── Mobile: hamburger bar + drawer ── */}
      <div className="mobile-topbar">
        <button className="hamburger" onClick={() => setMobileNav(true)} aria-label="Open menu">
          <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="3" y1="6" x2="19" y2="6"/><line x1="3" y1="11" x2="19" y2="11"/><line x1="3" y1="16" x2="19" y2="16"/>
          </svg>
        </button>
        <div className="brand" style={{ padding: 0 }}>
          <div className="brand-icon" style={{ width: 30, height: 30, borderRadius: 9 }}><IconKuwi size={17} /></div>
          <div className="brand-name" style={{ fontSize: 15 }}>Ku<span>wi</span></div>
        </div>
        <div style={{ width: 36 }} />{/* spacer to keep brand centered */}
      </div>

      {/* ── Mobile drawer overlay ── */}
      {mobileNav && (
        <div className="mobile-overlay" onClick={() => setMobileNav(false)} />
      )}
      <aside className={`mobile-drawer ${mobileNav ? "open" : ""}`}>
        <button className="drawer-close" onClick={() => setMobileNav(false)} aria-label="Close menu">
          <svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            <line x1="4" y1="4" x2="16" y2="16"/><line x1="16" y1="4" x2="4" y2="16"/>
          </svg>
        </button>
        <SideNav />
      </aside>

      {/* ── Main ── */}
      <main className="main">
        {!hideTopBar && (
          <div className="top">
            <div className="greeting">
              <div className="greeting-sub">{today}</div>
              <h1>{getGreeting()}, {displayName}!</h1>
            </div>
            <div className="top-actions">
              <MonthPicker value={month} onChange={setMonth} months={months} />
              <button className="btn primary" onClick={() => setModalOpen(true)}>
                <IconPlus /> Add expense
              </button>
            </div>
          </div>
        )}

        {error && error !== "config" && <div className="banner">Firestore error: {error}</div>}

        {view === "dashboard"    && <Home tx={monthTx} others={monthOthers} house={monthHouse} grocery={monthGrocery} tuition={monthTuition} otherExpense={monthOtherExp} allTx={tx} allOthers={others} allHouse={house} allGrocery={grocery} allTuition={tuition} allOtherExpense={otherExpense} sharedTotal={sharedMonthTotal} sharedPrev={sharedPrevTotal} sharedHouseCount={sharedHouseStore.sharedHouses.length} salaries={store.salaries} actualIncome={store.actualIncome} month={month} wallets={wallets} cards={creditCardStore.cards} payments={creditCardStore.payments} onView={(v) => { if (["personal-dashboard","personal-summary","transactions","paste"].includes(v)) { const tabMap = {"personal-dashboard":"dashboard","personal-summary":"summary","transactions":"transactions","paste":"import"}; setPersonalTab(tabMap[v]||"dashboard"); setView("personal"); } else setView(v); }} displayName={displayName} greeting={getGreeting()} today={today} onMonthChange={setMonth} months={months} navPrefs={navPrefs} />}
        {view === "budget"       && <Budget wallets={wallets} onAdd={store.addWallet} onUpdate={store.updateWallet} onDelete={store.delWallet} />}
        {view === "savings"      && <SavingsGoals goals={savingsStore.goals} loading={savingsStore.loading} onAdd={savingsStore.addGoal} onUpdate={savingsStore.updateGoal} onDelete={savingsStore.deleteGoal} onContribute={savingsStore.addContribution} />}
        {view === "family"       && <FamilyExpenses uid={user?.uid} ledgerStore={ledgerStore} />}
        {view === "loans"        && <Loans loans={store.loans} onAdd={store.addLoan} onUpdate={store.updateLoan} onDelete={store.delLoan} />}
        {view === "debts"        && <Debts debts={store.debts} onAdd={store.addDebt} onUpdate={store.updateDebt} onDelete={store.delDebt} />}
        {view === "salary"       && <Salary salaries={store.salaries} onAdd={store.addSalary} onUpdate={store.updateSalary} onDelete={store.delSalary} actualIncome={store.actualIncome} onAddIncome={store.addActualIncome} onUpdateIncome={store.updateActualIncome} onDeleteIncome={store.delActualIncome} onBatchSeedIncome={store.batchAddActualIncome} />}
        {view === "creditcards"  && (
          <CreditCards
            cards={creditCardStore.cards}
            payments={creditCardStore.payments}
            rewards={creditCardStore.rewards}
            onAddCard={creditCardStore.addCard}
            onUpdateCard={creditCardStore.updateCard}
            onDeleteCard={creditCardStore.deleteCard}
            onAddPayment={creditCardStore.addPayment}
            onUpdatePayment={creditCardStore.updatePayment}
            onDeletePayment={creditCardStore.deletePayment}
            onAddReward={creditCardStore.addReward}
            onUpdateReward={creditCardStore.updateReward}
            onDeleteReward={creditCardStore.deleteReward}
          />
        )}
        {view === "year"         && <YearSummary tx={tx} others={others} />}
        {view === "profile"      && <Profile user={user} theme={theme} onThemeChange={setTheme} accent={accent} onAccentChange={setAccent} prefs={prefs} onUpdatePref={updatePref} onNavPrefChange={updateNavPref} onNavPrefsReset={resetNavPrefs} currentSessionId={currentSessionId} />}

        {/* ── Personal ── */}
        {view === "personal" && (
          <div>
            <div className="top" style={{ marginBottom: 0 }}>
              <div className="greeting">
                <h1>Personal</h1>
              </div>
              <div className="top-actions">
                <MonthPicker value={month} onChange={setMonth} months={months} />
                <button className="btn secondary" onClick={() => setBulkImportOpen(true)}>
                  <IconImport size={14} /> Import
                </button>
                <button className="btn primary" onClick={() => setModalOpen(true)}>
                  <IconPlus /> Add expense
                </button>
              </div>
            </div>

            <PersonalPage
              month={month}
              monthTx={monthTx}
              monthOthers={monthOthers}
              allTx={tx}
              allOthers={others}
              onDelete={store.delTx}
              onDeleteOther={store.delOther}
              onAddOther={() => setOtherOpen(true)}
              categories={categoryList}
            />
          </div>
        )}

        {/* ── Shared House ── */}
        {view === "shared-house" && (
          <SharedHouse
            sharedHouseStore={sharedHouseStore}
            month={month}
            onMonthChange={setMonth}
            months={months}
            userEmail={user.email}
            today={today}
            personalHouse={house}
            personalGrocery={grocery}
            uid={user.uid}
          />
        )}

        {/* ── Travel ── */}
        {view === "travel" && (
          <div>
            <div className="top" style={{ marginBottom: 0 }}>
              <div className="greeting">
                <h1>Travel</h1>
              </div>
            </div>
            <Travel travelStore={travelStore} userEmail={user.email} />
          </div>
        )}
        {/* ── Workspace ── */}
        {view === "notes"    && <Notes    uid={user.uid} />}
        {view === "tasks"    && <Tasks    uid={user.uid} />}
        {view === "calendar" && <CalendarPage uid={user.uid} userEmail={user.email} sharedCalendarStore={sharedCalendarStore} />}
        {view === "notebook" && <Notebook uid={user.uid} userEmail={user.email} />}
        {view === "timelog"      && <TimeLog      uid={user.uid} displayName={displayName} />}
        {view === "dailyreport"  && <DailyReport   uid={user.uid} />}
        {view === "focustools"   && <FocusTools />}
        {view === "subscriptions" && <Subscriptions uid={user.uid} />}
      </main>

      <AddModal
        open={modalOpen}
        month={month}
        categories={categoryList}
        onAddCategory={store.addCategory}
        onClose={() => setModalOpen(false)}
        onSave={async (d) => { await store.addTx(d); setMonth(d.date.slice(0, 7)); toast.success("Expense added."); }}
      />

      <BulkImport
        open={bulkImportOpen}
        onImport={handleImport}
        onClose={() => setBulkImportOpen(false)}
      />

      <OtherModal
        open={otherOpen}
        categories={categoryList}
        onAddCategory={store.addCategory}
        onClose={() => setOtherOpen(false)}
        onSave={handleAddOther}
      />

      <ConfirmDialog
        open={confirmMonth}
        danger
        title={`Delete all entries for ${monthLabel(month)}?`}
        message={`This will permanently remove ${monthTx.length + monthOthers.length} entr${(monthTx.length + monthOthers.length) === 1 ? "y" : "ies"}. This cannot be undone.`}
        confirmLabel="Delete all"
        onConfirm={confirmDeleteMonth}
        onCancel={() => setConfirmMonth(false)}
      />
    </div>
  );
}







