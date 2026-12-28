import { useMemo, useState } from "react";
import { createPortal } from "react-dom";
import { money, monthLabel } from "../helpers";
import {
  HOUSE_CATEGORIES, GROCERY_SUBCATS, HouseCatIcon,
  USAGE_CONFIG, effectiveHouseBycat, normalizeCat,
  houseCategoriesWith, houseCatColor,
} from "./HouseExpenses";
import { IconTrash, IconEdit, IconPlus, IconClose } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

const VIEW_LIMIT = 5;

// ─── Entry modal ──────────────────────────────────────────────────────────────
function EntryModal({ initial, month, categories = HOUSE_CATEGORIES, onAddCategory, onSave, onClose }) {
  const [cat,    setCat]    = useState(initial?.cat    || categories[0]?.key || HOUSE_CATEGORIES[0].key);
  const [amount, setAmount] = useState(initial?.amount != null ? String(initial.amount) : "");
  const [note,   setNote]   = useState(initial?.note   || "");
  const [usage,  setUsage]  = useState(initial?.usage  != null ? String(initial.usage) : "");
  const [adding, setAdding] = useState(false);
  const [draft,  setDraft]  = useState("");
  const [busy,   setBusy]   = useState(false);
  const usageCfg = USAGE_CONFIG[cat];

  const S = { display:"block", width:"100%", marginTop:6, padding:"8px 10px", borderRadius:8, border:"1px solid var(--line)", fontSize:14, background:"var(--bg)", color:"var(--text)" };
  const L = { fontSize:12, fontWeight:600, color:"var(--muted)", textTransform:"uppercase", letterSpacing:.5 };

  function submit(e) {
    e.preventDefault();
    if (!amount || isNaN(Number(amount))) return;
    onSave({ category:cat, amount:Number(amount), note, usage: usage ? Number(usage) : null, month });
  }

  async function confirmAdd() {
    const name = draft.trim();
    if (!name) { setAdding(false); return; }
    const existing = categories.find((c) => c.key.toLowerCase() === name.toLowerCase());
    if (existing) { setCat(existing.key); setAdding(false); setDraft(""); return; }
    setBusy(true);
    try { await onAddCategory?.(name); setCat(name); setDraft(""); setAdding(false); }
    finally { setBusy(false); }
  }

  return createPortal(
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modalbox" style={{ maxWidth: 440 }}>
        <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:16 }}>
          <h2 style={{ margin:0, fontSize:16 }}>{initial ? "Edit" : "Add"} House Expense</h2>
          <button onClick={onClose} style={{ background:"none", border:"none", cursor:"pointer", color:"var(--muted)", padding:4 }}>
            <IconClose />
          </button>
        </div>
        <form onSubmit={submit} style={{ display:"flex", flexDirection:"column", gap:12 }}>
          <label style={L}>Category
            {adding ? (
              <div style={{ display:"flex", gap:6, marginTop:6 }}>
                <input autoFocus placeholder="New category" value={draft}
                  onChange={(e)=>setDraft(e.target.value)}
                  onKeyDown={(e)=>{ if(e.key==="Enter"){e.preventDefault();confirmAdd();} if(e.key==="Escape"){setAdding(false);setDraft("");} }}
                  style={{ ...S, marginTop:0, flex:1 }}/>
                <button type="button" className="btn primary" style={{ padding:"8px 12px" }} onClick={confirmAdd} disabled={busy}>{busy?"…":"Add"}</button>
                <button type="button" className="btn secondary" style={{ padding:"8px 12px" }} onClick={()=>{setAdding(false);setDraft("");}}>✕</button>
              </div>
            ) : (
              <select value={cat} onChange={(e) => { if(e.target.value==="__add__"){ setAdding(true); return; } setCat(e.target.value); setUsage(""); }} style={S}>
                {categories.map(({ key }) => <option key={key} value={key}>{key}</option>)}
                {onAddCategory && <option value="__add__">＋ Add new category…</option>}
              </select>
            )}
          </label>
          <label style={L}>Amount (PHP)
            <input type="number" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="0.00" required autoFocus style={S}/>
          </label>
          {usageCfg && (
            <label style={L}>{usageCfg.label}
              <div style={{ position:"relative" }}>
                <input type="number" min="0" step="0.01" value={usage} onChange={(e) => setUsage(e.target.value)} placeholder={usageCfg.placeholder} style={{ ...S, paddingRight:44 }}/>
                <span style={{ position:"absolute", right:10, top:"50%", transform:"translateY(-50%)", fontSize:12, color:"var(--muted)", pointerEvents:"none" }}>{usageCfg.unit}</span>
              </div>
            </label>
          )}
          <label style={L}>Note (optional)
            <input type="text" value={note} onChange={(e) => setNote(e.target.value)} placeholder="e.g. Meralco Jan bill" style={S}/>
          </label>
          <div className="modalactions">
            <button type="button" className="btn secondary" onClick={onClose}>Cancel</button>
            <button type="submit" className="btn primary"><IconPlus size={14}/> {initial ? "Save changes" : "Add"}</button>
          </div>
        </form>
      </div>
    </div>,
    document.body,
  );
}

