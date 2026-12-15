import { NextResponse } from "next/server";
import { caller } from "@/lib/firebase-admin";
import { statut } from "@/lib/whatsapp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** État de la configuration WhatsApp (sans jamais renvoyer de secret). */
export async function GET(req: Request) {
  const s = statut();
  if (!s.cle) return NextResponse.json({ ...s, connecte: false });
  const c = await caller(req);
  if (!c?.secretariat) return NextResponse.json({ error: "forbidden" }, { status: 403 });
  return NextResponse.json({ ...s, connecte: true });
}
