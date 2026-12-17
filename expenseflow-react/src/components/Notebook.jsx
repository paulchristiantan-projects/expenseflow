import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import { createPortal } from "react-dom";
import { db } from "../firebase";
import { getStorage, ref as storageRef, uploadBytes, getDownloadURL } from "firebase/storage";
import {
  collection, addDoc, updateDoc, deleteDoc,
  doc, onSnapshot, query, where, orderBy,
  serverTimestamp, getDocs,
} from "firebase/firestore";
import { IconPlus, IconTrash, IconClose, IconEdit } from "./Icons";
import ConfirmDialog from "./ConfirmDialog";

// ─── Notebook colour palette ──────────────────────────────────────────────────
const NB_COLORS = [
  "#3B82F6","#10B981","#F59E0B","#EF4444",
  "#8B5CF6","#EC4899","#06B6D4","#64748B",
];

// ─── Formatting toolbar ───────────────────────────────────────────────────────
const TOOLBAR = [
  { id:"bold",        label:"B",   title:"Bold (Ctrl+B)",         cmd:"bold" },
  { id:"italic",      label:"I",   title:"Italic (Ctrl+I)",       cmd:"italic" },
  { id:"underline",   label:"U",   title:"Underline (Ctrl+U)",    cmd:"underline" },
  { id:"strike",      label:"S",   title:"Strikethrough",         cmd:"strikeThrough" },
  { id:"sep1" },
  { id:"h1",          label:"H1",  title:"Heading 1",             block:"h1" },
  { id:"h2",          label:"H2",  title:"Heading 2",             block:"h2" },
  { id:"h3",          label:"H3",  title:"Heading 3",             block:"h3" },
  { id:"p",           label:"¶",   title:"Normal text",           block:"p" },
  { id:"sep2" },
  { id:"ul",          label:"•—",  title:"Bullet list",           cmd:"insertUnorderedList" },
  { id:"ol",          label:"1—",  title:"Numbered list",         cmd:"insertOrderedList" },
  { id:"blockquote",  label:"❝",   title:"Blockquote",            block:"blockquote" },
  { id:"sep3" },
  { id:"alignL",      label:"≡L",  title:"Align left",            cmd:"justifyLeft" },
  { id:"alignC",      label:"≡C",  title:"Center",                cmd:"justifyCenter" },
  { id:"alignR",      label:"≡R",  title:"Align right",           cmd:"justifyRight" },
  { id:"sep4" },
  { id:"indent",      label:"→|",  title:"Indent",                cmd:"indent" },
  { id:"outdent",     label:"|←",  title:"Outdent",               cmd:"outdent" },
  { id:"sep5" },
  { id:"link",        label:"link",   title:"Insert / edit link (Ctrl+K)", special:"link" },
  { id:"unlink",      label:"unlink", title:"Remove link",                 cmd:"unlink" },
  { id:"image",       label:"image",  title:"Insert image",                special:"image" },
  { id:"sep6" },
  { id:"code",        label:"</>",    title:"Insert code block",           special:"code" },
];

function timeAgo(ts) {
  if (!ts) return "";
  const d    = ts.toDate ? ts.toDate() : new Date(ts);
  const diff = Math.floor((Date.now() - d) / 1000);
  if (diff < 5)    return "just now";
  if (diff < 60)   return `${diff}s ago`;
  if (diff < 3600) return `${Math.floor(diff/60)}m ago`;
  return d.toLocaleTimeString("en-US", { hour:"numeric", minute:"2-digit" });
}

// ─── Icons (inline, to avoid prop drilling) ───────────────────────────────────
const IcoShare = () => (
  <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="5" cy="4.5" r="2"/><path d="M1.5 11c0-2 1.5-3.5 3.5-3.5s3.5 1.5 3.5 3.5"/>
    <circle cx="11" cy="5" r="1.8"/><path d="M9 10.5c.3-1.3 1-2.2 2-2.5"/>
  </svg>
);
const IcoLock = () => (
  <svg width="10" height="10" viewBox="0 0 12 12" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2" y="5.5" width="8" height="5.5" rx="1.2"/>
    <path d="M4 5.5V3.5a2 2 0 0 1 4 0v2"/>
  </svg>
);
const IcoLeave = () => (
  <svg width="12" height="12" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 7h7M9 4l3 3-3 3"/><path d="M5 2H3a1 1 0 0 0-1 1v8a1 1 0 0 0 1 1h2"/>
  </svg>
);

