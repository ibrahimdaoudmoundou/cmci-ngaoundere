/**
 * Relais WhatsApp de la CMCI Ngaoundéré.
 *
 * Le téléphone de l'église scanne un QR code (comme WhatsApp Web) ; le relais envoie ensuite
 * les annonces et les messages programmés préparés dans la gestion du site.
 *
 * Précautions pour ne pas être pris pour un robot d'envoi en masse :
 *  - un seul message à la fois, avec une pause aléatoire entre deux messages (20 à 45 s) ;
 *  - une longue pause (4 à 8 min) toutes les 15 personnes ;
 *  - un plafond par jour (150 par défaut) et par heure (40) ; la suite part le lendemain ;
 *  - envoi seulement entre 7 h et 21 h (heure de Ngaoundéré) ;
 *  - l'indicateur « en train d'écrire… » avant chaque message, durée selon la longueur ;
 *  - chaque message est personnalisé (nom de la personne) ;
 *  - on vérifie d'abord que le numéro a WhatsApp ; on n'écrit jamais aux autres ;
 *  - arrêt automatique après 5 échecs de suite (le lot passe « suspendu »).
 *
 * Variables d'environnement :
 *  RELAIS_SECRET             secret partagé avec le site (variable du même nom sur Vercel)
 *  FIREBASE_SERVICE_ACCOUNT  clé du compte de service Firebase (session et file d'envoi dans Firestore)
 *  QUOTA_JOUR, QUOTA_HEURE, DELAI_MIN, DELAI_MAX, LOT  réglages facultatifs
 *  PORT                      fourni par l'hébergeur
 */
import http from "node:http";
import makeWASocket, { Browsers, BufferJSON, DisconnectReason, fetchLatestBaileysVersion, initAuthCreds, proto, useMultiFileAuthState } from "@whiskeysockets/baileys";
import { importPKCS8, SignJWT } from "jose";
import pino from "pino";
import QRCode from "qrcode";

const SECRET = process.env.RELAIS_SECRET || "";
const QUOTA_JOUR = Number(process.env.QUOTA_JOUR) || 150;
const QUOTA_HEURE = Number(process.env.QUOTA_HEURE) || 40;
const DELAI_MIN = (Number(process.env.DELAI_MIN) || 20) * 1000;
const DELAI_MAX = (Number(process.env.DELAI_MAX) || 45) * 1000;
const LOT = Number(process.env.LOT) || 15;
const log = pino({ level: process.env.LOG_LEVEL || "info" });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
const rand = (a, b) => a + Math.random() * (b - a);
const douala = () => new Date(Date.now() + 3600_000); // UTC+1
const jour = () => douala().toISOString().slice(0, 10);

/* ------------------------------------------------------------------ Firestore (REST, compte de service) */

let sa = null, cle = null, jeton = null;
const PROJET = () => sa?.project_id || "cmci-ngaoundere";
async function initFirestore() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT || "").trim();
  if (!raw) return false;
  sa = JSON.parse(raw.startsWith("{") ? raw : Buffer.from(raw, "base64").toString("utf8"));
  cle = await importPKCS8(sa.private_key.replace(/\\n/g, "\n"), "RS256");
  return true;
}
async function token() {
  if (jeton && jeton.exp > Date.now()) return jeton.v;
  const now = Math.floor(Date.now() / 1000);
  const assertion = await new SignJWT({ scope: "https://www.googleapis.com/auth/datastore" }).setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuer(sa.client_email).setAudience("https://oauth2.googleapis.com/token").setIssuedAt(now).setExpirationTime(now + 3600).sign(cle);
  const r = await fetch("https://oauth2.googleapis.com/token", { method: "POST", headers: { "content-type": "application/x-www-form-urlencoded" }, body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion }) });
  if (!r.ok) throw new Error(`Jeton Google refusé (${r.status})`);
  jeton = { v: (await r.json()).access_token, exp: Date.now() + 50 * 60_000 };
  return jeton.v;
}
const BASE = () => `https://firestore.googleapis.com/v1/projects/${PROJET()}/databases/(default)/documents`;
const dec = (v) => "stringValue" in v ? v.stringValue : "integerValue" in v ? Number(v.integerValue) : "doubleValue" in v ? v.doubleValue : "booleanValue" in v ? v.booleanValue
  : "arrayValue" in v ? (v.arrayValue.values || []).map(dec) : "mapValue" in v ? decF(v.mapValue.fields || {}) : null;
