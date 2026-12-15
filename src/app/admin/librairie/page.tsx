"use client";
import Link from "next/link";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { AdminTable } from "@/components/AdminTable";
import { fcfa, num } from "@/lib/format";

export default function Librairie() {
  const { livres, demandes, edit } = useAdmin();
  const cmd = demandes.filter((d) => d.type === "commande" && (d.statut === "en_attente" || d.statut === "confirme")).length;
  const valeur = livres.reduce((s, l) => s + (Number(l.prix) || 0) * (Number(l.stock) || 0), 0);
  const tabs = [{ id: "livres", label: "En vente", count: livres.filter((l) => l.visible !== false).length }, { id: "stock", label: "Stock faible", count: livres.filter((l) => Number(l.stock) <= 3).length }, { id: "masques", label: "Masqués", count: livres.filter((l) => l.visible === false).length }];
  return (
    <AdminPage title="Librairie" tabs={tabs}
      description={<>Livres proposés sur le site. Les fidèles réservent en ligne et paient au retrait ; {cmd ? <Link href="/admin/demandes?onglet=commande">{cmd} commande(s) à traiter</Link> : "aucune commande en cours"}. Stock en valeur : {fcfa(valeur)}.</>}
      actions={<button className="btn" onClick={() => edit("livres")}>Ajouter un livre</button>}>
      {(tab) => {
        const list = livres.filter((l) => tab === "stock" ? Number(l.stock) <= 3 : tab === "masques" ? l.visible === false : l.visible !== false).sort((a, b) => a.titre.localeCompare(b.titre));
        return <AdminTable list={list} onEdit={(x) => edit("livres", x)} empty={tab === "stock" ? "Aucun livre en stock faible" : "Aucun livre"} emptyText={tab === "livres" ? "Ajoutez les livres du frère Zach et les autres ouvrages vendus par l'église." : undefined}
          cols={[["Titre", (x) => <b className="font-semibold">{x.titre}</b>], ["Auteur", (x) => x.auteur || "—"], ["Prix", (x) => num(x.prix), "num"],
            ["Stock", (x) => <span className={Number(x.stock) <= 0 ? "text-bad" : Number(x.stock) <= 3 ? "text-warn" : ""}>{num(x.stock)}</span>, "num"]]} />;
      }}
    </AdminPage>
  );
}
