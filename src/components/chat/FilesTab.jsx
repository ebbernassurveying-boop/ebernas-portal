import React, { useCallback, useEffect, useMemo, useState } from "react";
import { loadForSearch, removeMessage } from "../../lib/chatStore";
import { threadTitle, matchMessage, isImage, fileSize } from "../../lib/chat";

/* Lahat ng file na naipadala sa mga usapan ko: hanapin, i-download, burahin. */
const KINDS = [["all", "All"], ["dwg", "DWG"], ["pdf", "PDF"], ["img", "Photos"], ["other", "Other"]];
const kindOf = (f) => (isImage(f) ? "img" : /\.(dwg|dxf)$/i.test(f.name) ? "dwg" : /\.pdf$/i.test(f.name) ? "pdf" : "other");
const ext = (f) => (/\.([a-z0-9]{1,4})$/i.exec(f.name)?.[1] || "file").toUpperCase();

export default function FilesTab({ threads, me, people, isAdmin }) {
  const [all, setAll] = useState(null);
  const [q, setQ] = useState("");
  const [kind, setKind] = useState("all");
  const [view, setView] = useState(null);
  const [err, setErr] = useState("");
  const stamp = threads.map((t) => `${t.id}:${t.lastAt || 0}`).join("|");
  const load = useCallback(() => {
    loadForSearch(threads).then((x) => { setAll(x.filter((m) => m.file && !m.deleted)); setErr(""); }).catch((e) => { setAll([]); setErr(`Can't load files (${e?.code || "error"}).`); });
  }, [stamp]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(load, [load]);
  const shown = useMemo(() => (all || []).filter((m) => (kind === "all" || kindOf(m.file) === kind) && matchMessage({ text: threadTitle(m.thread, me, people), file: m.file, byName: m.byName }, q)), [all, kind, q, me, people]);
  const total = (all || []).reduce((n, m) => n + (m.file.size || 0), 0);
  const del = async (m) => {
    if (!window.confirm(`Delete "${m.file.name}"? It will be removed from the chat and from storage. Download it first if you still need it.`)) return;
    try { await removeMessage(m.thread, m); setAll((x) => x.filter((y) => y.id !== m.id)); } catch { setErr("Not deleted."); }
  };
  const small = { minHeight: 40, padding: "6px 12px" };
  return (
    <div style={{ padding: 12, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 10 }}>
      <input className="ms-in" type="search" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search files" placeholder="File, lot or sender" />
      <div className="ms-tabs" role="group" aria-label="File type">{KINDS.map(([k, n]) => <button key={k} aria-pressed={kind === k} onClick={() => setKind(k)}>{n}</button>)}</div>
      {err && <p role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{err}</p>}
      <p className="ms-dim">{all === null ? "Loading..." : all.length ? `${shown.length} ${shown.length === 1 ? "file" : "files"}. All files here: ${fileSize(total)}` : "No files yet. Tap Upload above."}</p>
      {shown.map((m) => (
        <div key={`${m.thread.id}/${m.id}`} style={{ display: "flex", gap: 12, borderTop: "1px solid rgba(255,255,255,.08)", paddingTop: 10 }}>
          {m.file.thumb ? <button onClick={() => setView(m.file)} aria-label={`Open ${m.file.name}`} style={{ border: 0, padding: 0, background: "none", cursor: "pointer", flexShrink: 0 }}><img src={m.file.thumb} alt="" style={{ width: 56, height: 56, objectFit: "cover", borderRadius: 10, display: "block" }} /></button>
            : <span aria-hidden="true" style={{ width: 56, height: 56, borderRadius: 10, background: "#1d3349", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 13, fontWeight: 700, flexShrink: 0 }}>{ext(m.file)}</span>}
          <div style={{ flex: 1, minWidth: 0 }}>
            <p style={{ fontSize: 14, fontWeight: 700, overflowWrap: "anywhere" }}>{m.file.name}</p>
            <p className="ms-dim">{m.byName} in {threadTitle(m.thread, me, people)}</p>
            <p className="ms-dim">{new Date(m.at).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}, {fileSize(m.file.size)}</p>
            <div style={{ display: "flex", gap: 8, marginTop: 6 }}>
              <a className="ms-btn main" href={m.file.url} target="_blank" rel="noreferrer" style={{ ...small, textDecoration: "none", display: "inline-flex", alignItems: "center" }}>Download</a>
              {(m.by === me || isAdmin) && <button className="ms-btn" style={small} onClick={() => del(m)}>Delete</button>}</div>
          </div>
        </div>))}
      {view && <Viewer file={view} onClose={() => setView(null)} />}
    </div>
  );
}

export function Viewer({ file, onClose }) {
  useEffect(() => {
    const k = (e) => { if (e.key === "Escape") onClose(); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onClose]);
  return (
    <div role="dialog" aria-modal="true" aria-label={file.name} style={{ position: "fixed", inset: 0, zIndex: 600, background: "#060d15", display: "flex", flexDirection: "column", padding: "calc(10px + env(safe-area-inset-top)) 10px calc(10px + env(safe-area-inset-bottom))", gap: 10 }}>
      <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
        <button className="ms-btn" autoFocus onClick={onClose}>Close</button>
        <p className="ms-one" style={{ flex: 1, minWidth: 0, fontSize: 13 }}>{file.name}</p>
        <a className="ms-btn main" href={file.url} target="_blank" rel="noreferrer" style={{ textDecoration: "none", display: "inline-flex", alignItems: "center" }}>Download</a></div>
      <div style={{ flex: 1, minHeight: 0, display: "flex", alignItems: "center", justifyContent: "center", background: file.thumb ? `center / contain no-repeat url("${file.thumb}")` : "none" }}>
        <img src={file.url} alt={file.name} style={{ maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }} /></div>
    </div>
  );
}
