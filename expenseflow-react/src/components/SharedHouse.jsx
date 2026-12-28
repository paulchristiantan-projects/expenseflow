import { useState, useMemo, useEffect } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import { collection, query, where, onSnapshot } from "firebase/firestore";
import { IconTrash, IconPlus, IconImport } from "./Icons";
import HouseDashboard from "./HouseDashboard";
import { HouseBulkImportModal, effectiveHouseBycat } from "./HouseExpenses";
import { money, monthLabel } from "../helpers";
import ConfirmDialog from "./ConfirmDialog";
import { useToast } from "./Toast";
import MonthPicker from "./MonthPicker";
import BillMonitor from "./BillMonitor";
import ApplianceCalculator from "./ApplianceCalculator";

const MONTHS_LONG = [
  "January","February","March","April","May","June",
  "July","August","September","October","November","December",
];

function SectionDivider({ label }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 12, margin: "26px 0 14px" }}>
      <span style={{ fontSize: 11, fontWeight: 700, color: "var(--muted)", textTransform: "uppercase", letterSpacing: ".08em", whiteSpace: "nowrap" }}>
        {label}
      </span>
      <div style={{ flex: 1, height: 1, background: "var(--accent-soft)" }} />
    </div>
  );
}

// ── Member chip ───────────────────────────────────────────────────────────────
function MemberChip({ email, isOwner, isPending, canRemove, onRemove }) {
  return (
    <div style={{
      display: "flex", alignItems: "center", gap: 8,
      padding: "7px 12px", borderRadius: 20,
      background: isPending ? "var(--bg)" : "var(--accent-bg)",
      border: `1px solid ${isPending ? "var(--line)" : "var(--accent-soft)"}`,
      fontSize: 13,
    }}>
      <span style={{
        width: 24, height: 24, borderRadius: "50%",
        background: isOwner ? "var(--accent)" : isPending ? "var(--line)" : "var(--accent-soft)",
        color: isOwner ? "#fff" : "var(--accent)",
        display: "flex", alignItems: "center", justifyContent: "center",
        fontSize: 10, fontWeight: 800, flexShrink: 0,
      }}>
        {email[0].toUpperCase()}
      </span>
      <span style={{ color: "var(--text)" }}>{email}</span>
      {isOwner  && <span style={{ fontSize: 11, color: "var(--accent)", fontWeight: 700, marginLeft: 2 }}>owner</span>}
      {isPending && <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 600, marginLeft: 2 }}>pending</span>}
      {canRemove && (
        <button
          onClick={() => onRemove(email)}
          style={{
            background: "none", border: "1px solid var(--line)", borderRadius: 6,
            cursor: "pointer", color: "var(--danger)", padding: "2px 7px",
            fontSize: 11, fontWeight: 600, marginLeft: 4, lineHeight: 1.4,
          }}
          title={`Remove ${email}`}
        >
          Remove
        </button>
      )}
    </div>
  );
}

