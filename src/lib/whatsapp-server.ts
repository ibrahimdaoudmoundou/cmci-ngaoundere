import "server-only";
import { adminConfigured, fsList, fsWrite } from "./firebase-admin";
import { sortProgramme } from "./sort";
import type { Activite, Centre, Demande, Departement, Membre, Ouvrier, Pasteur, WithId } from "./types";
import { remplir, resoudre, todayDouala, type Destinataire } from "./whatsapp";

/**
 * Envoi par l'API WhatsApp Cloud (Meta). Variables Vercel :
 *  WHATSAPP_TOKEN            jeton d'accès permanent (utilisateur système Meta Business)
 *  WHATSAPP_PHONE_NUMBER_ID  identifiant du numéro d'envoi (WhatsApp Manager › Numéros)
 *  WHATSAPP_TEMPLATE         modèle approuvé, ex. « annonce_cmci » : « Bonjour {{1}}, {{2}} »
 *                            (laisser vide pour envoyer du texte libre : seulement aux personnes
 *                            qui ont écrit à l'église dans les dernières 24 h, ou en test)
 *  WHATSAPP_TEMPLATE_LANG    langue du modèle (fr par défaut)
 *  CRON_SECRET               secret des messages automatiques (Vercel l'envoie au cron)
 *
 * Ou bien, sans Meta : le relais WhatsApp (dossier whatsapp-relais, connexion par QR code)
 *  RELAIS_URL                adresse du relais, ex. https://cmci-whatsapp.onrender.com
 *  RELAIS_SECRET             secret partagé avec le relais
 * Quand le relais est configuré, il est utilisé en priorité : les messages partent
 * progressivement (pauses, plafonds, plage 7 h – 21 h) et l'historique suit l'avancement.
 */
const VERSION = process.env.WHATSAPP_API_VERSION || "v23.0";

export function statut() {
  return {
    cle: adminConfigured(),
    token: Boolean(process.env.WHATSAPP_TOKEN),
    numero: Boolean(process.env.WHATSAPP_PHONE_NUMBER_ID),
    modele: process.env.WHATSAPP_TEMPLATE || "",
    langue: process.env.WHATSAPP_TEMPLATE_LANG || "fr",
    cron: Boolean(process.env.CRON_SECRET),
    relais: Boolean(process.env.RELAIS_URL && process.env.RELAIS_SECRET),
  };
}
export const pret = () => { const s = statut(); return s.cle && (s.relais || (s.token && s.numero)); };

/** Appel du relais WhatsApp (connexion par QR code). */
export async function relais<T = Record<string, unknown>>(path: string, method: "GET" | "POST" = "GET", body?: unknown): Promise<T> {
  const r = await fetch(`${String(process.env.RELAIS_URL).replace(/\/$/, "")}${path}`, {
    method, headers: { authorization: `Bearer ${process.env.RELAIS_SECRET}`, "content-type": "application/json" },
    body: body ? JSON.stringify(body) : undefined, cache: "no-store", signal: AbortSignal.timeout(60_000),
  });
  if (!r.ok) throw new Error(`Relais : erreur ${r.status}`);
  return r.json() as Promise<T>;
}

/** Les paramètres d'un modèle ne peuvent pas contenir de retours à la ligne. */
const param = (s: string) => s.replace(/\s*\n+\s*/g, " · ").replace(/\s{4,}/g, "   ").slice(0, 1000);