// ─── KPI icon wrapper ─────────────────────────────────────────────────────────
function KpiIcon({ children }) {
  return (
    <div style={{ width:38, height:38, borderRadius:10, background:"var(--accent-bg)", color:"var(--accent)", display:"flex", alignItems:"center", justifyContent:"center", marginBottom:12, flexShrink:0 }}>
      {children}
    </div>
  );
}

// ─── Reusable item row ────────────────────────────────────────────────────────
function ItemRow({ iconType, title, subtitle, amount, onEdit, onDelete, readOnly }) {
  return (
    <div className="dash-tx-row">
      <div style={{ width:36, height:36, borderRadius:9, background:"var(--accent-bg)", color:"var(--accent)", display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0 }}>
        <HouseCatIcon type={iconType} size={18} />
      </div>
      <div className="dash-tx-body">
        <div className="dash-tx-desc">{title}</div>
        {subtitle && (
          <div className="dash-tx-meta">
            <span style={{ fontSize:11, color:"var(--muted)" }}>{subtitle}</span>
          </div>
        )}
      </div>
      <div className="dash-tx-right">
        <span className="dash-tx-amt">{money(amount)}</span>
        {!readOnly && onEdit && (
          <button className="tx-delete-btn" title="Edit" onClick={onEdit}><IconEdit size={13}/></button>
        )}
        {!readOnly && onDelete && (
          <button className="tx-delete-btn" title="Delete" onClick={onDelete}><IconTrash size={13}/></button>
        )}
      </div>
    </div>
  );
}

// ─── View-more toggle button ──────────────────────────────────────────────────
function ViewMoreBtn({ shown, total, onToggle }) {
  if (total <= VIEW_LIMIT) return null;
  const remaining = total - shown;
  return (
    <button className="cc-see-more" onClick={onToggle}>
      {shown >= total ? "View less" : `View ${remaining} more`}
    </button>
  );
}

// ─── Subcat group header ──────────────────────────────────────────────────────
function SubcatHeader({ label, total }) {
  return (
    <div style={{ display:"flex", justifyContent:"space-between", alignItems:"center", padding:"10px 16px 8px", borderBottom:"1px solid var(--line)", background:"var(--accent-bg)" }}>
      <span style={{ fontWeight:700, fontSize:12, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".05em" }}>{label}</span>
      <span style={{ fontWeight:800, fontSize:13, color:"var(--accent)" }}>{money(total)}</span>
    </div>
  );
}