// ── House selector / create panel ─────────────────────────────────────────────
function HouseSelector({ sharedHouses, selectedHouseId, onSelect, onCreate, userEmail }) {
  const [creating, setCreating] = useState(false);
  const [newName,  setNewName]  = useState("");
  const [busy,     setBusy]     = useState(false);

  async function handleCreate(e) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try { await onCreate(newName.trim()); setNewName(""); setCreating(false); }
    catch (err) { alert("Failed: " + err.message); }
    finally { setBusy(false); }
  }

  return (
    <div style={{ width: "100%" }}>
      <h2 style={{ margin: "0 0 6px", fontSize: 20, fontWeight: 800 }}>Shared House</h2>
      <p style={{ margin: "0 0 20px", color: "var(--muted)", fontSize: 14 }}>
        Share house expenses with household members. They get read-only access; only the owner can add or edit entries.
      </p>

      {sharedHouses.length > 0 && (
        <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 16 }}>
          {sharedHouses.map((h) => (
            <button
              key={h.id}
              className={`card ${selectedHouseId === h.id ? "kpi-accent" : ""}`}
              style={{
                textAlign: "left", cursor: "pointer", display: "flex",
                alignItems: "center", justifyContent: "space-between",
                padding: "14px 16px", border: `2px solid ${selectedHouseId === h.id ? "var(--accent)" : "var(--line)"}`,
                background: selectedHouseId === h.id ? "var(--accent-bg)" : "var(--card)",
                borderRadius: 12, gap: 12,
              }}
              onClick={() => onSelect(h.id)}
            >
              <div>
                <div style={{ fontWeight: 700, fontSize: 15, color: "var(--text)" }}>{h.name}</div>
                <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>
                  {h.ownerEmail === userEmail ? "You own this" : `Shared by ${h.ownerEmail}`}
                  {" · "}
                  {(h.memberEmails?.length || 0) + (h.pendingEmails?.length || 0)} member{((h.memberEmails?.length || 0) + (h.pendingEmails?.length || 0)) !== 1 ? "s" : ""}
                </div>
              </div>
              <span style={{ color: "var(--accent)", fontSize: 13, fontWeight: 600 }}>
                {selectedHouseId === h.id ? "Viewing ↓" : "Open →"}
              </span>
            </button>
          ))}
        </div>
      )}

      {!creating ? (
        <button className="btn primary" onClick={() => setCreating(true)}>
          <IconPlus size={14} /> New shared house
        </button>
      ) : (
        <form onSubmit={handleCreate} className="card" style={{ display: "flex", flexDirection: "column", gap: 12, padding: 16 }}>
          <div style={{ fontWeight: 700, fontSize: 13 }}>New shared house</div>
          <input
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="e.g. Home, Family House…"
            style={{ width: "100%" }}
          />
          <div style={{ display: "flex", gap: 8 }}>
            <button className="btn primary" type="submit" disabled={busy || !newName.trim()}>
              {busy ? "Creating…" : "Create"}
            </button>
            <button className="btn secondary" type="button" onClick={() => setCreating(false)}>Cancel</button>
          </div>
        </form>
      )}
    </div>
  );
}

