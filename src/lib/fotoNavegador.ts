// Compresión de fotos en el navegador (canvas). Solo para el front: el servidor solo valida (foto.ts).
import { FOTO_LADO, esFotoValida } from "./foto";

async function cargar(file: Blob): Promise<CanvasImageSource & { width: number; height: number }> {
  // createImageBitmap respeta la orientación de la cámara (EXIF) en los navegadores actuales
  if (typeof createImageBitmap === "function") {
    try {
      return await createImageBitmap(file);
    } catch {
      /* algunos formatos (HEIC en Chrome) fallan: se prueba con <img> */
    }
  }
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function dibujar(img: CanvasImageSource & { width: number; height: number }, lado: number): HTMLCanvasElement {
  const escala = Math.min(1, lado / Math.max(img.width, img.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(img.width * escala));
  canvas.height = Math.max(1, Math.round(img.height * escala));
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // fondo blanco para PNG con transparencia (JPEG no tiene alfa)
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas;
}

/**
 * Achica una foto a FOTO_LADO px y la comprime (WebP, o JPEG si el navegador no genera WebP)
 * bajando la calidad y el tamaño hasta que entre en FOTO_MAX.
 */
export async function comprimirFoto(file: Blob): Promise<string> {
  const img = await cargar(file);
  for (const lado of [FOTO_LADO, 240, 160]) {
    const canvas = dibujar(img, lado);
    for (const calidad of [0.6, 0.45, 0.3]) {
      let url = canvas.toDataURL("image/webp", calidad);
      // Safari no genera WebP y devuelve PNG (pesado): en ese caso, JPEG
      if (!url.startsWith("data:image/webp")) url = canvas.toDataURL("image/jpeg", calidad);
      if (esFotoValida(url)) return url;
    }
  }
  throw new Error("No se pudo achicar la foto.");
}
