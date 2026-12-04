import { useState, useRef, useEffect } from "react";
import { updateProfile } from "firebase/auth";
import { ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import { auth, storage, db } from "../firebase";
import {
  collection, query, where, orderBy, limit,
  deleteDoc, doc, onSnapshot,
} from "firebase/firestore";
import {
  IconSun, IconMoon, IconBudget, IconCreditCard, IconDebt, IconLoan,
  IconTransactions, IconSalary, IconHouse, IconSubscription, IconTravel,
  IconCalendar, IconDailyReport, IconFocusTools, IconNotes, IconNotebook,
  IconTask, IconTimelog,
} from "./Icons";
import { ACCENTS } from "../accents";
import { getInitials } from "../helpers";
import { useToast } from "./Toast";

// ─── Feature lists ────────────────────────────────────────────────────────────
const FINANCE_FEATURES = [
  { key: "budget",        label: "Debit / Savings", Icon: IconBudget       },
  { key: "creditcards",   label: "Credit Cards",    Icon: IconCreditCard   },
  { key: "debts",         label: "Owed to Me",      Icon: IconDebt         },
  { key: "loans",         label: "Loans",           Icon: IconLoan         },
  { key: "personal",      label: "Personal",        Icon: IconTransactions },
  { key: "salary",        label: "Salary",          Icon: IconSalary       },
  { key: "shared-house",  label: "Shared House",    Icon: IconHouse        },
  { key: "subscriptions", label: "Subscriptions",   Icon: IconSubscription },
  { key: "travel",        label: "Travel",          Icon: IconTravel       },
];
const PRODUCTIVITY_FEATURES = [
  { key: "calendar",    label: "Calendar",     Icon: IconCalendar    },
  { key: "dailyreport", label: "Daily Report", Icon: IconDailyReport },
  { key: "focustools",  label: "Focus Tools",  Icon: IconFocusTools  },
  { key: "notes",       label: "Notes",        Icon: IconNotes       },
  { key: "notebook",    label: "Notebook",     Icon: IconNotebook    },
  { key: "tasks",       label: "Tasks",        Icon: IconTask        },
  { key: "timelog",     label: "Time Log",     Icon: IconTimelog     },
];

// ─── Idle timeout options ─────────────────────────────────────────────────────
const IDLE_OPTIONS = [
  { value: null, label: "Never",    sub: "Stay signed in always"       },
  { value: 15,   label: "15 min",   sub: "After 15 min of inactivity"  },
  { value: 30,   label: "30 min",   sub: "After 30 min (recommended)"  },
  { value: 60,   label: "1 hour",   sub: "After 1 hour of inactivity"  },
  { value: 120,  label: "2 hours",  sub: "After 2 hours of inactivity" },
];

// ─── Helpers ──────────────────────────────────────────────────────────────────
const MAX_AVATAR_BYTES = 2 * 1024 * 1024;

function timeAgo(ts) {
  if (!ts) return "—";
  const d    = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - d) / 1000);
  if (diff < 60)   return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

function fmtDateTime(ts) {
  if (!ts) return "—";
  const d = ts.toDate ? ts.toDate() : new Date(ts);
  return d.toLocaleString("en-US", {
    month: "short", day: "numeric", year: "numeric",
    hour: "2-digit", minute: "2-digit",
  });
}

