import "server-only";
import { createRemoteJWKSet, importPKCS8, jwtVerify, SignJWT } from "jose";

/**
 * Émission de jetons personnalisés Firebase côté serveur, sans firebase-admin :
 * jeton JWT RS256 signé avec la clé du compte de service (méthode « bibliothèque JWT tierce »
 * décrite dans la documentation Firebase).
 * Variable d'environnement Vercel : FIREBASE_SERVICE_ACCOUNT = contenu JSON de la clé
 * du compte de service (ou ce même contenu encodé en base64).
 */
const AUD = "https://identitytoolkit.googleapis.com/google.identity.identitytoolkit.v1.IdentityToolkit";

interface ServiceAccount { client_email: string; private_key: string }
let cached: { email: string; key: CryptoKey } | null = null;

export function adminConfigured() {
  return Boolean(process.env.FIREBASE_SERVICE_ACCOUNT);
}

async function signer() {
  if (cached) return cached;
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  const sa = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8")) as ServiceAccount;
  if (!sa.client_email || !sa.private_key) throw new Error("FIREBASE_SERVICE_ACCOUNT incomplet (client_email / private_key).");
  const key = await importPKCS8(sa.private_key.replace(/\\n/g, "\n"), "RS256");
  cached = { email: sa.client_email, key };
  return cached;
}

/** Jeton personnalisé valable 1 heure, à échanger côté client avec signInWithCustomToken. */
export async function createCustomToken(uid: string, claims: Record<string, unknown>) {
  if (uid.length > 128) throw new Error("uid trop long");
  const { email, key } = await signer();
  const now = Math.floor(Date.now() / 1000);
  return new SignJWT({ uid, claims })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(email).setSubject(email).setAudience(AUD)
    .setIssuedAt(now).setExpirationTime(now + 3600)
    .sign(key);
}

/* ------------------------------------------------------------------ accès serveur à Firestore */

const PROJECT = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID || "cmci-ngaoundere";
let token: { v: string; exp: number } | null = null;

/** Jeton d'accès OAuth du compte de service (portée Firestore), mis en cache 50 minutes. */
async function accessToken() {
  if (token && token.exp > Date.now()) return token.v;
  const { email, key } = await signer();
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(email).setAudience("https://oauth2.googleapis.com/token")
    .setIssuedAt(now).setExpirationTime(now + 3600).sign(key);
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }),
  });
  if (!r.ok) throw new Error(`Jeton Google refusé (${r.status})`);
  const j = (await r.json()) as { access_token: string };
  token = { v: j.access_token, exp: Date.now() + 50 * 60 * 1000 };
  return token.v;
}

type FsValue = Record<string, unknown>;
function decode(v: FsValue): unknown {
  if ("stringValue" in v) return v.stringValue;
  if ("integerValue" in v) return Number(v.integerValue);
  if ("doubleValue" in v) return Number(v.doubleValue);
  if ("booleanValue" in v) return v.booleanValue;
  if ("nullValue" in v) return null;
  if ("timestampValue" in v) return v.timestampValue;
  if ("arrayValue" in v) return (((v.arrayValue as { values?: FsValue[] }).values) || []).map(decode);
  if ("mapValue" in v) return decodeFields(((v.mapValue as { fields?: Record<string, FsValue> }).fields) || {});
  return null;
}
const decodeFields = (f: Record<string, FsValue>) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, decode(v)]));
function encode(v: unknown): FsValue {
  if (v === null || v === undefined) return { nullValue: null };
  if (typeof v === "boolean") return { booleanValue: v };
  if (typeof v === "number") return Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v };
  if (Array.isArray(v)) return { arrayValue: { values: v.map(encode) } };
  if (typeof v === "object") return { mapValue: { fields: Object.fromEntries(Object.entries(v as object).map(([k, x]) => [k, encode(x)])) } };
  return { stringValue: String(v) };
}
const BASE = () => `https://firestore.googleapis.com/v1/projects/${PROJECT}/databases/(default)/documents`;

/** Tous les documents d'une collection (pagination incluse). */
export async function fsList<T = Record<string, unknown>>(col: string): Promise<(T & { id: string })[]> {
  const out: (T & { id: string })[] = [];
  let page = "";
  do {
    const r = await fetch(`${BASE()}/${col}?pageSize=300${page ? `&pageToken=${page}` : ""}`, { headers: { authorization: `Bearer ${await accessToken()}` }, cache: "no-store" });
    if (!r.ok) throw new Error(`Lecture ${col} impossible (${r.status})`);
    const j = (await r.json()) as { documents?: { name: string; fields?: Record<string, FsValue> }[]; nextPageToken?: string };
    for (const d of j.documents || []) out.push({ ...(decodeFields(d.fields || {}) as T), id: d.name.split("/").pop()! });
    page = j.nextPageToken || "";
  } while (page);
  return out;
}

export async function fsGet<T = Record<string, unknown>>(path: string): Promise<T | null> {
  const r = await fetch(`${BASE()}/${path}`, { headers: { authorization: `Bearer ${await accessToken()}` }, cache: "no-store" });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Lecture ${path} impossible (${r.status})`);
  const j = (await r.json()) as { fields?: Record<string, FsValue> };
  return decodeFields(j.fields || {}) as T;
}

/** Crée un document (id automatique) ou met à jour les champs donnés d'un document existant. */
export async function fsWrite(col: string, data: Record<string, unknown>, id?: string) {
  const fields = Object.fromEntries(Object.entries(data).map(([k, v]) => [k, encode(v)]));
  const url = id ? `${BASE()}/${col}/${id}?${Object.keys(data).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&")}` : `${BASE()}/${col}`;
  const r = await fetch(url, { method: id ? "PATCH" : "POST", headers: { authorization: `Bearer ${await accessToken()}`, "content-type": "application/json" }, body: JSON.stringify({ fields }) });
  if (!r.ok) throw new Error(`Écriture ${col} impossible (${r.status})`);
}

/* ------------------------------------------------------------------ vérification de l'appelant */

const FB_JWKS = createRemoteJWKSet(new URL("https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com"));

/** Vérifie le jeton Firebase de l'appelant et renvoie ses droits de gestion. */
export async function caller(req: Request) {
  const h = req.headers.get("authorization") || "";
  if (!h.startsWith("Bearer ")) return null;
  try {
    const { payload } = await jwtVerify(h.slice(7), FB_JWKS, { issuer: `https://securetoken.google.com/${PROJECT}`, audience: PROJECT });
    const uid = String(payload.sub || "");
    const roles = Array.isArray(payload.roles) ? (payload.roles as string[]) : [];
    let admin = roles.includes("ADMIN");
    if (!admin) { const r = await fsGet<{ role?: string }>(`roles/${uid}`); admin = r?.role === "admin"; }
    return { uid, nom: String(payload.name || payload.email || ""), admin, secretariat: admin || roles.includes("SECRETARIAT") };
  } catch { return null; }
}
