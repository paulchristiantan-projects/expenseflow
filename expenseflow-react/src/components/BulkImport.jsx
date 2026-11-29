import { useState } from "react";
import { parseBulk } from "../parseBulk";
import { useToast } from "./Toast";
import { IconClose, IconImport } from "./Icons";

const YEAR_OPTIONS = (() => {
  const now = new Date().getFullYear();
  const years = [];
  for (let y = now + 1; y >= 2020; y--) years.push(y);
  return years;
})();

export default function BulkImport({ open, onImport, onClose }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [year, setYear] = useState(new Date().getFullYear());
  const [err,  setErr]  = useState("");
  const toast = useToast();

  if (!open) return null;

  async function handleImport() {
    setErr("");
    const { tx, others } = parseBulk(text, Number(year));
    if (!tx.length && !others.length) {
      setErr("No transactions detected. Check the format and try again.");
      return;
    }
    setBusy(true);
    try {
      await onImport(tx, others);
      const parts = [];
      if (tx.length)     parts.push(`${tx.length} transaction${tx.length !== 1 ? "s" : ""}`);
      if (others.length) parts.push(`${others.length} other expense${others.length !== 1 ? "s" : ""}`);
      toast.success(`Imported ${parts.join(" and ")}.`);
      setText("");
      onClose();
    } catch (e) {
      setErr("Import failed: " + (e?.message || "unknown error"));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="modal open" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div
        className="modalbox"
        style={{ width: "min(640px, 100%)", maxHeight: "90vh", display: "flex", flexDirection: "column", padding: "20px 20px 0" }}
      >
        {/* ── Header ── */}
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16, flexShrink: 0 }}>
          <div>
            <h2 style={{ margin: 0, display: "flex", alignItems: "center", gap: 8 }}>
              <span style={{ width: 32, height: 32, borderRadius: 8, background: "var(--accent-bg)", color: "var(--accent)", display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0 }}>
                <IconImport size={16} />
              </span>
              Bulk Import
            </h2>
            <p style={{ margin: "4px 0 0 40px", fontSize: 12, color: "var(--muted)" }}>
              Paste your data — dates, amounts, and descriptions are detected automatically.
            </p>
          </div>
          <button
            onClick={onClose}
            style={{ background: "none", border: "none", cursor: "pointer", color: "var(--muted)", padding: 4, flexShrink: 0, marginLeft: 8 }}
            aria-label="Close"
          >
            <IconClose />
          </button>
        </div>

        {/* ── Scrollable body ── */}
        <div style={{ overflowY: "auto", flex: 1, minHeight: 0, paddingBottom: 4 }}>
          {err && <div className="banner" style={{ marginBottom: 14 }}>{err}</div>}

          {/* Year selector */}
          <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 14 }}>
            <span style={{ fontSize: 12, color: "var(--muted)", fontWeight: 700, flexShrink: 0 }}>Default year</span>
            <select value={year} onChange={(e) => setYear(e.target.value)} style={{ width: 110 }}>
              {YEAR_OPTIONS.map((y) => <option key={y} value={y}>{y}</option>)}
            </select>
            <span style={{ fontSize: 11, color: "var(--muted)" }}>
              Used when no year is found in the pasted text.
            </span>
          </div>

          {/* Format hint */}
          <div className="notice" style={{ marginBottom: 12, fontSize: 12 }}>
            Paste your original format. The app detects dates and lines like{" "}
            <strong>260 - Mototaxi</strong>. Lines starting with "Total:" are ignored.
          </div>

          {/* Textarea */}
          <textarea
            style={{
              width: "100%", minHeight: 220, resize: "vertical",
              fontFamily: "var(--font-mono, ui-monospace, monospace)", fontSize: 13,
            }}
            placeholder={"2025\nJuly 1\n\n55 - Mototaxi\n105 - Lunch\n71 - Mototaxi\n\nJuly 2\n185 - Grab car\n310 - Dinner"}
            value={text}
            onChange={(e) => { setText(e.target.value); setErr(""); }}
            autoFocus
          />

          {/* Tips */}
          <div className="notice" style={{ marginTop: 10, fontSize: 12 }}>
            <strong>Tips:</strong> Inline year works too — <strong>08/01/2025</strong> or put{" "}
            <strong>2025</strong> on its own line to set it for everything below. Add an{" "}
            <strong>Others:</strong> header to route amounts to Other Expenses.
          </div>
        </div>

        {/* ── Footer ── */}
        <div
          className="modalactions"
          style={{ borderTop: "1px solid var(--line)", margin: "0 -20px", padding: "12px 20px", flexShrink: 0 }}
        >
          <button type="button" className="btn secondary" onClick={onClose} disabled={busy}>Cancel</button>
          <button
            type="button"
            className="btn primary"
            onClick={handleImport}
            disabled={busy || !text.trim()}
          >
            {busy ? "Importing…" : "Import transactions"}
          </button>
        </div>
      </div>
    </div>
  );
}
