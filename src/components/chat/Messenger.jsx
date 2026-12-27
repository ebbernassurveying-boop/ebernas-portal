import React, { useEffect, useMemo, useRef, useState } from "react";
import FilesTab, { Viewer } from "./FilesTab";
import { googleCalendarLink, icsText } from "../../lib/schedChat";
import GroupForm from "./GroupForm";
import { listenStickers, addSticker, hideSticker, react, cameraName, canShrink, queueFile, listenOutbox, runOutbox, cancelOutbox, listenMessages, sendMessage, markRead, loadForSearch, removeMessage } from "../../lib/chatStore";
import { TEAM, dmId, safeKey, caseId, threadTitle, isUnread, matchMessage, isImage, fileSize, splitLinks, byDay, me_, MAX_FILE, previewOf, isMsgerApp, smsLink, smsNumbers, REACTIONS, BUILT_IN, usableStickers, reactionList, isJumbo, initials, hueOf } from "../../lib/chat";
import { EMOJI_GROUPS } from "../../lib/emojis";

/* MESSENGER: buong team, direct message, at usapan bawat case. May file (DWG, PDF, litrato), search, at pagsasalita. */

const CSS = `
.ms { display:grid; grid-template-columns:300px minmax(0,1fr); gap:14px; height:calc(100vh - 92px); min-height:420px; color:#eaf1f8; }
.ms-pane { min-width:0; min-height:0; display:flex; flex-direction:column; background:rgba(255,255,255,.04); border:1px solid rgba(255,255,255,.1); border-radius:16px; overflow:hidden; }
.ms button, .ms input, .ms textarea { font-family:inherit; }
.ms-in { width:100%; min-height:42px; padding:9px 12px; border-radius:12px; border:1px solid rgba(255,255,255,.16); background:#0c1a29; color:#eaf1f8; font-size:14px; }
.ms-in::placeholder { color:rgba(222,234,246,.5); }
.ms-btn { min-height:42px; min-width:42px; padding:8px 13px; border-radius:12px; border:1px solid rgba(255,255,255,.16); background:transparent; color:#eaf1f8; font-size:13px; font-weight:700; cursor:pointer; white-space:nowrap; flex-shrink:0; }
.ms-btn.main { background:#fff; color:#0c1a29; border:0; } .ms-btn[aria-pressed=true] { background:#dcb86f; color:#0c1a29; }
.ms-row { display:block; width:100%; text-align:left; background:none; border:0; border-bottom:1px solid rgba(255,255,255,.08); color:#eaf1f8; padding:11px 14px; cursor:pointer; }
.ms-row:hover, .ms-row[aria-current=true] { background:rgba(255,255,255,.07); }
.ms-one { overflow:hidden; text-overflow:ellipsis; white-space:nowrap; }
.ms-av { width:44px; height:44px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-size:15px; font-weight:700; flex-shrink:0; color:#fff; }
.ms-up { display:flex; gap:8px; } .ms-up button { flex:1; min-height:48px; border:0; border-radius:14px; font-size:14px; font-weight:700; cursor:pointer; }
.ms-nav { display:flex; border-top:1px solid rgba(255,255,255,.1); } .ms-nav button { flex:1; min-height:52px; background:none; border:0; color:rgba(222,234,246,.7); font-size:14px; font-weight:700; cursor:pointer; } .ms-nav button[aria-current=page] { color:#dcb86f; box-shadow:inset 0 3px #dcb86f; }
.ms-dim { color:rgba(222,234,246,.66); font-size:12px; }
.ms-log { flex:1; min-height:0; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:8px; }
.ms-b { max-width:min(78%,560px); align-self:flex-start; background:#1d3349; border-radius:16px 16px 16px 5px; padding:9px 13px; font-size:14px; line-height:1.5; }
.ms-b.me { align-self:flex-end; background:#1f5c43; border-radius:16px 16px 5px 16px; }
.ms-b a { color:#cfe6ff; } .ms-b img { display:block; max-width:100%; height:auto; border-radius:10px; margin-top:4px; }
.ms-file { display:block; margin-top:4px; padding:10px 12px; border-radius:10px; background:rgba(0,0,0,.22); color:#eaf1f8 !important; text-decoration:none; }
.ms-txt { background:none; border:0; color:inherit; font-size:12px; text-decoration:underline; cursor:pointer; min-height:32px; padding:4px 8px; }
.ms-react { display:flex; flex-wrap:wrap; gap:4px; margin-top:4px; }
.ms-react button { min-height:32px; padding:2px 9px; border-radius:16px; border:1px solid rgba(255,255,255,.2); background:rgba(0,0,0,.22); color:#eaf1f8; font-size:14px; cursor:pointer; }
.ms-react button.pick { min-width:38px; min-height:42px; font-size:21px; padding:0; border:0; } .ms-react button.pick[aria-pressed=true] { background:#dcb86f; }
.ms-tabs { display:flex; gap:4px; overflow-x:auto; scrollbar-width:none; } .ms-tabs::-webkit-scrollbar { display:none; }
.ms-tabs button { flex-shrink:0; min-height:40px; padding:4px 12px; border-radius:12px; border:0; background:none; color:rgba(222,234,246,.75); font-size:13px; font-weight:700; cursor:pointer; }
.ms-tabs button[aria-pressed=true] { background:rgba(255,255,255,.14); color:#fff; }
.ms-stk { display:grid; grid-template-columns:repeat(auto-fill,minmax(76px,1fr)); gap:6px; height:176px; overflow-y:auto; align-content:start; }
.ms-stk button { height:80px; padding:4px; border:0; border-radius:12px; background:rgba(255,255,255,.06); color:#eaf1f8; font-size:12px; font-weight:700; cursor:pointer; } .ms-stk img { width:100%; height:100%; object-fit:contain; margin:0; border-radius:6px; }
.ms-stk button.del { outline:2px dashed #fda4af; outline-offset:-2px; }
.ms-b.big { background:none; padding:2px 4px; } .ms-b .ms-sticker { width:160px; height:160px; object-fit:contain; border-radius:0; }
.ms-emo.wide { grid-template-columns:repeat(auto-fill,minmax(150px,1fr)); gap:6px; } .ms-emo.wide button { font-size:15px; background:rgba(255,255,255,.06); border-radius:10px; padding:6px; }
.ms-emo { display:grid; align-content:start; height:176px; grid-template-columns:repeat(auto-fill,minmax(42px,1fr)); overflow-y:auto; }
.ms-emo button { min-height:42px; font-size:24px; color:#eaf1f8; background:none; border:0; cursor:pointer; padding:0; }
.ms-back { display:none; } @media (max-width:420px) { .ms form .ms-btn { padding:8px 10px; } }
.ms :focus-visible { outline:2px solid #fbbf24; outline-offset:-2px; }
@media (max-width:1024px) {
  .ms { grid-template-columns:minmax(0,1fr); height:calc(100dvh - 82px); }
  .ms .off { display:none; } .ms-back { display:inline-block; } .ms-in { font-size:16px; }
}`;
const clock = (ms) => new Date(ms).toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit" });
const when = (ms) => (new Date(ms).toDateString() === new Date().toDateString() ? clock(ms) : new Date(ms).toLocaleDateString("en-PH", { month: "short", day: "numeric" }));
const teamThread = { id: TEAM, type: "team", members: ["*"] };
export const caseThread = (key) => ({ id: caseId(key), type: "case", members: ["*"], title: key, caseKey: key });

