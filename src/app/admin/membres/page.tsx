"use client";
import { useState } from "react";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { ImportButton, PrintButton, PrintHead } from "@/components/AdminTools";
import { Empty } from "@/components/ui";
import { exportEntity } from "@/lib/export";
import { ROLES, fshort, num, today } from "@/lib/format";
import type { Membre, WithId } from "@/lib/types";

const MOIS = ["janvier", "février", "mars", "avril", "mai", "juin", "juillet", "août", "septembre", "octobre", "novembre", "décembre"];

function Repartition({ list }: { list: WithId<Membre>[] }) {
  const group = (k: (m: Membre) => string) => {
    const o: Record<string, number> = {};
    list.forEach((m) => { const v = k(m) || "Non renseigné"; o[v] = (o[v] || 0) + 1; });
    return Object.entries(o).sort((a, b) => b[1] - a[1]);
  };
  const blocks: [string, [string, number][]][] = [
    ["Par centre", group((m) => m.centre || "")], ["Par fonction", group((m) => m.role || "")],
    ["Par situation", group((m) => m.statutSpi || "")], ["Hommes et femmes", group((m) => m.sexe || "")],
  ];
  if (!list.length) return <Empty title="Aucun membre actif">La répartition apparaîtra dès que le registre sera rempli.</Empty>;
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      {blocks.map(([t, rows]) => {
        const max = Math.max(1, ...rows.map((r) => r[1]));
        return (
          <div key={t} className="panel grid content-start gap-2.5"><h2 className="text-xl">{t}</h2>
            {rows.map(([k, n]) => (
              <div key={k} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_64px] items-center gap-3 text-sm">
                <span className="truncate">{k}</span>
                <div className="h-2.5 overflow-hidden rounded bg-surface-2"><div className="h-full rounded bg-green" style={{ width: `${(n / max) * 100}%` }} /></div>
                <span className="text-right font-mono">{n} <span className="text-muted">· {Math.round((n / list.length) * 100)}%</span></span>
              </div>))}
          </div>);
      })}
    </div>
  );
}

function Anniversaires({ list }: { list: WithId<Membre>[] }) {
  const [mois, setMois] = useState(Number(today().slice(5, 7)));
  const mm = String(mois).padStart(2, "0");
  const l = list.filter((m) => (m.naissance || "").slice(5, 7) === mm).sort((a, b) => String(a.naissance).slice(8).localeCompare(String(b.naissance).slice(8)));
  const sans = list.filter((m) => !m.naissance).length;
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        <label className="flex items-center gap-2 text-sm">Mois<select className="input w-auto" value={mois} onChange={(e) => setMois(Number(e.target.value))}>{MOIS.map((n, i) => <option key={n} value={i + 1}>{n}</option>)}</select></label>
        <PrintButton label="Imprimer la liste" />
        {sans > 0 && <span className="text-sm text-muted">{sans} membre(s) sans date de naissance.</span>}
      </div>
      <PrintHead title={`Anniversaires de ${MOIS[mois - 1]}`} />
      {l.length ? (
        <div className="tbl-box"><table className="tbl">
          <thead><tr><th>Jour</th><th>Nom</th><th>Centre</th><th>Téléphone</th><th className="num">Âge</th></tr></thead>
          <tbody>{l.map((m) => {
            const age = Number(today().slice(0, 4)) - Number(String(m.naissance).slice(0, 4));
            return <tr key={m.id}><td className="font-mono">{String(m.naissance).slice(8, 10)}/{mm}</td><td className="font-semibold">{m.nom}</td><td>{m.centre || "—"}</td><td className="font-mono">{m.tel || "—"}</td><td className="num">{age > 0 && age < 120 ? age : "—"}</td></tr>;
          })}</tbody>
        </table></div>
      ) : <Empty title={`Aucun anniversaire en ${MOIS[mois - 1]}`}>Renseignez la date de naissance dans la fiche des membres.</Empty>}
    </div>
  );
}

