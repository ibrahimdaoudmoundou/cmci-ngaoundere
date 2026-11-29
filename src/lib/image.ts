/** Réduit une photo dans le navigateur et la renvoie en data URL JPEG (≈ 250 Ko max),
 *  pour la ranger directement dans Firestore quand Firebase Storage n'est pas activé. */
export async function compressImage(file: File, maxSide = 1280, maxBytes = 250_000): Promise<string> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = url; });
    let side = maxSide;
    for (let pass = 0; pass < 6; pass++) {
      const r = Math.min(1, side / Math.max(img.width, img.height));
      const c = document.createElement("canvas");
      c.width = Math.round(img.width * r); c.height = Math.round(img.height * r);
      const ctx = c.getContext("2d")!;
      ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      for (const q of [0.82, 0.72, 0.62]) {
        const d = c.toDataURL("image/jpeg", q);
        if (d.length * 0.75 <= maxBytes) return d;
      }
      side = Math.round(side * 0.75);
    }
    throw new Error("trop lourde");
  } finally { URL.revokeObjectURL(url); }
}
