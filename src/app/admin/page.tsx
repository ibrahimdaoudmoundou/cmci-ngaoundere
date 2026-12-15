"use client";
import Link from "next/link";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { StatutBadge } from "@/components/ui";
import { TYPES, fcfa, fshort, num, today, ym } from "@/lib/format";

export default function Tableau() {
  const { demandes, membres, biens, finances, livres, centres, ouvriers, departements, localites, edit } = useAdmin();
  const actifs = membres.filter((m) => (m.actif || "Actif") === "Actif");
  const pend = demandes.filter((d) => d.statut === "en_attente").sort((a, b) => b.cree.localeCompare(a.cree));
  const patr = biens.reduce((s, b) => s + (Number(b.valeur) || 0) * (Number(b.quantite) || 1), 0);
  const mois = ym(today());
  const fm = finances.filter((f) => ym(f.date) === mois);
  const inM = fm.filter((f) => f.type !== "sortie").reduce((s, f) => s + (Number(f.montant) || 0), 0);
  const outM = fm.filter((f) => f.type === "sortie").reduce((s, f) => s + (Number(f.montant) || 0), 0);
  const sol = finances.reduce((s, f) => s + (f.type === "sortie" ? -1 : 1) * (Number(f.montant) || 0), 0);
  const rdvs = demandes.filter((d) => d.type === "rdv" && d.statut === "confirme" && (d.date || "") >= today()).sort((a, b) => String(a.date).localeCompare(String(b.date))).slice(0, 6);
  const low = livres.filter((b) => Number(b.stock) <= 3);
  const byC: Record<string, number> = {};
  actifs.forEach((m) => { const c = m.centre || "Non rattaché"; byC[c] = (byC[c] || 0) + 1; });
  const maxC = Math.max(1, ...Object.values(byC));
  const mm = today().slice(5, 7);
  const anniv = actifs.filter((m) => (m.naissance || "").slice(5, 7) === mm).sort((a, b) => String(a.naissance).slice(8).localeCompare(String(b.naissance).slice(8)));

  const fid = centres.reduce((s, c) => s + (Number(c.fideles) || 0), 0);
  const cs = [...centres].sort((a, b) => (Number(b.fideles) || 0) - (Number(a.fideles) || 0));
  const maxF = Math.max(1, ...cs.map((c) => Number(c.fideles) || 0));
  const og = (g: string) => ouvriers.filter((o) => o.groupes?.includes(g)).length;
  const tabs = [{ id: "apercu", label: "Vue d'ensemble" }, { id: "eglise", label: "L'église en chiffres" }];
  const actions = <>
    <button className="btn-ghost" onClick={() => edit("membres")}>Ajouter un membre</button>
    <Link className="btn" href="/admin/demandes">Traiter les demandes{pend.length ? ` (${pend.length})` : ""}</Link>
  </>;
  return (
    <AdminPage title="Tableau de bord" description="L'essentiel de la gestion de l'église à Ngaoundéré : demandes à traiter, caisse, patrimoine et vie des centres." actions={actions} tabs={tabs}>{(tab) => tab === "eglise" ? (
      <div className="grid gap-5">
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          <div className="tile"><span className="text-sm text-muted">Fidèles dans les centres</span><span className="tile-v">{num(fid)}</span><span className="text-xs text-muted">selon les fiches des centres</span></div>
          <div className="tile"><span className="text-sm text-muted">Centres de quartier</span><span className="tile-v">{num(centres.length)}</span></div>
          <div className="tile"><span className="text-sm text-muted">Départements</span><span className="tile-v">{num(departements.length)}</span></div>
          <div className="tile"><span className="text-sm text-muted">Localités et villages</span><span className="tile-v">{num(localites.length)}</span></div>
        </div>
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="panel grid content-start gap-3"><h2 className="text-xl">Fidèles par centre</h2>
            {cs.length ? cs.map((c) => (
              <div key={c.id} className="grid grid-cols-[minmax(0,140px)_minmax(0,1fr)_56px] items-center gap-3 text-sm">
                <span className="truncate">{c.nom}</span><div className="h-2.5 overflow-hidden rounded bg-surface-2"><div className="h-full rounded bg-green" style={{ width: `${((Number(c.fideles) || 0) / maxF) * 100}%` }} /></div><span className="text-right font-mono">{c.fideles ? num(c.fideles) : "—"}</span>
              </div>)) : <p className="text-muted">Importez le contenu de l&apos;église pour voir les centres.</p>}
          </div>
          <div className="panel grid content-start gap-3"><h2 className="text-xl">Ouvriers et missionnaires</h2>
            {[["Candidat missionnaire", "Candidats missionnaires"], ["Chef d'équipe d'évangélisation", "Chefs d'équipe d'évangélisation"], ["Intercesseur", "Intercesseurs engagés"]].map(([g, l]) => (
              <div key={g} className="flex items-center justify-between gap-3 border-b border-line pb-2.5 last:border-0"><span>{l}</span><span className="font-mono font-semibold">{num(og(g))}</span></div>))}
            <Link href="/admin/ouvriers" className="text-sm">Ouvrir le registre des ouvriers →</Link>
          </div>
        </div>
      </div>
    ) : (
    <div className="grid gap-6">
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
        <div className="tile"><span className="text-sm text-muted">Membres actifs</span><span className="tile-v">{num(actifs.length)}</span><span className="text-xs text-muted">{num(membres.length)} fiches au total</span></div>
        <div className={`tile ${pend.length ? "border-warn" : ""}`}><span className="text-sm text-muted">Demandes en attente</span><span className="tile-v">{num(pend.length)}</span><Link href="/admin/demandes" className="text-xs">Traiter les demandes →</Link></div>
        <div className="tile"><span className="text-sm text-muted">Solde de caisse</span><span className={`tile-v ${sol < 0 ? "text-bad" : ""}`}>{fcfa(sol)}</span><span className="text-xs text-muted">Ce mois : <span className="text-ok">+{num(inM)}</span> / <span className="text-bad">−{num(outM)}</span></span></div>
        <div className="tile"><span className="text-sm text-muted">Valeur du patrimoine</span><span className="tile-v">{fcfa(patr)}</span><span className="text-xs text-muted">{num(biens.length)} biens inventoriés</span></div>
      </div>
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="panel grid content-start gap-3"><div className="intertitre">Dernières demandes en attente</div>
          {pend.length ? pend.slice(0, 6).map((d) => (
            <div key={d.id} className="flex items-center justify-between gap-3 border-b border-line pb-2.5 last:border-0">
              <div className="min-w-0"><strong className="font-semibold">{d.nom}</strong><div className="text-xs text-muted">{TYPES[d.type]} · {fshort(d.cree)}</div></div><StatutBadge statut={d.statut} />
            </div>)) : <p className="text-muted">Aucune demande en attente.</p>}
        </div>
        <div className="panel grid content-start gap-3"><div className="intertitre">Rendez-vous confirmés à venir</div>
          {rdvs.length ? rdvs.map((r) => (
            <div key={r.id} className="flex justify-between gap-3 border-b border-line pb-2.5 last:border-0">
              <div className="min-w-0"><strong className="font-semibold">{r.nom}</strong> <span className="text-muted">· {r.motif}</span><div className="text-sm text-muted">{(r.avecNom || "").split(" — ")[0]} · {r.lieu}</div>{r.note && <div className="text-sm">{r.note}</div>}</div>
              <span className="whitespace-nowrap text-right font-mono text-sm">{fshort(r.date)}<br />{String(r.creneau).split(" ")[0]}</span>
            </div>)) : <p className="text-muted">Aucun rendez-vous confirmé pour les jours à venir.</p>}
        </div>
        <div className="panel grid content-start gap-3"><div className="intertitre">Membres actifs par centre</div>
          {Object.keys(byC).length ? Object.entries(byC).sort((a, b) => b[1] - a[1]).map(([c, n]) => (
            <div key={c} className="grid grid-cols-[120px_minmax(0,1fr)_40px] items-center gap-3 text-sm">
              <span className="truncate">{c}</span><div className="h-2.5 overflow-hidden rounded bg-surface-2"><div className="h-full rounded bg-green" style={{ width: `${(n / maxC) * 100}%` }} /></div><span className="text-right font-mono">{n}</span>
            </div>)) : <p className="text-muted">Aucun membre enregistré. Acceptez les inscriptions reçues ou ajoutez des membres.</p>}
        </div>
        <div className="panel grid content-start gap-3"><div className="intertitre">Anniversaires du mois</div>
          {anniv.length ? anniv.map((m) => (
            <div key={m.id} className="flex justify-between gap-3 border-b border-line pb-2 last:border-0"><span><strong className="font-semibold">{m.nom}</strong>{m.centre && <span className="text-muted"> · {m.centre}</span>}</span><span className="whitespace-nowrap font-mono text-sm">{String(m.naissance).slice(8, 10)}/{mm}{m.tel && <> · {m.tel}</>}</span></div>
          )) : <p className="text-muted">Aucun anniversaire ce mois-ci parmi les membres enregistrés avec leur date de naissance.</p>}
        </div>
        <div className="panel grid content-start gap-3"><div className="intertitre">Librairie — stock faible</div>
          {low.length ? low.map((b) => (
            <div key={b.id} className="flex justify-between gap-3"><span>{b.titre}</span><span className={`badge ${Number(b.stock) > 0 ? "badge-warn" : "badge-bad"}`}>{Number(b.stock) > 0 ? `${num(b.stock)} restant(s)` : "Épuisé"}</span></div>
          )) : <p className="text-muted">Tous les livres ont un stock suffisant.</p>}
        </div>
      </div>
    </div>
    )}</AdminPage>
  );
}
