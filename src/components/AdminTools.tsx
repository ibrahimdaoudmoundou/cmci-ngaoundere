"use client";
import { useState } from "react";
import { collection, doc, getDocs, writeBatch } from "firebase/firestore";
import { fbDb } from "@/lib/firebase";
import { useAuth } from "@/lib/auth";
import { ENTITIES, DEFAULTS } from "@/lib/entities";
import { downloadCsv } from "@/lib/csv";
import { norm, parseCsv, planImport, type ImportPlan } from "@/lib/csvImport";
import { enLettres } from "@/lib/lettres";
import { fcfa, fdate, nowIso, num } from "@/lib/format";
import type { Operation } from "@/lib/types";
import { Modal } from "./ui";
import { useToast } from "./Providers";

/** Bouton + fenêtre d'import d'un fichier Excel (CSV) dans un registre. */
export function ImportButton({ entity, label = "Importer depuis Excel" }: { entity: string; label?: string }) {
  const [open, setOpen] = useState(false);
  return <>
    <button className="btn-ghost print:hidden" onClick={() => setOpen(true)}>{label}</button>
    {open && <ImportModal entity={entity} onClose={() => setOpen(false)} />}
  </>;
}

/** Registres où une ligne dont le nom existe déjà complète la fiche au lieu d'en créer une seconde. */
const UPSERT = ["membres", "ouvriers", "pasteurs"];

function ImportModal({ entity, onClose }: { entity: string; onClose: () => void }) {
  const E = ENTITIES[entity];
  const toast = useToast();
  const { user } = useAuth();
  const [plan, setPlan] = useState<ImportPlan | null>(null);
  const [file, setFile] = useState("");
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState("");
  const cols = E.fields.filter((f) => f.t !== "image");
  const [existing, setExisting] = useState<Map<string, { id: string; data: Record<string, unknown> }> | null>(null);
  const isUp = UPSERT.includes(entity);
  const known = (r: Record<string, unknown>) => existing?.get(norm(String(r.nom || "")));

  async function read(f: File) {
    setErr(""); setFile(f.name);
    if (!/\.(csv|txt)$/i.test(f.name)) { setPlan(null); setErr("Enregistrez d'abord le fichier Excel au format « CSV UTF-8 (délimité par des points-virgules) », puis choisissez-le ici."); return; }
    const p = planImport(entity, parseCsv(await f.text()));
    if (!p.fields.some(Boolean)) { setPlan(null); setErr("Aucune colonne reconnue. Utilisez le modèle : la première ligne doit contenir les titres de colonnes."); return; }
    if (isUp) {
      const snap = await getDocs(collection(fbDb(), E.path));
      const m = new Map<string, { id: string; data: Record<string, unknown> }>();
      snap.forEach((d) => m.set(norm(String(d.data().nom || "")), { id: d.id, data: d.data() }));
      setExisting(m);
    }
    setPlan(p);
  }

  async function run() {
    if (!plan?.records.length) return;
    setBusy(true); setErr("");
    try {
      const db = fbDb(); const par = user?.displayName || user?.email || "";
      for (let i = 0; i < plan.records.length; i += 400) {
        const b = writeBatch(db);
        plan.records.slice(i, i + 400).forEach((r) => {
          const k = known(r);
          if (k) {
            const upd: Record<string, unknown> = Object.fromEntries(Object.entries(r).filter(([, v]) => v !== "" && !(Array.isArray(v) && !v.length)));
            for (const [key, v] of Object.entries(upd)) if (Array.isArray(v) && Array.isArray(k.data[key])) upd[key] = [...new Set([...(k.data[key] as string[]), ...v])];
            b.set(doc(db, E.path, k.id), { ...upd, maj: nowIso(), par }, { merge: true });
          } else b.set(doc(collection(db, E.path)), { ...DEFAULTS[entity], ...r, exemple: false, importe: true, cree: nowIso(), maj: nowIso(), par });
        });
        await b.commit();
      }
      toast(`${plan.records.length} ligne(s) importée(s)`); onClose();
    } catch (e) { console.warn(e); setBusy(false); setErr("Import impossible. Vérifiez votre connexion et vos droits."); }
  }

  return (
    <Modal title={`Importer : ${E.label}s depuis Excel`} onClose={onClose}>
      <ol className="m-0 grid list-decimal gap-1.5 pl-5 text-sm">
        <li>Téléchargez le modèle, remplissez une ligne par {E.label}.</li>
        <li>Dans Excel : Fichier › Enregistrer sous › « CSV UTF-8 ».</li>
        <li>Choisissez le fichier ci-dessous, vérifiez l'aperçu, puis importez.</li>
      </ol>
      <div className="flex flex-wrap items-center gap-2.5">
        <button type="button" className="btn-ghost btn-sm" onClick={() => downloadCsv(`modele-${entity}.csv`, cols.map((f) => f.l), [])}>Télécharger le modèle</button>
        <label className="btn btn-sm cursor-pointer">Choisir le fichier<input type="file" accept=".csv,text/csv" className="sr-only" onChange={(e) => e.target.files?.[0] && read(e.target.files[0])} /></label>
        {file && <span className="text-sm text-muted">{file}</span>}
      </div>
      {plan && <div className="grid gap-2 text-sm">
        <p><strong>{num(plan.records.length)}</strong> ligne(s) prête(s) à importer{isUp && existing ? <> : <strong>{num(plan.records.filter((r) => !known(r)).length)}</strong> nouvelle(s), <strong>{num(plan.records.filter((r) => known(r)).length)}</strong> fiche(s) existante(s) complétée(s) (même nom)</> : null}.{plan.unknown.length > 0 && <span className="text-muted"> Colonnes ignorées : {plan.unknown.join(", ")}.</span>}</p>
        {plan.errors.slice(0, 5).map((e) => <p key={e} className="text-warn">{e}</p>)}
        {plan.errors.length > 5 && <p className="text-warn">… et {plan.errors.length - 5} autre(s) ligne(s) ignorée(s).</p>}
        {plan.records.length > 0 && <div className="tbl-box max-h-56"><table className="tbl">
          <thead><tr>{plan.fields.filter(Boolean).map((f) => <th key={f!.k}>{f!.l}</th>)}</tr></thead>
          <tbody>{plan.records.slice(0, 5).map((r, i) => <tr key={i}>{plan.fields.filter(Boolean).map((f) => <td key={f!.k}>{Array.isArray(r[f!.k]) ? (r[f!.k] as string[]).join(", ") : String(r[f!.k] ?? "")}</td>)}</tr>)}</tbody>
        </table></div>}
      </div>}
      {err && <p role="alert" className="text-sm text-bad">{err}</p>}
      <div className="flex gap-2.5">
        <button className="btn" disabled={!plan?.records.length || busy} onClick={run}>{busy ? "Import en cours…" : `Importer ${plan?.records.length ? num(plan.records.length) + " ligne(s)" : ""}`}</button>
        <button className="btn-ghost" onClick={onClose}>Annuler</button>
      </div>
    </Modal>
  );
}

