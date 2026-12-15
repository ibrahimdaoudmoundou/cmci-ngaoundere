"use client";
import { addDoc, collection } from "firebase/firestore";
import { useEffect, useMemo, useState } from "react";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { AdminTable } from "@/components/AdminTable";
import { useToast } from "@/components/Providers";
import { Empty } from "@/components/ui";
import { api } from "@/lib/api";
import { fbDb } from "@/lib/firebase";
import { fshort, num, nowIso } from "@/lib/format";
import { useCollection, useDocument } from "@/lib/hooks";
import type { SiteConfig } from "@/lib/types";
import { CIBLES, MODELES_AUTO, cibleLabel, dedoublonner, parseNumeros, remplir, resoudre, waLink, waNumber, waPretty, type Destinataire } from "@/lib/whatsapp";

interface Statut { cle: boolean; token: boolean; numero: boolean; modele: string; langue: string; cron: boolean; connecte?: boolean; error?: string }
interface Auto { nom: string; actif?: boolean; cible: string; centre?: string; frequence: string; jour?: string; jourMois?: number | ""; date?: string; message: string; dernierEnvoi?: string; dernierResultat?: string; numeros?: string }
interface Envoi { date: string; titre: string; message: string; par?: string; source?: string; total: number; reussis: number; echecs?: { nom: string; tel: string; erreur: string }[] }

function useStatut() {
  const [s, setS] = useState<Statut | null>(null);
  useEffect(() => { api<Statut>("/api/whatsapp/statut").then(setS).catch(() => setS(null)); }, []);
  const pret = !!(s?.cle && s.token && s.numero && s.connecte);
  return { s, pret };
}

/* ---------------------------------------------------------------- nouveau message */

