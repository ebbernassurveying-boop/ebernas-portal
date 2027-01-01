// Login ng mga admin, at ng staff na nag-Forgot password, sa Firebase Authentication.
// Ang server ng Firebase ang tumitingin ng password, hindi ang browser.
import {
  getAuth, signInWithEmailAndPassword, signOut, updatePassword,
  reauthenticateWithCredential, EmailAuthProvider, sendPasswordResetEmail,
  createUserWithEmailAndPassword,
} from "firebase/auth";
import { app } from "../firebase";

const auth = getAuth(app);

export const adminSignIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
/** Magpapadala ang Firebase ng email na may link para gumawa ng bagong password. */
export async function adminSendReset(email) {
  auth.languageCode = "fil";
  try { await sendPasswordResetEmail(auth, email); }
  catch (e) { if (e?.code !== "auth/user-not-found") throw e; }
}
export const adminSignOut = () => signOut(auth);

/** Gagawan ng Firebase account ang staff (random na password na walang nakakaalam),
 *  tapos padadalhan ng link sa email niya para siya ang gumawa ng bago. */
export async function staffSendReset(email) {
  const rnd = Array.from(crypto.getRandomValues(new Uint8Array(24)), (n) => n.toString(16).padStart(2, "0")).join("");
  try { await createUserWithEmailAndPassword(auth, email, rnd + "aA1!"); await signOut(auth); }
  catch (e) { if (e?.code !== "auth/email-already-in-use") throw e; }
  await adminSendReset(email);
}

/** Login ng staff gamit ang password na ginawa niya sa link.
 *  Dapat napatunayan ang email (nangyayari ito pagbukas ng link), para hindi
 *  makapasok ang ibang tao na gumawa lang ng account gamit ang email ng staff. */
export async function staffSignIn(email, password) {
  let cred;
  try { cred = await signInWithEmailAndPassword(auth, email, password); }
  catch (e) {
    if (["auth/network-request-failed", "auth/too-many-requests"].includes(e?.code)) throw e;
    return false;
  }
  if (cred.user.emailVerified) return true;
  await signOut(auth);
  return false;
}

/** Totoo bang naka-login ang admin na ito? Gumagana kahit offline. */
export async function adminSignedIn(email) {
  await auth.authStateReady();
  return (auth.currentUser?.email || "").toLowerCase() === String(email || "").toLowerCase();
}

export async function adminChangePassword(oldPw, newPw) {
  const user = auth.currentUser;
  if (!user) throw Object.assign(new Error("no user"), { code: "auth/no-current-user" });
  await reauthenticateWithCredential(user, EmailAuthProvider.credential(user.email, oldPw));
  await updatePassword(user, newPw);
}

export function authMessage(e) {
  switch (e?.code) {
    case "auth/invalid-credential":
    case "auth/wrong-password":
    case "auth/user-not-found":
    case "auth/invalid-email":
    case "auth/invalid-login-credentials": return "Mali ang email o password. Subukan ulit.";
    case "auth/too-many-requests": return "Masyadong maraming subok. Maghintay ng ilang minuto.";
    case "auth/network-request-failed": return "Walang internet. Kumonekta muna at subukan ulit.";
    case "auth/user-disabled": return "Naka-disable ang account na ito.";
    case "auth/weak-password": return "Mahina ang bagong password. Habaan pa.";
    case "auth/no-current-user": return "Mag-logout at mag-login muna ulit.";
    default: return "May problema ngayon. Subukan ulit.";
  }
}
