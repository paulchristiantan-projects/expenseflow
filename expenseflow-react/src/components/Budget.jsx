import { useState } from "react";
import { createPortal } from "react-dom";
import { money } from "../helpers";
import { IconPlus, IconEdit, IconTrash, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

function timeAgo(ts) {
  if (!ts) return null;
  const diff  = Date.now() - ts;
  const mins  = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days  = Math.floor(diff / 86400000);
  if (mins  < 1)  return "just now";
  if (mins  < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  if (days  < 7)  return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

// ─── Color presets (gradient pairs) ──────────────────────────────────────────
const WALLET_COLORS = [
  { label: "Indigo",  value: "#4a5adf", grad: "linear-gradient(135deg,#4a5adf,#7c8cff)"  },
  { label: "Crimson", value: "#be123c", grad: "linear-gradient(135deg,#be123c,#f43f5e)"  },
  { label: "Ocean",   value: "#0e7cc4", grad: "linear-gradient(135deg,#0e7cc4,#38bdf8)"  },
  { label: "Emerald", value: "#0f9d6e", grad: "linear-gradient(135deg,#0f9d6e,#34d399)"  },
  { label: "Amber",   value: "#d97706", grad: "linear-gradient(135deg,#d97706,#f59e0b)"  },
  { label: "Violet",  value: "#7c3aed", grad: "linear-gradient(135deg,#7c3aed,#a78bfa)"  },
  { label: "Rose",    value: "#e11d63", grad: "linear-gradient(135deg,#e11d63,#fb7185)"  },
  { label: "Navy",    value: "#1e3a5f", grad: "linear-gradient(135deg,#1e3a5f,#2563eb)"  },
  { label: "Teal",    value: "#0d9488", grad: "linear-gradient(135deg,#0d9488,#2dd4bf)"  },
  { label: "Slate",   value: "#475569", grad: "linear-gradient(135deg,#475569,#64748b)"  },
];

function getGrad(color) {
  return WALLET_COLORS.find((c) => c.value === color)?.grad
    || `linear-gradient(135deg, ${color}, ${color}cc)`;
}

const WALLET_ICONS = [
  { label: "Bank",    value: "bank"    },
  { label: "Wallet",  value: "wallet"  },
  { label: "Phone",   value: "phone"   },
  { label: "Card",    value: "card"    },
  { label: "Cash",    value: "cash"    },
  { label: "Savings", value: "savings" },
];

function WalletSvgIcon({ type, size = 22 }) {
  const s = { width: size, height: size, viewBox: "0 0 22 22", fill: "none", stroke: "currentColor", strokeWidth: "1.7", strokeLinecap: "round", strokeLinejoin: "round" };
  if (type === "bank")    return <svg {...s}><path d="M3 9h16M3 9l8-5 8 5M5 9v7M9 9v7M13 9v7M17 9v7M3 16h16"/></svg>;
  if (type === "phone")   return <svg {...s}><rect x="6" y="2" width="10" height="18" rx="2"/><circle cx="11" cy="17" r="1" fill="currentColor" stroke="none"/></svg>;
  if (type === "card")    return <svg {...s}><rect x="2" y="6" width="18" height="12" rx="2"/><path d="M2 10h18M6 14h3"/></svg>;
  if (type === "cash")    return <svg {...s}><rect x="2" y="6" width="18" height="12" rx="2"/><circle cx="11" cy="12" r="3"/></svg>;
  if (type === "savings") return <svg {...s}><path d="M4 16c0-4 3-7 7-7s7 3 7 7"/><path d="M11 9V5M8 5h6"/><circle cx="16" cy="16" r="1" fill="currentColor" stroke="none"/></svg>;
  return <svg {...s}><rect x="2" y="6" width="18" height="12" rx="2"/><path d="M16 12h2M2 10h18"/></svg>;
}

// ─── Account card (premium debit card style) ──────────────────────────────────
function AccountCard({ wallet, totalBalance, onEdit, onDelete }) {
  const pct  = totalBalance > 0 ? (wallet.balance / totalBalance) * 100 : 0;
  const grad = getGrad(wallet.color);

  return (
    <div className="wlt-card" style={{ background: grad }}>
      <div className="wlt-orb-1" />
      <div className="wlt-orb-2" />

      {/* Top: icon + actions */}
      <div className="wlt-top">
        <div className="wlt-icon">
          <WalletSvgIcon type={wallet.icon || "wallet"} size={22} />
        </div>
        <div className="wlt-actions">
          <button title="Edit"   onClick={() => onEdit(wallet)}><IconEdit   size={13}/></button>
          <button title="Delete" onClick={() => onDelete(wallet)}><IconTrash size={13}/></button>
        </div>
      </div>

      {/* Balance */}
      <div className="wlt-balance">{money(wallet.balance)}</div>

      {/* Account name */}
      <div className="wlt-name">{wallet.name}</div>

      {/* Footer: bar + % */}
      <div className="wlt-footer">
        <div className="wlt-bar-track">
          <div className="wlt-bar-fill" style={{ width: `${Math.min(100, pct)}%` }} />
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", marginTop: 5 }}>
          <span className="wlt-pct">{Math.round(pct)}% of total</span>
          {wallet.updatedAt && <span className="wlt-pct">{timeAgo(wallet.updatedAt)}</span>}
        </div>
      </div>
    </div>
  );
}

// ─── Add / Edit modal ─────────────────────────────────────────────────────────
function WalletModal({ initial, onSave, onClose }) {
  const [name,    setName]    = useState(initial?.name    ?? "");
  const [balance, setBalance] = useState(initial?.balance ?? "");
  const [color,   setColor]   = useState(initial?.color   ?? WALLET_COLORS[0].value);
  const [icon,    setIcon]    = useState(initial?.icon    ?? "wallet");

  function submit(e) {
    e.preventDefault();
    if (!name.trim() || balance === "") return;
    onSave({ name: name.trim(), balance: Number(balance), color, icon });
  }

  const grad = getGrad(color);

  return createPortal(
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ width: "min(460px,100%)" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 18 }}>
          <h2 style={{ margin: 0, fontSize: 18, fontWeight: 800 }}>
            {initial ? "Edit account" : "Add account"}
          </h2>
          <button onClick={onClose} style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4 }}>
            <IconClose />
          </button>
        </div>

        {/* Live preview card */}
        <div className="wlt-card wlt-card--preview" style={{ background: grad, marginBottom: 20, cursor: "default" }}>
          <div className="wlt-orb-1" /><div className="wlt-orb-2" />
          <div className="wlt-top">
            <div className="wlt-icon"><WalletSvgIcon type={icon} size={22} /></div>
          </div>
          <div className="wlt-balance">{balance !== "" ? money(Number(balance)) : "₱0.00"}</div>
          <div className="wlt-name">{name || "Account name"}</div>
        </div>

        <form onSubmit={submit}>
          <div className="formgrid">
            <div className="field full">
              <label>Account name</label>
              <input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. BPI, GCash, Maya" required autoFocus />
            </div>
            <div className="field full">
              <label>Balance (PHP)</label>
              <input type="number" step="0.01" min="0" value={balance} onChange={(e) => setBalance(e.target.value)} placeholder="0.00" required />
            </div>
            <div className="field full">
              <label>Icon</label>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                {WALLET_ICONS.map((w) => (
                  <button key={w.value} type="button" onClick={() => setIcon(w.value)}
                    style={{
                      padding: "8px 10px", borderRadius: 10, cursor: "pointer",
                      border: `2px solid ${icon === w.value ? color : "var(--line)"}`,
                      background: icon === w.value ? "var(--accent-bg)" : "var(--card)",
                      color: icon === w.value ? color : "var(--muted)",
                      display: "flex", flexDirection: "column", alignItems: "center", gap: 4,
                      fontSize: 10, fontWeight: 600,
                    }}>
                    <WalletSvgIcon type={w.value} size={18} />
                    {w.label}
                  </button>
                ))}
              </div>
            </div>
            <div className="field full">
              <label>Color</label>
              <div className="cc-color-grid">
                {WALLET_COLORS.map((c) => (
                  <button key={c.value} type="button" onClick={() => setColor(c.value)} title={c.label}
                    className={`cc-color-swatch${color === c.value ? " active" : ""}`}
                    style={{ background: c.grad }} />
                ))}
              </div>
            </div>
          </div>
          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn primary">{initial ? "Save changes" : "Add account"}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body
  );
}