function Nouveau({ pret }: { pret: boolean }) {
  const ad = useAdmin();
  const toast = useToast();
  const [cibles, setCibles] = useState<string[]>([]);
  const [centre, setCentre] = useState("");
  const [numeros, setNumeros] = useState("");
  const [titre, setTitre] = useState("");
  const [message, setMessage] = useState("Bonjour {nom}, ");
  const [manuel, setManuel] = useState(false);
  const [faits, setFaits] = useState<Set<string>>(new Set());
  const [armed, setArmed] = useState(false);
  const [busy, setBusy] = useState(false);
  const [res, setRes] = useState<{ total: number; reussis: number; echecs: { nom: string; tel: string; erreur?: string }[] } | null>(null);
  const data = { pasteurs: ad.pasteurs, centres: ad.centres, departements: ad.departements, membres: ad.membres, ouvriers: ad.ouvriers };

  const { liste, invalides } = useMemo(() => {
    const l: Destinataire[] = []; const inv: string[] = [];
    for (const c of cibles) { const r = resoudre(c, data, { centre: c === "membres" ? centre : undefined }); l.push(...r.liste); inv.push(...r.invalides); }
    l.push(...parseNumeros(numeros));
    return { liste: dedoublonner(l), invalides: inv };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cibles, centre, numeros, ad.pasteurs, ad.centres, ad.departements, ad.membres, ad.ouvriers]);
  const count = (c: string) => resoudre(c, data, { centre: c === "membres" ? centre : undefined }).liste.length;
  const toggle = (c: string) => { setCibles((x) => (x.includes(c) ? x.filter((y) => y !== c) : [...x, c])); setArmed(false); setRes(null); };
  const apercu = liste[0] ? remplir(message, liste[0].nom) : remplir(message, "Paul Elanga");

  async function envoyer() {
    if (!armed) { setArmed(true); return; }
    setBusy(true); setRes(null);
    const r = await api<{ total: number; reussis: number; echecs: { nom: string; tel: string; erreur?: string }[] }>("/api/whatsapp/envoyer", { titre: titre || message.slice(0, 60), message, destinataires: liste });
    setBusy(false); setArmed(false);
    if (r.error) { toast(r.message || "Envoi impossible"); return; }
    setRes(r); toast(`${r.reussis} message(s) envoyé(s) sur ${r.total}`);
  }
  async function journalManuel() {
    try { await addDoc(collection(fbDb(), "envois"), { date: nowIso(), titre: titre || message.slice(0, 60), message, source: "manuel", mode: "un par un", total: liste.length, reussis: faits.size, echecs: [] }); toast("Envoi noté dans l'historique"); }
    catch { toast("Impossible d'enregistrer dans l'historique"); }
  }

  return (
    <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <section className="panel grid content-start gap-4">
        <h2 className="text-xl">1. À qui ?</h2>
        <div className="grid gap-2 sm:grid-cols-2">
          {CIBLES.filter((c) => c.v !== "numeros" && c.v !== "anniversaires").map((c) => (
            <label key={c.v} className={`flex min-h-[44px] cursor-pointer items-center gap-2.5 rounded-lg border px-3 text-sm ${cibles.includes(c.v) ? "border-green bg-gold-soft" : "border-line"}`}>
              <input type="checkbox" checked={cibles.includes(c.v)} onChange={() => toggle(c.v)} />
              <span className="flex-1">{c.l}</span><span className="font-mono text-xs text-muted">{count(c.v)}</span>
            </label>))}
        </div>
        {cibles.includes("membres") && (
          <label className="field">Membres d&apos;un seul centre<select className="input" value={centre} onChange={(e) => setCentre(e.target.value)}><option value="">Tous les centres</option>{ad.centreNames.map((n) => <option key={n}>{n}</option>)}</select></label>
        )}
        <label className="field">Autres numéros<span className="hint"> — un par ligne, ex. « Marceline Adamou : 697 08 83 20 »</span>
          <textarea className="input min-h-[70px]" value={numeros} onChange={(e) => { setNumeros(e.target.value); setArmed(false); }} /></label>
        <p className="text-sm"><b>{num(liste.length)}</b> destinataire(s) avec un numéro WhatsApp valide{invalides.length > 0 && <span className="text-warn"> · {invalides.length} sans numéro utilisable</span>}.</p>
        {invalides.length > 0 && <details className="text-sm text-muted"><summary className="cursor-pointer">Voir les personnes sans numéro</summary><p className="mt-1">{[...new Set(invalides)].join(", ")}</p></details>}
      </section>

      <section className="panel grid content-start gap-4">
        <h2 className="text-xl">2. Quel message ?</h2>
        <label className="field">Titre (pour l&apos;historique)<input className="input" value={titre} onChange={(e) => setTitre(e.target.value)} placeholder="ex. Annonce de la Traversée" /></label>
        <label className="field">Message<span className="hint"> — {"{nom}"} et {"{prenom}"} sont remplacés pour chaque personne</span>
          <textarea className="input min-h-[150px]" maxLength={1000} value={message} onChange={(e) => { setMessage(e.target.value); setArmed(false); }} /></label>
        <div className="grid gap-1.5"><span className="text-[0.84rem] font-semibold">Aperçu</span>
          <p className="whitespace-pre-line rounded-lg rounded-tl-none bg-ok-soft px-3.5 py-2.5 text-[0.92rem] text-ink">{apercu}</p></div>
        <div className="flex flex-wrap gap-2.5">
          <button className={armed ? "btn-danger" : "btn"} disabled={!pret || busy || !liste.length || message.trim().length < 3} onClick={envoyer}>
            {busy ? "Envoi en cours…" : armed ? `Confirmer l'envoi à ${liste.length} personne(s)` : "Envoyer automatiquement"}</button>
          <button className="btn-ghost" disabled={!liste.length} onClick={() => setManuel((m) => !m)}>{manuel ? "Masquer l'envoi un par un" : "Envoyer un par un"}</button>
          {armed && <button className="btn-ghost" onClick={() => setArmed(false)}>Annuler</button>}
        </div>
        {!pret && <p className="text-sm text-muted">L&apos;envoi automatique s&apos;active quand WhatsApp Business est configuré (onglet Configuration). En attendant, « Envoyer un par un » ouvre WhatsApp avec le message prêt pour chaque personne.</p>}
        {res && <div className={`rounded-lg px-3.5 py-3 text-sm ${res.echecs.length ? "bg-warn-soft" : "bg-ok-soft"}`}>
          <b>{res.reussis}</b> message(s) envoyé(s) sur {res.total}.
          {res.echecs.length > 0 && <ul className="mt-1.5 grid gap-0.5 pl-4">{res.echecs.slice(0, 10).map((e) => <li key={e.tel}>{e.nom} ({waPretty(e.tel)}) : {e.erreur}</li>)}</ul>}
        </div>}
      </section>

      {manuel && liste.length > 0 && (
        <section className="panel grid gap-3 xl:col-span-2">
          <div className="flex flex-wrap items-center justify-between gap-3"><h2 className="text-xl">Envoi un par un</h2>
            <div className="flex flex-wrap items-center gap-2"><span className="text-sm text-muted">{faits.size}/{liste.length} ouverts</span><button className="btn-ghost btn-sm" onClick={journalManuel}>Noter dans l&apos;historique</button></div></div>
          <p className="text-sm text-muted">Chaque bouton ouvre WhatsApp (sur ce téléphone ou WhatsApp Web) avec le message déjà écrit : il reste à appuyer sur Envoyer.</p>
          <div className="tbl-box"><table className="tbl">
            <thead><tr><th>Nom</th><th>Numéro</th><th>Groupe</th><th><span className="sr-only">Action</span></th></tr></thead>
            <tbody>{liste.map((d) => (
              <tr key={d.tel} className={faits.has(d.tel) ? "opacity-60" : ""}>
                <td className="font-semibold">{d.nom || "—"}</td><td className="whitespace-nowrap font-mono text-sm">{waPretty(d.tel)}</td><td className="text-sm text-muted">{d.source}</td>
                <td className="text-right"><a className="btn-ghost btn-sm" href={waLink(d.tel, remplir(message, d.nom))} target="_blank" rel="noopener" onClick={() => setFaits((s) => new Set(s).add(d.tel))}>{faits.has(d.tel) ? "Rouvrir" : "Ouvrir WhatsApp"}</a></td>
              </tr>))}</tbody>
          </table></div>
        </section>
      )}
    </div>
  );
}

