// Estadísticas de pedidos terminados y entregados: facturación, costo y ganancia (sin React).
import { round2 } from "./calc";
import type { Currency } from "./data";
import { subtotalItem, type Item } from "./items";
import { costoProducto, type Product } from "./model";
import { hoyISO, type Estado, type Pedido } from "./pedidos";

/** Pedidos que cuentan como vendidos. */
export const ESTADOS_VENDIDOS: readonly Estado[] = ["terminado", "entregado"];

export type Periodo = "mes" | "mes_anterior" | "anio" | "todo";

export const PERIODO_LABEL: Record<Periodo, string> = {
  mes: "Este mes",
  mes_anterior: "Mes pasado",
  anio: "Este año",
  todo: "Todo",
};

/** Fecha en que el pedido quedó listo ("AAAA-MM-DD", hora local). */
export function fechaVenta(p: Pick<Pedido, "terminadoAt" | "actualizadoAt">): string {
  return hoyISO(new Date(p.terminadoAt ?? p.actualizadoAt));
}

export function enPeriodo(fecha: string, periodo: Periodo, hoy = hoyISO()): boolean {
  if (periodo === "todo") return true;
  const [y, m] = hoy.split("-").map(Number);
  if (periodo === "anio") return fecha.startsWith(`${y}-`);
  if (periodo === "mes") return fecha.startsWith(hoy.slice(0, 8));
  const prev = m === 1 ? `${y - 1}-12-` : `${y}-${String(m - 1).padStart(2, "0")}-`;
  return fecha.startsWith(prev);
}

/**
 * Costo de una unidad del ítem. Los ítems nuevos lo guardan al crearse; para los pedidos de antes
 * se usa el producto (si todavía existe) o los datos de la calculadora del pedido.
 */
export function costoUnitarioItem(i: Item, p: Pedido, productos: Map<string, Product>): number | null {
  if (i.costoUnitario !== null) return i.costoUnitario;
  const prod = i.productoId ? productos.get(i.productoId) : undefined;
  if (prod) return costoProducto(prod);
  if (p.datosCalculo && p.items.length === 1) return p.datosCalculo.results.costo + p.datosCalculo.piece.insumos;
  return null;
}

export interface FilaProducto {
  clave: string;
  nombre: string;
  unidades: number;
  facturado: number;
  costo: number;
  ganancia: number;
}

export interface Resumen {
  moneda: Currency;
  pedidos: number;
  unidades: number;
  facturado: number;
  costo: number;
  ganancia: number;
  /** Ganancia / facturado, en %. */
  margen: number;
  /** Ítems sin costo conocido (envíos, ítems libres): su precio cuenta entero como ganancia. */
  itemsSinCosto: number;
  porProducto: FilaProducto[];
}

/** Un resumen por moneda (casi siempre uno solo), ordenado por facturación. */
export function resumir(pedidos: Pedido[], productos: Product[], periodo: Periodo, hoy = hoyISO()): Resumen[] {
  const prods = new Map(productos.map((p) => [p.id, p]));
  const porMoneda = new Map<Currency, Resumen & { filas: Map<string, FilaProducto> }>();

  for (const p of pedidos) {
    if (!ESTADOS_VENDIDOS.includes(p.estado) || !enPeriodo(fechaVenta(p), periodo, hoy)) continue;
    let r = porMoneda.get(p.moneda);
    if (!r) {
      r = { moneda: p.moneda, pedidos: 0, unidades: 0, facturado: 0, costo: 0, ganancia: 0, margen: 0, itemsSinCosto: 0, porProducto: [], filas: new Map() };
      porMoneda.set(p.moneda, r);
    }
    r.pedidos++;
    for (const i of p.items) {
      const venta = subtotalItem(i);
      const cu = costoUnitarioItem(i, p, prods);
      const costo = cu === null ? 0 : cu * i.cantidad;
      if (cu === null) r.itemsSinCosto++;
      r.unidades += i.cantidad;
      r.facturado += venta;
      r.costo += costo;

      const clave = i.productoId ?? `libre:${i.descripcion.trim().toLowerCase()}`;
      const fila = r.filas.get(clave) ?? { clave, nombre: prods.get(i.productoId ?? "")?.name ?? i.descripcion, unidades: 0, facturado: 0, costo: 0, ganancia: 0 };
      fila.unidades += i.cantidad;
      fila.facturado += venta;
      fila.costo += costo;
      r.filas.set(clave, fila);
    }
  }

  return [...porMoneda.values()]
    .map(({ filas, ...r }) => {
      const ganancia = r.facturado - r.costo;
      return {
        ...r,
        facturado: round2(r.facturado),
        costo: round2(r.costo),
        ganancia: round2(ganancia),
        margen: r.facturado > 0 ? round2((ganancia / r.facturado) * 100) : 0,
        porProducto: [...filas.values()]
          .map((f) => ({ ...f, facturado: round2(f.facturado), costo: round2(f.costo), ganancia: round2(f.facturado - f.costo) }))
          .sort((a, b) => b.facturado - a.facturado),
      };
    })
    .sort((a, b) => b.facturado - a.facturado);
}
