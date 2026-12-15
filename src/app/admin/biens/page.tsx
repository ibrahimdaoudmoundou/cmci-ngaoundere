"use client";
import { doc, writeBatch } from "firebase/firestore";
import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { AdminPage, useAdmin } from "@/components/AdminShell";
import { ImportButton, PrintButton, PrintHead } from "@/components/AdminTools";
import { useToast } from "@/components/Providers";
import { Empty } from "@/components/ui";
import { exportEntity } from "@/lib/export";
import { fbDb } from "@/lib/firebase";
import { BIEN_CATS, fcfa, num, nowIso } from "@/lib/format";
import type { Bien, WithId } from "@/lib/types";

const val = (b: { valeur?: number; quantite?: number }) => (Number(b.valeur) || 0) * (Number(b.quantite) || 1);
const SITE = "https://cmcingaoundere.ibtech.click";

/** Étiquette d'inventaire : QR code (ouvre la fiche dans la gestion), code, désignation, emplacement. */
function Etiquette({ b }: { b: WithId<Bien> }) {
  const [svg, setSvg] = useState("");
  useEffect(() => {
    QRCode.toString(`${SITE}/admin/biens?code=${encodeURIComponent(b.code || b.id)}`, { type: "svg", margin: 0, errorCorrectionLevel: "M" })
      .then(setSvg).catch(() => setSvg(""));
  }, [b.code, b.id]);
  return (
    <div className="flex items-center gap-3 rounded-lg border border-line bg-white p-3 text-[#0C1E34] [break-inside:avoid]">
      <div className="h-[92px] w-[92px] flex-none [&>svg]:h-full [&>svg]:w-full" dangerouslySetInnerHTML={{ __html: svg }} role="img" aria-label={`QR code ${b.code}`} />
      <div className="min-w-0 leading-tight">
        <p className="text-[0.68rem] font-semibold text-[#52667E]">CMCI NGAOUNDÉRÉ</p>
        <p className="font-mono text-[1.15rem] font-bold">{b.code || "sans code"}</p>
        <p className="truncate text-[0.82rem]">{b.designation}</p>
        <p className="truncate text-[0.72rem] text-[#52667E]">{b.centre || "Siège"}{b.reference ? ` · ${b.reference}` : ""}</p>
      </div>
    </div>
  );
}

function Etiquettes({ list }: { list: WithId<Bien>[] }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const sans = list.filter((b) => !b.code);
  async function coder() {
    setBusy(true);
    try {
      let n = Math.max(0, ...list.map((x) => Number(String(x.code || "").replace(/\D/g, "")) || 0));
      const batch = writeBatch(fbDb());
      [...sans].sort((a, b) => a.designation.localeCompare(b.designation)).forEach((b) => { n++; batch.update(doc(fbDb(), "biens", b.id), { code: `CMCI-${String(n).padStart(4, "0")}`, maj: nowIso() }); });
      await batch.commit(); toast(`${sans.length} code(s) attribué(s)`);
    } catch { toast("Attribution impossible"); }
    setBusy(false);
  }
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2.5 print:hidden">
        <p className="max-w-[70ch] text-sm text-muted">Imprimez les étiquettes sur papier autocollant et collez-les sur chaque bien. En scannant le QR code avec un téléphone connecté à la gestion, on ouvre directement la fiche du bien.</p>
        {sans.length > 0 && <button className="btn-ghost" disabled={busy} onClick={coder}>Attribuer un code aux {sans.length} bien(s) sans code</button>}
        <PrintButton label="Imprimer les étiquettes" />
      </div>
      {list.length ? <div className="grid gap-3 [grid-template-columns:repeat(auto-fill,minmax(300px,1fr))] print:grid-cols-2">{list.map((b) => <Etiquette key={b.id} b={b} />)}</div>
        : <Empty title="Aucun bien à étiqueter">Les étiquettes apparaissent dès que l&apos;inventaire contient des biens.</Empty>}
    </div>
  );
}

function Table({ list, edit }: { list: WithId<Bien>[]; edit: (e: string, i?: object) => void }) {
  return (
    <div className="tbl-box"><table className="tbl">
      <thead><tr><th>Code</th><th>Désignation</th><th>Catégorie</th><th>Emplacement</th><th className="num">Qté</th><th className="num">Valeur unit.</th><th className="num">Valeur totale</th><th>État</th><th className="print:hidden" /></tr></thead>
      <tbody>{list.map((b) => (
        <tr key={b.id}>
          <td className="whitespace-nowrap font-mono text-sm">{b.code || "—"}</td>
          <td><span className="font-semibold">{b.designation}</span>{b.reference && <div className="font-mono text-xs text-muted">{b.reference}</div>}</td>
          <td>{b.categorie}</td><td>{b.centre}</td><td className="num">{num(b.quantite || 1)}</td><td className="num">{num(b.valeur)}</td><td className="num">{num(val(b))}</td>
          <td><span className={`badge ${b.etat === "Bon état" ? "badge-ok" : b.etat === "À réparer" ? "badge-warn" : "badge-bad"}`}>{b.etat}</span></td>
          <td className="text-right print:hidden"><button className="btn-ghost btn-sm" onClick={() => edit("biens", b)}>Modifier</button></td>
        </tr>))}</tbody>
    </table></div>
  );
}

