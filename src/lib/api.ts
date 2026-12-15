"use client";
import { fbAuth } from "./firebase";

/** Appel d'une route serveur avec le jeton Firebase de la personne connectée. */
export async function api<T = Record<string, unknown>>(path: string, body?: unknown): Promise<T & { error?: string; message?: string }> {
  const t = await fbAuth().currentUser?.getIdToken();
  const r = await fetch(path, {
    method: body === undefined ? "GET" : "POST",
    headers: { "content-type": "application/json", ...(t ? { authorization: `Bearer ${t}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return r.json().catch(() => ({ error: "network", message: `Réponse inattendue (${r.status})` }));
}
