import { useEffect, useState, useCallback } from "react";
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc, setDoc,
  doc, query, where, serverTimestamp, getDoc, writeBatch,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

const ENTRIES_COL = "familyExpenses";
const MONTHS_COL  = "familyExpenseMonths";

export function useFamilyExpenses(uid, ledgerId) {
  const [entries,   setEntries]   = useState([]);
  const [monthMeta, setMonthMeta] = useState([]);
  const [loading,   setLoading]   = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !uid || !ledgerId) { setEntries([]); setMonthMeta([]); setLoading(false); return; }
    setLoading(true);
    let d1 = false, d2 = false;
    const tryDone = () => { if (d1 && d2) setLoading(false); };

    // Query by uid (matches security rules) then filter by ledgerId client-side.
    // Firestore rejects queries that only filter by ledgerId because it can't
    // verify ownership without the uid field being part of the query.
    const u1 = onSnapshot(
      query(collection(db, ENTRIES_COL), where("uid", "==", uid)),
      snap => {
        setEntries(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => d.ledgerId === ledgerId));
        d1 = true; tryDone();
      }
    );
    const u2 = onSnapshot(
      query(collection(db, MONTHS_COL), where("uid", "==", uid)),
      snap => {
        setMonthMeta(snap.docs.map(d => ({ id: d.id, ...d.data() })).filter(d => d.ledgerId === ledgerId));
        d2 = true; tryDone();
      }
    );
    return () => { u1(); u2(); };
  }, [uid, ledgerId]);

  const addEntry = useCallback(async (monthKey, data) => {
    if (!ledgerId) return;
    await addDoc(collection(db, ENTRIES_COL), {
      uid, ledgerId, month: monthKey,
      amount:      data.amount ?? null,
      description: (data.description || "").trim(),
      ref:         (data.ref || "").trim(),
      note:        data.note || "",
      order:       data.order ?? Date.now(),
      createdAt:   serverTimestamp(),
    });
  }, [uid, ledgerId]);

  const updateEntry = useCallback(async (id, data) => {
    await updateDoc(doc(db, ENTRIES_COL, id), {
      amount:      data.amount ?? null,
      description: (data.description || "").trim(),
      ref:         (data.ref || "").trim(),
      note:        data.note || "",
    });
  }, []);

  const deleteEntry = useCallback(id => deleteDoc(doc(db, ENTRIES_COL, id)), []);

  const ensureMonth = useCallback(async (monthKey) => {
    if (!ledgerId) return;
    const id  = `${uid}_${ledgerId}_${monthKey}`;
    const ref = doc(db, MONTHS_COL, id);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, { uid, ledgerId, month: monthKey, extraNote: "", createdAt: serverTimestamp() });
    }
  }, [uid, ledgerId]);

  const updateMonthNote = useCallback(async (monthKey, extraNote) => {
    if (!ledgerId) return;
    const id = `${uid}_${ledgerId}_${monthKey}`;
    await setDoc(doc(db, MONTHS_COL, id),
      { uid, ledgerId, month: monthKey, extraNote: extraNote || "" },
      { merge: true }
    );
  }, [uid, ledgerId]);

  const deleteMonth = useCallback(async (monthKey, monthEntries) => {
    await Promise.all(monthEntries.map(e => deleteDoc(doc(db, ENTRIES_COL, e.id))));
    if (ledgerId) await deleteDoc(doc(db, MONTHS_COL, `${uid}_${ledgerId}_${monthKey}`));
  }, [uid, ledgerId]);

  const swapOrder = useCallback(async (a, b) => {
    await Promise.all([
      updateDoc(doc(db, ENTRIES_COL, a.id), { order: b.order }),
      updateDoc(doc(db, ENTRIES_COL, b.id), { order: a.order }),
    ]);
  }, []);

  // Batch-write seed data for the current ledger
  const batchSeed = useCallback(async (seedData) => {
    if (!ledgerId) return;
    const batch = writeBatch(db);

    seedData.forEach((monthData, monthIdx) => {
      const monthDocId = `${uid}_${ledgerId}_${monthData.month}`;
      batch.set(doc(db, MONTHS_COL, monthDocId), {
        uid, ledgerId,
        month:     monthData.month,
        extraNote: monthData.extraNote || "",
        createdAt: serverTimestamp(),
      });

      monthData.entries.forEach((entry, i) => {
        const entryRef = doc(collection(db, ENTRIES_COL));
        batch.set(entryRef, {
          uid, ledgerId,
          month:       monthData.month,
          amount:      entry.amount ?? null,
          description: (entry.description || "").trim(),
          ref:         (entry.ref || "").trim(),
          note:        entry.note || "",
          order:       (monthIdx * 1000) + i + 1,
          createdAt:   serverTimestamp(),
        });
      });
    });

    await batch.commit();
  }, [uid, ledgerId]);

  // Delete all data for the current ledger (entries + month docs)
  const clearAllData = useCallback(async (allEntries, allMonthMeta) => {
    const batch = writeBatch(db);
    allEntries.forEach(e   => batch.delete(doc(db, ENTRIES_COL, e.id)));
    allMonthMeta.forEach(m => batch.delete(doc(db, MONTHS_COL,  m.id)));
    await batch.commit();
  }, []);

  return {
    entries, monthMeta, loading,
    addEntry, updateEntry, deleteEntry,
    ensureMonth, updateMonthNote, deleteMonth, swapOrder, batchSeed, clearAllData,
  };
}
