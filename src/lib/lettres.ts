/** Montant en toutes lettres (français), pour les reçus. */
const U = ["zéro", "un", "deux", "trois", "quatre", "cinq", "six", "sept", "huit", "neuf", "dix", "onze", "douze", "treize", "quatorze", "quinze", "seize", "dix-sept", "dix-huit", "dix-neuf"];
const D = ["", "", "vingt", "trente", "quarante", "cinquante", "soixante"];
function cent(n: number): string {
  if (n < 20) return U[n];
  if (n < 70) { const d = Math.floor(n / 10), u = n % 10; return D[d] + (u === 0 ? "" : u === 1 ? " et un" : "-" + U[u]); }
  if (n < 80) return n === 71 ? "soixante et onze" : "soixante-" + U[n - 60];
  if (n === 80) return "quatre-vingts";
  return "quatre-vingt-" + U[n - 80];
}
function mille(n: number): string {
  const c = Math.floor(n / 100), r = n % 100;
  let s = c === 0 ? "" : c === 1 ? "cent" : U[c] + " cent" + (r === 0 ? "s" : "");
  if (r) s += (s ? " " : "") + cent(r);
  return s;
}
export function enLettres(v: number): string {
  let n = Math.floor(Math.abs(v));
  if (n === 0) return "zéro";
  const parts: string[] = [];
  const unite: [number, string, string][] = [[1e9, "milliard", "milliards"], [1e6, "million", "millions"], [1e3, "mille", "mille"]];
  for (const [d, s, p] of unite) {
    const q = Math.floor(n / d);
    if (q) { parts.push(d === 1e3 ? (q === 1 ? "mille" : mille(q).replace(/cents$/, "cent") + " mille") : `${mille(q)} ${q > 1 ? p : s}`); n %= d; }
  }
  if (n) parts.push(mille(n));
  return parts.join(" ");
}
