// src/lib/accounts.js — login ng staff at agent.
// Tahimik na inililipat ang bawat isa sa Firebase Authentication sa susunod niyang
// login, GAMIT ANG DATI NIYANG PASSWORD. Hindi muna binubura ang luma sa database:
// kailangan pa iyon ng lumang desktop app. Buburahin kapag isinara na ang database.
import { db } from "../firebase";
import { getDocs, collection, doc, updateDoc, deleteField } from "firebase/firestore";
import { fbCreate, fbSignIn, fbSignOut, fbChangePassword } from "./adminAuth";

const low = (s) => String(s || "").trim().toLowerCase();
export const loginName = (col, d) => low(col === "agents" ? d.username || d.email : d.email);
const fatal = (e) => ["auth/network-request-failed", "auth/too-many-requests"].includes(e?.code);

/** Email na gamit sa Firebase. Ang agent ay username lang, kaya gagawan ng panloob na email. */
function firebaseEmail(col, d) {
  if (d.authEmail) return d.authEmail;
  if (col === "employees") return loginName(col, d);
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => n.toString(16).padStart(2, "0")).join("");
  return `agent-${rnd}@ebernas-portal.firebaseapp.com`;
}

async function records(col) {
  const snap = await getDocs(collection(db, col));
  return snap.docs.map((d) => ({ col, id: d.id, data: d.data() }));
}

/** Ilipat sa Firebase. Kapag pumalya, tuloy pa rin ang login gaya ng dati. */
export async function linkAccount(r, password) {
  try {
    const email = firebaseEmail(r.col, r.data);
    if (r.data.uid) { await fbSignIn(email, password); return true; }
    if (password.length < 6) return false;
    let user;
    try { user = await fbCreate(email, password); }
    catch (e) { if (e?.code !== "auth/email-already-in-use") throw e; user = await fbSignIn(email, password); }
    await updateDoc(doc(db, r.col, r.id), { uid: user.uid, authEmail: email });
    return true;
  } catch { return false; }
}
const within = (p, ms) => Promise.race([p, new Promise((ok) => setTimeout(() => ok(false), ms))]);

/** Ibabalik ang { col, data } ng pumasok, o null kung mali. */
export async function signInMember(name, password) {
  const who = low(name);
  for (const col of ["employees", "agents"]) {
    const mine = (await records(col)).filter((r) => who && loginName(col, r.data) === who && (col === "agents" || r.data.approved));
    const old = mine.find((r) => r.data.password && r.data.password === password);
    if (old) { await within(linkAccount(old, password), 8000); return strip(old); }
    for (const r of mine) {
      if (col === "agents" && !r.data.uid) continue;
      let user;
      try { user = await fbSignIn(firebaseEmail(col, r.data), password); }
      catch (e) { if (fatal(e)) throw e; continue; }
      // Tanggap lang kung ito ang account na naka-link, o napatunayan ang email.
      // Kung hindi, puwedeng ibang tao ang gumawa ng account gamit ang email ng staff.
      if (user.uid !== r.data.uid && !user.emailVerified) { await fbSignOut(); continue; }
      // Bago na ang password niya, kaya burahin ang luma
      await updateDoc(doc(db, col, r.id), { password: deleteField(), uid: user.uid, authEmail: user.email }).catch(() => {});
      return strip(r);
    }
  }
  return null;
}
const strip = ({ col, data }) => { const { password, uid, authEmail, ...rest } = data; return { col, data: rest }; };

/** Palitan ang sariling password. Nagta-throw ng error na may code. */
export async function changeMemberPassword(name, oldPw, newPw) {
  const who = low(name), bad = () => Object.assign(new Error("bad"), { code: "auth/wrong-password" });
  for (const col of ["agents", "employees"]) {
    const r = (await records(col)).find((x) => who && loginName(col, x.data) === who);
    if (!r) continue;
    if (r.data.password && r.data.password === oldPw) {
      if (!(await linkAccount(r, oldPw))) {
        // Hindi mailipat (hal. masyadong maikli ang luma): gumawa gamit ang bago
        const email = firebaseEmail(col, { ...r.data, authEmail: undefined });
        const user = await fbCreate(email, newPw);
        await updateDoc(doc(db, col, r.id), { uid: user.uid, authEmail: email, password: deleteField() });
        return;
      }
      await fbChangePassword(oldPw, newPw);
    } else {
      const user = await fbSignIn(firebaseEmail(col, r.data), oldPw);
      if (user.uid !== r.data.uid && !user.emailVerified) { await fbSignOut(); throw bad(); }
      await fbChangePassword(oldPw, newPw);
    }
    await updateDoc(doc(db, col, r.id), { password: deleteField() });
    return;
  }
  throw Object.assign(new Error("none"), { code: "auth/user-not-found" });
}

/** Para sa admin: ilan na ang nalipat. */
export async function movedCount() {
  const all = [...(await records("employees")).filter((r) => r.data.approved && (r.data.password || r.data.uid)), ...(await records("agents"))];
  return { moved: all.filter((r) => r.data.uid).length, total: all.length, left: all.filter((r) => !r.data.uid).map((r) => r.data.name || loginName(r.col, r.data)) };
}
