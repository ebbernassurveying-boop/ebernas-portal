import React, { useState } from "react";
import { saveGroup } from "../../lib/chatStore";

/* Bagong group, o listahan ng members. Ang gumawa ng group o admin lang ang puwedeng magbago. */
export default function GroupForm({ group, user, me, people, onDone, onCancel, onGone }) {
  const can = !group || group.owner === me || user.role === "admin";
  const [title, setTitle] = useState(group?.title || "");
  const [picked, setPicked] = useState(() => new Set((group?.members || []).filter((x) => x !== me)));
  const [err, setErr] = useState("");
  const fail = (e) => setErr(`Not saved (${e?.code || "error"}).`);
  // Kasama rin ang members na wala na sa listahan ng staff, para hindi sila tahimik na mawala
  const all = [...people, ...(group?.members || []).filter((x) => x !== me && !people.some((p) => p.email === x)).map((x) => ({ email: x, name: x }))];
  const toggle = (e) => setPicked((s) => { const n = new Set(s); if (!n.delete(e)) n.add(e); return n; });
  const save = (e) => {
    e.preventDefault();
    if (!title.trim()) { setErr("Type a group name."); return; }
    if (!picked.size) { setErr("Choose at least one person."); return; }
    const keepMe = !group || group.members.includes(me) ? [me] : [];
    const r = saveGroup(user, { id: group?.id, owner: group?.owner, title: title.trim().slice(0, 60), members: [...keepMe, ...picked] });
    r.saved.catch(fail); onDone(r.thread);
  };
  const setMembers = (members, ask) => { if (!window.confirm(ask)) return; saveGroup(user, { id: group.id, title: group.title, members }).saved.catch(fail); onGone(); };
  return (
    <form onSubmit={save} style={{ padding: 14, display: "grid", gridTemplateColumns: "minmax(0,1fr)", gap: 10 }}>
      {can && <><label htmlFor="ms-gname" style={{ fontSize: 13, fontWeight: 700 }}>Group name</label>
        <input id="ms-gname" className="ms-in" value={title} onChange={(e) => { setTitle(e.target.value); setErr(""); }} maxLength={60} placeholder="Field team" autoFocus={!group} /></>}
      <p style={{ fontSize: 13, fontWeight: 700, marginTop: 4 }}>Members</p>
      <p style={{ fontSize: 14 }}>{!group || group.members.includes(me) ? "You" : ""}</p>
      {all.filter((p) => can || picked.has(p.email)).map((p) => (can
        ? <label key={p.email} style={{ display: "flex", gap: 12, alignItems: "center", minHeight: 44, fontSize: 14, cursor: "pointer" }}><input type="checkbox" checked={picked.has(p.email)} onChange={() => { toggle(p.email); setErr(""); }} style={{ width: 22, height: 22 }} />{p.name}</label>
        : <p key={p.email} style={{ fontSize: 14 }}>{p.name}</p>))}
      {!all.length && <p className="ms-dim">No other approved accounts yet.</p>}
      {err && <p role="alert" style={{ fontSize: 13, color: "#fecdd3" }}>{err}</p>}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
        {can && <button className="ms-btn main">{group ? "Save" : "Create group"}</button>}
        <button type="button" className="ms-btn" onClick={onCancel}>Cancel</button>
        {group && !can && <button type="button" className="ms-btn" onClick={() => setMembers(group.members.filter((x) => x !== me), "Leave this group?")}>Leave group</button>}
        {group && can && <button type="button" className="ms-btn" onClick={() => setMembers([], `Delete the group "${group.title}" for everyone?`)}>Delete group</button>}
      </div>
    </form>
  );
}