/** Bouton d'impression de la page (les menus sont masqués à l'impression). */
export function PrintButton({ label = "Imprimer" }: { label?: string }) {
  return <button className="btn-ghost print:hidden" onClick={() => window.print()}>{label}</button>;
}

/** En-tête visible seulement sur papier. */
export function PrintHead({ title, sub }: { title: string; sub?: string }) {
  return (
    <div className="hidden items-center gap-4 border-b-2 border-green pb-3 print:flex">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-cmci.png" alt="" className="h-14 w-14" />
      <div><div className="font-display text-xl">CMCI Ngaoundéré — {title}</div>{sub && <div className="text-sm text-muted">{sub}</div>}<div className="text-xs text-muted">Édité le {fdate(new Date().toISOString())}</div></div>
    </div>
  );
}

const esc = (s: unknown) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]!));

/** Ouvre un reçu imprimable (en double : souche + exemplaire du donateur). */
export function printRecu(f: Operation & { id?: string }, eglise = "Communauté Missionnaire Chrétienne Internationale — Ngaoundéré") {
  const w = window.open("", "_blank", "width=820,height=900");
  if (!w) return false;
  const n = f.piece || `R-${(f.date || "").replace(/-/g, "")}-${String(f.id || "").slice(0, 4).toUpperCase()}`;
  const bloc = (who: string) => `
    <section class="recu">
      <header><img src="${location.origin}/logo-cmci.png" alt=""><div><b>${esc(eglise)}</b><span>Ngaoundéré · Adamaoua · Cameroun</span></div><div class="n">Reçu n° <b>${esc(n)}</b><span>${esc(who)}</span></div></header>
      <p class="l">Date : <b>${esc(fdate(f.date))}</b></p>
      <p class="l">Reçu de : <span class="ligne">${esc(f.libelle || "")}</span></p>
      <p class="l">La somme de : <b>${esc(fcfa(f.montant))}</b></p>
      <p class="l">En lettres : <span class="ligne">${esc(enLettres(Number(f.montant) || 0))} francs CFA</span></p>
      <p class="l">Au titre de : <b>${esc(f.categorie || "")}</b> · Mode : ${esc(f.mode || "")} · Centre : ${esc(f.centre || "")}</p>
      <footer><span>Signature du trésorier</span><span>Cachet de l'église</span></footer>
    </section>`;
  w.document.write(`<!doctype html><html lang="fr"><head><meta charset="utf-8"><title>Reçu ${esc(n)}</title><style>
    body{font:14px/1.5 system-ui,sans-serif;color:#0C1E34;margin:24px}
    .recu{border:1.5px solid #0060A4;border-radius:10px;padding:18px 22px;margin-bottom:28px;page-break-inside:avoid}
    header{display:flex;gap:14px;align-items:center;border-bottom:1px solid #D4E1EE;padding-bottom:10px;margin-bottom:10px}
    header img{width:54px;height:54px} header div{display:grid} header span{color:#52667E;font-size:12px}
    .n{margin-left:auto;text-align:right} .l{margin:6px 0} .ligne{border-bottom:1px dotted #52667E;padding:0 6px}
    footer{display:flex;justify-content:space-between;margin-top:34px;color:#52667E;font-size:12px}
    .cut{border-top:1px dashed #52667E;margin:0 0 28px} @media print{body{margin:10mm}}
  </style></head><body>${bloc("Exemplaire du donateur")}<div class="cut"></div>${bloc("Souche (église)")}
  <script>window.onload=()=>{window.print()}</script></body></html>`);
  w.document.close();
  return true;
}
