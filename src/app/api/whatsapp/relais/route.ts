import { NextResponse } from "next/server";
import { caller } from "@/lib/firebase-admin";
import { relais, statut } from "@/lib/whatsapp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 60;

async function garde(req: Request) {
  if (!statut().relais) return NextResponse.json({ error: "not_configured", message: "Le relais WhatsApp n'est pas encore configuré (RELAIS_URL et RELAIS_SECRET)." }, { status: 503 });
  const c = await caller(req);
  if (!c?.secretariat) return NextResponse.json({ error: "forbidden", message: "Réservé au secrétariat et à l'administration." }, { status: 403 });
  return null;
}

/** État du relais : connecté, numéro, QR code à scanner, envoi en cours. */
export async function GET(req: Request) {
  const g = await garde(req); if (g) return g;
  try { return NextResponse.json(await relais("/etat")); }
  catch { return NextResponse.json({ etat: "injoignable", message: "Le relais ne répond pas (il se réveille peut-être : réessayez dans une minute)." }); }
}

/** Connexion (affiche un QR code) ou déconnexion du téléphone de l'église. */
export async function POST(req: Request) {
  const g = await garde(req); if (g) return g;
  const { action } = (await req.json().catch(() => ({}))) as { action?: string };
  if (action !== "connexion" && action !== "deconnexion") return NextResponse.json({ error: "bad_request" }, { status: 400 });
  try { return NextResponse.json(await relais(`/${action}`, "POST")); }
  catch { return NextResponse.json({ etat: "injoignable", message: "Le relais ne répond pas : réessayez dans une minute." }); }
}
