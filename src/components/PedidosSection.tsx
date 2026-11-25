import { useMemo, useState } from "react";
import { formatMoney } from "../lib/calc";
import { CURRENCY_SYMBOLS } from "../lib/data";
import {
  AVISOS_POR_MAIL,
  ESTADOS,
  ESTADO_LABEL,
  esActivo,
  estadoPago,
  formatNumeroPedido,
  hoyISO,
  ordenarPedidos,
  siguienteEstado,
  resumenPedido,
  totalPedido,
  urgencia,
  type Estado,
  type Pedido,
  type PedidoEvento,
} from "../lib/pedidos";
import { subtotalItem } from "../lib/items";
import { ESTADO_CLASS, EstadoBadge } from "./EstadoBadge";
import { Section } from "./Section";

interface Props {
  pedidos: Pedido[];
  local: boolean;
  mailSimulado: boolean;
  onNew: () => void;
  onEdit: (p: Pedido) => void;
  onSetEstado: (p: Pedido, estado: Estado) => void;
  onReenviarAviso: (p: Pedido) => void;
  onMarcarPagado: (p: Pedido) => void;
  onCopiar: (p: Pedido) => void;
  onDelete: (p: Pedido) => void;
}

const PAGO_CLASS = {
  pagado: "bg-emerald-100 text-emerald-800 dark:bg-emerald-500/15 dark:text-emerald-300",
  senado: "bg-amber-100 text-amber-900 dark:bg-amber-500/15 dark:text-amber-200",
  sin_pagar: "bg-stone-100 text-stone-600 dark:bg-stone-800 dark:text-stone-400",
} as const;

type Pestana = "en_curso" | "terminado" | "entregado" | "cancelado";

const PESTANAS: { key: Pestana; label: string }[] = [
  { key: "en_curso", label: "En curso" },
  { key: "terminado", label: "Terminados" },
  { key: "entregado", label: "Entregados" },
  { key: "cancelado", label: "Cancelados" },
];

const pestanaDe = (e: Estado): Pestana => (e === "terminado" || e === "entregado" || e === "cancelado" ? e : "en_curso");

const dateTimeFmt = new Intl.DateTimeFormat("es-AR", { dateStyle: "short", timeStyle: "short" });
const dayFmt = new Intl.DateTimeFormat("es-AR", { weekday: "short", day: "numeric", month: "short" });
const fmtDia = (iso: string) => dayFmt.format(new Date(`${iso}T12:00:00`));

