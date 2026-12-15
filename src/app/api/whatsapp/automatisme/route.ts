import { NextResponse } from "next/server";
import { caller, fsGet } from "@/lib/firebase-admin";
import { executer, pret, type Automatisme } from "@/lib/whatsapp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Exécute tout de suite un message automatique (bouton « Envoyer maintenant » de la gestion). */
export async function POST(req: Request) {
  if (!pret()) return NextResponse.json({ error: "not_configured", message: "WhatsApp Business n'est pas encore configuré sur le site." }, { status: 503 });
  const c = await caller(req);
  if (!c?.secretariat) return NextResponse.json({ error: "forbidden", message: "Réservé au secrétariat et à l'administration." }, { status: 403 });
  const { id } = (await req.json().catch(() => ({}))) as { id?: string };
  if (!id || !/^[\w-]{1,64}$/.test(id)) return NextResponse.json({ error: "bad_request" }, { status: 400 });
  const a = await fsGet<Automatisme>(`automatismes/${id}`);
  if (!a) return NextResponse.json({ error: "not_found", message: "Message automatique introuvable." }, { status: 404 });
  return NextResponse.json(await executer(id, { ...a, actif: true }, c.nom));
}