// ─── Main component ───────────────────────────────────────────────────────────
export default function Budget({ wallets, onAdd, onUpdate, onDelete }) {
  const [showModal,   setShowModal]   = useState(false);
  const [editing,     setEditing]     = useState(null);
  const [confirmDel,  setConfirmDel]  = useState(null);

  const total   = wallets.reduce((s, w) => s + w.balance, 0);
  const highest = wallets.length > 0 ? [...wallets].sort((a, b) => b.balance - a.balance)[0] : null;

  function openAdd()    { setEditing(null); setShowModal(true); }
  function openEdit(w)  { setEditing(w);    setShowModal(true); }
  function closeModal() { setShowModal(false); setEditing(null); }

  async function handleSave(data) {
    if (editing) await onUpdate(editing.id, data);
    else         await onAdd(data);
    closeModal();
  }

  async function handleConfirmDelete() {
    const w = confirmDel;
    setConfirmDel(null);
    await onDelete(w.id);
  }

  return (
    <>
      {/* Page header */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 20, gap: 12, flexWrap: "wrap" }}>
        <div>
          <h2 style={{ margin: 0, fontSize: 20, fontWeight: 800 }}>Debit Cards &amp; Savings</h2>
          <p style={{ margin: "4px 0 0", color: "var(--muted)", fontSize: 13 }}>
            Track balances across your banks and e-wallets
          </p>
        </div>
        <button className="btn primary" onClick={openAdd}><IconPlus /> Add account</button>
      </div>

      {/* KPI strip */}
      {wallets.length > 0 && (
        <div className="grid grid-3" style={{ marginBottom: 20 }}>
          <div className="card kpi kpi-accent">
            <div className="label">Total balance</div>
            <div className="value">{money(total)}</div>
            <small>{wallets.length} account{wallets.length !== 1 ? "s" : ""}</small>
          </div>
          <div className="card kpi">
            <div className="label">Highest balance</div>
            <div className="value" style={{ fontSize: 18 }}>{highest ? money(highest.balance) : "—"}</div>
            <small>{highest?.name || "—"}</small>
          </div>
          <div className="card kpi">
            <div className="label">Avg. balance</div>
            <div className="value">{wallets.length > 0 ? money(total / wallets.length) : "—"}</div>
            <small>per account</small>
          </div>
        </div>
      )}

      {/* Account cards — horizontal scroll row */}
      {wallets.length === 0 ? (
        <div className="card">
          <div className="empty" style={{ padding: "48px 20px" }}>
            <div style={{ marginBottom: 12, opacity: .4 }}>
              <svg width="40" height="40" viewBox="0 0 40 40" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="4" y="12" width="32" height="22" rx="4"/>
                <path d="M4 20h32"/><circle cx="30" cy="27" r="2" fill="currentColor" stroke="none"/>
                <path d="M12 7h16"/>
              </svg>
            </div>
            <div style={{ fontWeight: 600, marginBottom: 6 }}>No accounts yet</div>
            <div style={{ fontSize: 12 }}>Add your banks, debit cards, and e-wallets to track balances</div>
          </div>
        </div>
      ) : (
        <div className="wlt-grid">
          {wallets.map((w) => (
            <AccountCard
              key={w.id}
              wallet={w}
              totalBalance={total}
              onEdit={openEdit}
              onDelete={setConfirmDel}
            />
          ))}
        </div>
      )}

      {showModal && <WalletModal initial={editing} onSave={handleSave} onClose={closeModal} />}

      <ConfirmDialog
        open={!!confirmDel}
        danger
        title={`Remove ${confirmDel?.name}?`}
        message="This account and its balance will be permanently removed."
        confirmLabel="Remove"
        onConfirm={handleConfirmDelete}
        onCancel={() => setConfirmDel(null)}
      />
    </>
  );
}