/* ---------------------------------------------------------------- messages automatiques */

const quand = (a: Auto) => a.cible === "anniversaires" || a.frequence === "quotidien" ? "Chaque jour, 7 h" : a.frequence === "hebdo" ? `Chaque ${String(a.jour || "?").toLowerCase()}, 7 h` : a.frequence === "mensuel" ? `Le ${a.jourMois || "?"} de chaque mois, 7 h` : `Le ${fshort(a.date) || "?"}, 7 h`;

function Automatiques({ pret }: { pret: boolean }) {
  const { edit } = useAdmin();
  const toast = useToast();
  const autos = useCollection<Auto>("automatismes");
  const [busy, setBusy] = useState("");
  async function maintenant(id: string) {
    setBusy(id);
    const r = await api<{ total: number; reussis: number }>("/api/whatsapp/automatisme", { id });
    setBusy("");
    toast(r.error ? r.message || "Envoi impossible" : `${r.reussis}/${r.total} envoyé(s)`);
  }
  async function modeles() {
    try {
      for (const m of MODELES_AUTO) await addDoc(collection(fbDb(), "automatismes"), { ...m, actif: false, jourMois: "", date: "", centre: "", numeros: m.numeros || "", cree: nowIso() });
      toast("4 modèles ajoutés, en pause : relisez-les puis activez-les");
    } catch { toast("Ajout impossible : vérifiez vos droits et les règles Firestore"); }
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2.5">
        <p className="max-w-[80ch] flex-1 text-sm text-muted">Chaque matin vers 7 h, le site envoie les messages prévus pour le jour. Exemples : programme de la semaine aux pasteurs le lundi, vœux d&apos;anniversaire aux membres, demandes en attente au bureau du leader, rappel de la nuit de prière aux intercesseurs.</p>
        {!autos.data.length && <button className="btn-ghost" onClick={modeles}>Ajouter les 4 modèles proposés</button>}
        <button className="btn" onClick={() => edit("automatismes")}>Nouveau message automatique</button>
      </div>
      <AdminTable list={[...autos.data].sort((a, b) => a.nom.localeCompare(b.nom))} onEdit={(x) => edit("automatismes", x)} empty={autos.loading ? "Chargement…" : "Aucun message automatique"}
        emptyText="Ajoutez les modèles proposés, puis adaptez-les et activez-les."
        cols={[
          ["Message", (x) => <><b className="font-semibold">{x.nom}</b><div className="line-clamp-2 max-w-[48ch] text-xs text-muted">{x.message}</div></>],
          ["Destinataires", (x) => <>{cibleLabel(x.cible)}{x.centre ? <span className="text-muted"> · {x.centre}</span> : null}</>],
          ["Quand", (x) => <span className="whitespace-nowrap text-sm">{quand(x)}</span>],
          ["État", (x) => <span className={`badge ${x.actif ? "badge-ok" : ""}`}>{x.actif ? "Actif" : "En pause"}</span>],
          ["Dernier envoi", (x) => x.dernierEnvoi ? <span className="text-sm">{fshort(x.dernierEnvoi)}<div className="text-xs text-muted">{x.dernierResultat}</div></span> : <span className="text-muted">—</span>],
          ["", (x) => <button className="btn-ghost btn-sm whitespace-nowrap" disabled={!pret || busy === x.id} onClick={() => maintenant(x.id)}>{busy === x.id ? "Envoi…" : "Envoyer maintenant"}</button>, "text-right"],
        ]} />
    </div>
  );
}

