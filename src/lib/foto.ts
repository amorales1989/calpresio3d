// Fotos de productos: límites y validación (front y servidor). La compresión está en fotoNavegador.ts.

/** Lado más largo de la foto guardada, en píxeles. */
export const FOTO_LADO = 320;
/** Tamaño máximo de la foto guardada (data URL), en caracteres (~bytes). */
export const FOTO_MAX = 30_000;

const FOTO_RE = /^data:image\/(webp|jpeg|png);base64,[A-Za-z0-9+/]+=*$/;

/** Solo se aceptan data URLs de imagen chicas (lo que genera comprimirFoto). */
export const esFotoValida = (v: unknown): v is string => typeof v === "string" && v.length <= FOTO_MAX && FOTO_RE.test(v);