export function PedidosSection({ pedidos, local, mailSimulado, onNew, onEdit, onSetEstado, onReenviarAviso, onMarcarPagado, onCopiar, onDelete }: Props) {
  const [pestana, setPestana] = useState<Pestana>("en_curso");
  const [abierto, setAbierto] = useState<string | null>(null);
  const hoy = hoyISO();

  const porPestana = useMemo(() => {
    const out: Record<Pestana, Pedido[]> = { en_curso: [], terminado: [], entregado: [], cancelado: [] };
    for (const p of ordenarPedidos(pedidos)) out[pestanaDe(p.estado)].push(p);
    return out;
  }, [pedidos]);
  // Cancelados solo aparece si hay alguno (o si la tenés abierta)
  const pestanas = PESTANAS.filter((x) => x.key !== "cancelado" || porPestana.cancelado.length > 0 || pestana === "cancelado");
  const lista = porPestana[pestana];

  return (
    <Section
      title="Pedidos"
      description={`Seguí cada pedido hasta la entrega.${AVISOS_POR_MAIL ? " Al pasarlo a Terminado se avisa por mail." : ""}`}
      actions={
        <button type="button" className="btn-primary text-xs" onClick={onNew}>
          + Nuevo pedido
        </button>
      }
    >
      {(local || (AVISOS_POR_MAIL && mailSimulado)) && (
        <p className="mb-4 rounded-lg bg-amber-50 px-3 py-2 text-xs text-amber-900 dark:bg-amber-500/10 dark:text-amber-200">
          <span className="font-semibold">Modo de prueba:</span>{" "}
          {local
            ? `los pedidos se guardan en este navegador${AVISOS_POR_MAIL ? " y los avisos por mail son simulados (quedan en el historial)" : ""}.`
            : "los avisos por mail son simulados (quedan en el historial) hasta que se configure el envío de mails en el servidor."}
        </p>
      )}

      {pedidos.length === 0 ? (
        <div className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500 dark:border-stone-700">
          <p>Todavía no hay pedidos.</p>
          <p className="mt-1">
            Creá uno con <span className="font-medium">“+ Nuevo pedido”</span>, desde <span className="font-medium">Resultados</span> o
            desde un producto guardado.
          </p>
        </div>
      ) : (
        <>
          {/* ---------- pestañas ---------- */}
          <div className="mb-3 flex gap-1 rounded-xl bg-stone-100 p-1 dark:bg-stone-800/60" role="tablist" aria-label="Pedidos por estado">
            {pestanas.map((x) => {
              const on = pestana === x.key;
              return (
                <button
                  key={x.key}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  onClick={() => setPestana(x.key)}
                  className={`flex min-w-0 flex-1 items-center justify-center gap-1.5 rounded-lg px-2 py-2 text-xs font-medium transition sm:text-sm ${
                    on
                      ? "bg-white text-stone-900 shadow-sm dark:bg-stone-900 dark:text-stone-100"
                      : "text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-100"
                  }`}
                >
                  <span className="truncate">{x.label}</span>
                  <span className={`tabular-nums ${on ? "text-stone-500" : "text-stone-400"}`}>{porPestana[x.key].length}</span>
                </button>
              );
            })}
          </div>

          {lista.length === 0 ? (
            <p className="py-6 text-center text-sm text-stone-500">
              {pestana === "en_curso" ? "No hay pedidos en curso." : "No hay pedidos acá todavía."}
            </p>
          ) : (
            <ul className="flex flex-col gap-2">
              {lista.map((p) => (
                <PedidoRow
                  key={p.id}
                  p={p}
                  hoy={hoy}
                  abierto={abierto === p.id}
                  onToggle={() => setAbierto((x) => (x === p.id ? null : p.id))}
                  onEdit={() => onEdit(p)}
                  onSetEstado={(e) => onSetEstado(p, e)}
                  onReenviarAviso={() => onReenviarAviso(p)}
                  onMarcarPagado={() => onMarcarPagado(p)}
                  onCopiar={() => onCopiar(p)}
                  onDelete={() => onDelete(p)}
                />
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  );
}

const URG_LABEL = { atrasado: "Atrasado", hoy: "Vence hoy", pronto: "Vence pronto" } as const;
const URG_CLASS = {
  atrasado: "text-red-700 dark:text-red-400 font-semibold",
  hoy: "text-amber-700 dark:text-amber-400 font-semibold",
  pronto: "text-amber-700 dark:text-amber-400",
} as const;

function PedidoRow({
  p,
  hoy,
  abierto,
  onToggle,
  onEdit,
  onSetEstado,
  onReenviarAviso,
  onMarcarPagado,
  onCopiar,
  onDelete,
}: {
  p: Pedido;
  hoy: string;
  abierto: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onSetEstado: (e: Estado) => void;
  onReenviarAviso: () => void;
  onMarcarPagado: () => void;
  onCopiar: () => void;
  onDelete: () => void;
}) {
  const pago = estadoPago(p);
  const sym = CURRENCY_SYMBOLS[p.moneda];
  const sig = siguienteEstado(p.estado);
  const urg = urgencia(p, hoy);
  const cerrado = !esActivo(p.estado);

  return (
    <li
      className={`rounded-xl border p-3 sm:p-4 ${
        urg === "atrasado"
          ? "border-red-200 bg-red-50/40 dark:border-red-900/60 dark:bg-red-950/20"
          : "border-stone-200 dark:border-stone-800"
      } ${cerrado ? "opacity-70" : ""}`}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-xs text-stone-500">{formatNumeroPedido(p.numero)}</span>
            <span className="truncate font-semibold">{p.clienteNombre}</span>
            <EstadoBadge estado={p.estado} />
          </div>
          <p className="mt-1 text-sm text-stone-700 dark:text-stone-300">
            {resumenPedido(p)}
          </p>
          <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-stone-500">
            {p.fechaEntrega && (
              <span className={urg ? URG_CLASS[urg] : undefined}>
                Entrega {fmtDia(p.fechaEntrega)}
                {urg && ` · ${URG_LABEL[urg]}`}
              </span>
            )}
            {p.clienteTelefono && <span>☎ {p.clienteTelefono}</span>}
            {p.clienteEmail && (
              <span title={AVISOS_POR_MAIL ? (p.notificarCliente ? "Se le avisa al terminar" : "No se le avisa") : undefined}>
                {AVISOS_POR_MAIL && p.notificarCliente ? "✉️" : "✉"} {p.clienteEmail}
              </span>
            )}
            {AVISOS_POR_MAIL && p.avisoAt && <span className="text-emerald-700 dark:text-emerald-400">Avisado {dateTimeFmt.format(new Date(p.avisoAt))}</span>}
          </div>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:items-end">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 sm:flex-col sm:items-end">
            <span className="whitespace-nowrap text-base font-bold tabular-nums text-teal-800 dark:text-teal-300">
              {formatMoney(totalPedido(p), sym)}
            </span>
            <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${PAGO_CLASS[pago.tipo]}`}>
              {pago.tipo === "pagado"
                ? "Pagado"
                : pago.tipo === "senado"
                  ? `Seña ${formatMoney(pago.cobrado, sym)} · falta ${formatMoney(pago.falta, sym)}`
                  : "Sin pagar"}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {sig && (
              <button
                type="button"
                className={`btn whitespace-nowrap text-xs ring-1 ring-inset ${ESTADO_CLASS[sig]} hover:brightness-95`}
                onClick={() => onSetEstado(sig)}
                title={`Pasar a ${ESTADO_LABEL[sig]}`}
              >
                → {ESTADO_LABEL[sig]}
              </button>
            )}
            <select
              className="field-input min-w-0 flex-1 py-1.5 text-xs sm:w-auto sm:flex-none"
              aria-label={`Estado del pedido ${formatNumeroPedido(p.numero)}`}
              value={p.estado}
              onChange={(e) => onSetEstado(e.target.value as Estado)}
            >
              {ESTADOS.map((e) => (
                <option key={e} value={e}>
                  {ESTADO_LABEL[e]}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="mt-2 flex flex-wrap items-center gap-0.5 border-t [&>button]:px-2 sm:gap-1 sm:[&>button]:px-3 border-stone-100 pt-2 dark:border-stone-800">
        <button type="button" className="btn-ghost text-xs" onClick={onToggle} aria-expanded={abierto}>
          {abierto ? "Ocultar" : "Detalle"}
        </button>
        <button type="button" className="btn-ghost text-xs" onClick={onEdit}>
          Editar
        </button>
        <button type="button" className="btn-ghost text-xs" onClick={onCopiar} title="Copiar el detalle para pegarlo en un mensaje">
          Copiar
        </button>
        {pago.tipo !== "pagado" && p.estado !== "cancelado" && (
          <button type="button" className="btn-ghost text-xs text-emerald-700 dark:text-emerald-400" onClick={onMarcarPagado}>
            Marcar pagado
          </button>
        )}
        {AVISOS_POR_MAIL && (p.estado === "terminado" || p.avisoAt) && (
          <button type="button" className="btn-ghost text-xs" onClick={onReenviarAviso}>
            Reenviar aviso
          </button>
        )}
      </div>

      {abierto && <Detalle p={p} onDelete={onDelete} />}
    </li>
  );
}

function Detalle({ p, onDelete }: { p: Pedido; onDelete: () => void }) {
  const sym = CURRENCY_SYMBOLS[p.moneda];
  const d = p.datosCalculo;
  return (
    <div className="mt-3 grid gap-4 rounded-lg bg-stone-50 p-3 text-sm sm:grid-cols-2 dark:bg-stone-800/40">
      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Detalle</h3>
        <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1 text-xs">
          <dt className="text-stone-500">Ítems</dt>
          <dd>
            <ul className="flex flex-col gap-0.5">
              {p.items.map((i) => (
                <li key={i.id} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    {i.cantidad} × {i.descripcion}
                    <span className="text-stone-500"> · {formatMoney(i.precioUnitario, sym)} c/u</span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatMoney(subtotalItem(i), sym)}</span>
                </li>
              ))}
            </ul>
          </dd>
          <dt className="text-stone-500">Origen</dt>
          <dd>
            {p.origen.tipo === "producto"
              ? `Producto “${p.origen.nombre}”`
              : p.origen.tipo === "calculadora"
                ? "Calculadora"
                : "Carga manual"}
          </dd>
          {d && (
            <>
              <dt className="text-stone-500">Pieza</dt>
              <dd>
                {d.piece.grams} g · {d.piece.hours} h {d.piece.minutes} min · {d.profile.name}
              </dd>
              <dt className="text-stone-500">Costo unitario</dt>
              <dd className="tabular-nums">
                {formatMoney(d.results.costo, CURRENCY_SYMBOLS[d.profile.currency])}{" "}
                <span className="text-stone-500">(solo lo ves vos)</span>
              </dd>
            </>
          )}
          <dt className="text-stone-500">Creado</dt>
          <dd>{dateTimeFmt.format(new Date(p.creadoAt))}</dd>
        </dl>
        {p.notas && <p className="whitespace-pre-wrap rounded-md bg-white p-2 text-xs dark:bg-stone-900">{p.notas}</p>}
      </div>
      <div className="flex flex-col gap-2">
        <h3 className="text-xs font-semibold uppercase tracking-wide text-stone-500">Historial</h3>
        <ol className="flex flex-col gap-2 border-l border-stone-200 pl-3 dark:border-stone-700">
          {[...p.historial].reverse().map((e) => (
            <li key={e.id} className="relative text-xs">
              <span className="absolute -left-[17px] top-1 size-2 rounded-full bg-stone-300 ring-2 ring-stone-50 dark:bg-stone-600 dark:ring-stone-900" />
              <div className="text-stone-500">{dateTimeFmt.format(new Date(e.fecha))}</div>
              <div>{describirEvento(e)}</div>
            </li>
          ))}
        </ol>
      </div>
      <div className="flex justify-end sm:col-span-2">
        <button
          type="button"
          className="btn-ghost text-xs text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300"
          onClick={onDelete}
        >
          Eliminar pedido
        </button>
      </div>
    </div>
  );
}

function describirEvento(e: PedidoEvento): string {
  switch (e.tipo) {
    case "creado":
      return `Pedido creado${e.hasta ? ` como ${ESTADO_LABEL[e.hasta]}` : ""}`;
    case "editado":
      return "Datos editados";
    case "estado":
      return `${e.desde ? ESTADO_LABEL[e.desde] : "?"} → ${e.hasta ? ESTADO_LABEL[e.hasta] : "?"}${e.detalle ? ` · ${e.detalle}` : ""}`;
    case "aviso":
      return `✉️ ${e.detalle ?? "Aviso enviado"}`;
  }
}