export default function Messenger({ user, people, threads, error, caseStore, start, onOpenCase }) {
  const me = me_(user.email);
  const [open, setOpen] = useState(start || null);
  const [q, setQ] = useState("");
  const [found, setFound] = useState(null);         // null | "loading" | [mensahe]
  const [adding, setAdding] = useState(false);
  const [pick, setPick] = useState("");
  const [tab, setTab] = useState("chats");
  const [pending, setPending] = useState(null);     // file na pinili sa labas; pipili pa ng padadalhan
  const [attach, setAttach] = useState(null);       // { id, file } para sa bubuksang usapan
  const [grouping, setGrouping] = useState(false);
  const upRef = useRef(null), shotRef = useRef(null);
  const [upErr, setUpErr] = useState("");
  const outside = (f) => { if (!f) return; if (f.size > MAX_FILE) { setUpErr("Files can be up to 50 MB."); return; } setUpErr(""); setPending(f); setAdding(true); setFound(null); };
  const [stickers, setStickers] = useState([]);
  useEffect(() => listenStickers(setStickers, () => {}), []);
  useEffect(() => { // hiwalay na app: dito hihingin ang pahintulot sa abiso, sa unang pindot
    if (!isMsgerApp() || !("Notification" in window) || Notification.permission !== "default") return undefined;
    const ask = () => Notification.requestPermission().catch(() => {});
    window.addEventListener("click", ask, { once: true });
    return () => window.removeEventListener("click", ask);
  }, []);
  const list = useMemo(() => {
    const all = threads.some((t) => t.id === TEAM) ? threads : [teamThread, ...threads];
    return [...all].sort((a, b) => (b.lastAt || 0) - (a.lastAt || 0));
  }, [threads]);
  const thread = open && (list.find((t) => t.id === open.id) || open);
  const go = (t) => { setAttach(pending ? { id: t.id, file: pending, n: Date.now() } : null); setPending(null); setGrouping(false); setTab("chats"); setOpen(t); setAdding(false); setFound(null); setQ(""); setPick(""); };
  const dm = (p) => { const id = dmId(me, p.email); go(list.find((t) => t.id === id) || { id, type: "dm", members: [me, p.email].sort() }); };

  useEffect(() => { if (start) setOpen(start); }, [start]);
  const seenGroup = useRef("");                       // inalis sa group habang nakabukas → isara
  useEffect(() => {
    if (open?.type !== "group") return;
    if (threads.some((t) => t.id === open.id)) seenGroup.current = open.id;
    else if (seenGroup.current === open.id) setOpen(null);
  }, [threads, open]);
  const search = async (e) => {
    e.preventDefault();
    if (!q.trim()) { setFound(null); return; }
    setFound("loading");
    try { setFound((await loadForSearch(list)).filter((m) => matchMessage(m, q)).slice(0, 100)); } catch { setFound([]); }
  };
  const needle = pick.trim().toLowerCase();
  const cases = needle ? Object.keys(caseStore).filter((k) => k.toLowerCase().includes(needle)).slice(0, 20) : [];

  return (
    <div className="ms">
      <style>{CSS}</style>
      <section className={`ms-pane ${thread ? "off" : ""}`} aria-label="Chats">
        <div style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.1)", display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}><h2 style={{ fontSize: 18, fontWeight: 800, flex: 1 }}>Messenger</h2>
            <button className="ms-btn" aria-expanded={adding} onClick={() => { setAdding(!adding); setFound(null); setPending(null); setGrouping(false); }}>{adding ? "Close" : "New chat"}</button></div>
          {!adding && <div className="ms-up">
            <button style={{ background: "#dcb86f", color: "#2b1c02" }} onClick={() => upRef.current.click()}>Upload</button>
            <button className="ms-back" style={{ background: "#1f5c43", color: "#fff" }} onClick={() => shotRef.current.click()}>Take photo</button>
            <input ref={upRef} type="file" data-outside="1" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; outside(f); }} />
            <input ref={shotRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) outside(cameraName(f)); }} />
          </div>}
          {upErr && <p role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{upErr}</p>}
          {pending && <p style={{ fontSize: 14 }}>Who should get <b style={{ overflowWrap: "anywhere" }}>{pending.name}</b>?</p>}
          {!adding && tab === "chats" && <form onSubmit={search} style={{ display: "flex", gap: 6 }}>
            <input className="ms-in" type="search" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFound(null); }} aria-label="Search messages" placeholder="Message or file name" />
            <button className="ms-btn">Search</button></form>}
          {adding && !grouping && <input className="ms-in" autoFocus value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Find a person or case" placeholder="Staff, client or lot" />}
        </div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {error && <p role="alert" style={{ padding: 14, fontSize: 13, color: "#fecdd3" }}>Can't open your chats ({error}).</p>}
          {adding && grouping ? <GroupForm user={user} me={me} people={people} onDone={go} onCancel={() => setGrouping(false)} />
          : adding ? (
            <>
              {!needle && <button className="ms-row" onClick={() => setGrouping(true)}><b style={{ fontSize: 14, color: "#dcb86f" }}>+ New group</b></button>}
              {!needle && <button className="ms-row" onClick={() => go(list.find((t) => t.id === TEAM))}><b style={{ fontSize: 14 }}>Whole team</b></button>}
              {list.filter((t) => t.type === "group" && (!needle || t.title.toLowerCase().includes(needle))).map((t) => <button key={t.id} className="ms-row" onClick={() => go(t)}><b style={{ fontSize: 14 }}>{t.title}</b><span className="ms-dim" style={{ display: "block" }}>Group, {t.members.length} members</span></button>)}
              <p className="ms-dim" style={{ padding: "10px 14px 4px" }}>Staff</p>
              {people.filter((p) => !needle || p.name.toLowerCase().includes(needle)).map((p) => <button key={p.email} className="ms-row" onClick={() => dm(p)}><b style={{ fontSize: 14 }}>{p.name}</b></button>)}
              {!people.length && <p className="ms-dim" style={{ padding: "4px 14px 10px" }}>No other approved accounts yet. Approve them in the Admin Panel.</p>}
              <p className="ms-dim" style={{ padding: "12px 14px 4px" }}>{needle ? "Case chats (the whole team can see these)" : "Type a client or lot to open a case chat."}</p>
              {cases.map((k) => <button key={k} className="ms-row" onClick={() => go(list.find((t) => t.id === caseId(k)) || caseThread(k))}><span style={{ fontSize: 14 }}>{k}</span></button>)}
            </>
          ) : tab === "files" ? <FilesTab threads={list} me={me} people={people} isAdmin={user.role === "admin"} />
          : found ? (
            found === "loading" ? <p className="ms-dim" style={{ padding: 14 }}>Searching...</p> : (
              <>
                <p className="ms-dim" style={{ padding: "10px 14px" }}>{found.length ? `${found.length} found` : "Nothing found in the last 500 messages of each chat."}</p>
                {found.map((m) => <button key={m.id} className="ms-row" onClick={() => setOpen({ ...m.thread })}>
                  <span className="ms-dim" style={{ display: "flex", gap: 8 }}><span className="ms-one" style={{ flex: 1 }}>{threadTitle(m.thread, me, people)}, {m.byName}</span>{when(m.at)}</span>
                  <span style={{ fontSize: 14 }}>{m.text}{m.file && <b>{m.text ? " " : ""}{m.file.name}</b>}</span></button>)}
              </>)
          ) : list.map((t) => {
            const un = isUnread(t, me);
            return (
              <button key={t.id} className="ms-row" aria-current={thread?.id === t.id} onClick={() => go(t)}>
                <span style={{ display: "flex", gap: 12, alignItems: "center" }}><Avatar t={t} name={threadTitle(t, me, people)} /><span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span className="ms-one" style={{ flex: 1, fontSize: 14, fontWeight: un ? 800 : 600 }}>{threadTitle(t, me, people)}</span>
                  {un && <span aria-label="Unread" style={{ width: 10, height: 10, borderRadius: 10, background: "#fbbf24", flexShrink: 0 }} />}
                  <span className="ms-dim">{t.lastAt ? when(t.lastAt) : ""}</span></span>
                <span className="ms-dim ms-one" style={{ display: "block", fontWeight: un ? 700 : 400 }}>{t.lastAt ? `${t.lastBy === me ? "You" : t.lastByName}: ${t.lastText}` : "No messages yet"}</span></span></span>
              </button>);
          })}
        </div>
        {!adding && <nav className="ms-nav" aria-label="Messenger">
          <button aria-current={tab === "chats" ? "page" : undefined} onClick={() => setTab("chats")}>Chats</button>
          <button aria-current={tab === "files" ? "page" : undefined} onClick={() => { setTab("files"); setFound(null); }}>Files</button></nav>}
      </section>
      <section className={`ms-pane ${thread ? "" : "off"}`} aria-label="Chat">
        {thread ? <Thread people={people} key={`${thread.id}:${attach?.id === thread.id ? attach.n : ""}`} startFile={attach?.id === thread.id ? attach.file : null} stickers={stickers} numbers={smsNumbers(thread, me, people)} thread={thread} user={user} me={me} title={threadTitle(thread, me, people)} onBack={() => setOpen(null)}
          onOpenCase={onOpenCase && thread.caseKey && caseStore[thread.caseKey] ? () => onOpenCase(thread.caseKey) : null} />
          : <p className="ms-dim" style={{ margin: "auto", fontSize: 14 }}>Choose a chat on the left.</p>}
      </section>
    </div>
  );
}

