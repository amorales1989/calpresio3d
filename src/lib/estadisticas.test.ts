import { describe, expect, it } from "vitest";
import { enPeriodo, resumir } from "./estadisticas";
import { itemLibre } from "./items";
import { defaultPiece, defaultProfile, type Product } from "./model";
import { cambiarEstado, crearPedido, emptyInput, type Estado, type Pedido } from "./pedidos";

const HOY = "2026-11-15";
const prod: Product = {
  id: "maceta",
  name: "Maceta",
  material: "",
  description: "",
  foto: null,
  manual: false,
  createdAt: "2026-11-01T12:00:00.000Z",
  piece: { ...defaultPiece(), insumos: 100 },
  profile: defaultProfile(),
  results: { horas: 0, material: 0, luz: 0, desgaste: 0, error: 0, costo: 900, insumos: 130, total: 3000, precioML: 0 },
};

let n = 0;
function pedido(estado: Estado, items: ReturnType<typeof itemLibre>[], fecha = "2026-11-10T15:00:00.000Z"): Pedido {
  n++;
  const p = crearPedido({ ...emptyInput(), clienteNombre: "Ana", items }, { id: `p${n}`, numero: n, eventoId: `c${n}`, origen: { tipo: "manual" }, datosCalculo: null }, fecha);
  if (estado === "pendiente") return p;
  return cambiarEstado(p, estado, { eventoIds: [`a${n}`, `b${n}`], tuEmail: "", simulado: true, avisar: false }, fecha).pedido;
}

describe("estadísticas", () => {
  it("suma solo terminados y entregados, con costo y ganancia", () => {
    const pedidos = [
      pedido("terminado", [itemLibre({ productoId: "maceta", descripcion: "Maceta", cantidad: 2, precioUnitario: 3000, costoUnitario: 1000 })]),
      pedido("entregado", [
        itemLibre({ productoId: "maceta", descripcion: "Maceta", cantidad: 1, precioUnitario: 2500, costoUnitario: 1000 }),
        itemLibre({ descripcion: "Envío", cantidad: 1, precioUnitario: 500 }),
      ]),
      pedido("pendiente", [itemLibre({ descripcion: "No cuenta", cantidad: 1, precioUnitario: 99999, costoUnitario: 1 })]),
    ];
    const [r] = resumir(pedidos, [prod], "todo", HOY);
    expect(r).toMatchObject({ pedidos: 2, unidades: 4, facturado: 9000, costo: 3000, ganancia: 6000, margen: 66.67, itemsSinCosto: 1 });
    expect(r.porProducto[0]).toMatchObject({ nombre: "Maceta", unidades: 3, facturado: 8500, costo: 3000, ganancia: 5500 });
  });

  it("los pedidos viejos sin costo guardado usan el costo del producto", () => {
    const viejo = pedido("entregado", [itemLibre({ productoId: "maceta", descripcion: "Maceta", cantidad: 2, precioUnitario: 3000 })]);
    const [r] = resumir([viejo], [prod], "todo", HOY);
    expect(r).toMatchObject({ costo: 2000, ganancia: 4000, itemsSinCosto: 0 }); // 900 + 100 de insumos sin el 30 %
  });

  it("filtra por período según la fecha en que se terminó", () => {
    expect(enPeriodo("2026-11-02", "mes", HOY)).toBe(true);
    expect(enPeriodo("2026-10-31", "mes", HOY)).toBe(false);
    expect(enPeriodo("2026-10-31", "mes_anterior", HOY)).toBe(true);
    expect(enPeriodo("2025-12-20", "mes_anterior", "2026-01-10")).toBe(true);
    expect(enPeriodo("2025-12-20", "anio", HOY)).toBe(false);
    const viejo = pedido("terminado", [itemLibre({ descripcion: "X", cantidad: 1, precioUnitario: 100, costoUnitario: 10 })], "2026-09-01T12:00:00.000Z");
    expect(resumir([viejo], [], "mes", HOY)).toEqual([]);
    expect(resumir([viejo], [], "todo", HOY)).toHaveLength(1);
  });
});
