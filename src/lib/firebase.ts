"use client";

import { type FirebaseApp, getApps, initializeApp } from "firebase/app";
import {
  type Auth,
  type User,
  GoogleAuthProvider,
  browserLocalPersistence,
  createUserWithEmailAndPassword,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  sendPasswordResetEmail,
  setPersistence,
  signInWithEmailAndPassword,
  signInWithPopup,
  signInWithRedirect,
  signOut as fbSignOut,
  updateProfile,
} from "firebase/auth";
import { useSyncExternalStore } from "react";
import { normalizePhone } from "./phone";

/** إعدادات مشروع Firebase (عامة، مو سرية). متغيرات البيئة في Vercel تغلب القيم هنا */
const config = {
  apiKey: process.env.NEXT_PUBLIC_FIREBASE_API_KEY || "AIzaSyDbJqfe63tVlZkBXtzbz7wGnJv8qg-8cto",
  authDomain: process.env.NEXT_PUBLIC_FIREBASE_AUTH_DOMAIN || "qaada-40b6c.firebaseapp.com",
  projectId: process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "qaada-40b6c",
  appId: process.env.NEXT_PUBLIC_FIREBASE_APP_ID || "1:1041844043582:web:c04b95352e3cac8784366f",
};

/** لو Firebase ما انربط للحين، الموقع يشتغل بدون تسجيل دخول عشان ما يتعطل */
export const firebaseReady = Boolean(config.apiKey && config.authDomain && config.projectId && config.appId);

let app: FirebaseApp | null = null;
let auth: Auth | null = null;

function getAuthOnce(): Auth {
  if (!auth) {
    app = getApps()[0] ?? initializeApp(config);
    auth = getAuth(app);
    auth.languageCode = "ar";
    void setPersistence(auth, browserLocalPersistence);
    void getRedirectResult(auth).catch(() => {});
  }
  return auth;
}

/** حالة الدخول: undefined = نتحقق، null = ما سجّل، User = سجّل */
type AuthSnapshot = User | null | undefined;
let current: AuthSnapshot = undefined;
const listeners = new Set<() => void>();
let subscribed = false;

function subscribe(cb: () => void) {
  listeners.add(cb);
  if (!subscribed && firebaseReady) {
    subscribed = true;
    onAuthStateChanged(getAuthOnce(), (u) => {
      current = u;
      listeners.forEach((l) => l());
      if (!u) {
        statusFor = null;
        setStatus(undefined);
      } else void loadStatus();
    });
  }
  return () => listeners.delete(cb);
}

export function useUser(): AuthSnapshot {
  return useSyncExternalStore(
    subscribe,
    () => (firebaseReady ? current : null),
    () => undefined,
  );
}

export async function signInWithGoogle() {
  const a = getAuthOnce();
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: "select_account" });
  try {
    await signInWithPopup(a, provider);
  } catch (e) {
    const code = (e as { code?: string }).code ?? "";
    // بعض المتصفحات (التلفزيون مثلاً) تمنع النوافذ المنبثقة، فنحوّل الصفحة كلها
    if (code === "auth/popup-blocked" || code === "auth/operation-not-supported-in-this-environment") {
      await signInWithRedirect(a, provider);
      return;
    }
    if (code === "auth/popup-closed-by-user" || code === "auth/cancelled-popup-request") return;
    throw e;
  }
}

/** خطأ برسالة عربية جاهزة للعرض */
class AuthMessage extends Error {}

/** الدخول بالإيميل أو رقم الجوال */
export async function signInWithIdentifier(id: string, password: string) {
  const value = id.trim();
  if (value.includes("@")) {
    await signInWithEmailAndPassword(getAuthOnce(), value, password);
    return;
  }
  const phone = normalizePhone(value);
  if (!phone) throw new AuthMessage("اكتب إيميل أو رقم جوال صحيح");
  const { email } = await publicPost<{ email: string }>("/api/phone-login", { phone, password });
  await signInWithEmailAndPassword(getAuthOnce(), email, password);
}

/** حساب جديد: الاسم والإيميل والجوال. الحساب ما يتفعل لين يأكد إيميله */
export async function signUpWithEmail(name: string, email: string, phoneRaw: string, password: string) {
  const phone = normalizePhone(phoneRaw);
  if (!phone) throw new AuthMessage("رقم الجوال مكتوب غلط. مثال: 05XXXXXXXX");
  const { available } = await publicPost<{ available: boolean }>("/api/phone-check", { phone });
  if (!available) throw new AuthMessage("رقم الجوال هذا مسجّل في حساب ثاني. سجّل دخول بدل ما تسوي حساب جديد");

  const { user } = await createUserWithEmailAndPassword(getAuthOnce(), email.trim(), password);
  try {
    if (name.trim()) await updateProfile(user, { displayName: name.trim().slice(0, 40) });
    // نجدد التوكن عشان الاسم يوصل للسيرفر
    await user.getIdToken(true);
    await authedPost("/api/phone-register", { phone });
  } catch (e) {
    // لو الرقم ما انربط (انحجز بنفس اللحظة مثلاً) نحذف الحساب عشان ما يبقى حساب بدون رقم
    await user.delete().catch(() => fbSignOut(getAuthOnce()));
    throw e instanceof Error && !("code" in e) ? new AuthMessage(e.message) : e;
  }
  current = getAuthOnce().currentUser;
  listeners.forEach((l) => l());
  // الرمز يوصل على الإيميل. لو الإرسال ما زبط، صفحة التفعيل فيها زر يرسله مرة ثانية
  await authedPost("/api/verify-send", {}).catch(() => {});
  await loadStatus(true);
}

