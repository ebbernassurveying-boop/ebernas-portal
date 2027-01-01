// Login ng mga admin sa Firebase Authentication.
// Ang server ng Firebase ang tumitingin ng password, hindi ang browser.
import {
  getAuth, signInWithEmailAndPassword, signOut, updatePassword,
  reauthenticateWithCredential, EmailAuthProvider,
} from "firebase/auth";
import { app } from "../firebase";

const auth = getAuth(app);

export const adminSignIn = (email, password) => signInWithEmailAndPassword(auth, email, password);
export const adminSignOut = () => signOut(auth);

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
    case "auth/network-request-failed": return "Walang internet. Kailangan ito sa pag-login.";
    case "auth/user-disabled": return "Naka-disable ang account na ito.";
    case "auth/weak-password": return "Mahina ang bagong password. Habaan pa.";
    case "auth/no-current-user": return "Mag-logout at mag-login muna ulit.";
    default: return "Hindi makapag-login ngayon. Subukan ulit.";
  }
}