/* ---------------------------------------------------------------- historique */

function Historique() {
  const envois = useCollection<Envoi>("envois");
  const list = [...envois.data].sort((a, b) => String(b.date).localeCompare(String(a.date))).slice(0, 200);
  return list.length ? (
    <div className="tbl-box"><table className="tbl">
      <thead><tr><th>Date</th><th>Message</th><th>Origine</th><th className="num">Envoyés</th><th>Échecs</th></tr></thead>
      <tbody>{list.map((e) => (
        <tr key={e.id}>
          <td className="whitespace-nowrap font-mono text-sm">{fshort(e.date)} {String(e.date).slice(11, 16)}</td>
          <td><b className="font-semibold">{e.titre}</b><div className="line-clamp-2 max-w-[60ch] text-xs text-muted">{e.message}</div></td>
          <td className="text-sm">{e.source === "automatique" ? "Automatique" : `Manuel${e.par ? ` · ${e.par}` : ""}`}</td>
          <td className="num">{e.reussis}/{e.total}</td>
          <td className="text-xs">{e.echecs?.length ? e.echecs.slice(0, 3).map((x) => `${x.nom} : ${x.erreur}`).join(" ; ") : <span className="text-muted">—</span>}</td>
        </tr>))}</tbody>
    </table></div>
  ) : <Empty title={envois.loading ? "Chargement…" : "Aucun envoi pour le moment"}>Chaque envoi, manuel ou automatique, apparaîtra ici avec son résultat.</Empty>;
}

/* ---------------------------------------------------------------- configuration */