// ─── Component ────────────────────────────────────────────────────────────────
export default function Profile({
  user, theme, onThemeChange, accent, onAccentChange,
  prefs = {}, onUpdatePref, onNavPrefChange, onNavPrefsReset,
  currentSessionId,
}) {
  const navPrefs    = prefs.navPrefs    || {};
  const compact     = prefs.compact     ?? false;
  const idleTimeout = prefs.idleTimeout !== undefined ? prefs.idleTimeout : 30;

  const [name,      setName]      = useState(user.displayName || "");
  const [saving,    setSaving]    = useState(false);
  const [uploading, setUploading] = useState(false);
  const [photoURL,  setPhotoURL]  = useState(user.photoURL || "");
  const [msg,       setMsg]       = useState(null);
  const fileRef = useRef(null);
  const toast   = useToast();

  // ── Login history ─────────────────────────────────────────────────────────
  const [loginHistory, setLoginHistory] = useState([]);
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(
      collection(db, "loginHistory"),
      where("uid", "==", user.uid),
      orderBy("createdAt", "desc"),
      limit(10),
    );
    return onSnapshot(q, snap =>
      setLoginHistory(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [user?.uid]);

  // ── Active sessions ───────────────────────────────────────────────────────
  const [sessions, setSessions] = useState([]);
  useEffect(() => {
    if (!user?.uid) return;
    const q = query(collection(db, "sessions"), where("uid", "==", user.uid));
    return onSnapshot(q, snap =>
      setSessions(snap.docs.map(d => ({ id: d.id, ...d.data() }))));
  }, [user?.uid]);

  async function handleRevoke(sessionId) {
    await deleteDoc(doc(db, "sessions", sessionId));
  }
  async function handleRevokeAll() {
    const others = sessions.filter(s => s.id !== currentSessionId);
    await Promise.all(others.map(s => deleteDoc(doc(db, "sessions", s.id))));
  }

  // ── Profile edits ─────────────────────────────────────────────────────────
  async function saveName(e) {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true); setMsg(null);
    try {
      await updateProfile(auth.currentUser, { displayName: name.trim() });
      setMsg({ type: "ok", text: "Display name updated." });
      toast.success("Display name updated.");
    } catch (err) {
      setMsg({ type: "error", text: "Failed: " + err.message });
      toast.error("Failed to update name.");
    } finally { setSaving(false); }
  }

  async function handleFile(e) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    if (!file.type.startsWith("image/")) { toast.error("Please choose an image file."); return; }
    if (file.size > MAX_AVATAR_BYTES)    { toast.error("Image is too large (max 2 MB)."); return; }
    if (!storage) { toast.error("Storage isn't configured."); return; }
    setUploading(true);
    try {
      const path = `avatars/${user.uid}/${Date.now()}-${file.name}`;
      const r = storageRef(storage, path);
      await uploadBytes(r, file, { contentType: file.type });
      const url = await getDownloadURL(r);
      await updateProfile(auth.currentUser, { photoURL: url });
      setPhotoURL(url);
      toast.success("Profile photo updated.");
    } catch (err) {
      toast.error("Upload failed: " + (err?.message || "unknown error"));
    } finally { setUploading(false); }
  }

  async function removePhoto() {
    setUploading(true);
    try {
      await updateProfile(auth.currentUser, { photoURL: "" });
      setPhotoURL("");
      toast.success("Reverted to initials.");
    } catch (err) {
      toast.error("Could not remove photo: " + (err?.message || "unknown error"));
    } finally { setUploading(false); }
  }

  const initials = getInitials(user.displayName, user.email);

  return (
    <div style={{ maxWidth: 540 }}>
      <h2 style={{ margin: "0 0 20px", fontSize: 20, fontWeight: 800 }}>Profile</h2>

      {/* ── Avatar + info ── */}
      <div className="card" style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 14 }}>
        <div className="avatar-wrap">
          {photoURL ? (
            <img src={photoURL} alt="Profile" className="avatar-img" />
          ) : (
            <div style={{ width: 52, height: 52, borderRadius: "50%", background: "var(--accent)", color: "#fff", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 18, fontWeight: 800 }}>
              {initials}
            </div>
          )}
          <button className="avatar-edit" onClick={() => fileRef.current?.click()} disabled={uploading} title="Change photo" aria-label="Change profile photo">
            {uploading ? (
              <svg width="12" height="12" viewBox="0 0 12 12" style={{ animation: "spin .8s linear infinite" }} fill="none" stroke="currentColor" strokeWidth="2"><path d="M6 1a5 5 0 1 0 5 5" strokeLinecap="round"/></svg>
            ) : (
              <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"><path d="M2 10.5V12h1.5l6-6L8 4.5l-6 6z"/><path d="M9 4l1 1"/></svg>
            )}
          </button>
          <input ref={fileRef} type="file" accept="image/*" onChange={handleFile} style={{ display: "none" }} />
        </div>
        <div style={{ flex: 1 }}>
          <div style={{ fontWeight: 700, fontSize: 15 }}>{user.displayName || "—"}</div>
          <div style={{ color: "var(--muted)", fontSize: 13, marginTop: 2 }}>{user.email}</div>
          <div style={{ display: "flex", gap: 8, marginTop: 10 }}>
            <button className="btn secondary" style={{ fontSize: 12, padding: "6px 11px" }} onClick={() => fileRef.current?.click()} disabled={uploading}>
              {uploading ? "Uploading…" : photoURL ? "Change photo" : "Upload photo"}
            </button>
            {photoURL && (
              <button className="btn secondary" style={{ fontSize: 12, padding: "6px 11px", color: "var(--danger)", borderColor: "var(--danger)" }} onClick={removePhoto} disabled={uploading}>Remove</button>
            )}
          </div>
        </div>
      </div>

      {/* ── Display name ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Display name</div>
        {msg && (
          <div className={msg.type === "ok" ? "notice" : "banner"} style={{ marginBottom: 12, marginTop: 0 }}>{msg.text}</div>
        )}
        <form onSubmit={saveName} style={{ display: "flex", gap: 10 }}>
          <input style={{ flex: 1 }} value={name} onChange={e => setName(e.target.value)} placeholder="Your display name" />
          <button className="btn primary" type="submit" disabled={saving || !name.trim()}>
            {saving ? "Saving…" : "Save"}
          </button>
        </form>
        <div style={{ marginTop: 10, fontSize: 12, color: "var(--muted)" }}>
          Email address: <strong>{user.email}</strong>
        </div>
      </div>

      {/* ── Appearance ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 14 }}>Appearance</div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => onThemeChange("light")} style={themeBtnStyle(theme === "light")}>
            <IconSun size={22} /> Light
          </button>
          <button onClick={() => onThemeChange("dark")} style={themeBtnStyle(theme === "dark")}>
            <IconMoon size={22} /> Dark
          </button>
        </div>

        <div style={{ marginTop: 20, paddingTop: 16, borderTop: "1px solid var(--line)" }}>
          <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 10 }}>Sidebar density</div>
          <div style={{ display: "flex", gap: 10 }}>
            <button onClick={() => onUpdatePref?.({ compact: false })} style={themeBtnStyle(!compact)}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <rect x="3" y="3" width="5" height="16" rx="1.5"/>
                <path d="M11 7h8M11 11h6M11 15h7"/>
              </svg>
              Comfortable
            </button>
            <button onClick={() => onUpdatePref?.({ compact: true })} style={themeBtnStyle(compact)}>
              <svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
                <rect x="3" y="3" width="4" height="16" rx="1.5"/>
                <path d="M10 6h9M10 9h7M10 12h8M10 15h6M10 18h7"/>
              </svg>
              Compact
            </button>
          </div>
        </div>
      </div>

      {/* ── Accent color ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Accent color</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 14 }}>
          Personalize the highlight color used across the app.
        </div>
        <div className="accent-grid">
          {Object.entries(ACCENTS).map(([key, preset]) => (
            <button key={key} type="button"
              className={`accent-swatch${accent === key ? " active" : ""}`}
              onClick={() => onAccentChange(key)}>
              <span className="accent-dot" style={{ background: preset.swatch }} />
              {preset.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── Auto sign-out ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Auto sign-out</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
          Sign out automatically after a period of inactivity. Keeps your financial data safe.
        </div>
        <div className="prof-idle-grid">
          {IDLE_OPTIONS.map(opt => {
            const isActive = idleTimeout === opt.value;
            return (
              <button key={String(opt.value)}
                className={`prof-idle-btn${isActive ? " prof-idle-btn--active" : ""}`}
                onClick={() => onUpdatePref?.({ idleTimeout: opt.value })}>
                <div className="prof-idle-label">{opt.label}</div>
                <div className="prof-idle-sub">{opt.sub}</div>
              </button>
            );
          })}
        </div>
        {idleTimeout === null && (
          <div style={{ marginTop: 12, fontSize: 12, color: "var(--warn)", background: "color-mix(in srgb, var(--warn) 10%, transparent)", borderRadius: 8, padding: "8px 12px" }}>
            ⚠ Your financial data will remain accessible indefinitely on this device.
          </div>
        )}
      </div>

      {/* ── Active sessions ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Active Sessions</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
          Devices where you're currently signed in. Revoke any you don't recognise.
        </div>
        {sessions.length === 0 ? (
          <div style={{ color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No session data yet.</div>
        ) : (
          <div className="prof-session-list">
            {[...sessions]
              .sort((a, b) => (b.lastSeen?.seconds || 0) - (a.lastSeen?.seconds || 0))
              .map(s => {
                const isCurrent = s.id === currentSessionId;
                return (
                  <div key={s.id} className={`prof-session-row${isCurrent ? " prof-session-row--current" : ""}`}>
                    <div className={`prof-session-dot${isCurrent ? " prof-session-dot--on" : ""}`} />
                    <div className="prof-session-info">
                      <div className="prof-session-name">
                        {s.browser} · {s.os} · {s.device}
                        {isCurrent && <span className="prof-session-badge">This device</span>}
                      </div>
                      <div className="prof-session-meta">
                        Signed in {fmtDateTime(s.createdAt)} · Last active {timeAgo(s.lastSeen)}
                      </div>
                    </div>
                    {!isCurrent && (
                      <button
                        className="btn secondary"
                        style={{ fontSize: 11, padding: "4px 10px", color: "var(--danger)", borderColor: "var(--danger)", flexShrink: 0 }}
                        onClick={() => handleRevoke(s.id)}
                      >
                        Revoke
                      </button>
                    )}
                  </div>
                );
              })}
          </div>
        )}
        {sessions.filter(s => s.id !== currentSessionId).length > 0 && (
          <button
            className="btn secondary"
            style={{ width: "100%", marginTop: 12, fontSize: 12, color: "var(--danger)", borderColor: "var(--danger)" }}
            onClick={handleRevokeAll}
          >
            Sign out of all other devices
          </button>
        )}
      </div>

      {/* ── Login history ── */}
      <div className="card" style={{ marginBottom: 14 }}>
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Login History</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 16 }}>
          Recent sign-ins to your account across all devices.
        </div>
        {loginHistory.length === 0 ? (
          <div style={{ color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "16px 0" }}>No history yet.</div>
        ) : (
          <div className="prof-session-list">
            {loginHistory.map((entry, i) => (
              <div key={entry.id} className="prof-session-row">
                <div className="prof-session-dot" />
                <div className="prof-session-info">
                  <div className="prof-session-name">
                    {entry.browser} · {entry.os} · {entry.device}
                    {i === 0 && <span className="prof-session-badge">Most recent</span>}
                  </div>
                  <div className="prof-session-meta">{fmtDateTime(entry.createdAt)}</div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── Feature visibility ── */}
      <div className="card">
        <div style={{ fontWeight: 700, fontSize: 13, marginBottom: 4 }}>Feature Visibility</div>
        <div style={{ fontSize: 12, color: "var(--muted)", marginBottom: 20 }}>
          Choose which features appear in the sidebar and dashboard. Syncs across all your devices.
        </div>
        <div className="pref-grid">
          <div className="pref-group">
            <div className="pref-group-label">Finance</div>
            {FINANCE_FEATURES.map(({ key, label, Icon }) => (
              <div key={key} className="pref-row" onClick={() => onNavPrefChange?.(key, navPrefs[key] === false)}>
                <span className="pref-icon"><Icon size={15} /></span>
                <span className="pref-label">{label}</span>
                <div className={`pref-switch${navPrefs[key] !== false ? " pref-switch--on" : ""}`}>
                  <div className="pref-thumb" />
                </div>
              </div>
            ))}
          </div>
          <div className="pref-group">
            <div className="pref-group-label">Productivity</div>
            {PRODUCTIVITY_FEATURES.map(({ key, label, Icon }) => (
              <div key={key} className="pref-row" onClick={() => onNavPrefChange?.(key, navPrefs[key] === false)}>
                <span className="pref-icon"><Icon size={15} /></span>
                <span className="pref-label">{label}</span>
                <div className={`pref-switch${navPrefs[key] !== false ? " pref-switch--on" : ""}`}>
                  <div className="pref-thumb" />
                </div>
              </div>
            ))}
          </div>
        </div>
        <button className="btn secondary" style={{ marginTop: 20, fontSize: 12, width: "100%" }} onClick={onNavPrefsReset}>
          Reset to defaults (show all)
        </button>
      </div>

    </div>
  );
}

function themeBtnStyle(active) {
  return {
    flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
    padding: "14px 10px", borderRadius: "var(--radius-sm)",
    border: `2px solid ${active ? "var(--accent)" : "var(--line)"}`,
    background: active ? "var(--accent-bg)" : "transparent",
    cursor: "pointer", color: active ? "var(--accent)" : "var(--muted)",
    fontWeight: 600, fontSize: 13, transition: "all .15s",
  };
}
