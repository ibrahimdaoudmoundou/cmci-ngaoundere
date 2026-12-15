"use client";
import { useState } from "react";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { ImportButton, PrintButton, PrintHead } from "@/components/AdminTools";
import { Empty } from "@/components/ui";
import { exportEntity } from "@/lib/export";
import { num } from "@/lib/format";

const TABS: [string, string, string][] = [
  ["tous", "Tous", ""], ["missionnaires", "Candidats missionnaires", "Candidat missionnaire"],
  ["equipes", "Chefs d'équipe", "Chef d'équipe d'évangélisation"], ["intercesseurs", "Intercesseurs", "Intercesseur"],
];

export default function Ouvriers() {
  const { ouvriers, edit } = useAdmin();
  const [q, setQ] = useState(""); const [loc, setLoc] = useState("");
  const localites = [...new Set(ouvriers.map((o) => o.localite || "").filter(Boolean))].sort((a, b) => a.localeCompare(b));
  const tabs = [...TABS.map(([id, label, g]) => ({ id, label, count: g ? ouvriers.filter((o) => o.groupes?.includes(g)).length : ouvriers.length })), { id: "localites", label: "Par localité" }];
  const actions = <>
    <ImportButton entity="ouvriers" />
    <button className="btn-ghost" onClick={() => exportEntity("ouvriers", ouvriers)}>Exporter (Excel)</button>
    <button className="btn" onClick={() => edit("ouvriers")}>Ajouter un ouvrier</button>
  </>;
  return (
    <AdminPage title="Ouvriers et missionnaires" actions={actions} tabs={tabs}
      description="Candidats missionnaires, chefs d'équipe d'évangélisation et frères et sœurs engagés dans l'intercession, à Ngaoundéré et dans les localités. Registre privé.">
      {(tab) => {
        if (tab === "localites") {
          const rows = localites.map((l) => [l, ouvriers.filter((o) => o.localite === l)] as const).sort((a, b) => b[1].length - a[1].length);
          const max = Math.max(1, ...rows.map((r) => r[1].length));
          return rows.length ? (
            <div className="panel grid gap-2.5"><h2 className="text-xl">Ouvriers par localité</h2>
              {rows.map(([l, list]) => (
                <div key={l} className="grid grid-cols-[minmax(0,150px)_minmax(0,1fr)_40px] items-center gap-3 text-sm">
                  <span className="truncate">{l}</span><div className="h-2.5 overflow-hidden rounded bg-surface-2"><div className="h-full rounded bg-green" style={{ width: `${(list.length / max) * 100}%` }} /></div><span className="text-right font-mono">{list.length}</span>
                </div>))}
            </div>) : <Empty title="Aucun ouvrier enregistré">Importez la liste Excel des candidats missionnaires ou ajoutez-les un par un.</Empty>;
        }
        const g = TABS.find((t) => t[0] === tab)?.[2] || "";
        const list = ouvriers.filter((o) => (!g || o.groupes?.includes(g)) && (!loc || o.localite === loc)
          && (!q || [o.nom, o.tel, o.tel2, o.localite].join(" ").toLowerCase().includes(q.toLowerCase())))
          .sort((a, b) => a.nom.localeCompare(b.nom));
        return (
          <div className="grid gap-4">
            <PrintHead title={TABS.find((t) => t[0] === tab)?.[1] || "Ouvriers"} sub={loc || "Toutes les localités"} />
            <div className="flex flex-wrap items-center gap-2.5 print:hidden">
              <input type="search" className="input flex-[1_1_240px]" placeholder="Rechercher : nom, téléphone, localité…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un ouvrier" />
              <select className="input w-auto" value={loc} onChange={(e) => setLoc(e.target.value)} aria-label="Localité"><option value="">Toutes les localités</option>{localites.map((n) => <option key={n}>{n}</option>)}</select>
              <PrintButton label="Imprimer" />
            </div>
            <p className="text-sm text-muted">{num(list.length)} personne(s)</p>
            {list.length ? (
              <div className="tbl-box"><table className="tbl">
                <thead><tr><th>Nom</th><th>Localité</th><th className="num">Conversion</th><th>Téléphone</th><th>Groupes</th><th className="print:hidden" /></tr></thead>
                <tbody>{list.map((o) => (
                  <tr key={o.id}>
                    <td className="font-semibold">{o.nom}</td><td>{o.localite || "—"}</td><td className="num">{o.conversion || "—"}</td>
                    <td className="whitespace-nowrap font-mono">{[o.tel, o.tel2].filter(Boolean).join(" · ") || "—"}</td>
                    <td><div className="flex flex-wrap gap-1">{(o.groupes || []).map((x) => <span key={x} className="badge badge-gold">{x}</span>)}</div></td>
                    <td className="text-right print:hidden"><button className="btn-ghost btn-sm" onClick={() => edit("ouvriers", o)}>Modifier</button></td>
                  </tr>))}</tbody>
              </table></div>
            ) : <Empty title={ouvriers.length ? "Personne dans cette liste" : "Le registre des ouvriers est vide"}>Importez la liste Excel fournie (ouvriers-a-importer.csv) ou ajoutez les personnes une par une.</Empty>}
          </div>
        );
      }}
    </AdminPage>
  );
}
