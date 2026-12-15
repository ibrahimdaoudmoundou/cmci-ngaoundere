"use client";
import type { ReactNode } from "react";
import { Empty } from "./ui";

export type Col<T> = [string, (x: T) => ReactNode, string?];

/** Tableau de gestion : colonnes, bouton « Modifier » par ligne, état vide. */
export function AdminTable<T extends { id: string }>({ list, cols, onEdit, empty, emptyText }: { list: T[]; cols: Col<T>[]; onEdit?: (x: T) => void; empty: string; emptyText?: ReactNode }) {
  if (!list.length) return <Empty title={empty}>{emptyText}</Empty>;
  return (
    <div className="tbl-box"><table className="tbl">
      <thead><tr>{cols.map(([h, , c]) => <th key={h} className={c}>{h}</th>)}{onEdit && <th className="print:hidden"><span className="sr-only">Actions</span></th>}</tr></thead>
      <tbody>{list.map((x) => (
        <tr key={x.id}>{cols.map(([h, f, c]) => <td key={h} className={c}>{f(x)}</td>)}
          {onEdit && <td className="text-right print:hidden"><button className="btn-ghost btn-sm" onClick={() => onEdit(x)}>Modifier</button></td>}</tr>))}</tbody>
    </table></div>
  );
}
