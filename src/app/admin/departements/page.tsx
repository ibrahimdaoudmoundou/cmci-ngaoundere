"use client";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { Empty } from "@/components/ui";
import { parseLignes } from "@/lib/sort";

export default function AdminDepartements() {
  const { departements, edit } = useAdmin();
  const list = [...departements].sort((a, b) => (Number(a.ordre) || 99) - (Number(b.ordre) || 99) || a.nom.localeCompare(b.nom));
  return (
    <AdminPage title="Départements" description={<>Pour chaque département : le responsable, son adjoint et son programme. Une activité par ligne : <code className="font-mono">Samedi | 15 h | Répétition | Église centrale</code>.</>} actions={<button className="btn" onClick={() => edit("departements")}>Ajouter un département</button>}>
      {list.length ? (
        <div className="grid gap-3 md:grid-cols-2">
          {list.map((d) => (
            <div key={d.id} className="grid gap-2 rounded-xl border border-line bg-surface p-4">
              <div className="flex items-start justify-between gap-3">
                <div><h3 className="text-lg">{d.nom}</h3><p className="text-sm text-muted">Responsable : {d.responsable || <span className="text-warn">à désigner</span>}{d.adjoint ? ` · Adjoint(e) : ${d.adjoint}` : ""}</p></div>
                <button className="btn-ghost btn-sm" onClick={() => edit("departements", d)}>Modifier</button>
              </div>
              <p className="text-xs text-muted">{parseLignes(d.programmes).length} activité(s) au programme{d.nom_en ? " · version anglaise" : ""}</p>
            </div>
          ))}
        </div>
      ) : <Empty title="Aucun département">Ajoutez les départements ou installez les données de départ depuis « Site et vision ».</Empty>}
    </AdminPage>
  );
}
