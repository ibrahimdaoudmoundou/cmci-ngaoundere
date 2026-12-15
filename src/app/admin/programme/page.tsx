"use client";
import Link from "next/link";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { AdminTable } from "@/components/AdminTable";
import { PrintButton, PrintHead } from "@/components/AdminTools";
import { ExampleBadge } from "@/components/ui";
import { fshort, today } from "@/lib/format";
import { sortProgramme } from "@/lib/sort";

export default function Programme() {
  const { programme, edit } = useAdmin();
  const all = sortProgramme(programme, true);
  const hebdo = all.filter((p) => !p.date), evts = all.filter((p) => p.date && p.date >= today()), passes = all.filter((p) => p.date && p.date < today()).reverse();
  const tabs = [{ id: "semaine", label: "Chaque semaine", count: hebdo.length }, { id: "evenements", label: "Événements à venir", count: evts.length }, { id: "passes", label: "Événements passés", count: passes.length }];
  return (
    <AdminPage title="Programme" tabs={tabs}
      description={<>Les réunions de chaque semaine et les événements (conventions, retraites, croisades, Traversée) affichés sur la page <Link href="/programme">Vie de l&apos;église</Link>.</>}
      actions={<><PrintButton label="Imprimer" /><button className="btn-ghost" onClick={() => edit("programme", { jour: "", date: today(), centre: "Église centrale" })}>Ajouter un événement</button><button className="btn" onClick={() => edit("programme")}>Ajouter une réunion hebdomadaire</button></>}>
      {(tab) => {
        const list = tab === "evenements" ? evts : tab === "passes" ? passes : hebdo;
        return <>
          <PrintHead title={tabs.find((t) => t.id === tab)?.label || "Programme"} />
          <AdminTable list={list} onEdit={(x) => edit("programme", x)} empty={tab === "semaine" ? "Aucune réunion hebdomadaire" : "Aucun événement"}
            emptyText="Ajoutez une activité ou importez le contenu de l'église (Site et vision)."
            cols={[
              ["Quand", (x) => <span className="whitespace-nowrap font-mono text-sm">{x.date ? fshort(x.date) : x.jour}</span>],
              ["Heure", (x) => <span className="whitespace-nowrap font-mono text-sm">{x.heure}{x.heureFin ? ` – ${x.heureFin}` : ""}</span>],
              ["Activité", (x) => <><b className="font-semibold">{x.titre}</b><ExampleBadge show={x.exemple} />{x.description && <div className="line-clamp-1 text-xs text-muted">{x.description}</div>}</>],
              ["Lieu", (x) => x.lieu || x.centre || "—"],
            ]} />
        </>;
      }}
    </AdminPage>
  );
}
