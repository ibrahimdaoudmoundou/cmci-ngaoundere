"use client";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { AdminTable } from "@/components/AdminTable";
import { ImportButton } from "@/components/AdminTools";
import { ExampleBadge } from "@/components/ui";
import { num } from "@/lib/format";
import { sortPasteurs } from "@/lib/sort";

export default function Pasteurs() {
  const { pasteurs, centres, edit } = useAdmin();
  const tabs = [{ id: "pasteurs", label: "Pasteurs et responsables", count: pasteurs.length }, { id: "centres", label: "Centres de quartier", count: centres.length }];
  const fid = centres.reduce((s, c) => s + (Number(c.fideles) || 0), 0);
  return (
    <AdminPage title="Pasteurs et centres" tabs={tabs}
      description="Les pasteurs que les fidèles peuvent rencontrer et les centres de l'église dans les quartiers de Ngaoundéré. Le téléphone d'un pasteur reste interne : il sert à transmettre les rendez-vous."
      actions={<><ImportButton entity="pasteurs" label="Compléter depuis Excel" /><button className="btn-ghost" onClick={() => edit("centres")}>Ajouter un centre</button><button className="btn" onClick={() => edit("pasteurs")}>Ajouter un pasteur</button></>}>
      {(tab) => tab === "centres" ? <>
        <p className="text-sm text-muted">{num(centres.length)} centres · environ {num(fid)} fidèles. Pour placer un centre sur la carte : Google Maps, appui long sur le lieu, copiez les deux nombres.</p>
        <AdminTable list={[...centres].sort((a, b) => (Number(b.fideles) || 0) - (Number(a.fideles) || 0))} onEdit={(x) => edit("centres", x)} empty="Aucun centre"
          emptyText="Importez le contenu de l'église depuis « Site et vision »."
          cols={[
            ["Centre", (x) => <b className="font-semibold">{x.nom}</b>], ["Responsable", (x) => x.responsable || <span className="text-warn">à désigner</span>],
            ["Fidèles", (x) => (x.fideles ? num(x.fideles) : "—"), "num"], ["Contact", (x) => <span className="font-mono text-sm">{x.tel || "—"}</span>],
            ["Carte", (x) => x.lat !== "" && x.lat != null ? <span className={`badge ${x.approx ? "badge-warn" : "badge-ok"}`}>{x.approx ? "approx." : "vérifiée"}</span> : <span className="text-muted">non placé</span>],
          ]} />
      </> : (
        <AdminTable list={sortPasteurs(pasteurs)} onEdit={(x) => edit("pasteurs", x)} empty="Aucun pasteur"
          emptyText="Importez le contenu de l'église depuis « Site et vision »."
          cols={[
            ["Nom", (x) => <><b className="font-semibold">{x.nom}</b><ExampleBadge show={x.exemple} /></>], ["Titre", (x) => x.titre], ["Centre", (x) => x.centre],
            ["Téléphone interne", (x) => x.tel ? <span className="font-mono text-sm">{x.tel}</span> : <span className="text-warn">à compléter</span>],
            ["Rendez-vous", (x) => (x.rdv === false ? "Non" : "Oui")], ["Photo", (x) => (x.photo ? "Oui" : <span className="text-muted">—</span>)],
          ]} />
      )}
    </AdminPage>
  );
}