// ─── Component ────────────────────────────────────────────────────────────────
export default function Notebook({ uid, userEmail }) {
  // ── Notebooks (split: mine + shared with me) ──────────────────────────────
  const [myNotebooks,     setMyNotebooks]     = useState([]);
  const [sharedNotebooks, setSharedNotebooks] = useState([]);
  const notebooks = useMemo(() => [
    ...myNotebooks.map(n => ({ ...n, _mine: true  })),
    ...sharedNotebooks.map(n => ({ ...n, _mine: false })),
  ], [myNotebooks, sharedNotebooks]);

  // ── Pages & editor ────────────────────────────────────────────────────────
  const [pages,       setPages]       = useState([]);
  const [selNbId,     setSelNbId]     = useState(null);
  const [selPageId,   setSelPageId]   = useState(null);
  const [pageTitle,   setPageTitle]   = useState("");
  const [saveStatus,  setSaveStatus]  = useState("saved");
  const [lastSaved,   setLastSaved]   = useState(null);

  // ── Modals ────────────────────────────────────────────────────────────────
  const [nbModal,    setNbModal]    = useState(null);  // {mode:"new"|"edit", nb?}
  const [nbName,     setNbName]     = useState("");
  const [nbColor,    setNbColor]    = useState(NB_COLORS[0]);
  const [nbShared,   setNbShared]   = useState(false);
  const [shareModal, setShareModal] = useState(null);  // { nb } | null
  const [inviteEmail,  setInviteEmail]  = useState("");
  const [inviteStatus, setInviteStatus] = useState(null); // { type, text }
  const [inviteBusy,   setInviteBusy]   = useState(false);
  const [confirmDel,   setConfirmDel]   = useState(null);
  const [sidebarOpen,  setSidebarOpen]  = useState(true);
  const [collapsedPages, setCollapsedPages] = useState(() => new Set());

  const editorRef    = useRef(null);
  const contentRef   = useRef("");
  const saveTimer    = useRef(null);
  const savedRange   = useRef(null);
  const fileInputRef = useRef(null);
  // Tracks a page id whose Firestore doc hasn't arrived yet (newly created page)
  const waitingForPageRef = useRef(null);

  // ── Tool panel state ──────────────────────────────────────────────────────
  const [toolPanel, setToolPanel] = useState(null);
  const [panelVal,  setPanelVal]  = useState("");
  const [imageTab,  setImageTab]  = useState("url");
  const [uploading, setUploading] = useState(false);
  const [codeValue, setCodeValue] = useState("");
  const [codeLang,  setCodeLang]  = useState("javascript");

  // ── Firestore: my notebooks ───────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db,"notebooks"), where("uid","==",uid));
    return onSnapshot(q, snap => {
      setMyNotebooks(
        snap.docs.map(d => ({ id:d.id, ...d.data() }))
          .sort((a,b) => (a.createdAt?.seconds??0) - (b.createdAt?.seconds??0))
      );
    });
  }, [uid]);

  // ── Firestore: shared with me ─────────────────────────────────────────────
  useEffect(() => {
    if (!uid) return;
    const q = query(collection(db,"notebooks"), where("memberUids","array-contains",uid));
    return onSnapshot(q, snap => {
      setSharedNotebooks(
        snap.docs.map(d => ({ id:d.id, ...d.data() }))
          .sort((a,b) => (a.createdAt?.seconds??0) - (b.createdAt?.seconds??0))
      );
    });
  }, [uid]);

  // ── Auto-select first notebook ────────────────────────────────────────────
  useEffect(() => {
    if (notebooks.length > 0 && !selNbId) setSelNbId(notebooks[0].id);
  }, [notebooks, selNbId]);

  // ── Firestore: pages for selected notebook ────────────────────────────────
  // No orderBy here — avoids the composite-index requirement. We sort client-side.
  useEffect(() => {
    if (!selNbId) { setPages([]); return; }
    setPages([]); // clear while loading new notebook's pages
    const q = query(
      collection(db,"notebookPages"),
      where("notebookId","==",selNbId),
    );
    return onSnapshot(q, snap => {
      const p = snap.docs.map(d => ({ id:d.id, ...d.data() }));
      // Sort by updatedAt descending (most recent first)
      p.sort((a,b) => (b.updatedAt?.seconds ?? 0) - (a.updatedAt?.seconds ?? 0));
      setPages(p);
    }, err => {
      console.error("Notebook pages listener error:", err);
    });
  }, [selNbId]);

  // ── Load content when page changes ────────────────────────────────────────
  // Triggers on page-switch. If the Firestore doc isn't in `pages` yet
  // (freshly created page), we mark waitingForPageRef and let the secondary
  // effect below pick it up once the snapshot arrives.
  useEffect(() => {
    if (saveTimer.current) { clearTimeout(saveTimer.current); saveTimer.current = null; }
    const page = pages.find(p => p.id === selPageId);
    if (!page) {
      setPageTitle("");
      contentRef.current = "";
      if (editorRef.current) editorRef.current.innerHTML = "";
      waitingForPageRef.current = selPageId; // wait for snapshot
      return;
    }
    waitingForPageRef.current = null;
    setPageTitle(page.title || "");
    contentRef.current = page.content || "";
    if (editorRef.current) editorRef.current.innerHTML = page.content || "";
    setSaveStatus("saved");
    setLastSaved(page.updatedAt);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selPageId]);

  // ── Load content when the waited-for page finally arrives in Firestore ────
  useEffect(() => {
    if (!waitingForPageRef.current) return;
    const page = pages.find(p => p.id === waitingForPageRef.current);
    if (!page) return;
    // Got it — load and stop waiting.
    waitingForPageRef.current = null;
    setPageTitle(page.title || "");
    contentRef.current = page.content || "";
    if (editorRef.current) editorRef.current.innerHTML = page.content || "";
    setSaveStatus("saved");
    setLastSaved(page.updatedAt);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pages]);

  // ── Auto-save ─────────────────────────────────────────────────────────────
  const triggerSave = useCallback(() => {
    if (!selPageId) return;
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaveStatus("unsaved");
    saveTimer.current = setTimeout(async () => {
      saveTimer.current = null; // clear BEFORE async work so flushSave can detect "no pending timer"
      setSaveStatus("saving");
      try {
        await updateDoc(doc(db,"notebookPages",selPageId), {
          title: pageTitle.trim() || "Untitled",
          content: contentRef.current,
          updatedAt: serverTimestamp(),
        });        setSaveStatus("saved");
        setLastSaved(new Date());
      } catch { setSaveStatus("unsaved"); }
    }, 1500);
  }, [selPageId, pageTitle]);

  function handleEditorInput() {
    contentRef.current = editorRef.current?.innerHTML || "";
    triggerSave();
  }
  function handleTitleChange(e) { setPageTitle(e.target.value); triggerSave(); }

  async function flushSave() {
    // Use saveTimer.current (a ref) instead of saveStatus (stale React state)
    // to reliably detect unsaved changes at the moment this is called.
    if (!selPageId || !saveTimer.current) return;
    clearTimeout(saveTimer.current);
    saveTimer.current = null;
    setSaveStatus("saving");
    try {
      await updateDoc(doc(db,"notebookPages",selPageId), {
        title: pageTitle.trim() || "Untitled",
        content: contentRef.current,
        updatedAt: serverTimestamp(),
      });
      setSaveStatus("saved");
      setLastSaved(new Date());
    } catch { setSaveStatus("unsaved"); }
  }

  async function switchPage(pageId) { await flushSave(); setSelPageId(pageId); }
  async function switchNotebook(nbId) { await flushSave(); setSelNbId(nbId); setSelPageId(null); }

  function toggleCollapse(pageId) {
    setCollapsedPages(prev => {
      const next = new Set(prev);
      if (next.has(pageId)) next.delete(pageId); else next.add(pageId);
      return next;
    });
  }

  // ── CRUD: Notebooks ───────────────────────────────────────────────────────
  function openNewNb()  { setNbName(""); setNbColor(NB_COLORS[0]); setNbShared(false); setNbModal({ mode:"new" }); }
  function openEditNb(nb) { setNbName(nb.name); setNbColor(nb.color || NB_COLORS[0]); setNbModal({ mode:"edit", nb }); }

  async function saveNb() {
    if (!nbName.trim()) return;
    if (nbModal.mode === "new") {
      const ref = await addDoc(collection(db,"notebooks"), {
        uid, name: nbName.trim(), color: nbColor,
        shared: nbShared,
        memberUids: [], memberEmails: [],
        createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
      });
      setSelNbId(ref.id);
    } else {
      await updateDoc(doc(db,"notebooks",nbModal.nb.id), {
        name: nbName.trim(), color: nbColor, updatedAt: serverTimestamp(),
      });
    }
    setNbModal(null);
  }

  async function deleteNb(nb) {
    const nbPages = pages.filter(p => p.notebookId === nb.id);
    await Promise.all(nbPages.map(p => deleteDoc(doc(db,"notebookPages",p.id))));
    await deleteDoc(doc(db,"notebooks",nb.id));
    setSelNbId(notebooks.find(n => n.id !== nb.id)?.id ?? null);
    setSelPageId(null);
    setConfirmDel(null);
  }

  async function handleLeaveNotebook(nb) {
    await updateDoc(doc(db,"notebooks",nb.id), {
      memberUids:   (nb.memberUids   || []).filter(u => u !== uid),
      memberEmails: (nb.memberEmails || []).filter(e => e.toLowerCase() !== userEmail?.toLowerCase()),
    });
    if (selNbId === nb.id) { setSelNbId(null); setSelPageId(null); }
  }

  // ── CRUD: Pages ───────────────────────────────────────────────────────────
  async function newPage(parentId = null) {
    if (!selNbId) return;
    await flushSave(); // save any unsaved content on the current page first
    const ref = await addDoc(collection(db,"notebookPages"), {
      uid, notebookId: selNbId,
      title: "Untitled page", content: "",
      parentId: parentId || null,
      creatorEmail: userEmail || null,
      createdAt: serverTimestamp(), updatedAt: serverTimestamp(),
    });
    // Auto-expand the parent so the new subpage is immediately visible
    if (parentId) {
      setCollapsedPages(prev => {
        const next = new Set(prev); next.delete(parentId); return next;
      });
    }
    setSelPageId(ref.id);
    setTimeout(() => editorRef.current?.focus(), 100);
  }

  async function deletePage(page) {
    // Collect the page and all its descendants recursively
    function getDescendantIds(id) {
      return pages
        .filter(p => p.parentId === id)
        .flatMap(p => [p.id, ...getDescendantIds(p.id)]);
    }
    const allIds = [page.id, ...getDescendantIds(page.id)];
    if (allIds.includes(selPageId)) setSelPageId(null);
    await Promise.all(allIds.map(id => deleteDoc(doc(db,"notebookPages",id))));
    setConfirmDel(null);
  }

  // ── Sharing ───────────────────────────────────────────────────────────────
  function openShareModal(nb) {
    setShareModal({ nb });
    setInviteEmail("");
    setInviteStatus(null);
  }

  async function toggleShared(nb, shared) {
    await updateDoc(doc(db,"notebooks",nb.id), { shared });
    // Reflect in shareModal if open
    setShareModal(prev => prev ? { nb: { ...prev.nb, shared } } : prev);
  }

  async function handleInvite() {
    const email = inviteEmail.trim().toLowerCase();
    if (!email || !shareModal) return;
    const nb = shareModal.nb;
    if (email === userEmail?.toLowerCase()) {
      setInviteStatus({ type:"error", text:"That's your own email." }); return;
    }
    if (nb.memberEmails?.map(e=>e.toLowerCase()).includes(email)) {
      setInviteStatus({ type:"error", text:"Already a member." }); return;
    }
    setInviteBusy(true); setInviteStatus(null);
    try {
      const snap = await getDocs(query(collection(db,"userLookup"), where("email","==",email)));
      if (snap.empty) {
        setInviteStatus({ type:"error", text:"User not found — they need to sign in to Kuwi first." });
        return;
      }
      const memberUid = snap.docs[0].data().uid;
      await updateDoc(doc(db,"notebooks",nb.id), {
        shared: true,
        memberUids:   [...(nb.memberUids   || []), memberUid],
        memberEmails: [...(nb.memberEmails || []), email],
      });
      setInviteEmail("");
      setInviteStatus({ type:"success", text:`${email} has been added!` });
    } catch(e) {
      setInviteStatus({ type:"error", text: e.message });
    } finally { setInviteBusy(false); }
  }

  async function handleRemoveMember(nb, email, memberUid) {
    await updateDoc(doc(db,"notebooks",nb.id), {
      memberUids:   (nb.memberUids   || []).filter(u => u !== memberUid),
      memberEmails: (nb.memberEmails || []).filter(e => e.toLowerCase() !== email.toLowerCase()),
    });
  }

  // ── Permission helpers ────────────────────────────────────────────────────
  const selNb       = notebooks.find(n => n.id === selNbId);
  const isNbOwner   = selNb?.uid === uid;
  const canDeletePage = (page) => page.uid === uid || isNbOwner;

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  function handleEditorKey(e) {
    if (e.ctrlKey || e.metaKey) {
      if (e.key==="b") { e.preventDefault(); execFmt("bold"); }
      if (e.key==="i") { e.preventDefault(); execFmt("italic"); }
      if (e.key==="u") { e.preventDefault(); execFmt("underline"); }
      if (e.key==="k") { e.preventDefault(); saveSelection(); openLinkPanel(); }
    }
    if (e.key==="Tab") { e.preventDefault(); e.shiftKey ? execFmt("outdent") : execFmt("indent"); }
  }

  function saveSelection() {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) savedRange.current = sel.getRangeAt(0).cloneRange();
  }
  function restoreSelection() {
    const sel = window.getSelection();
    if (savedRange.current) { sel.removeAllRanges(); sel.addRange(savedRange.current); }
  }

  function openLinkPanel() {
    saveSelection();
    const a = window.getSelection()?.anchorNode?.parentElement?.closest("a");
    setPanelVal(a?.href || "");
    setToolPanel("link");
  }
  function applyLink() {
    if (!panelVal.trim()) return;
    let url = panelVal.trim();
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    restoreSelection();
    document.execCommand("createLink", false, url);
    editorRef.current?.querySelectorAll("a:not([target])").forEach(a => {
      a.target = "_blank"; a.rel = "noopener noreferrer";
    });
    handleEditorInput();
    setToolPanel(null); setPanelVal("");
  }

  function openImagePanel() { saveSelection(); setImageTab("url"); setPanelVal(""); setToolPanel("image"); }

  // ── Code block constants ──────────────────────────────────────────────────
  const CODE_LANGS = [
    { key:"javascript", label:"JavaScript",       color:"#f7df1e", text:"#1a1a1a" },
    { key:"jsx",        label:"React / JSX",      color:"#61dafb", text:"#1a1a1a" },
    { key:"typescript", label:"TypeScript",       color:"#3178c6", text:"#fff"    },
    { key:"angular",    label:"Angular",          color:"#dd0031", text:"#fff"    },
    { key:"json",       label:"JSON",             color:"#00bcd4", text:"#fff"    },
    { key:"java",       label:"Java",             color:"#f89820", text:"#1a1a1a" },
    { key:"html",       label:"HTML",             color:"#e44d26", text:"#fff"    },
    { key:"css",        label:"CSS",              color:"#264de4", text:"#fff"    },
    { key:"python",     label:"Python",           color:"#3572a5", text:"#fff"    },
    { key:"sql",        label:"SQL",              color:"#336791", text:"#fff"    },
    { key:"bash",       label:"Bash / Shell",     color:"#4eaa25", text:"#fff"    },
    { key:"plaintext",  label:"Plain Text",       color:"#64748b", text:"#fff"    },
  ];

  function openCodePanel() { saveSelection(); setCodeValue(""); setToolPanel("code"); }

  function insertCodeBlock() {
    if (!codeValue.trim()) return;
    const lang   = CODE_LANGS.find(l => l.key === codeLang) || CODE_LANGS[0];
    const escaped = codeValue
      .replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");
    const html = [
      `<div contenteditable="false" style="margin:14px 0;border-radius:10px;overflow:hidden;`,
      `border:1.5px solid #1e293b;font-family:'Fira Code',Consolas,'Courier New',monospace;">`,
      `<div style="background:#1e293b;color:#94a3b8;padding:7px 14px;font-size:11px;`,
      `font-weight:700;display:flex;align-items:center;gap:8px;letter-spacing:.06em;">`,
      `<span style="width:9px;height:9px;border-radius:50%;background:${lang.color};`,
      `display:inline-block;flex-shrink:0;"></span>`,
      `<span style="color:#e2e8f0;">${lang.label.toUpperCase()}</span>`,
      `</div>`,
      `<pre style="margin:0;padding:16px;background:#0f172a;color:#e2e8f0;`,
      `font-size:13px;line-height:1.65;overflow-x:auto;white-space:pre;tab-size:2;">`,
      `<code>${escaped}</code></pre></div><p><br></p>`,
    ].join("");
    restoreSelection();
    document.execCommand("insertHTML", false, html);
    handleEditorInput();
    setToolPanel(null);
    setCodeValue("");
  }
  function insertImageUrl() {
    let url = panelVal.trim();
    if (!url) return;
    if (!/^https?:\/\//i.test(url)) url = "https://" + url;
    restoreSelection();
    document.execCommand("insertImage", false, url);
    setTimeout(() => {
      editorRef.current?.querySelectorAll("img:not([data-styled])").forEach(img => {
        img.style.cssText = "max-width:100%;border-radius:8px;margin:8px 0;display:block;box-shadow:0 2px 12px rgba(0,0,0,.1)";
        img.setAttribute("data-styled","1");
      });
      handleEditorInput();
    }, 50);
    setToolPanel(null); setPanelVal("");
  }

  async function handleFileUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) { alert("Please select an image file."); return; }
    setUploading(true);
    try {
      const storage = getStorage();
      const path    = `notebooks/${uid}/${Date.now()}_${file.name}`;
      const sRef    = storageRef(storage, path);
      await uploadBytes(sRef, file);
      const url     = await getDownloadURL(sRef);
      restoreSelection();
      document.execCommand("insertImage", false, url);
      setTimeout(() => {
        editorRef.current?.querySelectorAll("img:not([data-styled])").forEach(img => {
          img.style.cssText = "max-width:100%;border-radius:8px;margin:8px 0;display:block;box-shadow:0 2px 12px rgba(0,0,0,.1)";
          img.setAttribute("data-styled","1");
        });
        handleEditorInput();
      }, 50);
      setToolPanel(null);
    } catch (err) { alert("Upload failed: " + err.message); }
    finally { setUploading(false); if (fileInputRef.current) fileInputRef.current.value = ""; }
  }

  function execFmt(cmd, value) {
    editorRef.current?.focus();
    document.execCommand(cmd, false, value ?? null);
    handleEditorInput();
  }
  function execBlock(tag) {
    editorRef.current?.focus();
    document.execCommand("formatBlock", false, tag);
    handleEditorInput();
  }
  function handleToolbarBtn(item) {
    if (item.cmd)     execFmt(item.cmd);
    if (item.block)   execBlock(item.block);
    if (item.special === "link")  openLinkPanel();
    if (item.special === "image") openImagePanel();
    if (item.special === "code")  openCodePanel();
  }

  const selPage = pages.find(p => p.id === selPageId);
  const nbPages = pages; // already filtered by notebookId via listener

  function stripHtml(html) {
    return html?.replace(/<[^>]*>/g,"")?.slice(0,80) || "No content";
  }

  // ── Build page breadcrumb path (root → … → current) ─────────────────────
  function getPagePath(pageId) {
    const path = [];
    let cur = pages.find(p => p.id === pageId);
    while (cur) { path.unshift(cur); cur = cur.parentId ? pages.find(p => p.id === cur.parentId) : null; }
    return path;
  }

  // ── Recursive sidebar tree renderer ──────────────────────────────────────
  function renderPageTree(list, depth = 0) {
    return list
      .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
      .map(pg => {
      const children = pages
        .filter(p => p.parentId === pg.id)
        .sort((a, b) => (a.title || "").localeCompare(b.title || ""));
      const hasKids   = children.length > 0;
      const collapsed = collapsedPages.has(pg.id);
      const isSel     = pg.id === selPageId;

      return (
        <div key={pg.id}>
          {/* ── Page row ── */}
          <div
            className={`nb-page-item${isSel ? " nb-page-item--active" : ""}`}
            style={{
              borderLeftColor: isSel ? (selNb?.color || "var(--accent)") : "transparent",
              paddingLeft: 10 + depth * 16,
            }}
            onClick={() => {
              switchPage(pg.id);
              // Accordion: when clicking a main page, collapse all other main pages
              if (depth === 0) {
                setCollapsedPages(new Set(
                  pages.filter(p => !p.parentId && p.id !== pg.id).map(p => p.id)
                ));
              }
            }}>

            {/* Title + preview */}
            <div style={{ flex:1, minWidth:0 }}>
              <div className="nb-page-title">{pg.title || "Untitled"}</div>
              {!isSel && <div className="nb-page-preview">{stripHtml(pg.content)}</div>}
              {/* Creator hint in shared notebooks */}
              {selNb && !selNb._mine && pg.creatorEmail && pg.uid !== uid && (
                <div className="nb-page-creator">{pg.creatorEmail.split("@")[0]}</div>
              )}
            </div>

            {/* Add subpage — only on root-level (main) pages */}
            {depth === 0 && (
              <button
                title="Add subpage"
                onClick={e => { e.stopPropagation(); newPage(pg.id); }}
                style={{
                  width:16, height:16, flexShrink:0,
                  display:"inline-flex", alignItems:"center", justifyContent:"center",
                  background:"none", border:"none", padding:0, borderRadius:4,
                  cursor:"pointer",
                  color: isSel ? (selNb?.color || "var(--accent)") : "var(--muted)",
                  opacity: isSel ? 1 : 0.4,
                }}>
                <svg width="10" height="10" viewBox="0 0 10 10" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                  <path d="M5 2v6M2 5h6"/>
                </svg>
              </button>
            )}

            {/* Delete */}
            {canDeletePage(pg) && (
              <button className="nb-page-del"
                onClick={e => { e.stopPropagation(); setConfirmDel({ type:"page", item:pg }); }}>
                <IconTrash size={11}/>
              </button>
            )}
          </div>

          {/* Render children when expanded */}
          {hasKids && !collapsed && renderPageTree(children, depth + 1)}
        </div>
      );
    });
  }

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <div className="nb-wrap">

      {/* Header */}
      <div className="ws-page-header" style={{ marginBottom:16 }}>
        <div>
          <div className="ws-page-eyebrow">Productivity</div>
          <h1 className="ws-page-title">Notebooks</h1>
        </div>
        <div style={{ display:"flex", gap:8 }}>
          <button className="nb-sidebar-toggle btn secondary" onClick={() => setSidebarOpen(o=>!o)}>
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
              <line x1="2" y1="4" x2="14" y2="4"/><line x1="2" y1="8" x2="14" y2="8"/><line x1="2" y1="12" x2="14" y2="12"/>
            </svg>
          </button>
          <button className="btn primary" onClick={openNewNb}><IconPlus size={14}/> New notebook</button>
        </div>
      </div>

      <div className="nb-layout">

        {/* ── Sidebar ── */}
        <aside className={`nb-sidebar${sidebarOpen ? " nb-sidebar--open" : ""}`}>

          {/* My Notebooks */}
          <div className="nb-sidebar-head">
            <span className="nb-sidebar-label">My Notebooks</span>
            <button className="nb-icon-btn" onClick={openNewNb} title="New notebook"><IconPlus size={14}/></button>
          </div>

          <div className="nb-nb-list">
            {myNotebooks.length === 0 && (
              <div className="nb-empty-hint">No notebooks yet. Click + to create one.</div>
            )}
            {myNotebooks.map(nb => (
              <div key={nb.id}
                className={`nb-nb-item${selNbId===nb.id ? " nb-nb-item--active" : ""}`}
                onClick={() => switchNotebook(nb.id)}>
                <span className="nb-nb-dot" style={{ background: nb.color || NB_COLORS[0] }} />
                <span className="nb-nb-name">{nb.name}</span>
                {nb.shared && (nb.memberUids?.length > 0) && (
                  <span className="nb-shared-pill" title={`${nb.memberUids.length} member${nb.memberUids.length!==1?"s":""}`}>
                    <IcoShare /> {nb.memberUids.length}
                  </span>
                )}
                {!nb.shared && <span className="nb-private-icon" title="Private"><IcoLock /></span>}
                <div className="nb-nb-actions">
                  <button onClick={e => { e.stopPropagation(); openShareModal(nb); }} title="Share / manage members">
                    <IcoShare />
                  </button>
                  <button onClick={e => { e.stopPropagation(); openEditNb(nb); }} title="Rename"><IconEdit size={12}/></button>
                  <button onClick={e => { e.stopPropagation(); setConfirmDel({ type:"notebook", item:nb }); }} title="Delete"><IconTrash size={12}/></button>
                </div>
              </div>
            ))}
          </div>

          {/* Shared With Me */}
          {sharedNotebooks.length > 0 && (
            <>
              <div className="nb-sidebar-head" style={{ marginTop:16 }}>
                <span className="nb-sidebar-label">Shared With Me</span>
              </div>
              <div className="nb-nb-list">
                {sharedNotebooks.map(nb => (
                  <div key={nb.id}
                    className={`nb-nb-item${selNbId===nb.id ? " nb-nb-item--active" : ""}`}
                    onClick={() => switchNotebook(nb.id)}>
                    <span className="nb-nb-dot" style={{ background: nb.color || NB_COLORS[0] }} />
                    <span className="nb-nb-name">{nb.name}</span>
                    <span className="nb-shared-pill">
                      <IcoShare /> {nb.memberUids?.length || 0}
                    </span>
                    <div className="nb-nb-actions">
                      <button className="nb-leave-btn"
                        onClick={e => { e.stopPropagation(); setConfirmDel({ type:"leave", item:nb }); }}
                        title="Leave notebook">
                        <IcoLeave />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}

          {/* Pages for selected notebook */}
          {selNbId && (
            <>
              <div className="nb-sidebar-head" style={{ marginTop:16 }}>
                <span className="nb-sidebar-label" style={{ color: selNb?.color }}>
                  {selNb?.name} · Pages
                </span>
                <button className="nb-icon-btn" onClick={() => newPage()} title="New page"><IconPlus size={14}/></button>
              </div>

              <div className="nb-page-list">
                {nbPages.length === 0 && <div className="nb-empty-hint">No pages yet.</div>}
                {renderPageTree(
                  pages
                    .filter(p => !p.parentId)
                    .sort((a, b) => (a.title || "").localeCompare(b.title || ""))
                )}
              </div>
            </>
          )}
        </aside>

        {/* ── Editor area ── */}
        <div className="nb-editor-wrap">
          {!selNbId ? (
            <div className="nb-welcome">
              <div className="nb-welcome-icon">
                <svg width="48" height="48" viewBox="0 0 18 18" fill="none" stroke="var(--muted)" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round">
                  <rect x="4" y="1" width="11" height="16" rx="1.5"/>
                  <path d="M4 5h-1a1 1 0 0 0-1 1v0a1 1 0 0 0 1 1h1"/><path d="M4 9h-1a1 1 0 0 0-1 1v0a1 1 0 0 0 1 1h1"/>
                  <path d="M4 13h-1a1 1 0 0 0-1 1v0a1 1 0 0 0 1 1h1"/>
                  <line x1="8" y1="6" x2="13" y2="6"/><line x1="8" y1="9" x2="13" y2="9"/><line x1="8" y1="12" x2="11" y2="12"/>
                </svg>
              </div>
              <h3>Your notebooks</h3>
              <p>Create a notebook to start writing. Each notebook can have multiple pages.</p>
              <button className="btn primary" onClick={openNewNb}><IconPlus size={14}/> New notebook</button>
            </div>
          ) : !selPageId ? (
            <div className="nb-welcome">
              <div className="nb-welcome-icon" style={{ color: selNb?.color }}>
                <svg width="40" height="40" viewBox="0 0 18 18" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 2v14M2 9h14"/>
                </svg>
              </div>
              <h3 style={{ color: selNb?.color }}>{selNb?.name}</h3>
              {selNb && !selNb._mine && (
                <p className="nb-shared-by">Shared by {selNb.ownerEmail?.split("@")[0] || "another user"} · {selNb.memberUids?.length || 0} member{selNb.memberUids?.length !== 1 ? "s" : ""}</p>
              )}
              {selNb?._mine && selNb?.shared && selNb?.memberUids?.length > 0 && (
                <p className="nb-shared-by">Shared with {selNb.memberUids.length} member{selNb.memberUids.length !== 1 ? "s" : ""}</p>
              )}
              <p>{nbPages.length} page{nbPages.length !== 1 ? "s" : ""} in this notebook</p>
              <button className="btn primary"
                style={{ background: selNb?.color, boxShadow:`0 4px 14px ${selNb?.color}44` }}
                onClick={() => newPage()}>
                <IconPlus size={14}/> New page
              </button>
            </div>
          ) : (
            <div className="nb-editor">
              <div className="nb-editor-strip" style={{ background: selNb?.color || "var(--accent)" }} />

              {/* Toolbar */}
              <div className="nb-toolbar">
                {TOOLBAR.map((item, i) =>
                  item.id.startsWith("sep") ? (
                    <div key={i} className="nb-toolbar-sep" />
                  ) : item.special === "link" ? (
                    <button key={item.id} className={`nb-toolbar-btn${toolPanel==="link" ? " nb-toolbar-btn--active" : ""}`}
                      title={item.title} onMouseDown={e => { e.preventDefault(); toolPanel==="link" ? setToolPanel(null) : openLinkPanel(); }}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M5.5 8.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 0 0-5-5L6 3"/><path d="M8.5 5.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 0 0 5 5L8 11"/>
                      </svg>
                    </button>
                  ) : item.special === "image" ? (
                    <button key={item.id} className={`nb-toolbar-btn${toolPanel==="image" ? " nb-toolbar-btn--active" : ""}`}
                      title={item.title} onMouseDown={e => { e.preventDefault(); toolPanel==="image" ? setToolPanel(null) : openImagePanel(); }}>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="1" y="1" width="12" height="12" rx="2"/><circle cx="4.5" cy="4.5" r="1"/><path d="M13 9l-3.5-3.5-3 3L5 7 1 11"/>
                      </svg>
                    </button>
                  ) : item.special === "code" ? (
                    <button key={item.id} className={`nb-toolbar-btn${toolPanel==="code" ? " nb-toolbar-btn--active" : ""}`}
                      title={item.title} onMouseDown={e => { e.preventDefault(); toolPanel==="code" ? setToolPanel(null) : openCodePanel(); }}
                      style={{ fontFamily:"monospace", fontWeight:700, fontSize:12, letterSpacing:"-.5px" }}>
                      {"</>"}
                    </button>
                  ) : (
                    <button key={item.id} className="nb-toolbar-btn" title={item.title}
                      onMouseDown={e => { e.preventDefault(); handleToolbarBtn(item); }}>
                      <span style={{
                        fontWeight: item.id==="bold" ? 900 : item.id==="h1"||item.id==="h2"||item.id==="h3" ? 800 : 400,
                        fontStyle:  item.id==="italic" ? "italic" : "normal",
                        textDecoration: item.id==="underline" ? "underline" : item.id==="strike" ? "line-through" : "none",
                        fontSize: item.id==="h1" ? 11 : 13,
                      }}>
                        {item.label}
                      </span>
                    </button>
                  )
                )}
                <div style={{ flex:1 }} />

                {/* Shared indicator in toolbar */}
                {selNb?.shared && (
                  <div className="nb-toolbar-shared-badge">
                    <IcoShare /> {selNb._mine ? "Shared" : `by ${selNb.ownerEmail?.split("@")[0]}`}
                  </div>
                )}

                <div className="nb-save-status">
                  {saveStatus==="saving"  && <span className="nb-status--saving">Saving...</span>}
                  {saveStatus==="unsaved" && <span className="nb-status--unsaved">Unsaved</span>}
                  {saveStatus==="saved"   && lastSaved && (
                    <span className="nb-status--saved">Saved {timeAgo(lastSaved)}</span>
                  )}
                </div>
              </div>

              {/* Tool panel: link */}
              {toolPanel === "link" && (
                <div className="nb-tool-panel">
                  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5.5 8.5a3.5 3.5 0 0 0 5 0l2-2a3.5 3.5 0 0 0-5-5L6 3"/><path d="M8.5 5.5a3.5 3.5 0 0 0-5 0l-2 2a3.5 3.5 0 0 0 5 5L8 11"/>
                  </svg>
                  <input autoFocus className="nb-tool-input" value={panelVal}
                    onChange={e => setPanelVal(e.target.value)}
                    onKeyDown={e => { if (e.key==="Enter") applyLink(); if (e.key==="Escape") setToolPanel(null); }}
                    placeholder="https://example.com" />
                  <button className="btn primary" style={{ padding:"5px 14px", fontSize:12 }} onClick={applyLink}>Insert</button>
                  <button className="btn secondary" style={{ padding:"5px 10px", fontSize:12 }} onClick={() => setToolPanel(null)}>Cancel</button>
                </div>
              )}

              {/* Tool panel: image */}
              {toolPanel === "image" && (
                <div className="nb-tool-panel nb-tool-panel--image">
                  <div className="nb-img-tabs">
                    <button className={`nb-img-tab${imageTab==="url" ? " nb-img-tab--active" : ""}`} onClick={() => setImageTab("url")}>URL</button>
                    <button className={`nb-img-tab${imageTab==="file" ? " nb-img-tab--active" : ""}`} onClick={() => setImageTab("file")}>Upload</button>
                  </div>
                  {imageTab === "url" ? (
                    <>
                      <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="var(--accent)" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                        <rect x="1" y="1" width="12" height="12" rx="2"/><circle cx="4.5" cy="4.5" r="1"/><path d="M13 9l-3.5-3.5-3 3L5 7 1 11"/>
                      </svg>
                      <input autoFocus className="nb-tool-input" value={panelVal}
                        onChange={e => setPanelVal(e.target.value)}
                        onKeyDown={e => { if (e.key==="Enter") insertImageUrl(); if (e.key==="Escape") setToolPanel(null); }}
                        placeholder="https://example.com/image.jpg" />
                      <button className="btn primary" style={{ padding:"5px 14px", fontSize:12 }} onClick={insertImageUrl}>Insert</button>
                    </>
                  ) : (
                    <>
                      <label className="nb-upload-btn">
                        {uploading ? "Uploading..." : "Choose image"}
                        <input ref={fileInputRef} type="file" accept="image/*" style={{ display:"none" }} onChange={handleFileUpload} disabled={uploading} />
                      </label>
                      <span style={{ fontSize:11, color:"var(--muted)" }}>JPG, PNG, GIF, WebP</span>
                    </>
                  )}
                  <button className="btn secondary" style={{ padding:"5px 10px", fontSize:12, marginLeft:"auto" }} onClick={() => setToolPanel(null)}>Close</button>
                </div>
              )}

              {/* Tool panel: code block */}
              {toolPanel === "code" && (
                <div className="nb-tool-panel" style={{ flexDirection:"column", alignItems:"stretch", gap:10, padding:"12px 14px" }}>
                  <div style={{ display:"flex", alignItems:"center", gap:10 }}>
                    <select
                      value={codeLang}
                      onChange={e => setCodeLang(e.target.value)}
                      style={{ fontSize:12, padding:"5px 8px", borderRadius:6, border:"1px solid var(--accent-soft)", background:"var(--bg)", color:"var(--text)", fontFamily:"inherit", cursor:"pointer" }}>
                      {CODE_LANGS.map(l => (
                        <option key={l.key} value={l.key}>{l.label}</option>
                      ))}
                    </select>
                    <div style={{ flex:1 }} />
                    <button className="btn primary" style={{ padding:"5px 14px", fontSize:12 }} onClick={insertCodeBlock}>Insert</button>
                    <button className="btn secondary" style={{ padding:"5px 10px", fontSize:12 }} onClick={() => setToolPanel(null)}>Cancel</button>
                  </div>
                  <textarea
                    autoFocus
                    value={codeValue}
                    onChange={e => setCodeValue(e.target.value)}
                    placeholder="Paste or type your code here…"
                    rows={8}
                    style={{
                      resize:"vertical", fontFamily:"'Fira Code',Consolas,'Courier New',monospace",
                      fontSize:12, lineHeight:1.6, padding:"10px 12px",
                      background:"#0f172a", color:"#e2e8f0",
                      border:"1.5px solid #1e293b", borderRadius:8,
                      outline:"none", tabSize:2,
                    }}
                    onKeyDown={e => {
                      // Allow Tab to insert spaces instead of losing focus
                      if (e.key === "Tab") {
                        e.preventDefault();
                        const s = e.target.selectionStart, end = e.target.selectionEnd;
                        const val = codeValue;
                        setCodeValue(val.slice(0, s) + "  " + val.slice(end));
                        // restore cursor after state update
                        requestAnimationFrame(() => { e.target.selectionStart = e.target.selectionEnd = s + 2; });
                      }
                      if (e.key === "Escape") setToolPanel(null);
                    }}
                  />
                </div>
              )}

              {/* Title + breadcrumb */}
              <div className="nb-title-wrap">
                <input className="nb-title" value={pageTitle} onChange={handleTitleChange} placeholder="Page title..." />
                <div className="nb-meta">
                  {/* Breadcrumb: Notebook › Parent › … */}
                  {selNb && (
                    <span className="nb-meta-nb" style={{ color: selNb.color }}>{selNb.name}</span>
                  )}
                  {getPagePath(selPageId).slice(0, -1).map(ancestor => (
                    <span key={ancestor.id} style={{ display:"inline-flex", alignItems:"center" }}>
                      <span style={{ color:"var(--muted)", margin:"0 3px", fontSize:11 }}>›</span>
                      <button
                        onClick={() => switchPage(ancestor.id)}
                        style={{
                          background:"none", border:"none", cursor:"pointer", padding:0,
                          color: selNb?.color || "var(--accent)", fontWeight:600,
                          fontSize:11, fontFamily:"inherit",
                        }}>
                        {ancestor.title || "Untitled"}
                      </button>
                    </span>
                  ))}
                  {selNb?.shared && selPage?.creatorEmail && selPage.uid !== uid && (
                    <span className="nb-meta-creator">by {selPage.creatorEmail.split("@")[0]}</span>
                  )}
                  {selPage?.updatedAt && (
                    <span className="nb-meta-date">Last edited {timeAgo(selPage.updatedAt)}</span>
                  )}

                  {/* Move under / set parent */}
                  <span style={{ marginLeft:"auto", display:"inline-flex", alignItems:"center", gap:4 }}>
                    <span style={{ fontSize:10, color:"var(--muted)" }}>Under:</span>
                    <select
                      value={selPage?.parentId || ""}
                      onChange={async e => {
                        const newParent = e.target.value || null;
                        await updateDoc(doc(db,"notebookPages",selPageId), { parentId: newParent });
                      }}
                      style={{
                        fontSize:11, color:"var(--muted)", background:"none",
                        border:"1px solid var(--accent-soft)", borderRadius:5,
                        padding:"2px 4px", cursor:"pointer", fontFamily:"inherit",
                        maxWidth:120,
                      }}>
                      <option value="">— root —</option>
                      {pages
                        .filter(p => {
                          if (p.id === selPageId) return false;
                          const isDesc = (id) => pages
                            .filter(c => c.parentId === id)
                            .some(c => c.id === p.id || isDesc(c.id));
                          return !isDesc(selPageId);
                        })
                        .sort((a,b) => (a.title||"").localeCompare(b.title||""))
                        .map(p => (
                          <option key={p.id} value={p.id}>{p.title || "Untitled"}</option>
                        ))
                      }
                    </select>
                  </span>
                </div>
              </div>

              {/* Editor / Subpage overview */}
              {(() => {
                const isMainPage = !selPage?.parentId;
                const hasContent = !!(selPage?.content &&
                  selPage.content.replace(/<[^>]*>/g,"").trim());
                const subpages   = pages
                  .filter(p => p.parentId === selPageId)
                  .sort((a,b) => (a.title||"").localeCompare(b.title||""));

                return (
                  <>
                    {/* Subpage cards — always shown on main pages that have subpages */}
                    {isMainPage && subpages.length > 0 && (
                      <div style={{ padding: hasContent ? "16px 24px 8px" : "12px 24px 28px" }}>
                        <div style={{ fontSize:11, fontWeight:700, color:"var(--muted)", textTransform:"uppercase", letterSpacing:".07em", marginBottom:12 }}>
                          Pages
                        </div>
                        <div style={{ display:"grid", gridTemplateColumns:"repeat(auto-fill,minmax(170px,1fr))", gap:10 }}>
                          {subpages.map(sp => (
                            <button key={sp.id} onClick={() => switchPage(sp.id)}
                              style={{
                                textAlign:"left", background:"var(--accent-bg)",
                                border:"1.5px solid var(--accent-soft)", borderRadius:10,
                                padding:"13px 15px", cursor:"pointer",
                                transition:"border-color .15s, box-shadow .15s",
                              }}
                              onMouseEnter={e => {
                                e.currentTarget.style.borderColor = selNb?.color || "var(--accent)";
                                e.currentTarget.style.boxShadow = `0 3px 14px ${(selNb?.color||"#4a5adf")}28`;
                              }}
                              onMouseLeave={e => {
                                e.currentTarget.style.borderColor = "var(--accent-soft)";
                                e.currentTarget.style.boxShadow = "none";
                              }}>
                              <div style={{ fontWeight:700, fontSize:13, color:"var(--text)", marginBottom:4 }}>
                                {sp.title || "Untitled"}
                              </div>
                              <div style={{ fontSize:11, color:"var(--muted)", lineHeight:1.5,
                                overflow:"hidden", display:"-webkit-box",
                                WebkitLineClamp:2, WebkitBoxOrient:"vertical" }}>
                                {stripHtml(sp.content) || "No content yet"}
                              </div>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* Always-present content editor */}
                    <div ref={editorRef} className="nb-content" contentEditable
                      suppressContentEditableWarning
                      onInput={handleEditorInput}
                      onKeyDown={handleEditorKey}
                      data-placeholder={
                        isMainPage && subpages.length > 0
                          ? "Add notes to this page…"
                          : "Start writing…"
                      } />
                  </>
                );
              })()}
            </div>
          )}
        </div>
      </div>

      {/* ── New / Edit notebook modal ── */}
      {nbModal && createPortal(
        <div className="modal open" onClick={() => setNbModal(null)}>
          <div className="modalbox" style={{ maxWidth:420 }} onClick={e => e.stopPropagation()}>
            <h2>{nbModal.mode==="new" ? "New notebook" : "Rename notebook"}</h2>
            <div className="formgrid" style={{ gridTemplateColumns:"1fr" }}>
              <div className="field full">
                <label>Name</label>
                <input autoFocus value={nbName} onChange={e => setNbName(e.target.value)}
                  onKeyDown={e => e.key==="Enter" && saveNb()}
                  placeholder="e.g. Work, Personal, Ideas..." />
              </div>
              <div className="field full">
                <label>Color</label>
                <div className="nb-color-grid">
                  {NB_COLORS.map(c => (
                    <button key={c} type="button" onClick={() => setNbColor(c)}
                      className={`nb-color-swatch${nbColor===c ? " nb-color-swatch--active" : ""}`}
                      style={{ background: c }} />
                  ))}
                </div>
              </div>
              {nbModal.mode === "new" && (
                <div className="field full">
                  <label className="nb-toggle-label">
                    <input type="checkbox" checked={nbShared} onChange={e => setNbShared(e.target.checked)} />
                    <span>Shared notebook</span>
                    <span className="nb-toggle-hint">Members can read and write pages</span>
                  </label>
                </div>
              )}
            </div>
            <div className="modalactions">
              <button className="btn secondary" onClick={() => setNbModal(null)}>Cancel</button>
              <button className="btn primary" onClick={saveNb}
                style={{ background: nbColor, boxShadow:`0 4px 14px ${nbColor}44` }}
                disabled={!nbName.trim()}>
                {nbModal.mode==="new" ? "Create" : "Save"}
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Share / Members modal ── */}
      {shareModal && createPortal(
        <div className="modal open" onClick={() => setShareModal(null)}>
          <div className="modalbox" style={{ maxWidth:460 }} onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div style={{ display:"flex", alignItems:"center", justifyContent:"space-between", marginBottom:20 }}>
              <div>
                <h2 style={{ margin:0 }}>{shareModal.nb.name}</h2>
                <div style={{ fontSize:12, color:"var(--muted)", marginTop:3 }}>Manage sharing & members</div>
              </div>
              <button style={{ background:"none", border:"none", cursor:"pointer", color:"var(--muted)", padding:4, borderRadius:8 }}
                onClick={() => setShareModal(null)}>
                <IconClose size={18}/>
              </button>
            </div>

            {/* Shared toggle */}
            <div className="nb-share-toggle-row">
              <div>
                <div className="nb-share-toggle-title">
                  {shareModal.nb.shared ? "Shared notebook" : "Private notebook"}
                </div>
                <div className="nb-share-toggle-sub">
                  {shareModal.nb.shared
                    ? "Invited members can read and write pages."
                    : "Only you can see and edit this notebook."}
                </div>
              </div>
              <button
                className={`nb-share-toggle-btn${shareModal.nb.shared ? " nb-share-toggle-btn--on" : ""}`}
                onClick={() => toggleShared(shareModal.nb, !shareModal.nb.shared)}>
                {shareModal.nb.shared ? "Shared" : "Private"}
              </button>
            </div>

            {shareModal.nb.shared && (
              <>
                {/* Invite */}
                <div className="nb-invite-row">
                  <input
                    className="nb-invite-input"
                    value={inviteEmail}
                    onChange={e => { setInviteEmail(e.target.value); setInviteStatus(null); }}
                    onKeyDown={e => e.key==="Enter" && handleInvite()}
                    placeholder="Invite by email address"
                    type="email"
                    autoFocus
                  />
                  <button className="btn primary" style={{ flexShrink:0, padding:"9px 18px" }}
                    onClick={handleInvite} disabled={inviteBusy || !inviteEmail.trim()}>
                    {inviteBusy ? "Adding…" : "Invite"}
                  </button>
                </div>

                {inviteStatus && (
                  <div className={`nb-invite-status nb-invite-status--${inviteStatus.type}`}>
                    {inviteStatus.type === "success" ? "✓" : "✕"} {inviteStatus.text}
                  </div>
                )}

                {/* Members list */}
                {(shareModal.nb.memberEmails?.length > 0) ? (
                  <div className="nb-members-list">
                    <div className="nb-members-head">
                      {shareModal.nb.memberEmails.length} member{shareModal.nb.memberEmails.length!==1?"s":""}
                    </div>
                    {shareModal.nb.memberEmails.map((email, i) => {
                      const memberUid = shareModal.nb.memberUids?.[i];
                      return (
                        <div key={email} className="nb-member-row">
                          <div className="nb-member-avatar">
                            {email.charAt(0).toUpperCase()}
                          </div>
                          <div className="nb-member-email">{email}</div>
                          <button className="nb-member-remove"
                            onClick={() => handleRemoveMember(shareModal.nb, email, memberUid)}
                            title="Remove member">
                            <IconClose size={12}/>
                          </button>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="nb-members-empty">
                    No members yet — invite someone by email above.
                  </div>
                )}
              </>
            )}

            <div className="modalactions">
              <button className="btn secondary" onClick={() => setShareModal(null)}>Done</button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ── Confirm dialogs ── */}
      {confirmDel && (
        <ConfirmDialog open danger
          title={
            confirmDel.type === "leave"    ? `Leave "${confirmDel.item.name}"?` :
            confirmDel.type === "notebook" ? `Delete "${confirmDel.item.name}"?` :
            `Delete "${confirmDel.item.title}"?`
          }
          message={
            confirmDel.type === "leave"
              ? "You'll lose access to this notebook and its pages. The owner can re-invite you."
              : confirmDel.type === "notebook"
              ? "All pages inside will also be deleted. This cannot be undone."
              : (() => {
                  function countDesc(id) {
                    return pages.filter(p => p.parentId === id)
                      .reduce((n, p) => n + 1 + countDesc(p.id), 0);
                  }
                  const sub = countDesc(confirmDel.item.id);
                  return sub > 0
                    ? `This will also delete ${sub} subpage${sub !== 1 ? "s" : ""} inside. This cannot be undone.`
                    : "This cannot be undone.";
                })()
          }
          confirmLabel={confirmDel.type === "leave" ? "Leave" : "Delete"}
          onConfirm={() => {
            if (confirmDel.type === "notebook") deleteNb(confirmDel.item);
            else if (confirmDel.type === "page") deletePage(confirmDel.item);
            else if (confirmDel.type === "leave") { handleLeaveNotebook(confirmDel.item); setConfirmDel(null); }
          }}
          onCancel={() => setConfirmDel(null)}
        />
      )}
    </div>
  );
}