function Configuration({ s, pret }: { s: Statut | null; pret: boolean }) {
  const toast = useToast();
  const { data: cfg } = useDocument<SiteConfig>("config/site");
  const [tel, setTel] = useState("");
  const [busy, setBusy] = useState(false);
  const eglise = waNumber(cfg?.whatsapp);
  const ok = (b?: boolean) => <span className={`badge ${b ? "badge-ok" : "badge-warn"}`}>{b ? "Fait" : "À faire"}</span>;
  async function test() {
    const n = waNumber(tel); if (!n) { toast("Numéro invalide"); return; }
    setBusy(true);
    const r = await api<{ reussis: number; echecs: { erreur?: string }[] }>("/api/whatsapp/envoyer", { titre: "Test", message: "Ceci est un message de test du site de la CMCI Ngaoundéré. Si vous le recevez, WhatsApp Business fonctionne.", destinataires: [{ nom: "Test", tel: n }] });
    setBusy(false);
    toast(r.error ? r.message || "Échec" : r.reussis ? "Message de test envoyé" : `Échec : ${r.echecs?.[0]?.erreur || "inconnu"}`);
  }
  const steps: [boolean | undefined, string, React.ReactNode][] = [
    [s?.cle, "Clé Firebase du serveur", <>Variable Vercel <code className="font-mono">FIREBASE_SERVICE_ACCOUNT</code> (la même clé qui active IBKEYS).</>],
    [s?.token, "Jeton WhatsApp Business", <>Dans Meta Business, créez une application « WhatsApp », puis un jeton permanent (utilisateur système) : variable <code className="font-mono">WHATSAPP_TOKEN</code>.</>],
    [s?.numero, "Numéro d'envoi", <>WhatsApp Manager › Numéros de téléphone : copiez l&apos;identifiant du numéro dans <code className="font-mono">WHATSAPP_PHONE_NUMBER_ID</code>. Pour tester, Meta fournit un numéro de test gratuit (5 destinataires).</>],
    [!!s?.modele, "Modèle de message approuvé", <>Créez le modèle <code className="font-mono">annonce_cmci</code> (catégorie Utilitaire, langue Français) : « Bonjour {"{{1}}"}, message de la CMCI Ngaoundéré : {"{{2}}"} ». Une fois approuvé, mettez son nom dans <code className="font-mono">WHATSAPP_TEMPLATE</code>. Sans modèle, WhatsApp n&apos;accepte que les réponses aux personnes qui ont écrit à l&apos;église dans les dernières 24 h.</>],
    [s?.cron, "Messages automatiques", <>Variable <code className="font-mono">CRON_SECRET</code> (une longue phrase secrète au choix). Vercel appelle alors le site chaque matin à 7 h.</>],
  ];
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
      <section className="panel grid content-start gap-3">
        <h2 className="text-xl">Configurer WhatsApp Business</h2>
        <ol className="m-0 grid list-none gap-3 p-0">
          {steps.map(([b, t, d], i) => (
            <li key={t} className="grid grid-cols-[28px_minmax(0,1fr)_auto] items-start gap-3 border-b border-line pb-3 last:border-0">
              <span className="grid h-7 w-7 place-items-center rounded-full bg-surface-2 text-sm font-semibold">{i + 1}</span>
              <div><b className="font-semibold">{t}</b><p className="text-sm text-muted">{d}</p></div>{ok(b)}
            </li>))}
        </ol>
        <p className="text-sm text-muted">Après avoir ajouté une variable dans Vercel, redéployez le site pour qu&apos;elle soit prise en compte.</p>
        {s?.modele && <p className="text-sm">Modèle utilisé : <code className="font-mono">{s.modele}</code> ({s.langue})</p>}
      </section>
      <section className="grid content-start gap-5">
        <div className="panel grid gap-2.5">
          <h2 className="text-xl">WhatsApp de l&apos;église</h2>
          {eglise ? <>
            <p className="font-mono text-lg">{waPretty(eglise)}</p>
            <p className="text-sm text-muted">Affiché sur le site : les visiteurs peuvent écrire à l&apos;église en un clic. Modifiable dans Site et vision › Coordonnées.</p>
            <a className="btn-ghost w-fit" href={waLink(eglise)} target="_blank" rel="noopener">Ouvrir la discussion</a>
          </> : <p className="text-sm text-muted">Renseignez le numéro dans Site et vision › Coordonnées.</p>}
          <p className="text-sm text-muted">Pour l&apos;envoi automatique, le numéro d&apos;envoi doit être enregistré dans WhatsApp Business (Meta). Un numéro déjà utilisé dans l&apos;application WhatsApp doit y être transféré, ou bien utilisez un second numéro réservé aux envois.</p>
        </div>
        <div className="panel grid gap-2.5">
          <h2 className="text-xl">Envoyer un message de test</h2>
          <div className="flex flex-wrap gap-2"><input className="input flex-[1_1_180px]" inputMode="tel" placeholder="6xx xx xx xx" value={tel} onChange={(e) => setTel(e.target.value)} aria-label="Numéro de test" />
            <button className="btn" disabled={!pret || busy} onClick={test}>{busy ? "Envoi…" : "Tester"}</button></div>
          {!pret && <p className="text-sm text-muted">Disponible quand les étapes 1 à 3 sont faites.</p>}
        </div>
      </section>
    </div>
  );
}

export default function WhatsApp() {
  const { s, pret } = useStatut();
  const tabs = [{ id: "nouveau", label: "Nouveau message" }, { id: "auto", label: "Messages automatiques" }, { id: "historique", label: "Historique" }, { id: "config", label: "Configuration" }];
  return (
    <AdminPage title="Messages WhatsApp" tabs={tabs}
      description={<>Annoncer quelque chose à plusieurs membres d&apos;un coup, et programmer des messages pour les dirigeants et les pasteurs. {pret ? <span className="badge badge-ok ml-1">WhatsApp Business actif</span> : <span className="badge badge-warn ml-1">Envoi automatique à configurer</span>}</>}>
      {(tab) => tab === "auto" ? <Automatiques pret={pret} /> : tab === "historique" ? <Historique /> : tab === "config" ? <Configuration s={s} pret={pret} /> : <Nouveau pret={pret} />}
    </AdminPage>
  );
}