const decF = (f) => Object.fromEntries(Object.entries(f).map(([k, v]) => [k, dec(v)]));
const enc = (v) => v === null || v === undefined ? { nullValue: null } : typeof v === "boolean" ? { booleanValue: v } : typeof v === "number" ? (Number.isInteger(v) ? { integerValue: String(v) } : { doubleValue: v })
  : Array.isArray(v) ? { arrayValue: { values: v.map(enc) } } : typeof v === "object" ? { mapValue: { fields: Object.fromEntries(Object.entries(v).map(([k, x]) => [k, enc(x)])) } } : { stringValue: String(v) };
async function fs(method, path, body) {
  const r = await fetch(`${BASE()}/${path}`, { method, headers: { authorization: `Bearer ${await token()}`, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`Firestore ${method} ${path} : ${r.status}`);
  return r.json();
}
const fsGet = async (p) => { const d = await fs("GET", p); return d ? decF(d.fields || {}) : null; };
const fsSet = (p, data, mask) => fs("PATCH", `${p}${mask ? "?" + Object.keys(data).map((k) => `updateMask.fieldPaths=${encodeURIComponent(k)}`).join("&") : ""}`, { fields: Object.fromEntries(Object.entries(data).map(([k, v]) => [k, enc(v)])) });
const fsDel = (p) => fs("DELETE", p);
async function fsList(col) {
  const out = []; let page = "";
  do {
    const j = await fs("GET", `${col}?pageSize=300${page ? `&pageToken=${page}` : ""}`);
    for (const d of j?.documents || []) out.push({ ...decF(d.fields || {}), id: d.name.split("/").pop() });
    page = j?.nextPageToken || "";
  } while (page);
  return out;
}

/* ------------------------------------------------------------------ session WhatsApp (Firestore ou disque) */

const sid = (k) => encodeURIComponent(k).replace(/\./g, "%2E");
async function authFirestore() {
  const read = async (k) => { const d = await fsGet(`wa_session/${sid(k)}`); return d?.v ? JSON.parse(d.v, BufferJSON.reviver) : null; };
  const write = (k, v) => fsSet(`wa_session/${sid(k)}`, { v: JSON.stringify(v, BufferJSON.replacer) });
  const creds = (await read("creds")) || initAuthCreds();
  return {
    state: {
      creds,
      keys: {
        get: async (type, ids) => {
          const out = {};
          await Promise.all(ids.map(async (id) => {
            let v = await read(`${type}-${id}`);
            if (type === "app-state-sync-key" && v) v = proto.Message.AppStateSyncKeyData.fromObject(v);
            out[id] = v;
          }));
          return out;
        },
        set: async (data) => {
          const t = [];
          for (const c in data) for (const id in data[c]) { const v = data[c][id]; t.push(v ? write(`${c}-${id}`, v) : fsDel(`wa_session/${sid(`${c}-${id}`)}`)); }
          await Promise.all(t);
        },
      },
    },
    saveCreds: () => write("creds", creds),
  };
}
async function effacerSession() {
  if (!sa) return;
  for (const d of await fsList("wa_session")) await fsDel(`wa_session/${d.id}`).catch(() => {});
}

/* ------------------------------------------------------------------ connexion */

let sock = null, qr = null, etat = "deconnecte", numero = null, demarrage = false, erreur = "";
async function demarrer() {
  if (sock || demarrage) return;
  demarrage = true; erreur = "";
  try {
    const { state, saveCreds } = sa ? await authFirestore() : await useMultiFileAuthState("./session");
    const { version } = await fetchLatestBaileysVersion().catch(() => ({ version: undefined }));
    const s = makeWASocket({ version, auth: state, logger: log.child({ module: "wa" }, { level: "warn" }), browser: Browsers.ubuntu("CMCI Ngaoundéré"), markOnlineOnConnect: false, syncFullHistory: false, printQRInTerminal: false });
    sock = s;
    etat = state.creds.registered ? "reconnexion" : "qr";
    s.ev.on("creds.update", saveCreds);
    s.ev.on("connection.update", async (u) => {
      if (u.qr) { qr = await QRCode.toDataURL(u.qr, { margin: 1, width: 300 }); etat = "qr"; }
      if (u.connection === "open") { etat = "connecte"; qr = null; numero = (s.user?.id || "").split(":")[0].split("@")[0]; log.info({ numero }, "WhatsApp connecté"); traiterFile(); }
      if (u.connection === "close") {
        const code = u.lastDisconnect?.error?.output?.statusCode;
        sock = null; qr = null;
        if (code === DisconnectReason.loggedOut) { etat = "deconnecte"; numero = null; erreur = "Le téléphone a déconnecté cet appareil."; await effacerSession(); }
        else if (!state.creds.registered) { etat = "deconnecte"; erreur = "QR code expiré : cliquez à nouveau sur « Afficher le QR code »."; }
        else { etat = "reconnexion"; setTimeout(demarrer, 5000); }
      }
    });
  } catch (e) { erreur = e.message; etat = "deconnecte"; sock = null; log.error(e); }
  demarrage = false;
}

/* ------------------------------------------------------------------ file d'envoi prudente */

let actif = null; // { id, index, total }
const compteur = { jour: jour(), n: 0, heure: [] };
async function chargerCompteur() {
  const d = sa ? await fsGet(`wa_quota/${compteur.jour}`).catch(() => null) : null;
  compteur.n = Number(d?.n) || 0;
}
function quotaAtteint() {
  if (compteur.jour !== jour()) { compteur.jour = jour(); compteur.n = 0; }
  compteur.heure = compteur.heure.filter((t) => t > Date.now() - 3600_000);
  if (compteur.n >= QUOTA_JOUR) return "jour";
  if (compteur.heure.length >= QUOTA_HEURE) return "heure";
  return null;
}
/** Attente jusqu'à ce que l'envoi soit permis (plage horaire et plafonds). */
async function attendreFenetre(maj) {
  for (;;) {
    const h = douala().getUTCHours();
    const q = quotaAtteint();
    if (h >= 7 && h < 21 && !q) return;
    const msg = q === "jour" ? `Plafond du jour atteint (${QUOTA_JOUR}) : reprise demain à 7 h` : q === "heure" ? "Pause d'une heure (plafond horaire)" : "Hors de la plage 7 h – 21 h : reprise à 7 h";
    await maj({ pause: msg });
    await wait(10 * 60_000);
  }
}
const jidDe = (tel) => `${String(tel).replace(/\D/g, "")}@s.whatsapp.net`;

async function envoyerUn(tel, texte) {
  const jid = jidDe(tel);
  const [r] = await sock.onWhatsApp(jid);
  if (!r?.exists) return { ok: false, erreur: "Ce numéro n'a pas WhatsApp" };
  await sock.presenceSubscribe(r.jid).catch(() => {});
  await sock.sendPresenceUpdate("composing", r.jid).catch(() => {});
  await wait(Math.min(8000, 1500 + texte.length * 35) * rand(0.8, 1.2));
  await sock.sendPresenceUpdate("paused", r.jid).catch(() => {});
  await sock.sendMessage(r.jid, { text: texte });
  return { ok: true };
}

let enCours = false;
async function traiterFile() {
  if (enCours || etat !== "connecte" || !sa) return;
  enCours = true;
  try {
    for (;;) {
      const lots = (await fsList("envois")).filter((e) => e.mode === "relais" && (e.statut === "en attente" || e.statut === "en cours")).sort((a, b) => String(a.date).localeCompare(String(b.date)));
      const lot = lots[0];
      if (!lot) break;
      await traiterLot(lot);
      if (etat !== "connecte") break;
    }
  } catch (e) { log.error(e, "file d'envoi"); }
  enCours = false; actif = null;
}

async function traiterLot(lot) {
  const file = Array.isArray(lot.file) ? lot.file : [];
  let index = Number(lot.index) || 0, reussis = Number(lot.reussis) || 0, echecsSuite = 0;
  const echecs = Array.isArray(lot.echecs) ? lot.echecs : [];
  actif = { id: lot.id, index, total: file.length, titre: lot.titre };
  const maj = (x = {}) => fsSet(`envois/${lot.id}`, { index, reussis, echecs: echecs.slice(-50), statut: "en cours", pause: "", ...x }, true).catch(() => {});
  await maj();
  while (index < file.length) {
    if (etat !== "connecte") return maj({ pause: "WhatsApp déconnecté : l'envoi reprendra à la reconnexion" });
    await attendreFenetre(maj);
    const d = file[index];
    try {
      const r = await envoyerUn(d.tel, d.texte);
      if (r.ok) { reussis++; echecsSuite = 0; compteur.n++; compteur.heure.push(Date.now()); fsSet(`wa_quota/${compteur.jour}`, { n: compteur.n }).catch(() => {}); }
      else { echecs.push({ nom: d.nom || "", tel: d.tel, erreur: r.erreur }); }
    } catch (e) {
      echecs.push({ nom: d.nom || "", tel: d.tel, erreur: e.message || "Échec d'envoi" }); echecsSuite++;
    }
    index++; actif.index = index;
    await maj();
    if (echecsSuite >= 5) return maj({ statut: "suspendu", pause: "5 échecs de suite : envoi suspendu par précaution. Vérifiez la connexion avant de relancer." });
    if (index < file.length) await wait(index % LOT === 0 ? rand(4, 8) * 60_000 : rand(DELAI_MIN, DELAI_MAX));
  }
  await maj({ statut: "terminé", fin: new Date().toISOString() });
}

/* ------------------------------------------------------------------ maintien en éveil (hébergement gratuit) */

setInterval(() => {
  if ((enCours || etat === "qr") && process.env.RENDER_EXTERNAL_URL) fetch(`${process.env.RENDER_EXTERNAL_URL}/sante`).catch(() => {});
}, 9 * 60_000);
setInterval(() => { if (!enCours) traiterFile(); }, 10 * 60_000);

/* ------------------------------------------------------------------ API */

const json = (res, code, body) => { res.writeHead(code, { "content-type": "application/json; charset=utf-8" }); res.end(JSON.stringify(body)); };
const corps = (req) => new Promise((ok) => { let b = ""; req.on("data", (c) => { b += c; if (b.length > 1e6) req.destroy(); }); req.on("end", () => { try { ok(JSON.parse(b || "{}")); } catch { ok({}); } }); });

http.createServer(async (req, res) => {
  const url = new URL(req.url, "http://x");
  if (url.pathname === "/sante") return json(res, 200, { ok: true });
  if (!SECRET || req.headers.authorization !== `Bearer ${SECRET}`) return json(res, 403, { error: "forbidden" });
  try {
    if (req.method === "GET" && url.pathname === "/etat") {
      if (!sock && etat !== "qr" && sa) demarrer(); // réveil : reconnecte si une session existe
      return json(res, 200, { etat, numero, qr, erreur, actif, envoyesAujourdhui: compteur.n, quotaJour: QUOTA_JOUR, firestore: Boolean(sa) });
    }
    if (req.method === "POST" && url.pathname === "/connexion") { await demarrer(); await wait(2500); return json(res, 200, { etat, qr, numero }); }
    if (req.method === "POST" && url.pathname === "/deconnexion") {
      if (sock) await sock.logout().catch(() => {});
      sock = null; etat = "deconnecte"; numero = null; qr = null; await effacerSession();
      return json(res, 200, { etat });
    }
    if (req.method === "POST" && url.pathname === "/envoyer") { await corps(req); traiterFile(); return json(res, 202, { ok: true, etat }); }
    return json(res, 404, { error: "not_found" });
  } catch (e) { log.error(e); return json(res, 500, { error: "server", message: e.message }); }
}).listen(Number(process.env.PORT) || 8080, async () => {
  log.info("Relais WhatsApp CMCI démarré");
  try {
    if (await initFirestore()) { await chargerCompteur(); const c = await fsGet("wa_session/creds"); if (c) demarrer(); }
    else { log.warn("FIREBASE_SERVICE_ACCOUNT absent : session sur disque (./session), pas de file d'envoi"); demarrer(); }
  } catch (e) { erreur = e.message; log.error(e); }
});