export default function Membres() {
  const { membres, centreNames, edit } = useAdmin();
  const [q, setQ] = useState(""); const [c, setC] = useState(""); const [r, setR] = useState(""); const [a, setA] = useState("Actif");
  const actifs = membres.filter((m) => (m.actif || "Actif") === "Actif");
  const list = membres.filter((m) => (!c || m.centre === c) && (!r || m.role === r) && (!a || (m.actif || "Actif") === a)
    && (!q || [m.nom, m.tel, m.quartier, m.profession].join(" ").toLowerCase().includes(q.toLowerCase())))
    .sort((x, y) => x.nom.localeCompare(y.nom));
  const h = list.filter((m) => m.sexe === "Homme").length;
  const tabs = [{ id: "registre", label: "Registre", count: membres.length }, { id: "anniversaires", label: "Anniversaires" }, { id: "repartition", label: "Répartition" }];
  const actions = <>
    <ImportButton entity="membres" />
    <button className="btn-ghost" onClick={() => exportEntity("membres", list)}>Exporter (Excel)</button>
    <button className="btn" onClick={() => edit("membres")}>Ajouter un membre</button>
  </>;
  return (
    <AdminPage title="Membres" description="Registre privé des fidèles : visible seulement par l'administration et le secrétariat." actions={actions} tabs={tabs}>
      {(tab) => tab === "anniversaires" ? <Anniversaires list={actifs} /> : tab === "repartition" ? <Repartition list={actifs} /> : (
        <div className="grid gap-4">
          <PrintHead title="Registre des membres" sub={[c || "Tous les centres", r || "Toutes fonctions", a || "Tous statuts"].join(" · ")} />
          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <input type="search" className="input flex-[1_1_240px]" placeholder="Rechercher : nom, téléphone, quartier…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un membre" />
            <select className="input w-auto" value={c} onChange={(e) => setC(e.target.value)} aria-label="Centre"><option value="">Tous les centres</option>{centreNames.map((n) => <option key={n}>{n}</option>)}</select>
            <select className="input w-auto" value={r} onChange={(e) => setR(e.target.value)} aria-label="Fonction"><option value="">Toutes les fonctions</option>{ROLES.map((n) => <option key={n}>{n}</option>)}</select>
            <select className="input w-auto" value={a} onChange={(e) => setA(e.target.value)} aria-label="Statut"><option value="">Tous statuts</option>{["Actif", "Inactif", "Transféré", "Décédé"].map((n) => <option key={n}>{n}</option>)}</select>
            <PrintButton label="Imprimer" />
          </div>
          <p className="text-sm text-muted">{num(list.length)} membre(s) affiché(s) · {h} homme(s), {list.length - h} femme(s)</p>
          {list.length ? (
            <div className="tbl-box"><table className="tbl">
              <thead><tr><th>Nom</th><th>Téléphone</th><th>Centre</th><th>Fonction</th><th>Quartier</th><th>Adhésion</th><th>Statut</th><th className="print:hidden" /></tr></thead>
              <tbody>{list.map((m) => (
                <tr key={m.id}>
                  <td className="font-semibold">{m.nom}</td><td className="whitespace-nowrap font-mono">{m.tel}</td><td>{m.centre || "—"}</td><td>{m.role}</td>
                  <td>{m.quartier}</td><td className="font-mono">{fshort(m.dateAdhesion)}</td>
                  <td><span className={`badge ${(m.actif || "Actif") === "Actif" ? "badge-ok" : ""}`}>{m.actif || "Actif"}</span></td>
                  <td className="text-right print:hidden"><button className="btn-ghost btn-sm" onClick={() => edit("membres", m)}>Modifier</button></td>
                </tr>))}</tbody>
            </table></div>
          ) : <Empty title={membres.length ? "Aucun membre ne correspond" : "Le registre des membres est vide"}>Ajoutez un membre, importez une liste Excel ou acceptez une inscription reçue en ligne.</Empty>}
        </div>
      )}
    </AdminPage>
  );
}
