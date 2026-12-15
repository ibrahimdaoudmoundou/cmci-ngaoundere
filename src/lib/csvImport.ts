import { ENTITIES, type Field } from "./entities";

/** Lit un CSV exporté d'Excel (séparateur ; ou ,, guillemets, BOM). */
export function parseCsv(text: string): string[][] {
  text = text.replace(/^﻿/, "");
  const first = text.split(/\r?\n/)[0] || "";
  const sep = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
  const rows: string[][] = []; let row: string[] = []; let cell = ""; let q = false;
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    if (q) {
      if (ch === '"') { if (text[i + 1] === '"') { cell += '"'; i++; } else q = false; }
      else cell += ch;
    } else if (ch === '"') q = true;
    else if (ch === sep) { row.push(cell); cell = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && text[i + 1] === "\n") i++;
      row.push(cell); cell = "";
      if (row.some((c) => c.trim() !== "")) rows.push(row);
      row = [];
    } else cell += ch;
  }
  row.push(cell); if (row.some((c) => c.trim() !== "")) rows.push(row);
  return rows;
}

export const norm = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/\(.*?\)/g, "").replace(/[^a-z0-9]/g, "");

function toDate(s: string): string {
  s = s.trim(); if (!s) return "";
  let m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/); if (m) return `${m[1]}-${m[2].padStart(2, "0")}-${m[3].padStart(2, "0")}`;
  m = s.match(/^(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})$/);
  if (m) { const y = m[3].length === 2 ? `20${m[3]}` : m[3]; return `${y}-${m[2].padStart(2, "0")}-${m[1].padStart(2, "0")}`; }
  return s;
}
function toNum(s: string): number | "" {
  const t = s.replace(/\s| | |fcfa/gi, "").replace(",", ".");
  if (!t) return ""; const n = Number(t); return Number.isFinite(n) ? n : "";
}

export interface ImportPlan { fields: (Field | null)[]; unknown: string[]; records: Record<string, unknown>[]; errors: string[] }

/** Associe les colonnes aux champs (par libellé ou clé) et convertit chaque ligne. */
export function planImport(entity: string, rows: string[][]): ImportPlan {
  const E = ENTITIES[entity];
  const [head = [], ...body] = rows;
  const fields = head.map((h) => {
    const n = norm(h);
    return E.fields.find((f) => f.t !== "image" && (norm(f.l) === n || norm(f.k) === n)) || null;
  });
  const unknown = head.filter((_, i) => !fields[i] && head[i].trim());
  const errors: string[] = []; const records: Record<string, unknown>[] = [];
  body.forEach((r, li) => {
    const o: Record<string, unknown> = {};
    fields.forEach((f, i) => {
      if (!f) return; const raw = (r[i] ?? "").trim();
      if (f.t === "number") o[f.k] = toNum(raw);
      else if (f.t === "date") o[f.k] = toDate(raw);
      else if (f.t === "tags") {
        const opts = (Array.isArray(f.o) ? f.o : []).map((x) => (typeof x === "string" ? x : x.v));
        o[f.k] = raw.split(/[,|/+]/).map((x) => x.trim()).filter(Boolean).map((x) => opts.find((v) => norm(v).startsWith(norm(x).slice(0, 8))) || x);
      }
      else if (f.t === "bool") o[f.k] = !/^(non|false|0|masqu|brouillon|pas)/i.test(raw);
      else if (entity === "finances" && f.k === "type") o[f.k] = /sort|d[ée]pense|out/i.test(raw) ? "sortie" : "entree";
      else o[f.k] = raw;
    });
    const missing = E.fields.filter((f) => f.req && (o[f.k] === "" || o[f.k] === undefined)).map((f) => f.l);
    if (missing.length) errors.push(`Ligne ${li + 2} ignorée : ${missing.join(", ")} manquant(s).`);
    else records.push(o);
  });
  return { fields, unknown, records, errors };
}