// ── Member management panel ────────────────────────────────────────────────────
function MembersPanel({ house, isOwner, userEmail, onInvite, onRemove, onRename, onDelete, onMigrate, onClear, personalHouseCount, personalGroceryCount }) {
  const [email,      setEmail]      = useState("");
  const [busy,       setBusy]       = useState(false);
  const [migrating,  setMigrating]  = useState(false);
  const [clearing,   setClearing]   = useState(false);
  const [msg,         setMsg]         = useState(null);
  const [confirmDel,  setConfirmDel]  = useState(false);
  const [deleting,    setDeleting]    = useState(false);
  const [confirmClear,setConfirmClear]= useState(false);
  const [renaming,    setRenaming]    = useState(false);
  const [newName,     setNewName]     = useState(house.name);
  const [savingName,  setSavingName]  = useState(false);
  const toast = useToast();

  async function handleInvite(e) {
    e.preventDefault();
    const trimmed = email.trim().toLowerCase();
    if (!trimmed) return;
    setBusy(true); setMsg(null);
    try {
      await onInvite(house.id, trimmed);
      setMsg({ type: "ok", text: `Invite sent to ${trimmed}.` });
      setEmail("");
    } catch (err) {
      setMsg({ type: "error", text: err.message });
    } finally {
      setBusy(false);
    }
  }

  async function handleRemove(memberEmail) {
    if (!window.confirm(`Remove ${memberEmail} from this house?`)) return;
    try { await onRemove(house.id, memberEmail); }
    catch (err) { alert("Failed: " + err.message); }
  }

  async function handleDelete() {
    setDeleting(true);
    try {
      await onDelete(house.id);
      toast.success(`"${house.name}" deleted.`);
      // Parent unmounts this panel and returns to the house list after onDelete
    } catch (err) {
      toast.error("Delete failed: " + err.message);
      setDeleting(false);
      setConfirmDel(false);
    }
  }

  async function handleRename(e) {
    e.preventDefault();
    if (!newName.trim() || newName.trim() === house.name) { setRenaming(false); return; }
    setSavingName(true);
    try { await onRename(house.id, newName.trim()); setRenaming(false); setMsg({ type: "ok", text: "House renamed." }); }
    catch (err) { setMsg({ type: "error", text: err.message }); }
    finally { setSavingName(false); }
  }

  async function handleMigrate() {
    if (!window.confirm(
      `Copy all your personal house data (${personalHouseCount} bills, ${personalGroceryCount} grocery items) into "${house.name}"?\n\nYour personal data will NOT be deleted — this only copies it.`
    )) return;
    setMigrating(true); setMsg(null);
    try {
      const result = await onMigrate();
      setMsg({ type: "ok", text: `Migrated ${result.bills} bills and ${result.grocery} grocery items.` });
    } catch (err) {
      setMsg({ type: "error", text: "Migration failed: " + err.message });
    } finally {
      setMigrating(false);
    }
  }

  async function handleClear() {
    setConfirmClear(false);
    setClearing(true); setMsg(null);
    try {
      const count = await onClear();
      setMsg({ type: "ok", text: `Cleared ${count} entries. You can now re-migrate cleanly.` });
      toast.success(`Cleared ${count} entries.`);
    } catch (err) {
      setMsg({ type: "error", text: "Clear failed: " + err.message });
      toast.error("Clear failed: " + err.message);
    } finally {
      setClearing(false);
    }
  }

  const allMembers = [
    { email: house.ownerEmail, isOwner: true, isPending: false },
    ...(house.memberEmails  || []).map((e) => ({ email: e, isOwner: false, isPending: false })),
    ...(house.pendingEmails || []).map((e) => ({ email: e, isOwner: false, isPending: true  })),
  ];

  return (
    <div className="card" style={{ marginTop: 0 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        {renaming && isOwner ? (
          <form onSubmit={handleRename} style={{ display: "flex", gap: 8, flex: 1, marginRight: 8 }}>
            <input autoFocus value={newName} onChange={(e) => setNewName(e.target.value)} style={{ flex: 1 }} />
            <button className="btn primary" type="submit" disabled={savingName || !newName.trim()}>
              {savingName ? "Saving…" : "Save"}
            </button>
            <button className="btn secondary" type="button" onClick={() => { setRenaming(false); setNewName(house.name); }}>Cancel</button>
          </form>
        ) : (
          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <span style={{ fontWeight: 700, fontSize: 15 }}>{house.name}</span>
            {isOwner && (
              <button
                onClick={() => { setRenaming(true); setNewName(house.name); }}
                style={{ background: "none", border: "1px solid var(--line)", borderRadius: 6, cursor: "pointer", color: "var(--muted)", fontSize: 12, padding: "3px 8px" }}
              >
                Rename
              </button>
            )}
          </div>
        )}
      </div>

      <div style={{ display: "flex", flexWrap: "wrap", gap: 8, marginBottom: 16 }}>
        {allMembers.map((m) => (
          <MemberChip
            key={m.email}
            email={m.email}
            isOwner={m.isOwner}
            isPending={m.isPending}
            canRemove={isOwner && !m.isOwner}
            onRemove={handleRemove}
          />
        ))}
      </div>

      {isOwner && (
        <>
          {msg && (
            <div className={msg.type === "ok" ? "notice" : "banner"} style={{ marginBottom: 10, marginTop: 0 }}>
              {msg.text}
            </div>
          )}
          <form onSubmit={handleInvite} style={{ display: "flex", gap: 8, marginBottom: 16 }}>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Enter email to invite…"
              style={{ flex: 1 }}
            />
            <button className="btn primary" type="submit" disabled={busy || !email.trim()}>
              {busy ? "Inviting…" : "Invite"}
            </button>
          </form>

          {/* Migrate personal data */}
          {(personalHouseCount > 0 || personalGroceryCount > 0) && (
            <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, marginBottom: 14 }}>
              <div style={{ fontSize: 13, color: "var(--muted)", marginBottom: 8 }}>
                You have <strong>{personalHouseCount}</strong> personal bills and <strong>{personalGroceryCount}</strong> grocery items.
                Copy them into this shared house so members can see them.
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button className="btn secondary" onClick={handleMigrate} disabled={migrating}>
                  {migrating ? "Copying…" : "Copy personal data here"}
                </button>
                <button
                  className="btn secondary"
                  style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
                  onClick={() => setConfirmClear(true)}
                  disabled={clearing}
                  title="Wipe all shared house data (use before re-migrating)"
                >
                  {clearing ? "Clearing…" : "Clear shared data"}
                </button>
              </div>
            </div>
          )}

          <div style={{ borderTop: "1px solid var(--line)", paddingTop: 14, marginTop: 4 }}>
            <button
              className="btn secondary"
              style={{ color: "var(--danger)", borderColor: "var(--danger)" }}
              onClick={() => setConfirmDel(true)}
              disabled={deleting}
            >
              <IconTrash size={13} /> {deleting ? "Deleting…" : "Delete shared house"}
            </button>
          </div>
        </>
      )}

      <ConfirmDialog
        open={confirmClear}
        danger
        title={`Clear all data in "${house.name}"?`}
        message="This permanently removes every bill and grocery item in this shared house. Members will be kept. This cannot be undone."
        confirmLabel="Clear data"
        onConfirm={handleClear}
        onCancel={() => setConfirmClear(false)}
      />

      <ConfirmDialog
        open={confirmDel}
        danger
        title={`Delete "${house.name}"?`}
        message="This permanently deletes the shared house along with all its bills and grocery items for every member. This cannot be undone."
        confirmLabel="Delete house"
        onConfirm={handleDelete}
        onCancel={() => setConfirmDel(false)}
      />
    </div>
  );
}

