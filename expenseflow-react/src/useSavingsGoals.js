import { useEffect, useState, useCallback } from "react";
import {
  collection, onSnapshot, addDoc, updateDoc, deleteDoc,
  doc, query, where, serverTimestamp,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

const GOALS = "savingsGoals";

export function useSavingsGoals(uid) {
  const [goals,   setGoals]   = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isFirebaseConfigured || !uid) { setLoading(false); return; }
    setLoading(true);
    const q = query(collection(db, GOALS), where("uid", "==", uid));
    const unsub = onSnapshot(q, (s) => {
      setGoals(s.docs.map((d) => ({ id: d.id, ...d.data() })));
      setLoading(false);
    });
    return unsub;
  }, [uid]);

  const addGoal = useCallback(async (data) => {
    await addDoc(collection(db, GOALS), {
      uid,
      name:          (data.name || "").trim(),
      targetAmount:  Number(data.targetAmount) || 0,
      savedAmount:   Number(data.savedAmount)  || 0,
      targetDate:    data.targetDate || "",
      color:         data.color || "emerald",
      icon:          data.icon  || "🎯",
      note:          (data.note || "").slice(0, 200),
      createdAt:     serverTimestamp(),
      updatedAt:     serverTimestamp(),
    });
  }, [uid]);

  const updateGoal = useCallback(async (id, data) => {
    await updateDoc(doc(db, GOALS, id), {
      name:         (data.name || "").trim(),
      targetAmount: Number(data.targetAmount) || 0,
      savedAmount:  Number(data.savedAmount)  || 0,
      targetDate:   data.targetDate || "",
      color:        data.color || "emerald",
      icon:         data.icon  || "🎯",
      note:         (data.note || "").slice(0, 200),
      updatedAt:    serverTimestamp(),
    });
  }, []);

  // Add an amount to the saved total (quick contribution)
  const addContribution = useCallback(async (id, amount) => {
    const goal = goals.find((g) => g.id === id);
    if (!goal) return;
    const next = Math.max(0, (goal.savedAmount || 0) + Number(amount));
    await updateDoc(doc(db, GOALS, id), { savedAmount: next, updatedAt: serverTimestamp() });
  }, [goals]);

  const deleteGoal = useCallback((id) => deleteDoc(doc(db, GOALS, id)), []);

  return { goals, loading, addGoal, updateGoal, deleteGoal, addContribution };
}
