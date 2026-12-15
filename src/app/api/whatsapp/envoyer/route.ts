import { NextResponse } from "next/server";
import { caller } from "@/lib/firebase-admin";
import { dedoublonner, waNumber, type Destinataire } from "@/lib/whatsapp";
import { envoyerListe, pret } from "@/lib/whatsapp-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 300;

/** Envoi d'un message à une liste de destinataires (secrétariat ou administrateur). */
export async function POST(req: Request) {
  if (!pret()) return NextResponse.json({ error: "not_configured", message: "WhatsApp Business n'est pas encore configuré sur le site." }, { status: 503 });
  const c = await caller(req);
  if (!c?.secretariat) return NextResponse.json({ error: "forbidden", message: "Réservé au secrétariat et à l'administration." }, { status: 403 });
  let b: { titre?: string; message?: string; destinataires?: Destinataire[] };
  try { b = await req.json(); } catch { return NextResponse.json({ error: "bad_request" }, { status: 400 }); }
  const message = String(b.message || "").trim();
  if (message.length < 3 || message.length > 1000) return NextResponse.json({ error: "bad_request", message: "Le message doit faire entre 3 et 1 000 caractères." }, { status: 400 });
  const liste = dedoublonner((b.destinataires || []).map((d) => ({ nom: String(d.nom || "").slice(0, 80), tel: waNumber(d.tel) || "", source: String(d.source || "") })).filter((d) => d.tel));
  if (!liste.length) return NextResponse.json({ error: "bad_request", message: "Aucun numéro valide." }, { status: 400 });
  if (liste.length > 500) return NextResponse.json({ error: "bad_request", message: "500 destinataires au plus par envoi." }, { status: 400 });
  const r = await envoyerListe(liste, message, { titre: String(b.titre || "Message").slice(0, 120), par: c.nom, source: "manuel" });
  return NextResponse.json(r);
}