export async function envoyerUn(d: Destinataire, texte: string): Promise<{ ok: boolean; erreur?: string }> {
  const s = statut();
  const corps = s.modele
    ? { messaging_product: "whatsapp", to: d.tel, type: "template", template: { name: s.modele, language: { code: s.langue },
        components: [{ type: "body", parameters: [{ type: "text", text: param(d.nom || "frère / sœur") }, { type: "text", text: param(texte) }] }] } }
    : { messaging_product: "whatsapp", to: d.tel, type: "text", text: { body: texte, preview_url: true } };
  try {
    const r = await fetch(`https://graph.facebook.com/${VERSION}/${process.env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
      method: "POST", headers: { authorization: `Bearer ${process.env.WHATSAPP_TOKEN}`, "content-type": "application/json" }, body: JSON.stringify(corps),
    });
    if (r.ok) return { ok: true };
    const j = (await r.json().catch(() => ({}))) as { error?: { message?: string; error_data?: { details?: string } } };
    return { ok: false, erreur: j.error?.error_data?.details || j.error?.message || `Erreur ${r.status}` };
  } catch (e) { return { ok: false, erreur: (e as Error).message }; }
}

/** Envoie à une liste (5 à la fois) et enregistre l'envoi dans l'historique. */
export async function envoyerListe(liste: Destinataire[], message: string, meta: { titre: string; par: string; source: string }, extra: Record<string, string> = {}) {
  if (statut().relais) {
    // Relais : le lot est mis en file dans Firestore, le relais l'envoie avec ses précautions.
    const id = `wa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
    await fsWrite("envois", {
      date: new Date().toISOString(), titre: meta.titre, message, par: meta.par, source: meta.source, mode: "relais",
      statut: "en attente", total: liste.length, reussis: 0, index: 0, echecs: [],
      file: liste.map((d) => ({ nom: d.nom, tel: d.tel, texte: remplir(message, d.nom, extra) })),
    }, id);
    await relais("/envoyer", "POST", { id }).catch(() => {}); // si le relais dort, il reprendra la file au réveil
    return { total: liste.length, reussis: 0, echecs: [] as { nom: string; tel: string; ok: boolean; erreur?: string }[], file: true, id };
  }
  const res: { nom: string; tel: string; ok: boolean; erreur?: string }[] = [];
  for (let i = 0; i < liste.length; i += 5) {
    const lot = liste.slice(i, i + 5);
    const r = await Promise.all(lot.map((d) => envoyerUn(d, remplir(message, d.nom, extra)).then((x) => ({ nom: d.nom, tel: d.tel, ...x }))));
    res.push(...r);
  }
  const echecs = res.filter((r) => !r.ok);
  await fsWrite("envois", {
    date: new Date().toISOString(), titre: meta.titre, message, par: meta.par, source: meta.source, mode: "auto",
    total: res.length, reussis: res.length - echecs.length,
    echecs: echecs.slice(0, 50).map((e) => ({ nom: e.nom, tel: e.tel, erreur: e.erreur || "" })),
  }).catch(() => {});
  return { total: res.length, reussis: res.length - echecs.length, echecs };
}

/* ------------------------------------------------------------------ messages automatiques */

export interface Automatisme {
  nom: string; actif?: boolean; cible: string; centre?: string; numeros?: string;
  frequence: "quotidien" | "hebdo" | "mensuel" | "date"; jour?: string; jourMois?: number | ""; date?: string;
  message: string; dernierEnvoi?: string;
}
const JOURS = ["Dimanche", "Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi"];

export function estDu(a: Automatisme, jour = todayDouala()) {
  if (!a.actif || a.dernierEnvoi === jour) return false;
  const d = new Date(`${jour}T12:00:00Z`);
  if (a.cible === "anniversaires" || a.frequence === "quotidien") return true;
  if (a.frequence === "hebdo") return JOURS[d.getUTCDay()] === a.jour;
  if (a.frequence === "mensuel") return Number(a.jourMois) === d.getUTCDate();
  if (a.frequence === "date") return a.date === jour;
  return false;
}

export async function donnees() {
  const [pasteurs, centres, departements, membres, ouvriers] = await Promise.all([
    fsList<Pasteur>("pasteurs"), fsList<Centre>("centres"), fsList<Departement>("departements"), fsList<Membre>("membres"), fsList<Ouvrier>("ouvriers"),
  ]);
  return { pasteurs, centres, departements, membres, ouvriers };
}

/** Textes calculés : {programme} (semaine en cours) et {demandes} (en attente). */
export async function champs() {
  const [prog, dem] = await Promise.all([fsList<Activite>("programme"), fsList<Demande>("demandes")]);
  const semaine = sortProgramme(prog as WithId<Activite>[]).filter((p) => !p.date || p.date <= new Date(Date.now() + 8 * 86400_000).toISOString().slice(0, 10));
  return {
    programme: semaine.map((p) => `${p.date ? p.date.slice(8, 10) + "/" + p.date.slice(5, 7) : p.jour} ${p.heure || ""} ${p.titre}`.replace(/\s+/g, " ").trim()).join(" ; ") || "à venir",
    demandes: String(dem.filter((x) => x.statut === "en_attente").length),
  };
}

export async function executer(id: string, a: Automatisme, par: string, jour = todayDouala()) {
  const d = await donnees();
  const { liste, invalides } = resoudre(a.cible, d, { centre: a.centre, numeros: a.numeros });
  const extra = await champs();
  if (a.message.includes("{demandes}") && extra.demandes === "0") {
    await fsWrite("automatismes", { dernierEnvoi: jour, dernierResultat: "Aucune demande en attente : rien envoyé" }, id);
    return { total: 0, reussis: 0, echecs: [], invalides };
  }
  const r = liste.length ? await envoyerListe(liste, a.message, { titre: a.nom, par, source: "automatique" }, extra) : { total: 0, reussis: 0, echecs: [] };
  await fsWrite("automatismes", { dernierEnvoi: jour, dernierResultat: `${r.reussis}/${r.total} envoyé(s)${invalides.length ? `, ${invalides.length} sans numéro` : ""}` }, id);
  return { ...r, invalides };
}
