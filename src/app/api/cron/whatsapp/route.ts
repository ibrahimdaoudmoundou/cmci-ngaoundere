import { NextResponse } from "next/server";
import { fsList } from "@/lib/firebase-admin";
import { estDu, executer, pret, relais, statut, type Automatisme } from "@/lib/whatsapp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Appelé chaque matin par Vercel (vercel.json) : envoie les messages automatiques du jour. */
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== `Bearer ${secret}`) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  if (!pret()) return NextResponse.json({ ok: false, message: "WhatsApp non configuré" });
  // Réveille le relais chaque jour : la session WhatsApp reste liée au téléphone.
  if (statut().relais) await relais("/etat").catch(() => {});
  const autos = await fsList<Automatisme>("automatismes");
  const faits: { nom: string; total: number; reussis: number }[] = [];
  for (const a of autos.filter((x) => estDu(x))) {
    try { const r = await executer(a.id, a, "Messages automatiques"); faits.push({ nom: a.nom, total: r.total, reussis: r.reussis }); }
    catch (e) { faits.push({ nom: `${a.nom} (erreur : ${(e as Error).message})`, total: 0, reussis: 0 }); }
  }
  return NextResponse.json({ ok: true, faits });
}
