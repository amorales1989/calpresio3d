import { useMemo, useState } from "react";
import { formatMoney } from "../lib/calc";
import { CURRENCY_SYMBOLS } from "../lib/data";
import { PERIODO_LABEL, resumir, type Periodo, type Resumen } from "../lib/estadisticas";
import type { Product } from "../lib/model";
import type { Pedido } from "../lib/pedidos";
import { Section } from "./Section";

const PERIODOS = Object.keys(PERIODO_LABEL) as Periodo[];

export function EstadisticasSection({ pedidos, products }: { pedidos: Pedido[]; products: Product[] }) {
  const [periodo, setPeriodo] = useState<Periodo>("mes");
  const resumenes = useMemo(() => resumir(pedidos, products, periodo), [pedidos, products, periodo]);

  return (
    <Section title="Estadísticas" description="Pedidos terminados y entregados: cuánto facturaste, cuánto te costó y cuánto ganaste.">
      <div className="mb-4 flex gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800/60" role="tablist" aria-label="Período">
        {PERIODOS.map((p) => {
          const on = periodo === p;
          return (
            <button
              key={p}
              type="button"
              role="tab"
              aria-selected={on}
              onClick={() => setPeriodo(p)}
              className={`min-w-0 flex-1 rounded-lg px-1 py-2 text-xs font-medium leading-tight transition sm:px-2 sm:text-sm ${
                on
                  ? "bg-white text-stone-900 shadow-sm dark:bg-stone-900 dark:text-stone-100"
                  : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
              }`}
            >
              {PERIODO_LABEL[p]}
            </button>
          );
        })}
      </div>

      {resumenes.length === 0 ? (
        <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500 dark:border-stone-700">
          No hay pedidos terminados ni entregados en este período.
        </p>
      ) : (
        <div className="flex flex-col gap-8">
          {resumenes.map((r) => (
            <Bloque key={r.moneda} r={r} conMoneda={resumenes.length > 1} />
          ))}
        </div>
      )}
    </Section>
  );
}

function Bloque({ r, conMoneda }: { r: Resumen; conMoneda: boolean }) {
  const money = (n: number) => formatMoney(n, CURRENCY_SYMBOLS[r.moneda]);
  return (
    <div className="flex flex-col gap-4">
      {conMoneda && <h3 className="text-sm font-semibold">En {r.moneda}</h3>}

      <div className="grid grid-cols-2 gap-2 lg:grid-cols-4">
        <Tarjeta label="Pedidos" valor={r.pedidos.toLocaleString("es-AR")} sub={`${r.unidades.toLocaleString("es-AR")} unidades`} />
        <Tarjeta label="Facturado" valor={money(r.facturado)} />
        <Tarjeta label="Costo" valor={money(r.costo)} />
        <Tarjeta label="Ganancia" valor={money(r.ganancia)} sub={`${r.margen.toLocaleString("es-AR")} % de margen`} destacada />
      </div>

      {r.itemsSinCosto > 0 && (
        <p className="text-xs text-stone-500">
          {r.itemsSinCosto} ítem(s) sin costo conocido (envíos, ítems libres): su precio cuenta entero como ganancia.
        </p>
      )}

      <div>
        <h3 className="mb-2 text-sm font-semibold">Por producto</h3>
        <ul className="divide-y divide-stone-100 dark:divide-stone-800">
          {r.porProducto.map((f) => (
            <li key={f.clave} className="py-2.5">
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate font-medium">{f.nombre}</span>
                <span className="shrink-0 text-xs text-stone-500 tabular-nums">{f.unidades.toLocaleString("es-AR")} unid.</span>
              </div>
              <dl className="mt-1 grid grid-cols-3 gap-2 text-xs tabular-nums">
                <div className="min-w-0">
                  <dt className="text-stone-500">Facturado</dt>
                  <dd className="[overflow-wrap:anywhere]">{money(f.facturado)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-stone-500">Costo</dt>
                  <dd className="[overflow-wrap:anywhere]">{money(f.costo)}</dd>
                </div>
                <div className="min-w-0">
                  <dt className="text-stone-500">Ganancia</dt>
                  <dd className="font-semibold text-teal-800 [overflow-wrap:anywhere] dark:text-teal-300">{money(f.ganancia)}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

function Tarjeta({ label, valor, sub, destacada }: { label: string; valor: string; sub?: string; destacada?: boolean }) {
  return (
    <div
      className={`min-w-0 rounded-xl px-3 py-3 ${
        destacada ? "bg-teal-700 text-white dark:bg-teal-500 dark:text-stone-950" : "bg-stone-50 dark:bg-stone-800/50"
      }`}
    >
      <div className={`text-xs ${destacada ? "opacity-80" : "text-stone-500"}`}>{label}</div>
      <div className="mt-0.5 text-base font-bold tabular-nums [overflow-wrap:anywhere] sm:text-xl">{valor}</div>
      {sub && <div className={`text-xs ${destacada ? "opacity-80" : "text-stone-500"}`}>{sub}</div>}
    </div>
  );
}
