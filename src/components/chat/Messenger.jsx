import React, { useEffect, useMemo, useRef, useState } from "react";
import { listenMessages, sendMessage, uploadChatFile, markRead, loadForSearch, removeMessage } from "../../lib/chatStore";
import { TEAM, dmId, caseId, threadTitle, isUnread, matchMessage, isImage, fileSize, splitLinks, byDay, me_, MAX_FILE, previewOf, isMsgerApp, smsLink, smsNumbers } from "../../lib/chat";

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
.ms-dim { color:rgba(222,234,246,.66); font-size:12px; }
.ms-log { flex:1; min-height:0; overflow-y:auto; padding:14px; display:flex; flex-direction:column; gap:8px; }
.ms-b { max-width:min(78%,560px); align-self:flex-start; background:#1d3349; border-radius:16px 16px 16px 5px; padding:9px 13px; font-size:14px; line-height:1.5; }
.ms-b.me { align-self:flex-end; background:#1f5c43; border-radius:16px 16px 5px 16px; }
.ms-b a { color:#cfe6ff; } .ms-b img { display:block; max-width:100%; height:auto; border-radius:10px; margin-top:4px; }
.ms-file { display:block; margin-top:4px; padding:10px 12px; border-radius:10px; background:rgba(0,0,0,.22); color:#eaf1f8 !important; text-decoration:none; }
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
  const go = (t) => { setOpen(t); setAdding(false); setFound(null); setQ(""); setPick(""); };
  const dm = (p) => { const id = dmId(me, p.email); go(list.find((t) => t.id === id) || { id, type: "dm", members: [me, p.email].sort() }); };

  useEffect(() => { if (start) setOpen(start); }, [start]);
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
      <section className={`ms-pane ${thread ? "off" : ""}`} aria-label="Mga usapan">
        <div style={{ padding: 12, borderBottom: "1px solid rgba(255,255,255,.1)", display: "grid", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}><h2 style={{ fontSize: 18, fontWeight: 800, flex: 1 }}>Messenger</h2>
            <button className="ms-btn" aria-expanded={adding} onClick={() => { setAdding(!adding); setFound(null); }}>{adding ? "Isara" : "Bagong usapan"}</button></div>
          {!adding && <form onSubmit={search} style={{ display: "flex", gap: 6 }}>
            <input className="ms-in" type="search" value={q} onChange={(e) => { setQ(e.target.value); if (!e.target.value) setFound(null); }} aria-label="Hanapin sa mga mensahe" placeholder="Mensahe o pangalan ng file" />
            <button className="ms-btn">Hanapin</button></form>}
          {adding && <input className="ms-in" autoFocus value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Hanapin ang tao o case" placeholder="Pangalan ng staff, client o lot" />}
        </div>
        <div style={{ flex: 1, overflowY: "auto" }}>
          {error && <p role="alert" style={{ padding: 14, fontSize: 13, color: "#fecdd3" }}>Hindi mabuksan ang mga usapan ({error}).</p>}
          {adding ? (
            <>
              <p className="ms-dim" style={{ padding: "10px 14px 4px" }}>Staff</p>
              {people.filter((p) => !needle || p.name.toLowerCase().includes(needle)).map((p) => <button key={p.email} className="ms-row" onClick={() => dm(p)}><b style={{ fontSize: 14 }}>{p.name}</b></button>)}
              {!people.length && <p className="ms-dim" style={{ padding: "4px 14px 10px" }}>Wala pang ibang approved na account. Magdagdag sa Admin Panel.</p>}
              <p className="ms-dim" style={{ padding: "12px 14px 4px" }}>{needle ? "Usapan tungkol sa case (makikita ng buong team)" : "Mag-type ng client o lot para sa usapan tungkol sa case."}</p>
              {cases.map((k) => <button key={k} className="ms-row" onClick={() => go(list.find((t) => t.id === caseId(k)) || caseThread(k))}><span style={{ fontSize: 14 }}>{k}</span></button>)}
            </>
          ) : found ? (
            found === "loading" ? <p className="ms-dim" style={{ padding: 14 }}>Naghahanap...</p> : (
              <>
                <p className="ms-dim" style={{ padding: "10px 14px" }}>{found.length ? `${found.length} nahanap` : "Walang nahanap sa huling 500 mensahe ng bawat usapan."}</p>
                {found.map((m) => <button key={m.id} className="ms-row" onClick={() => setOpen({ ...m.thread })}>
                  <span className="ms-dim" style={{ display: "flex", gap: 8 }}><span className="ms-one" style={{ flex: 1 }}>{threadTitle(m.thread, me, people)}, {m.byName}</span>{when(m.at)}</span>
                  <span style={{ fontSize: 14 }}>{m.text}{m.file && <b>{m.text ? " " : ""}{m.file.name}</b>}</span></button>)}
              </>)
          ) : list.map((t) => {
            const un = isUnread(t, me);
            return (
              <button key={t.id} className="ms-row" aria-current={thread?.id === t.id} onClick={() => go(t)}>
                <span style={{ display: "flex", gap: 8, alignItems: "baseline" }}>
                  <span className="ms-one" style={{ flex: 1, fontSize: 14, fontWeight: un ? 800 : 600 }}>{threadTitle(t, me, people)}</span>
                  {un && <span aria-label="May bago" style={{ width: 10, height: 10, borderRadius: 10, background: "#fbbf24", flexShrink: 0 }} />}
                  <span className="ms-dim">{t.lastAt ? when(t.lastAt) : ""}</span></span>
                <span className="ms-dim ms-one" style={{ display: "block", fontWeight: un ? 700 : 400 }}>{t.lastAt ? `${t.lastBy === me ? "Ikaw" : t.lastByName}: ${t.lastText}` : "Wala pang mensahe"}</span>
              </button>);
          })}
        </div>
      </section>
      <section className={`ms-pane ${thread ? "" : "off"}`} aria-label="Usapan">
        {thread ? <Thread key={thread.id} numbers={smsNumbers(thread, me, people)} thread={thread} user={user} me={me} title={threadTitle(thread, me, people)} onBack={() => setOpen(null)}
          onOpenCase={onOpenCase && thread.caseKey && caseStore[thread.caseKey] ? () => onOpenCase(thread.caseKey) : null} />
          : <p className="ms-dim" style={{ margin: "auto", fontSize: 14 }}>Pumili ng usapan sa kaliwa.</p>}
      </section>
    </div>
  );
}

function Thread({ numbers, thread, user, me, title, onBack, onOpenCase }) {
  const [list, setList] = useState(null);
  const [max, setMax] = useState(60);
  const [text, setText] = useState("");
  const [file, setFile] = useState(null);
  const [pct, setPct] = useState(null);
  const [err, setErr] = useState("");
  const [talking, setTalking] = useState(false);
  const log = useRef(null), pickRef = useRef(null), camRef = useRef(null), rec = useRef(null), stick = useRef(true);

  useEffect(() => listenMessages(thread.id, max, setList, (e) => { setList([]); setErr(`Hindi mabasa ang usapan (${e?.code || "error"}).`); }), [thread.id, max]);
  const last = list?.length ? list[list.length - 1] : null;
  useEffect(() => {
    if (stick.current && log.current) log.current.scrollTop = log.current.scrollHeight;
  }, [list]);
  useEffect(() => {
    const seen = () => { if (last && last.by !== me && !document.hidden) markRead(thread.id, me); };
    seen(); document.addEventListener("visibilitychange", seen);
    return () => document.removeEventListener("visibilitychange", seen);
  }, [last?.id, thread.id, me]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => rec.current?.abort?.(), []);

  const choose = (f) => { if (!f) return; if (f.size > MAX_FILE) { setErr("Hanggang 50 MB lang ang file."); return; } setErr(""); setFile(f); };
  const send = async (e) => {
    e?.preventDefault();
    const t = text.trim();
    if ((!t && !file) || pct !== null) return;
    setErr(""); rec.current?.stop?.();
    let up = null;
    if (file) {
      if (navigator.onLine === false) { setErr("Kailangan ng internet para magpadala ng file. Puwede ang text kahit offline."); return; }
      setPct(0);
      try { up = await uploadChatFile(thread.id, file, setPct); } catch (x) { setErr(`Hindi na-upload ang file (${x?.code || x?.message}).`); setPct(null); return; }
      setPct(null);
    }
    stick.current = true;
    sendMessage(thread, user, { text: t, file: up }, (x) => setErr(`Hindi naipadala (${x?.code || "error"}).`));
    setText(""); setFile(null);
  };
  const Speech = typeof window !== "undefined" && !/Electron/i.test(navigator.userAgent) && (window.SpeechRecognition || window.webkitSpeechRecognition);
  const talk = () => {
    if (talking) { rec.current?.stop(); return; }
    const r = new Speech(); rec.current = r;
    const base = text ? `${text.trim()} ` : "";
    Object.assign(r, { lang: "fil-PH", interimResults: true, continuous: true });
    r.onresult = (ev) => setText(base + Array.from(ev.results).map((x) => x[0].transcript).join(" ").replace(/\s+/g, " "));
    r.onerror = (ev) => { if (ev.error !== "aborted") setErr(ev.error === "not-allowed" ? "Payagan ang microphone para makapagsalita." : "Hindi narinig. Subukan ulit."); };
    r.onend = () => setTalking(false);
    setErr(""); setTalking(true); r.start();
  };

  const onPhone = /Android|iPhone|iPad/i.test(navigator.userAgent);
  const byText = () => {
    const t = text.trim();
    if (!t) { setErr("I-type o sabihin muna ang mensahe, saka pindutin ang I-text."); return; }
    setErr(""); rec.current?.stop?.();
    window.location.href = smsLink(numbers, t, /iPhone|iPad/i.test(navigator.userAgent));
  };

  return (
    <>
      <header style={{ display: "flex", gap: 10, alignItems: "center", padding: "10px 14px", borderBottom: "1px solid rgba(255,255,255,.1)" }}>
        <button className="ms-btn ms-back" onClick={onBack}>Bumalik</button>
        <h3 className="ms-one" style={{ flex: 1, fontSize: 16, fontWeight: 800, minWidth: 0 }}>{title}</h3>
        {onOpenCase && <button className="ms-btn" onClick={onOpenCase}>Buksan ang case</button>}
      </header>
      <div className="ms-log" ref={log} onScroll={(e) => { const n = e.currentTarget; stick.current = n.scrollHeight - n.scrollTop - n.clientHeight < 80; }}>
        {list && list.length >= max && <button className="ms-btn" style={{ alignSelf: "center" }} onClick={() => { stick.current = false; setMax(max + 100); }}>Mas lumang mensahe</button>}
        {list === null && <p className="ms-dim">Binubuksan...</p>}
        {list && !list.length && !err && <p className="ms-dim" style={{ margin: "auto", fontSize: 14 }}>Wala pang mensahe. Ikaw na ang mauna.</p>}
        {byDay(list || []).map((g) => (
          <React.Fragment key={g.d}>
            <p className="ms-dim" style={{ alignSelf: "center", margin: "6px 0" }}>{g.d}</p>
            {g.items.map((m) => {
              const mine = m.by === me;
              return (
                <div key={m.id} className={`ms-b ${mine ? "me" : ""}`}>
                  {!mine && <p style={{ fontSize: 12, fontWeight: 700, color: "#dcb86f" }}>{m.byName}</p>}
                  {m.deleted ? <p className="ms-dim">{previewOf(m)}</p> : (
                    <>
                      {m.text && <p style={{ whiteSpace: "pre-wrap" }}>{splitLinks(m.text).map((x, i) => (x.link ? <a key={i} href={x.s} target="_blank" rel="noreferrer">{x.s}</a> : x.s))}</p>}
                      {m.file && (isImage(m.file)
                        ? <a href={m.file.url} target="_blank" rel="noreferrer"><img src={m.file.thumb || m.file.url} width={m.file.w} height={m.file.h} alt={m.file.name} loading="lazy" /></a>
                        : <a className="ms-file" href={m.file.url} target="_blank" rel="noreferrer"><b>{m.file.name}</b><span className="ms-dim" style={{ display: "block" }}>{fileSize(m.file.size)}, pindutin para i-download</span></a>)}
                    </>)}
                  <p className="ms-dim" style={{ fontSize: 11, marginTop: 2 }}>{clock(m.at)}{mine && m.waiting ? ", ipapadala pagbalik ng internet" : ""}
                    {mine && !m.deleted && !m.waiting && <button onClick={() => window.confirm("Burahin ang mensaheng ito para sa lahat?") && removeMessage(thread, m).catch(() => setErr("Hindi nabura."))} style={{ background: "none", border: 0, color: "inherit", fontSize: 11, textDecoration: "underline", cursor: "pointer", marginLeft: 8, padding: 4 }}>Burahin</button>}</p>
                </div>);
            })}
          </React.Fragment>))}
      </div>
      <form onSubmit={send} style={{ borderTop: "1px solid rgba(255,255,255,.1)", padding: 10, display: "grid", gap: 8 }}>
        {err && <p role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{err}</p>}
        {file && <p style={{ fontSize: 13, display: "flex", gap: 10, alignItems: "center" }}><span className="ms-one" style={{ flex: 1 }}><b>{file.name}</b>, {fileSize(file.size)}{pct !== null ? `, ina-upload ${pct}%` : ""}</span>
          {pct === null && <button type="button" className="ms-btn" onClick={() => setFile(null)}>Alisin</button>}</p>}
        <textarea className="ms-in" rows={text.length > 60 || text.includes("\n") ? 3 : 1} value={text} onChange={(e) => setText(e.target.value)} aria-label="Mensahe" placeholder={talking ? "Magsalita na..." : "Mag-type ng mensahe"} style={{ resize: "none" }}
          onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey && window.innerWidth > 1024 && !e.nativeEvent.isComposing) send(e); }}
          onPaste={(e) => { const f = e.clipboardData?.files?.[0]; if (f) { e.preventDefault(); choose(f); } }} />
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
          <button type="button" className="ms-btn" onClick={() => pickRef.current.click()}>File</button>
          <button type="button" className="ms-btn ms-back" onClick={() => camRef.current.click()}>Litrato</button>
          {Speech && <button type="button" className="ms-btn" aria-pressed={talking} onClick={talk}>{talking ? "Tapos na" : "Magsalita"}</button>}
          {onPhone && <button type="button" className="ms-btn" onClick={byText} title="Ipadala bilang text (SMS), para sa walang load o data">I-text</button>}
          <button className="ms-btn main" style={{ marginLeft: "auto" }} disabled={pct !== null}>{pct !== null ? `${pct}%` : "Ipadala"}</button>
        </div>
        <input ref={pickRef} type="file" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
        <input ref={camRef} type="file" accept="image/*" capture="environment" hidden onChange={(e) => { choose(e.target.files?.[0]); e.target.value = ""; }} />
      </form>
    </>
  );
}
