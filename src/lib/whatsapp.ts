/**
 * Messages WhatsApp : numéros, destinataires et textes (utilisé par la gestion et par le serveur).
 */
import type { Centre, Departement, Membre, Ouvrier, Pasteur } from "./types";

export interface Destinataire { nom: string; tel: string; source: string }

/** Premier numéro d'un champ (« 679 62 07 83 · 699 45 84 01 ») au format international sans « + » (237…). */
export function waNumber(raw?: string | number | null): string | null {
  const first = String(raw ?? "").split(/[·,;/]| ou |\n/)[0];
  let d = first.replace(/\D/g, "");
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 9 && /^[26]/.test(d)) d = `237${d}`;
  if (d.length === 8 && /^[2-9]/.test(d)) return null; // ancien format, à corriger
  return /^\d{11,15}$/.test(d) ? d : null;
}

/** Affichage lisible : +237 6xx xx xx xx */
export const waPretty = (n: string) => (n.startsWith("237") && n.length === 12 ? `+237 ${n.slice(3, 6)} ${n.slice(6, 8)} ${n.slice(8, 10)} ${n.slice(10)}` : `+${n}`);

/** Lien « cliquer pour discuter » : ouvre WhatsApp avec le message prêt. */
export const waLink = (n: string, text?: string) => `https://wa.me/${n}${text ? `?text=${encodeURIComponent(text)}` : ""}`;

export const CIBLES: { v: string; l: string }[] = [
  { v: "pasteurs", l: "Pasteurs et responsables" },
  { v: "centres", l: "Responsables des centres" },
  { v: "departements", l: "Responsables des départements" },
  { v: "membres", l: "Membres actifs" },
  { v: "ouvriers:Candidat missionnaire", l: "Candidats missionnaires" },
  { v: "ouvriers:Chef d'équipe d'évangélisation", l: "Chefs d'équipe d'évangélisation" },
  { v: "ouvriers:Intercesseur", l: "Intercesseurs" },
  { v: "ouvriers:*", l: "Tous les ouvriers" },
  { v: "anniversaires", l: "Membres dont c'est l'anniversaire" },
  { v: "numeros", l: "Numéros précis" },
];
export const cibleLabel = (v?: string) => CIBLES.find((c) => c.v === v)?.l || v || "—";

export interface Donnees {
  pasteurs: Pasteur[]; centres: Centre[]; departements: Departement[]; membres: Membre[]; ouvriers: Ouvrier[];
}

/** Aujourd'hui à Ngaoundéré (UTC+1), au format AAAA-MM-JJ. */
export const todayDouala = () => new Date(Date.now() + 3600_000).toISOString().slice(0, 10);

/** « Nom : 6xx… » par ligne, ou numéros seuls séparés par des virgules. */
export function parseNumeros(txt?: string): Destinataire[] {
  return String(txt || "").split(/\n|,/).map((l) => l.trim()).filter(Boolean).map((l) => {
    const m = l.match(/^(.*?)[\s:–-]*([+\d][\d\s.]{7,})$/);
    const tel = waNumber(m ? m[2] : l);
    return tel ? { nom: (m?.[1] || "").trim(), tel, source: "Numéros saisis" } : null;
  }).filter((x): x is Destinataire => !!x);
}

/** Destinataires d'une cible. `invalides` liste les personnes sans numéro utilisable. */
export function resoudre(cible: string, d: Donnees, opts: { centre?: string; numeros?: string } = {}) {
  const out: Destinataire[] = []; const invalides: string[] = [];
  const push = (nom: string, tel: unknown, source: string) => {
    const n = waNumber(tel as string);
    if (n) out.push({ nom, tel: n, source }); else invalides.push(nom);
  };
  const [type, groupe] = cible.split(":");
  const actifs = d.membres.filter((m) => (m.actif || "Actif") === "Actif");
  if (type === "pasteurs") d.pasteurs.forEach((p) => push(p.nom, p.tel, "Pasteurs"));
  if (type === "centres") d.centres.forEach((c) => push(c.responsable || `Centre ${c.nom}`, c.tel, `Centre ${c.nom}`));
  if (type === "departements") d.departements.forEach((x) => push(x.responsable || x.nom, x.contact, x.nom));
  if (type === "membres") actifs.filter((m) => !opts.centre || m.centre === opts.centre).forEach((m) => push(m.nom, m.tel, opts.centre ? `Membres · ${opts.centre}` : "Membres"));
  if (type === "ouvriers") d.ouvriers.filter((o) => groupe === "*" || o.groupes?.includes(groupe)).forEach((o) => push(o.nom, o.tel || o.tel2, groupe === "*" ? "Ouvriers" : groupe));
  if (type === "anniversaires") { const md = todayDouala().slice(5); actifs.filter((m) => (m.naissance || "").slice(5) === md).forEach((m) => push(m.nom, m.tel, "Anniversaire")); }
  if (type === "numeros") out.push(...parseNumeros(opts.numeros));
  return { liste: dedoublonner(out), invalides };
}

export function dedoublonner(l: Destinataire[]) {
  const seen = new Set<string>();
  return l.filter((x) => (seen.has(x.tel) ? false : (seen.add(x.tel), true)));
}

/** Remplace {nom}, {prenom}, {date} et les champs fournis ({programme}, {demandes}…). */
export function remplir(text: string, nom: string, extra: Record<string, string> = {}) {
  const civ = nom.replace(/^(Pasteur|Pst\.?|Frère|Sœur|Soeur|Fr\.|Sr\.)\s+/i, "").trim();
  const prenom = civ.split(/\s+/).slice(-1)[0] || civ;
  const date = new Date(Date.now() + 3600_000).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", timeZone: "UTC" });
  return text.replace(/\{(\w+)\}/g, (m, k: string) => k === "nom" ? civ || "frère / sœur" : k === "prenom" ? prenom : k === "date" ? date : extra[k] ?? m);
}

export const MODELES_AUTO = [
  { nom: "Programme de la semaine aux pasteurs", cible: "pasteurs", frequence: "hebdo", jour: "Lundi",
    message: "Bonjour {nom}, voici le programme de la semaine à l'Église à Ngaoundéré : {programme}. Que le Seigneur vous fortifie. — Bureau du leader" },
  { nom: "Anniversaires du jour", cible: "anniversaires", frequence: "quotidien", jour: "",
    message: "Joyeux anniversaire {nom} ! Toute l'Église à Ngaoundéré se réjouit avec vous et prie pour que le Seigneur vous comble de sa grâce cette nouvelle année. — Pasteur Samuel Yadiaya" },
  { nom: "Demandes en attente au bureau du leader", cible: "numeros", frequence: "quotidien", jour: "", numeros: "Joseph Nana Gado : 693 28 96 97",
    message: "Bonjour {nom}, il y a {demandes} demande(s) en attente sur le site de l'église (rendez-vous, inscriptions, livres). Gestion : cmcingaoundere.ibtech.click/admin/demandes" },
  { nom: "Rappel de la nuit de prière aux intercesseurs", cible: "ouvriers:Intercesseur", frequence: "hebdo", jour: "Vendredi",
    message: "Bonjour {nom}, rappel : nuit de prière ce soir de 19 h à 5 h dans les pôles de l'église (Baladji, Haut-Plateau, Béka, Gada-Mabanga). Soyons fidèles dans la prière." },
];