// ── Main SharedHouse component ────────────────────────────────────────────────
export default function SharedHouse({
  sharedHouseStore, month, onMonthChange, months, userEmail, today,
  personalHouse, personalGrocery, uid,
}) {
  const {
    sharedHouses, selectedHouseId, setSelectedHouseId,
    selectedHouse, isOwner,
    house, grocery, loading,
    createSharedHouse, inviteMember, removeMember, renameSharedHouse, deleteSharedHouse,
    addBill, updateBill, deleteBill, importBills,
    addGrocery, deleteGrocery, importGrocery,
    migrateToShared, clearSharedData,
  } = sharedHouseStore;

  const [showBulkImport, setShowBulkImport] = useState(false);
  const [houseTab,       setHouseTab]       = useState("overview"); // "overview" | "members" | "bills" | "appliances"

  // ── Utility bills from Bill Monitor ─────────────────────────────────────
  const [utilityBills, setUtilityBills] = useState([]);
  useEffect(() => {
    setUtilityBills([]);
    if (!selectedHouseId) return;
    const q = query(collection(db, "utilityBills"), where("houseId", "==", selectedHouseId));
    return onSnapshot(q, snap => {
      setUtilityBills(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
  }, [selectedHouseId]);

  // Convert utility bills to house-entry shape for the current month
  const monthUtilityEntries = useMemo(() => {
    const TYPE_TO_CAT = {
      meralco:           "Electricity",
      water:             "Water",
      internet:          "Internet",
      "house-payment":   "House Payment",
      "association-dues":"Association Dues",
    };
    return utilityBills
      .filter(b => b.date?.startsWith(month))
      .map(b => ({
        id:              b.id,
        cat:             TYPE_TO_CAT[b.type] || b.type,
        amount:          b.amount,
        usage:           b.consumption ?? null,
        note:            null,
        month,
        fromBillMonitor: true,
      }));
  }, [utilityBills, month]);

  // ── All hooks MUST be before any conditional return ──────────────────────
  const year = month.slice(0, 4);

  // Build months from actual shared house data so members see all active months
  const sharedMonths = useMemo(() => {
    const all = [
      ...house,
      ...grocery,
      ...(sharedHouseStore.tuition   || []),
      ...(sharedHouseStore.otherExpense || []),
    ];
    const set = new Set(all.map((x) => x.month).filter(Boolean));
    months.forEach((m) => set.add(m));
    utilityBills.forEach(b => { if (b.date) set.add(b.date.slice(0, 7)); });
    return [...set].sort().reverse();
  }, [house, grocery, sharedHouseStore.tuition, sharedHouseStore.otherExpense, months, utilityBills]);

  // Year-level data for the "Year at a glance" section
  const yearHouseData = useMemo(() => {
    const allItems = [
      ...house,
      ...grocery,
      ...(sharedHouseStore.tuition      || []),
      ...(sharedHouseStore.otherExpense || []),
      ...utilityBills.map(b => ({ month: b.date?.slice(0, 7) })),
    ];
    return allItems.filter((x) => x.month?.startsWith(year));
  }, [house, grocery, sharedHouseStore.tuition, sharedHouseStore.otherExpense, utilityBills, year]);

  const monthHouse   = house.filter((x)   => x.month === month);
  const monthGrocery = grocery.filter((x) => x.month === month);

  // ── Conditional early returns (no hooks after this point) ────────────────
  if (!selectedHouseId || !selectedHouse) {
    return (
      <HouseSelector
        sharedHouses={sharedHouses}
        selectedHouseId={selectedHouseId}
        onSelect={(id) => { setSelectedHouseId(id); setHouseTab("overview"); }}
        onCreate={createSharedHouse}
        userEmail={userEmail}
      />
    );
  }

  if (loading) return <div className="loading">Loading shared house…</div>;

  // ── Year at a glance derived values (plain computations, not hooks) ───────
  // Compute DEDUPED monthly totals using the same logic as the dashboard:
  // effectiveHouseBycat replaces the bill-level "Food & Essentials" total with
  // the grocery items total when grocery data exists, preventing double-counting.
  const yearMonthMap = {};
  for (let i = 1; i <= 12; i++) {
    const key      = `${year}-${String(i).padStart(2, "0")}`;
    const mHouse   = house.filter((x) => x.month === key);
    const mGrocery = grocery.filter((x) => x.month === key);
    const mTuition = (sharedHouseStore.tuition      || []).filter((x) => x.month === key);
    const mOther   = (sharedHouseStore.otherExpense || []).filter((x) => x.month === key);
    const mUtil    = utilityBills
      .filter(b => b.date?.startsWith(key))
      .map(b => ({
        cat: { meralco: "Electricity", water: "Water", internet: "Internet", "house-payment": "House Payment", "association-dues": "Association Dues" }[b.type] || b.type,
        amount: b.amount,
        month: key,
      }));
    const utilCats = new Set(mUtil.map(u => u.cat));
    const bycat    = effectiveHouseBycat([...mHouse.filter(h => !utilCats.has(h.cat)), ...mUtil], mGrocery, mTuition, mOther);
    const total    = Object.values(bycat).reduce((s, v) => s + v, 0);
    if (total > 0) yearMonthMap[key] = total;
  }
  const yearTotal    = Object.values(yearMonthMap).reduce((s, v) => s + v, 0);
  const monthRows    = Array.from({ length: 12 }, (_, i) => {
    const key = `${year}-${String(i + 1).padStart(2, "0")}`;
    return { key, label: MONTHS_LONG[i], total: yearMonthMap[key] || 0, isCurrent: key === month };
  }).reverse();
  const activeMonths = monthRows.filter((r) => r.total > 0);
  const avgPerMonth  = activeMonths.length ? yearTotal / activeMonths.length : 0;
  const topMonth     = [...monthRows].sort((a, b) => b.total - a.total)[0];
  const maxMonth     = Math.max(...monthRows.map((r) => r.total), 1);
  const monthName    = new Date(month + "-01").toLocaleString("en-US", { month: "long", year: "numeric" });

  return (
    <div>
      {/* ── Header ── */}
      <div className="top" style={{ marginBottom: 0 }}>
        <div className="greeting">
          <h1>
            <button
              onClick={() => { setSelectedHouseId(null); setHouseTab("overview"); }}
              style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", fontSize: 14, padding: 0, marginRight: 8 }}
            >
              ← All houses
            </button>
            {selectedHouse?.name}
            {!isOwner && <span style={{ fontSize: 13, color: "var(--muted)", fontWeight: 400, marginLeft: 8 }}>read-only</span>}
          </h1>
        </div>
        <div className="top-actions">
          {houseTab === "overview" && (
            <MonthPicker value={month} onChange={onMonthChange} months={sharedMonths} />
          )}
          {houseTab === "overview" && isOwner && (
            <button className="btn secondary" onClick={() => setShowBulkImport(true)}>
              <IconImport size={14} /> Bulk Import
            </button>
          )}
        </div>
      </div>

      {/* ── Tab bar ── */}
      <div className="tab-bar">
        <button
          className={`tab-btn${houseTab === "overview" ? " active" : ""}`}
          onClick={() => setHouseTab("overview")}
        >
          <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <path d="M2 7.5L9 2l7 5.5V16a1 1 0 0 1-1 1H3a1 1 0 0 1-1-1V7.5z"/>
            <path d="M6.5 17V11h5v6"/>
          </svg>
          <span>Overview</span>
        </button>
        <button
          className={`tab-btn${houseTab === "members" ? " active" : ""}`}
          onClick={() => setHouseTab("members")}
        >
          <svg width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <circle cx="6" cy="5" r="2.5"/>
            <path d="M1 14c0-3 2-4.5 5-4.5s5 1.5 5 4.5"/>
            <circle cx="12" cy="5" r="2"/>
            <path d="M15 13c0-2-1.3-3.5-3-3.5"/>
          </svg>
          <span>Members</span>
        </button>
        <button
          className={`tab-btn${houseTab === "bills" ? " active" : ""}`}
          onClick={() => setHouseTab("bills")}
        >
          <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="2" width="14" height="14" rx="2"/>
            <path d="M5 12.5l2.5-3 2 2L12 8"/>
            <path d="M5 6h3M5 8h2"/>
          </svg>
          <span>Bill Monitor</span>
        </button>
        <button
          className={`tab-btn${houseTab === "appliances" ? " active" : ""}`}
          onClick={() => setHouseTab("appliances")}
        >
          <svg width="14" height="14" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
            <rect x="2" y="4" width="14" height="10" rx="2"/>
            <path d="M6 4V2M12 4V2"/>
            <circle cx="9" cy="9" r="2"/>
            <path d="M9 7V5M9 13v-2M7 9H5M13 9h-2"/>
          </svg>
          <span>Appliances</span>
        </button>
      </div>
      {/* ══ OVERVIEW TAB ══ */}
      {houseTab === "overview" && (
        <>
          <SectionDivider label={monthName} />

          <HouseDashboard
            house={[
              // Exclude manual house entries for categories already covered by Bill Monitor
              ...monthHouse.filter(h => !new Set(monthUtilityEntries.map(e => e.cat)).has(h.cat)),
              ...monthUtilityEntries,
            ]}
            grocery={monthGrocery}
            tuition={sharedHouseStore.tuition?.filter((x) => x.month === month) || []}
            otherExpense={sharedHouseStore.otherExpense?.filter((x) => x.month === month) || []}
            month={month}
            readOnly={!isOwner}
            onAdd={isOwner ? addBill : async () => {}}
            onUpdate={isOwner ? updateBill : async () => {}}
            onDelete={isOwner ? deleteBill : async () => {}}
            onAddGrocery={isOwner ? addGrocery : async () => {}}
            onDelGrocery={isOwner ? deleteGrocery : async () => {}}
            onAddTuition={isOwner ? sharedHouseStore.addTuition : async () => {}}
            onDelTuition={isOwner ? sharedHouseStore.deleteTuition : async () => {}}
            onAddOther={isOwner ? sharedHouseStore.addOtherExpense : async () => {}}
            onDelOther={isOwner ? sharedHouseStore.deleteOtherExpense : async () => {}}
            customCats={selectedHouse?.customCategories || []}
            onAddCategory={isOwner ? (name) => sharedHouseStore.addCategory(selectedHouse.id, name) : undefined}
          />

          <SectionDivider label={`${year} — Year at a glance`} />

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

          <div className="card dash-section-card">
            <div className="ys-year-head">
              <span style={{ fontWeight: 800, fontSize: 15 }}>{year} — Monthly</span>
              <span style={{ fontSize: 11, color: "var(--muted)", fontWeight: 700, textTransform: "uppercase", letterSpacing: ".06em" }}>
                {yearHouseData.length} records
              </span>
            </div>
            <div className="ys-col-head">
              <span>Month</span>
              <span className="ys-col-count">Records</span>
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
                      <span style={{ fontSize: 10, fontWeight: 700, color: "var(--accent)", background: "var(--accent-bg)", padding: "1px 6px", borderRadius: 10, marginLeft: 7, verticalAlign: "middle" }}>
                        viewing
                      </span>
                    )}
                  </span>
                </div>
                <span className="ys-col-count ys-count-cell" style={{ fontSize: 12, color: "var(--muted)" }}>—</span>
                <div className="ys-col-bar ys-bar-track">
                  {row.total > 0 && (
                    <div className="ys-bar-fill" style={{ width: `${(row.total / maxMonth) * 100}%`, background: row.isCurrent ? "var(--accent)" : undefined }} />
                  )}
                </div>
                <span className="ys-month-amt">{row.total ? money(row.total) : "—"}</span>
              </div>
            ))}
            {yearTotal > 0 && (
              <div className="ys-total-row">
                <span>Total</span>
                <span className="ys-total-amt">{money(yearTotal)}</span>
              </div>
            )}
          </div>
        </>
      )}

      {/* ══ MEMBERS TAB ══ */}
      {houseTab === "members" && (
        <MembersPanel
          house={selectedHouse}
          isOwner={isOwner}
          userEmail={userEmail}
          onInvite={inviteMember}
          onRemove={removeMember}
          onRename={renameSharedHouse}
          onDelete={deleteSharedHouse}
          onMigrate={() => migrateToShared(personalHouse, personalGrocery)}
          onClear={clearSharedData}
          personalHouseCount={personalHouse?.length || 0}
          personalGroceryCount={personalGrocery?.length || 0}
        />
      )}

      {/* ══ BILLS TAB ══ */}
      {houseTab === "bills" && (
        <BillMonitor
          houseId={selectedHouse.id}
          ownerUid={selectedHouse.ownerUid}
          isOwner={isOwner}
        />
      )}

      {/* ══ APPLIANCES TAB ══ */}
      {houseTab === "appliances" && (
        <ApplianceCalculator
          houseId={selectedHouse.id}
          memberCount={
            1 +
            (selectedHouse.memberEmails?.length  || 0)
          }
        />
      )}

      {/* ── Bulk import modal ── */}
      {showBulkImport && createPortal(
        <HouseBulkImportModal
          open={showBulkImport}
          onImport={importBills}
          onImportGrocery={importGrocery}
          onClose={() => setShowBulkImport(false)}
        />,
        document.body,
      )}
    </div>
  );
}