export default function Biens() {
  const { biens, centreNames, edit } = useAdmin();
  const [q, setQ] = useState(""); const [cat, setCat] = useState(""); const [ce, setCe] = useState("");
  // Arrivée par un QR code : ?code=CMCI-0001 ouvre la fiche
  const [code, setCode] = useState<string | null>(null);
  useEffect(() => { setCode(new URLSearchParams(location.search).get("code")); }, []);
  useEffect(() => {
    if (!code || !biens.length) return;
    const b = biens.find((x) => x.code === code || x.id === code);
    if (b) { setQ(b.code || b.designation); edit("biens", b); }
    setCode(null);
  }, [code, biens, edit]);

  const tot = biens.reduce((s, b) => s + val(b), 0);
  const imm = biens.filter((b) => b.categorie === "Terrains et bâtiments").reduce((s, b) => s + val(b), 0);
  const rep = biens.filter((b) => b.etat === "À réparer" || b.etat === "Hors service");
  const list = biens.filter((b) => (!cat || b.categorie === cat) && (!ce || b.centre === ce)
    && (!q || [b.code, b.designation, b.reference, b.note].join(" ").toLowerCase().includes(q.toLowerCase())))
    .sort((a, b) => String(a.categorie).localeCompare(String(b.categorie)) || a.designation.localeCompare(b.designation));
  const tabs = [{ id: "inventaire", label: "Inventaire", count: biens.length }, { id: "etiquettes", label: "Étiquettes QR" }, { id: "reparer", label: "À réparer", count: rep.length }];
  const actions = <>
    <ImportButton entity="biens" />
    <button className="btn-ghost" onClick={() => exportEntity("biens", list)}>Exporter (Excel)</button>
    <button className="btn" onClick={() => edit("biens")}>Ajouter un bien</button>
  </>;
  return (
    <AdminPage title="Biens et inventaire" description="Terrains, bâtiments, sonorisation, instruments, véhicules et mobilier de l'église et de ses centres, avec leur valeur et leur état." actions={actions} tabs={tabs}>
      {(tab) => tab === "etiquettes" ? <Etiquettes list={list} /> : tab === "reparer" ? (
        <div className="grid gap-4"><PrintHead title="Biens à réparer ou hors service" />
          <div className="flex justify-end print:hidden"><PrintButton /></div>
          {rep.length ? <Table list={rep} edit={edit} /> : <Empty title="Rien à réparer">Tous les biens inventoriés sont en bon état.</Empty>}</div>
      ) : (
        <div className="grid gap-4">
          <PrintHead title="Inventaire des biens" sub={[cat || "Toutes catégories", ce || "Tous emplacements"].join(" · ")} />
          <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
            <div className="tile"><span className="text-sm text-muted">Valeur totale</span><span className="tile-v">{fcfa(tot)}</span></div>
            <div className="tile"><span className="text-sm text-muted">Terrains et bâtiments</span><span className="tile-v">{fcfa(imm)}</span></div>
            <div className="tile"><span className="text-sm text-muted">Biens inventoriés</span><span className="tile-v">{num(biens.length)}</span></div>
            <div className={`tile ${rep.length ? "border-warn" : ""}`}><span className="text-sm text-muted">À réparer / hors service</span><span className="tile-v">{num(rep.length)}</span></div>
          </div>
          <div className="flex flex-wrap items-center gap-2.5 print:hidden">
            <input type="search" className="input flex-[1_1_240px]" placeholder="Rechercher : code, désignation, référence…" value={q} onChange={(e) => setQ(e.target.value)} aria-label="Rechercher un bien" />
            <select className="input w-auto" value={cat} onChange={(e) => setCat(e.target.value)} aria-label="Catégorie"><option value="">Toutes les catégories</option>{BIEN_CATS.map((n) => <option key={n}>{n}</option>)}</select>
            <select className="input w-auto" value={ce} onChange={(e) => setCe(e.target.value)} aria-label="Emplacement"><option value="">Tous les emplacements</option>{["Siège", ...centreNames].map((n) => <option key={n}>{n}</option>)}</select>
            <PrintButton label="Imprimer l'inventaire" />
          </div>
          {list.length ? <Table list={list} edit={edit} /> : <Empty title="Aucun bien inventorié">Enregistrez terrains, bâtiments, sonorisation, instruments, véhicules et mobilier de l&apos;église.</Empty>}
        </div>
      )}
    </AdminPage>
  );
}
