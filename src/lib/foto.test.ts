import { describe, expect, it } from "vitest";
import { FOTO_MAX, esFotoValida } from "./foto";
import { normalizeProduct } from "./model";

const chica = "data:image/webp;base64,UklGRhoAAABXRUJQVlA4TA0AAAAvAAAAEAcQERGIiP4HAA==";

describe("fotos de productos", () => {
  it("acepta solo data URLs de imagen chicas", () => {
    expect(esFotoValida(chica)).toBe(true);
    expect(esFotoValida("data:image/jpeg;base64,/9j/4AAQ")).toBe(true);
    expect(esFotoValida("https://ejemplo.com/foto.jpg")).toBe(false);
    expect(esFotoValida("data:image/svg+xml;base64,PHN2Zz4=")).toBe(false); // SVG puede traer scripts
    expect(esFotoValida(`data:image/webp;base64,${"A".repeat(FOTO_MAX)}`)).toBe(false);
    expect(esFotoValida(null)).toBe(false);
  });

  it("el producto conserva una foto válida y descarta una inválida", () => {
    const base = { id: "x", name: "Maceta", profile: { name: "P" } };
    expect(normalizeProduct({ ...base, foto: chica })!.foto).toBe(chica);
    expect(normalizeProduct({ ...base, foto: "javascript:alert(1)" })!.foto).toBeNull();
    expect(normalizeProduct(base)!.foto).toBeNull(); // productos de antes: sin foto
    expect(normalizeProduct(base)!.manual).toBe(false);
    expect(normalizeProduct({ ...base, manual: true })!.manual).toBe(true);
  });
});