// ─── Main HouseDashboard ──────────────────────────────────────────────────────
export default function HouseDashboard({
  house, grocery, tuition = [], otherExpense = [], month,
  onAdd, onUpdate, onDelete, onAddGrocery, onDelGrocery,
  onAddTuition, onDelTuition, onAddOther, onDelOther,
  customCats = [], onAddCategory, readOnly = false,
}) {
  const [modal,       setModal]       = useState(null);
  const [confirmItem, setConfirmItem] = useState(null); // { type, id, sharedDocId, label }
  const [billsLimit,     setBillsLimit]     = useState(VIEW_LIMIT);
  const [grocLimits,     setGrocLimits]     = useState({});
  const [tuitionLimits,  setTuitionLimits]  = useState({});
  const [otherLimits,    setOtherLimits]    = useState({});

  const categories = useMemo(() => houseCategoriesWith(customCats), [customCats]);

  async function handleSave(data) {
    if (modal?.id) {
      await onUpdate(modal.id, {
        cat: data.category,
        amount: data.amount,
        note: data.note,
        usage: data.usage ?? null,
        month: data.month,
        // only include sharedDocId when it exists — undefined is invalid in Firestore
        ...(modal.sharedDocId != null && { sharedDocId: modal.sharedDocId }),
      });
    } else {
      await onAdd(data);
    }
    setModal(null);
  }

  async function handleConfirmedDelete() {
    const { type, id, sharedDocId } = confirmItem;
    setConfirmItem(null);
    if (type === "bill")    await onDelete(id, sharedDocId);
    if (type === "grocery") await onDelGrocery(id, sharedDocId);
    if (type === "tuition") await onDelTuition(id, sharedDocId);
    if (type === "other")   await onDelOther(id, sharedDocId);
  }

  function getLimit(map, key)          { return map[key] ?? VIEW_LIMIT; }
  function toggleLimit(setMap, key, total) {
    setMap((prev) => ({ ...prev, [key]: (prev[key] ?? VIEW_LIMIT) >= total ? VIEW_LIMIT : total }));
  }

  const bycat = useMemo(() => effectiveHouseBycat(house, grocery, tuition, otherExpense, customCats), [house, grocery, tuition, otherExpense, customCats]);
  const houseTotal   = useMemo(() => Object.values(bycat).reduce((s, v) => s + v, 0), [bycat]);
  const groceryTotal = grocery.reduce((s, x) => s + x.amount, 0);
  const grandTotal   = houseTotal;

  // Top bill excluding Food & Essentials (which is a grocery aggregate, not a utility bill)
  const topBill = categories
    .filter(({ key }) => key !== "Food & Essentials")
    .map(({ key, icon }) => ({ key, icon, amt: bycat[key] || 0 }))
    .sort((a, b) => b.amt - a.amt)[0];

  // Non-grocery bills total (Electricity, Water, Internet, House Payment, etc.)
  const nonFoodTotal = Object.entries(bycat)
    .filter(([k]) => k !== "Food & Essentials")
    .reduce((s, [, v]) => s + v, 0);

  const groceryBySubcat = useMemo(() =>
    Object.fromEntries(GROCERY_SUBCATS.map((s) => [s, grocery.filter((x) => x.subcat === s).reduce((a, x) => a + x.amount, 0)])),
  [grocery]);

  return (
    <>
      {/* ── KPI cards ── */}
      <div className="grid" style={{ marginBottom: 16 }}>
        <div className="card kpi kpi-accent">
          <KpiIcon>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M1 7l7-5 7 5v7a1 1 0 0 1-1 1H2a1 1 0 0 1-1-1z"/><path d="M6 14V9h6v5"/>
            </svg>
          </KpiIcon>
          <div className="label">Total house expenses</div>
          <div className="value">{money(grandTotal)}</div>
          <small>Bills + groceries</small>
        </div>
        <div className="card kpi">
          <KpiIcon>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 5h14M2 9h10M2 13h6"/>
            </svg>
          </KpiIcon>
          <div className="label">Utilities &amp; payments</div>
          <div className="value">{money(nonFoodTotal)}</div>
          <small>excl. food &amp; groceries</small>
        </div>
        <div className="card kpi">
          <KpiIcon>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M2 2h1.5l2 7h7l1.5-5H5"/><circle cx="6.5" cy="13.5" r="1.5"/><circle cx="11.5" cy="13.5" r="1.5"/>
            </svg>
          </KpiIcon>
          <div className="label">Food &amp; Essentials</div>
          <div className="value">{money(groceryTotal > 0 ? groceryTotal : bycat["Food & Essentials"])}</div>
          <small>{grocery.length > 0 ? `${grocery.length} items` : "from bills"}</small>
        </div>
        <div className="card kpi">
          <KpiIcon>
            <svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
              <path d="M9 2l1.8 5.4H17l-4.9 3.6 1.9 5.6L9 13.2l-5 3.4 1.9-5.6L1 7.4h6.2z"/>
            </svg>
          </KpiIcon>
          <div className="label">Top utility bill</div>
          <div className="value" style={{ fontSize:16 }}>{topBill?.amt > 0 ? topBill.key : "—"}</div>
          <small>{topBill?.amt > 0 ? money(topBill.amt) : "no data"}</small>
        </div>
      </div>

      {/* ── Category breakdown ── */}
      <div className="card dash-section-card" style={{ marginBottom:16 }}>
        <div className="section-header dash-section-head">
          <h2>Bills breakdown</h2>
          <span className="badge">{monthLabel(month, { month:"short", year:"numeric" })}</span>
        </div>
        {grandTotal > 0 ? (
          categories.filter(({ key }) => bycat[key] > 0).map(({ key }, i) => {
            const amt   = bycat[key] || 0;
            const color = houseCatColor(key, i);
            const pct   = grandTotal > 0 ? (amt / grandTotal) * 100 : 0;
            return (
              <div key={key} className="dash-cat-row">
                <div className="dash-cat-left">
                  <span className="dash-cat-dot" style={{ background: color }} />
                  <span className="dash-cat-name">{key}</span>
                </div>
                <div className="dash-cat-track">
                  <div className="dash-cat-fill" style={{ width:`${pct}%`, background:color }} />
                </div>
                <div className="dash-cat-right">
                  <span className="dash-cat-amt">{money(amt)}</span>
                  <span className="dash-cat-pct">{Math.round(pct)}%</span>
                </div>
              </div>
            );
          })
        ) : (
          <div className="empty" style={{ padding:"16px" }}>No bills for this month.</div>
        )}
      </div>

      {/* ── House bills ── */}
      <div className="card dash-section-card" style={{ marginBottom:16 }}>
        <div className="section-header dash-section-head">
          <h2>House Bills — {monthLabel(month, { month:"long", year:"numeric" })}</h2>
          {!readOnly && (
            <button className="btn primary" onClick={() => setModal("add")}><IconPlus size={14}/> Add</button>
          )}
        </div>
        {house.length ? (
          <>
            {house.slice(0, billsLimit).map((x) => {
              const displayCat = normalizeCat(x.cat);
              const meta       = categories.find((c) => c.key === displayCat) || { icon:"other" };
              const uc         = USAGE_CONFIG[displayCat];
              const usagePart  = uc && x.usage != null ? `${x.usage.toLocaleString()} ${uc.unit}` : null;
              const notePart   = x.fromBillMonitor ? "Bill Monitor" : (x.note || null);
              const subtitle   = [usagePart, notePart].filter(Boolean).join(" · ");
              return (
                <ItemRow
                  key={x.id}
                  iconType={meta.icon}
                  title={displayCat}
                  subtitle={subtitle || null}
                  amount={x.amount}
                  readOnly={readOnly || x.fromBillMonitor}
                  onEdit={x.fromBillMonitor ? undefined : () => setModal(x)}
                  onDelete={x.fromBillMonitor ? undefined : () => setConfirmItem({ type:"bill", id:x.id, sharedDocId:x.sharedDocId, label:displayCat })}
                />
              );
            })}
            <ViewMoreBtn
              shown={Math.min(billsLimit, house.length)}
              total={house.length}
              onToggle={() => setBillsLimit((v) => v >= house.length ? VIEW_LIMIT : house.length)}
            />
            <div className="ys-total-row">
              <span>Total</span>
              <span className="ys-total-amt">{money(houseTotal)}</span>
            </div>
          </>
        ) : (
          <div className="empty" style={{ padding:"16px" }}>No house bills yet for this month.</div>
        )}
      </div>

      {/* ── Grocery list ── */}
      {grocery.length > 0 && (
        <div className="card dash-section-card" style={{ marginBottom:16 }}>
          <div className="section-header dash-section-head">
            <h2>Food & Essentials</h2>
            <span style={{ fontWeight:700, color:"var(--accent)", fontSize:15 }}>{money(groceryTotal)}</span>
          </div>
          {GROCERY_SUBCATS.map((sub) => {
            const items = grocery.filter((x) => x.subcat === sub);
            if (!items.length) return null;
            const subTotal = items.reduce((s, x) => s + x.amount, 0);
            const limit    = getLimit(grocLimits, sub);
            return (
              <div key={sub}>
                <SubcatHeader label={sub} total={subTotal} />
                {items.slice(0, limit).map((x) => (
                  <ItemRow
                    key={x.id}
                    iconType="grocery"
                    title={x.desc}
                    amount={x.amount}
                    readOnly={readOnly}
                    onDelete={() => setConfirmItem({ type:"grocery", id:x.id, sharedDocId:x.sharedDocId, label:x.desc })}
                  />
                ))}
                <ViewMoreBtn
                  shown={Math.min(limit, items.length)}
                  total={items.length}
                  onToggle={() => toggleLimit(setGrocLimits, sub, items.length)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* ── School fees ── */}
      {tuition.length > 0 && (
        <div className="card dash-section-card" style={{ marginBottom:16 }}>
          <div className="section-header dash-section-head">
            <h2>School Fees</h2>
            <span style={{ fontWeight:700, color:"var(--accent)", fontSize:15 }}>{money(tuition.reduce((s,x)=>s+x.amount,0))}</span>
          </div>
          {[...new Set(tuition.map((x) => x.subcat))].map((sub) => {
            const items    = tuition.filter((x) => x.subcat === sub);
            const subTotal = items.reduce((s, x) => s + x.amount, 0);
            const limit    = getLimit(tuitionLimits, sub);
            return (
              <div key={sub}>
                <SubcatHeader label={sub} total={subTotal} />
                {items.slice(0, limit).map((x) => (
                  <ItemRow
                    key={x.id}
                    iconType="tuition"
                    title={x.desc}
                    amount={x.amount}
                    readOnly={readOnly}
                    onDelete={() => setConfirmItem({ type:"tuition", id:x.id, sharedDocId:x.sharedDocId, label:x.desc })}
                  />
                ))}
                <ViewMoreBtn
                  shown={Math.min(limit, items.length)}
                  total={items.length}
                  onToggle={() => toggleLimit(setTuitionLimits, sub, items.length)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* ── Other expenses ── */}
      {otherExpense.length > 0 && (
        <div className="card dash-section-card" style={{ marginBottom:16 }}>
          <div className="section-header dash-section-head">
            <h2>Other Expenses</h2>
            <span style={{ fontWeight:700, color:"var(--accent)", fontSize:15 }}>{money(otherExpense.reduce((s,x)=>s+x.amount,0))}</span>
          </div>
          {[...new Set(otherExpense.map((x) => x.subcat))].map((sub) => {
            const items    = otherExpense.filter((x) => x.subcat === sub);
            const subTotal = items.reduce((s, x) => s + x.amount, 0);
            const limit    = getLimit(otherLimits, sub);
            return (
              <div key={sub}>
                <SubcatHeader label={sub} total={subTotal} />
                {items.slice(0, limit).map((x) => (
                  <ItemRow
                    key={x.id}
                    iconType="other"
                    title={x.desc}
                    amount={x.amount}
                    readOnly={readOnly}
                    onDelete={() => setConfirmItem({ type:"other", id:x.id, sharedDocId:x.sharedDocId, label:x.desc })}
                  />
                ))}
                <ViewMoreBtn
                  shown={Math.min(limit, items.length)}
                  total={items.length}
                  onToggle={() => toggleLimit(setOtherLimits, sub, items.length)}
                />
              </div>
            );
          })}
        </div>
      )}

      {/* ── Add / edit modal ── */}
      {modal && !readOnly && (
        <EntryModal
          initial={modal === "add" ? null : modal}
          month={month}
          categories={categories}
          onAddCategory={onAddCategory}
          onSave={handleSave}
          onClose={() => setModal(null)}
        />
      )}

      {/* ── Delete confirmation ── */}
      <ConfirmDialog
        open={!!confirmItem}
        danger
        title={`Delete "${confirmItem?.label}"?`}
        message="This entry will be permanently removed and cannot be undone."
        confirmLabel="Delete"
        onConfirm={handleConfirmedDelete}
        onCancel={() => setConfirmItem(null)}
      />
    </>
  );
}
