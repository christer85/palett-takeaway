"use client";

/**
 * Krymper et bilde i nettleseren før opplasting (maks 1600 px, JPEG 0,82).
 * Fjerner samtidig EXIF-data (posisjon o.l.) fordi bildet tegnes på nytt.
 * Faller tilbake til originalfila hvis nettleseren ikke kan lese formatet (f.eks. HEIC utenfor Safari).
 */
export async function shrinkImage(file: File, max = 1600, quality = 0.82): Promise<{ blob: Blob; type: string; name: string }> {
  if (!file.type.startsWith("image/")) return { blob: file, type: file.type, name: file.name };
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, max / Math.max(bitmap.width, bitmap.height));
    const w = Math.round(bitmap.width * scale);
    const h = Math.round(bitmap.height * scale);
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, w, h);
    bitmap.close();
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, "image/jpeg", quality));
    if (!blob) throw new Error("toBlob");
    return { blob, type: "image/jpeg", name: file.name.replace(/\.[^.]+$/, "") + ".jpg" };
  } catch {
    return { blob: file, type: file.type, name: file.name };
  }
}