/** حالة الحساب من السيرفر: متفعّل؟ ومن الإدارة؟ undefined = نتحقق */
export type AccountStatus = { uid: string; verified: boolean; admin: boolean };
let status: AccountStatus | undefined;
let statusFor: string | null = null;

function setStatus(s: AccountStatus | undefined) {
  status = s;
  listeners.forEach((l) => l());
}

/** يجيب حالة الحساب من السيرفر (مرة لكل حساب، إلا لو طلبنا تحديث) */
export async function loadStatus(force = false) {
  const u = firebaseReady ? getAuthOnce().currentUser : null;
  if (!u) return setStatus(undefined);
  if (!force && statusFor === u.uid) return;
  statusFor = u.uid;
  try {
    const r = await authedPost<{ verified: boolean; admin: boolean }>("/api/hello", { touch: false });
    if (getAuthOnce().currentUser?.uid === u.uid) setStatus({ uid: u.uid, verified: Boolean(r.verified), admin: Boolean(r.admin) });
  } catch {
    // السيرفر ما رد: نعتمد على Firebase (قوقل متفعّل دايم)
    if (getAuthOnce().currentUser?.uid === u.uid) setStatus({ uid: u.uid, verified: u.emailVerified, admin: false });
  }
}

export function useAccountStatus(): AccountStatus | undefined {
  const s = useSyncExternalStore(
    subscribe,
    () => status,
    () => undefined,
  );
  return s && s.uid === current?.uid ? s : undefined;
}

/** يرسل رمز التفعيل على الإيميل */
export async function sendVerifyCode(): Promise<{ verified?: boolean }> {
  const r = await authedPost<{ verified?: boolean }>("/api/verify-send", {});
  if (r.verified) await loadStatus(true);
  return r;
}

/** يتأكد من الرمز، ولو صح يفتح الحساب */
export async function checkVerifyCode(code: string) {
  await authedPost("/api/verify-check", { code });
  await loadStatus(true);
}

export async function resetPassword(email: string) {
  await sendPasswordResetEmail(getAuthOnce(), email.trim());
}

/** رسائل أخطاء Firebase بالعربي */
export function authError(e: unknown): string {
  if (e instanceof AuthMessage) return e.message;
  const code = (e as { code?: string }).code ?? "";
  // أخطاء سيرفرنا ترجع برسالة عربية جاهزة
  if (!code && e instanceof Error && /[\u0600-\u06FF]/.test(e.message)) return e.message;
  const map: Record<string, string> = {
    "auth/invalid-email": "الإيميل مكتوب غلط",
    "auth/missing-password": "اكتب كلمة المرور",
    "auth/weak-password": "كلمة المرور لازم ٦ حروف أو أكثر",
    "auth/email-already-in-use": "فيه حساب بهالإيميل. سجّل دخول بدل ما تسوي حساب جديد",
    "auth/invalid-credential": "الإيميل أو كلمة المرور غلط",
    "auth/wrong-password": "الإيميل أو كلمة المرور غلط",
    "auth/user-not-found": "ما فيه حساب بهالإيميل",
    "auth/missing-email": "اكتب الإيميل",
    "auth/user-disabled": "هالحساب موقوف",
    "auth/too-many-requests": "محاولات كثيرة. استنى شوي وجرّب مرة ثانية",
    "auth/network-request-failed": "النت فيه شي، تأكد واتصل مرة ثانية",
    "auth/operation-not-allowed": "هالطريقة للدخول مو مفعّلة",
    "auth/account-exists-with-different-credential": "هالإيميل مسجّل بطريقة ثانية (قوقل أو كلمة مرور)",
  };
  return map[code] ?? "ما زبط، جرّب مرة ثانية";
}

export async function signOut() {
  if (firebaseReady) await fbSignOut(getAuthOnce());
}

/** طلب للسيرفر ومعه هوية المستخدم */
export async function authedPost<T = unknown>(url: string, body: unknown): Promise<T> {
  const token = firebaseReady ? await getAuthOnce().currentUser?.getIdToken() : null;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error((data as { error?: string }).error || `HTTP ${res.status}`);
  return data as T;
}

/** طلب للسيرفر بدون تسجيل دخول */
async function publicPost<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new AuthMessage((data as { error?: string }).error || "ما زبط، جرّب مرة ثانية");
  return data as T;
}
