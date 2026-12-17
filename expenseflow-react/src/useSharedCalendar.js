import { useEffect, useState, useCallback } from "react";
import {
  collection, onSnapshot, addDoc, deleteDoc, updateDoc,
  doc, getDocs, query, where, getDoc,
} from "firebase/firestore";
import { db, isFirebaseConfigured } from "./firebase";

const SHARED_CALENDARS  = "sharedCalendars";
const SHARED_CAL_EVENTS = "sharedCalendarEvents";

export function useSharedCalendar(uid, userEmail) {
  const [sharedCalendars,     setSharedCalendars]     = useState([]);
  const [selectedCalendarId,  setSelectedCalendarId]  = useState(null);
  const [events,              setEvents]              = useState([]);
  const [loading,             setLoading]             = useState(false);
  const [error,               setError]               = useState(null);

  // ── Load shared calendars where user is owner or member ───────────────────
  useEffect(() => {
    if (!isFirebaseConfigured || !uid) return;

    const qOwner  = query(collection(db, SHARED_CALENDARS), where("ownerUid",    "==", uid));
    const qMember = query(collection(db, SHARED_CALENDARS), where("memberUids",  "array-contains", uid));

    const merge = (snap, key) => {
      setSharedCalendars(prev => {
        const filtered = prev.filter(c => c._src !== key);
        const fresh    = snap.docs.map(d => ({ id: d.id, _src: key, ...d.data() }));
        const map      = new Map([...filtered, ...fresh].map(c => [c.id, c]));
        return [...map.values()];
      });
    };

    const unsubOwner  = onSnapshot(qOwner,  s => merge(s, "owner"),  e => setError(e.message));
    const unsubMember = onSnapshot(qMember, s => merge(s, "member"), e => setError(e.message));
    return () => { unsubOwner(); unsubMember(); };
  }, [uid]);

  // ── Load events for selected calendar ─────────────────────────────────────
  useEffect(() => {
    if (!isFirebaseConfigured || !selectedCalendarId) { setEvents([]); return; }
    setLoading(true);
    const q = query(collection(db, SHARED_CAL_EVENTS), where("calendarId", "==", selectedCalendarId));
    const unsub = onSnapshot(q, snap => {
      setEvents(snap.docs.map(d => ({ id: d.id, ...d.data() })));
      setLoading(false);
    }, e => { setError(e.message); setLoading(false); });
    return unsub;
  }, [selectedCalendarId]);

  const selectedCalendar = sharedCalendars.find(c => c.id === selectedCalendarId) || null;
  const isOwner          = selectedCalendar?.ownerUid === uid;

  // ── Create a new shared calendar ──────────────────────────────────────────
  const createCalendar = useCallback(async (name, color) => {
    if (!name?.trim()) throw new Error("Name cannot be empty.");
    const ref = await addDoc(collection(db, SHARED_CALENDARS), {
      name:          name.trim(),
      color:         color || "#1565C0",
      ownerUid:      uid,
      ownerEmail:    userEmail?.toLowerCase() || "",
      memberUids:    [],
      memberEmails:  [],
      pendingEmails: [],
      createdAt:     Date.now(),
    });
    setSelectedCalendarId(ref.id);
    return ref.id;
  }, [uid, userEmail]);

  // ── Invite member by email ────────────────────────────────────────────────
  const inviteMember = useCallback(async (calendarId, email) => {
    const normalized = email.trim().toLowerCase();
    const calRef = doc(db, SHARED_CALENDARS, calendarId);
    const snap   = await getDoc(calRef);
    if (!snap.exists()) throw new Error("Calendar not found");
    const data = snap.data();

    if (data.memberEmails?.includes(normalized))  throw new Error("Already a member.");
    if (data.pendingEmails?.includes(normalized)) throw new Error("Already invited.");
    if (data.ownerEmail?.toLowerCase() === normalized) throw new Error("That's the owner.");

    // Check if user already exists in the app
    const lookupSnap = await getDocs(
      query(collection(db, "userLookup"), where("email", "==", normalized))
    );
    if (!lookupSnap.empty) {
      const memberUid = lookupSnap.docs[0].data().uid;
      await updateDoc(calRef, {
        memberEmails: [...(data.memberEmails || []), normalized],
        memberUids:   [...(data.memberUids   || []), memberUid],
      });
    } else {
      // User hasn't signed in yet — add to pending so it resolves on their next login
      await updateDoc(calRef, {
        pendingEmails: [...(data.pendingEmails || []), normalized],
      });
    }
  }, []);

  // ── Remove a member (or cancel pending invite) ────────────────────────────
  const removeMember = useCallback(async (calendarId, email) => {
    const normalized = email.trim().toLowerCase();
    const calRef = doc(db, SHARED_CALENDARS, calendarId);
    const snap   = await getDoc(calRef);
    if (!snap.exists()) return;
    const data = snap.data();
    const memberEmails = data.memberEmails || [];
    const memberUids   = data.memberUids   || [];
    const newEmails = [];
    const newUids   = [];
    memberEmails.forEach((e, i) => {
      if (e !== normalized) { newEmails.push(e); newUids.push(memberUids[i]); }
    });
    await updateDoc(calRef, {
      memberEmails:  newEmails,
      memberUids:    newUids,
      pendingEmails: (data.pendingEmails || []).filter(e => e !== normalized),
    });
  }, []);

  // ── Leave a calendar (non-owner) ──────────────────────────────────────────
  const leaveCalendar = useCallback(async (calendarId) => {
    if (!userEmail) return;
    await removeMember(calendarId, userEmail);
    if (selectedCalendarId === calendarId) setSelectedCalendarId(null);
  }, [userEmail, selectedCalendarId, removeMember]);

  // ── Delete calendar and all its events (owner only) ───────────────────────
  const deleteCalendar = useCallback(async (calendarId) => {
    const evSnap = await getDocs(
      query(collection(db, SHARED_CAL_EVENTS), where("calendarId", "==", calendarId))
    );
    for (const d of evSnap.docs) await deleteDoc(d.ref);
    await deleteDoc(doc(db, SHARED_CALENDARS, calendarId));
    if (selectedCalendarId === calendarId) setSelectedCalendarId(null);
  }, [selectedCalendarId]);

  // ── Rename calendar (owner only) ──────────────────────────────────────────
  const renameCalendar = useCallback(async (calendarId, newName) => {
    if (!newName?.trim()) throw new Error("Name cannot be empty.");
    await updateDoc(doc(db, SHARED_CALENDARS, calendarId), { name: newName.trim() });
  }, []);

  // ── Update calendar color (owner only) ───────────────────────────────────
  const updateCalendarColor = useCallback(async (calendarId, color) => {
    await updateDoc(doc(db, SHARED_CALENDARS, calendarId), { color });
  }, []);

  // ── Event CRUD ────────────────────────────────────────────────────────────
  const addEvent = useCallback(async (data) => {
    if (!selectedCalendarId) throw new Error("No calendar selected.");
    await addDoc(collection(db, SHARED_CAL_EVENTS), {
      calendarId: selectedCalendarId,
      createdBy:  uid,
      ...data,
      createdAt:  Date.now(),
    });
  }, [selectedCalendarId, uid]);

  const updateEvent = useCallback(async (eventId, data) => {
    await updateDoc(doc(db, SHARED_CAL_EVENTS, eventId), data);
  }, []);

  const deleteEvent = useCallback(async (eventId) => {
    await deleteDoc(doc(db, SHARED_CAL_EVENTS, eventId));
  }, []);

  return {
    sharedCalendars, selectedCalendarId, setSelectedCalendarId,
    selectedCalendar, isOwner,
    events, loading, error,
    createCalendar, inviteMember, removeMember, leaveCalendar,
    deleteCalendar, renameCalendar, updateCalendarColor,
    addEvent, updateEvent, deleteEvent,
  };
}

/**
 * Resolve pending shared-calendar invites for this user's email.
 * Call once on login (alongside resolveSharedHouseInvites).
 */
export async function resolveSharedCalendarInvites(uid, email) {
  if (!isFirebaseConfigured || !uid || !email) return;
  try {
    const normalized = email.toLowerCase();
    const q    = query(collection(db, SHARED_CALENDARS), where("pendingEmails", "array-contains", normalized));
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const data = d.data();
      await updateDoc(d.ref, {
        pendingEmails: (data.pendingEmails || []).filter(e => e !== normalized),
        memberEmails:  [...(data.memberEmails || []), normalized],
        memberUids:    [...(data.memberUids   || []), uid],
      });
    }
  } catch (_) { /* non-critical */ }
}