/** Android at PC: Google Calendar. iPhone: calendar file. Ang cellphone na ang magpapaalala kahit sarado ang app. */
function toCalendar(m) {
  if (!/iPhone|iPad/i.test(navigator.userAgent)) { window.open(googleCalendarLink(m.sched), "_blank", "noopener"); return; }
  const url = URL.createObjectURL(new Blob([icsText(m.sched, m.id)], { type: "text/calendar" })), a = document.createElement("a");
  a.href = url; a.download = "schedule.ics"; a.click(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

function Avatar({ t, name }) {
  if (t.type === "team") return <span className="ms-av" aria-hidden="true" style={{ background: "#dcb86f", color: "#2b1c02" }}>EB</span>;
  return <span className="ms-av" aria-hidden="true" style={{ background: `hsl(${hueOf(name)} 45% 34%)`, ...(["case", "group"].includes(t.type) ? { borderRadius: 14 } : {}) }}>{initials(name)}</span>;
}

function Thread({ people, startFile, stickers, numbers, thread, user, me, title, onBack, onOpenCase }) {
  const [list, setList] = useState(null);
  const [max, setMax] = useState(60);
  const [text, setText] = useState("");
  const [file, setFile] = useState(startFile);
  const [original, setOriginal] = useState(false);
  const [out, setOut] = useState([]);
  useEffect(() => listenOutbox((x) => setOut(x.filter((i) => i.thread.id === thread.id))), [thread.id]);
  const [err, setErr] = useState("");
  const [talking, setTalking] = useState(false);
  const [emo, setEmo] = useState(false);
  const [group, setGroup] = useState(EMOJI_GROUPS[0]);
  const [reacting, setReacting] = useState(null);
  const box = useRef(null), stkRef = useRef(null);
  const [view, setView] = useState(null);
  const [managing, setManaging] = useState(false);
  const [removing, setRemoving] = useState(false);
  const [adding, setAdding] = useState(false);
  const findSticker = (id) => BUILT_IN.find((s) => s.id === id) || stickers.find((s) => s.id === id);
  const myStickers = usableStickers(stickers, me), canRemove = (s) => !s.name;
  const log = useRef(null), pickRef = useRef(null), camRef = useRef(null), rec = useRef(null), stick = useRef(true);

  useEffect(() => listenMessages(thread.id, max, setList, (e) => { setList([]); setErr(`Can't open this chat (${e?.code || "error"}).`); }), [thread.id, max]);
  const last = list?.length ? list[list.length - 1] : null;
  useEffect(() => {
    if (stick.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [list, out]);
  useEffect(() => {
    const seen = () => { if (last && last.by !== me && !document.hidden) markRead(thread.id, me); };
    seen(); document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [last?.id, thread.id, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => rec.current?.abort?.(), []);

  const choose = (f) => { if (!f) return; if (f.size > MAX_FILE) { setErr("Files can be up to 50 MB."); return; } setErr(""); setFile(f); };
  const send = (e) => {
    e?.preventDefault();
    const t = text.trim();
    if (!t && !file) return;
    setErr(""); rec.current?.stop?.(); stick.current = true;
    if (file) queueFile(thread, user, { text: t, file, original });
    else sendMessage(thread, user, { text: t }, (x) => setErr(`Not sent (${x?.code || "error"}).`));
    setText(""); setFile(null); setOriginal(false); setEmo(false);
  };
  const addEmoji = (x) => {
    const n = box.current, at = n ? n.selectionStart : text.length, to = n ? n.selectionEnd : at;
    setText(text.slice(0, at) + x + text.slice(to));
    requestAnimationFrame(() => n?.setSelectionRange(at + x.length, at + x.length));
  };
  const newSticker = async (files) => {
    if (!files.length) return;
    setErr(""); setAdding(true);
    try { for (const f of files) await addSticker(f, user); } catch (x) { setErr(x?.code ? `Sticker not added (${x.code}).` : x.message); }
    setAdding(false);
  };
  const tapSticker = (s) => {
    if (removing) { if (window.confirm("Remove this sticker from your list?")) hideSticker(s.id).catch(() => setErr("Not removed.")); return; }
    stick.current = true;
    sendMessage(thread, user, { sticker: s.id }, (x) => setErr(`Not sent (${x?.code || "error"}).`));
    setEmo(false);
  };
  const doReact = (m, x) => { setReacting(null); react(thread, m, user, x).catch(() => setErr("Reaction not saved.")); };
  const Speech = typeof window !== "undefined" && !/Electron/i.test(navigator.userAgent) && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const talk = () => {
    if (talking) { rec.current?.stop(); return; }
    const r = new Speech(); rec.current = r;
    const base = text ? `${text.trim()} ` : "";
    Object.assign(r, { lang: "fil-PH", interimResults: true, continuous: true });
    r.onresult = (ev) => setText(base + Array.from(ev.results).map((x) => x[0].transcript).join(" ").replace(/\s+/g, " "));
    r.onerror = (ev) => { if (ev.error !== "aborted") setErr(ev.error === "not-allowed" ? "Allow the microphone first." : "Didn't catch that. Try again."); };
    r.onend = () => setTalking(false);
    setErr(""); setTalking(true); r.start();
  };

  const onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const byText = () => {
    const t = text.trim();
    if (!t) { setErr("Type or say your message first, then tap SMS."); return; }
    setErr(""); rec.current?.stop?.();
    window.location.href = smsLink(numbers, t, /iPhone|iPad/i.test(navigator.userAgent));
  };

  return (
    <>
      <header style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,.1)" }}>
        <button className="ms-btn ms-back" onClick={onBack}>Back</button>
        <h3 className="ms-one" style={{ flex: 1, fontSize: 16, fontWeight: 800, minWidth: 0 }}>{title}</h3>
        {onOpenCase && <button className="ms-btn" onClick={onOpenCase}>Open case</button>}
        {thread.type === "group" && <button className="ms-btn" aria-expanded={managing} onClick={() => setManaging(!managing)}>{managing ? "Close" : "Members"}</button>}
      </header>
      {managing && thread.type === "group" ? <div style={{ flex: 1, minHeight: 0, overflowY: "auto" }}><GroupForm key={(thread.members || []).join()} group={thread} user={user} me={me} people={people} onDone={() => setManaging(false)} onCancel={() => setManaging(false)} onGone={onBack} /></div> : <>
      <div className="ms-log" ref={log} onScroll={(e) => { const n = e.currentTarget; stick.current = n.scrollHeight - n.scrollTop - n.clientHeight < 80; }}>
        {list && list.length >= max && <button className="ms-btn" style={{ alignSelf: "center" }} onClick={() => { stick.current = false; setMax(max + 100); }}>Older messages</button>}
        {list === null && <p className="ms-dim">Loading...</p>}
        {list && !list.length && !out.length && !err && <p className="ms-dim" style={{ margin: "auto", fontSize: 14 }}>No messages yet. Say hello.</p>}
        {byDay(list || []).map((g) => (
          <React.Fragment key={g.d}>
            <p className="ms-dim" style={{ alignSelf: "center", margin: "6px 0" }}>{g.d}</p>
            {g.items.map((m) => {
              const mine = m.by === me;
              return (
                <div key={m.id} className={`ms-b ${mine ? "me" : ""} ${!m.deleted && (m.sticker || (!m.file && isJumbo(m.text))) ? "big" : ""}`}>
                  {!mine && <p style={{ fontSize: 12, fontWeight: 700, color: "#dcb86f" }}>{m.byName}</p>}
                  {m.deleted ? <p className="ms-dim">{previewOf(m)}</p> : (
                    <>
                      {m.sticker && (findSticker(m.sticker) ? <img className="ms-sticker" src={findSticker(m.sticker).img} alt={findSticker(m.sticker).name || "Sticker"} /> : <p className="ms-dim">Sticker</p>)}
                      {m.text && <p style={{ whiteSpace: "pre-wrap", ...(!m.file && isJumbo(m.text) ? { fontSize: 42, lineHeight: 1.25 } : {}) }}>{splitLinks(m.text).map((x, i) => (x.link ? <a key={i} href={x.s} target="_blank" rel="noreferrer">{x.s}</a> : x.s))}</p>}
                      {m.sched?.date && <button type="button" className="ms-btn" style={{ marginTop: 8, background: "#dcb86f", color: "#2b1c02", border: 0 }} onClick={() => toCalendar(m)}>Add to phone calendar</button>}
                      {m.file && (isImage(m.file)
                        ? <button type="button" onClick={() => setView(m.file)} aria-label={`Open ${m.file.name}`} style={{ background: "none", border: 0, padding: 0, cursor: "pointer", display: "block" }}><img src={m.file.thumb || m.file.url} width={m.file.w} height={m.file.h} alt={m.file.name} loading="lazy" /></button>
                        : <a className="ms-file" href={m.file.url} target="_blank" rel="noreferrer"><b>{m.file.name}</b><span className="ms-dim" style={{ display: "block" }}>{fileSize(m.file.size)}, tap to download</span></a>)}
                    </>)}
                  <p className="ms-dim" style={{ fontSize: 11, marginTop: 2 }}>{clock(m.at)}{mine && m.waiting ? ", will send when online" : ""}
                    {mine && !m.deleted && !m.waiting && <button onClick={() => window.confirm("Delete this message for everyone?") && removeMessage(thread, m).catch(() => setErr("Not deleted."))} className="ms-txt">Delete</button>}
                    {!m.deleted && !m.waiting && <button className="ms-txt" aria-expanded={reacting === m.id} onClick={() => setReacting(reacting === m.id ? null : m.id)}>Like</button>}</p>
                  {!m.deleted && reactionList(m).length > 0 && <div className="ms-react">{reactionList(m).map((x) => (
                    <button key={x.e} title={x.names.join(", ")} aria-label={`${x.e} from ${x.names.join(", ")}`} onClick={() => setReacting(reacting === m.id ? null : m.id)}>{x.e}{x.names.length > 1 ? ` ${x.names.length}` : ""}</button>))}</div>}
                  {reacting === m.id && !m.deleted && <div ref={(n) => n?.scrollIntoView({ block: "nearest" })}>
                    <div className="ms-react">{REACTIONS.map((x) => <button key={x} className="pick" aria-pressed={m.reactions?.[safeKey(me)]?.e === x} aria-label={`Reaction ${x}`} onClick={() => doReact(m, x)}>{x}</button>)}</div>
                    {reactionList(m).map((x) => <p key={x.e} style={{ fontSize: 12 }}>{x.e} {x.names.join(", ")}</p>)}</div>}
                </div>);
            })}
          </React.Fragment>))}
        {out.map((i) => (
          <div key={i.id} className="ms-b me" style={{ opacity: i.error ? 1 : 0.85 }}>
            {i.text && <p style={{ whiteSpace: "pre-wrap" }}>{i.text}</p>}
            {i.preview ? <img src={i.preview} alt={i.name} style={{ width: 200, maxHeight: 260, objectFit: "cover" }} /> : <p className="ms-file"><b style={{ overflowWrap: "anywhere" }}>{i.name}</b></p>}
            <p aria-live="polite" style={{ fontSize: 12, marginTop: 4 }}>{i.error || `Sending ${fileSize(i.size)}${i.pct !== null ? `, ${i.pct}%` : "..."}`}</p>
            {i.error && <p><button className="ms-txt" onClick={() => runOutbox(i.id)}>Retry</button><button className="ms-txt" onClick={() => cancelOutbox(i.id)}>Cancel</button></p>}
          </div>))}
      </div>
      {view && <Viewer file={view} onClose={() => setView(null)} />}
      <form onSubmit={send} style={{ borderTop: "1px solid rgba(255,255,255,.1)", padding: 10, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 8 }}>
        {err && <p role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{err}</p>}
        {file && <p style={{ fontSize: 13, display: "flex", gap: 10, alignItems: "center" }}><span className="ms-one" style={{ flex: 1, minWidth: 0 }}><b>{file.name}</b></span>
          <span style={{ flexShrink: 0 }}>{fileSize(file.size)}</span>
          {canShrink(file) && <label style={{ display: "flex", gap: 6, alignItems: "center", minHeight: 42, flexShrink: 0 }}><input type="checkbox" checked={original} onChange={(e) => setOriginal(e.target.checked)} style={{ width: 20, height: 20 }} />Original</label>}
          <button type="button" className="ms-btn" onClick={() => setFile(null)}>Remove</button></p>}
        {emo && <div style={{ minWidth: 0 }}>
          <div className="ms-tabs" role="group" aria-label="Emoji groups"><button type="button" aria-pressed={group === "stickers"} onClick={() => setGroup("stickers")}>Stickers</button>{EMOJI_GROUPS.map((g) => <button key={g.name} type="button" aria-pressed={g === group} onClick={() => setGroup(g)}>{g.name}</button>)}</div>
          {group === "stickers" ? <div className="ms-stk" role="group" aria-label="Stickers">
            <button type="button" disabled={adding} onClick={() => stkRef.current.click()}>{adding ? "Adding..." : "+ Add"}</button>
            {myStickers.filter((s) => !removing || canRemove(s)).map((s, i) => <button key={s.id} type="button" className={removing ? "del" : ""} aria-label={`${removing ? "Remove sticker" : "Send sticker"} ${s.name || i + 1}`} onClick={() => tapSticker(s)}><img src={s.img} alt="" loading="lazy" /></button>)}
            {myStickers.some(canRemove) && <button type="button" aria-pressed={removing} onClick={() => setRemoving(!removing)}>{removing ? "Done" : "Remove"}</button>}
          </div> : <div key={group.name} className={`ms-emo ${group.wide ? "wide" : ""}`} role="group" aria-label={group.name}>{group.items.map((x) => <button key={x} type="button" aria-label={x} onClick={() => addEmoji(x)}>{x}</button>)}</div>}
        </div>}
        <div style={{ display: "flex", gap: 8, alignItems: "flex-end" }}>
        <textarea ref={box} className="ms-in" rows={text.length > 60 || text.includes("\n") ? 3 : 1} value={text} onChange={(e) => setText(e.target.value)} aria-label="Message" placeholder={talking ? "Speak now..." : "Type a message"} style={{ resize: "none" }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 1024 && !e.nativeEvent.isComposing) send(e); }}
          onPaste={(e) => { const f = e.clipboardData?.files?.[0]; if (f) { e.preventDefault(); choose(f); } }} />
        <button type="button" className="ms-btn" style={{ fontSize: 20, padding: 0 }} aria-label="Emoji" aria-pressed={emo} onClick={() => setEmo(!emo)}>😊</button>
        </div>
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="ms-btn" onClick={() => pickRef.current.click()}>File</button>
          <button type="button" className="ms-btn ms-back" onClick={() => camRef.current.click()}>Photo</button>
          {Speech && <button type="button" className="ms-btn" aria-pressed={talking} onClick={talk}>{talking ? "Done" : "Speak"}</button>}
          {onPhone && <button type="button" className="ms-btn" onClick={byText} title="Send as a text message, for people with no data">SMS</button>}
          <button className="ms-btn main" style={{ marginLeft: "auto" }}>Send</button>
        </div>
        <input ref={pickRef} type="file" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={stkRef} type="file" accept="image/*" multiple data-sticker="1" hidden onChange={(e) => { const f = Array.from(e.target.files || []); e.target.value = ""; newSticker(f); }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) choose(cameraName(f)); }} />
      </form></>}
    </>
  );
}
