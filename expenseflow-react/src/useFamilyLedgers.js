import { useEffect, useState, useCallback } from "react";
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc,
  doc, query, where, serverTimestamp, getDocs, writeBatch,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

const LEDGERS_COL = "familyLedgers";
const ENTRIES_COL = "familyExpenses";
const MONTHS_COL  = "familyExpenseMonths";

export function useFamilyLedgers(uid) {
  const [ledgers, setLedgers] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !uid) { setLoading(false); return; }
    setLoading(true);
    return onSnapshot(
      query(collection(db, LEDGERS_COL), where("uid", "==", uid)),
      snap => {
        const docs = snap.docs.map(d => ({ id: d.id, ...d.data() }));
        docs.sort((a, b) => (a.createdAt?.seconds || 0) - (b.createdAt?.seconds || 0));
        setLedgers(docs);
        setLoading(false);
      }
    );
  }, [uid]);

  const addLedger = useCallback(async (name) => {
    const ref = await addDoc(collection(db, LEDGERS_COL), {
      uid,
      name: name.trim(),
      createdAt: serverTimestamp(),
    });
    return ref.id;
  }, [uid]);

  const renameLedger = useCallback(async (id, name) => {
    await updateDoc(doc(db, LEDGERS_COL, id), { name: name.trim() });
  }, []);

  // Delete the ledger + all its entries and month docs in one batch
  const deleteLedger = useCallback(async (id) => {
    const batch = writeBatch(db);

    // Query by uid (security rules require it), filter by ledgerId client-side
    const [eSnap, mSnap] = await Promise.all([
      getDocs(query(collection(db, ENTRIES_COL), where("uid", "==", uid))),
      getDocs(query(collection(db, MONTHS_COL),  where("uid", "==", uid))),
    ]);
    eSnap.docs.filter(d => d.data().ledgerId === id).forEach(d => batch.delete(d.ref));
    mSnap.docs.filter(d => d.data().ledgerId === id).forEach(d => batch.delete(d.ref));
    batch.delete(doc(db, LEDGERS_COL, id));

    await batch.commit();
  }, [uid]);

  return { ledgers, loading, addLedger, renameLedger, deleteLedger };
}
