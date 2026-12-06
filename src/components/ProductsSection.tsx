import { useMemo, useRef, useState } from "react";
import { calculate, formatMoney } from "../lib/calc";
import { CURRENCY_SYMBOLS, type Currency } from "../lib/data";
import { costoProducto, type Product, type ProductInfo } from "../lib/model";
import { ProductInfoForm } from "./ProductInfoForm";
import { Section } from "./Section";

interface Props {
  products: Product[];
  onLoad: (p: Product) => void;
  onDuplicate: (p: Product) => void;
  onUpdate: (id: string, info: ProductInfo, precio?: number, costo?: number) => void;
  /** Alta a mano, sin la calculadora. */
  onCreate: (info: ProductInfo, precio: number, costo: number) => void;
  /** Moneda de los productos nuevos cargados a mano (la del perfil activo). */
  currency: Currency;
  onDelete: (p: Product) => void;
  onExport: () => void;
  onImport: (file: File) => void;
  onQuote: (p: Product | null) => void;
  onPedido: (p: Product) => void;
}

/** Precio que da la calculadora para el producto (si lo editaste a mano, puede ser otro). */
const precioCalculado = (p: Product) => calculate({ ...p.profile, ...p.piece }).total;

const dateFmt = new Intl.DateTimeFormat("es-AR", { dateStyle: "short" });

const normalize = (s: string) => s.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Letra del grupo: A–Z (sin acentos); números y símbolos van en "#". */
const letraDe = (name: string) => {
  const c = normalize(name.trim()).charAt(0).toUpperCase();
  return c >= "A" && c <= "Z" ? c : c === "Ñ" ? "Ñ" : "#";
};

export function ProductsSection({ products, onLoad, onDuplicate, onUpdate, onCreate, currency, onDelete, onExport, onImport, onQuote, onPedido }: Props) {
  const [query, setQuery] = useState("");
  const [creando, setCreando] = useState(false);
  const [abiertoId, setAbiertoId] = useState<string | null>(null);
  const [editingId, setEditingId] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // Orden alfabético (sin importar mayúsculas ni acentos), agrupado por letra
  const grupos = useMemo(() => {
    const q = normalize(query.trim());
    const list = products
      .filter((p) => !q || normalize(`${p.name} ${p.material} ${p.description} ${p.profile.name}`).includes(q))
      .sort((a, b) => a.name.localeCompare(b.name, "es", { sensitivity: "base", numeric: true }));
    const out: { letra: string; items: Product[] }[] = [];
    for (const p of list) {
      const letra = letraDe(p.name);
      if (out.at(-1)?.letra !== letra) out.push({ letra, items: [] });
      out.at(-1)!.items.push(p);
    }
    return out;
  }, [products, query]);

  return (
    <Section
      title="Mis productos"
      description="En orden alfabético. Tocá uno para ver el detalle."
      actions={
        <div className="flex flex-wrap gap-2">
          <button type="button" className="btn-primary text-xs" onClick={() => setCreando(true)} disabled={creando}>
            + Nuevo producto
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={() => onQuote(null)}>
            Presupuesto PDF
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={onExport}>
            Exportar JSON
          </button>
          <button type="button" className="btn-secondary text-xs" onClick={() => fileRef.current?.click()}>
            Importar JSON
          </button>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) onImport(f);
              e.target.value = "";
            }}
          />
        </div>
      }
    >
      {creando && (
        <div className="mb-4 rounded-xl border border-teal-700/30 bg-teal-50/50 p-3 dark:border-teal-400/30 dark:bg-teal-400/5">
          <div className="mb-3 text-sm font-semibold">Nuevo producto</div>
          <ProductInfoForm
            precio={{ valor: 0, symbol: CURRENCY_SYMBOLS[currency], costo: 0 }}
            submitLabel="Agregar producto"
            onSubmit={(info, precio, costo) => {
              onCreate(info, precio ?? 0, costo ?? 0);
              setCreando(false);
            }}
            onCancel={() => setCreando(false)}
          />
        </div>
      )}

      {products.length === 0 ? (
        !creando && (
          <p className="rounded-xl border border-dashed border-stone-300 p-6 text-center text-sm text-stone-500 dark:border-stone-700">
            Todavía no tenés productos. Agregá uno con <span className="font-medium">“+ Nuevo producto”</span> o calculá una pieza en la
            Calculadora y tocá <span className="font-medium">“Guardar como producto”</span>.
          </p>
        )
      ) : (
        <>
          <input
            type="search"
            className="field-input mb-3"
            placeholder={`Buscar entre ${products.length} producto${products.length === 1 ? "" : "s"}…`}
            aria-label="Buscar productos"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
          {grupos.length === 0 ? (
            <p className="py-4 text-center text-sm text-stone-500">No hay productos que coincidan con “{query}”.</p>
          ) : (
            <ul className="overflow-hidden rounded-xl border border-stone-200 dark:border-stone-800">
              {grupos.map((g) => (
                <li key={g.letra} className="[&:last-child>ul]:border-b-0">
                  <h3 className="border-b border-stone-200 bg-stone-50 px-3 py-0.5 text-xs font-bold text-teal-800 dark:border-stone-800 dark:bg-stone-800/60 dark:text-teal-300">
                    {g.letra}
                  </h3>
                  <ul className="divide-y divide-stone-100 border-b border-stone-200 dark:divide-stone-800 dark:border-stone-800">
                    {g.items.map((p) =>
                      editingId === p.id ? (
                        <li key={p.id} className="p-3">
                          <ProductInfoForm
                            initial={p}
                            precio={
                              p.manual
                                ? { valor: p.results.total, symbol: CURRENCY_SYMBOLS[p.profile.currency], costo: costoProducto(p) }
                                : { valor: p.results.total, calculado: precioCalculado(p), symbol: CURRENCY_SYMBOLS[p.profile.currency] }
                            }
                            submitLabel="Guardar cambios"
                            onSubmit={(info, precio, costo) => {
                              onUpdate(p.id, info, precio, costo);
                              setEditingId(null);
                            }}
                            onCancel={() => setEditingId(null)}
                          />
                        </li>
                      ) : (
                        <Fila
                          key={p.id}
                          p={p}
                          abierto={abiertoId === p.id}
                          onToggle={() => setAbiertoId((x) => (x === p.id ? null : p.id))}
                          onEdit={() => setEditingId(p.id)}
                          onLoad={() => onLoad(p)}
                          onDuplicate={() => onDuplicate(p)}
                          onDelete={() => onDelete(p)}
                          onQuote={() => onQuote(p)}
                          onPedido={() => onPedido(p)}
                        />
                      ),
                    )}
                  </ul>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </Section>
  );
}

function Fila({
  p,
  abierto,
  onToggle,
  onEdit,
  onLoad,
  onDuplicate,
  onDelete,
  onQuote,
  onPedido,
}: {
  p: Product;
  abierto: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onLoad: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onQuote: () => void;
  onPedido: () => void;
}) {
  const money = (n: number) => formatMoney(n, CURRENCY_SYMBOLS[p.profile.currency]);
  const editado = !p.manual && Math.abs(p.results.total - precioCalculado(p)) > 0.004;
  const costo = costoProducto(p);

  return (
    <li>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={abierto}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left hover:bg-stone-50 dark:hover:bg-stone-800/40"
      >
        <Miniatura foto={p.foto} />
        <span className="min-w-0 flex-1">
          <span className="line-clamp-2 font-medium leading-snug [overflow-wrap:anywhere]">{p.name}</span>
          {p.material.trim() && <span className="block truncate text-xs text-stone-500">{p.material}</span>}
        </span>
        <span className="shrink-0 text-right">
          <span className="block text-sm font-semibold tabular-nums text-teal-800 dark:text-teal-300">{money(p.results.total)}</span>
          <span className="block text-xs text-stone-400">{abierto ? "▲" : "▼"}</span>
        </span>
      </button>

      {abierto && (
        <div className="flex flex-col gap-3 border-t border-stone-100 bg-stone-50/60 px-3 py-3 dark:border-stone-800 dark:bg-stone-800/30">
          {p.foto && <img src={p.foto} alt={p.name} className="max-h-48 self-start rounded-lg object-contain" />}
          {p.description.trim() && <p className="text-sm text-stone-600 dark:text-stone-400">{p.description}</p>}
          <div className="text-xs text-stone-500">
            {p.manual
              ? `Cargado a mano · ${dateFmt.format(new Date(p.createdAt))}`
              : `${p.piece.grams} g · ${p.piece.hours} h ${p.piece.minutes} min · ${p.profile.name} · ${dateFmt.format(new Date(p.createdAt))}`}
          </div>
          <dl className="grid grid-cols-3 gap-2 text-xs tabular-nums">
            <div className="min-w-0">
              <dt className="text-stone-500">Costo</dt>
              <dd className="font-medium [overflow-wrap:anywhere]">{p.manual && costo <= 0 ? "—" : money(costo)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-stone-500">
                {p.manual ? "Precio" : editado ? "Precio (editado)" : `Precio (×${p.piece.profitMultiplier.toLocaleString("es-AR")})`}
              </dt>
              <dd className="font-semibold text-teal-800 [overflow-wrap:anywhere] dark:text-teal-300">{money(p.results.total)}</dd>
            </div>
            <div className="min-w-0">
              <dt className="text-stone-500">MercadoLibre</dt>
              <dd className="font-medium [overflow-wrap:anywhere]">{money(p.results.precioML)}</dd>
            </div>
          </dl>
          <div className="grid grid-cols-3 gap-1">
            <button type="button" className="btn-secondary px-2 text-xs" onClick={onPedido}>
              Pedido
            </button>
            <button type="button" className="btn-secondary px-2 text-xs" onClick={onQuote}>
              Presupuestar
            </button>
            <button type="button" className="btn-secondary px-2 text-xs" onClick={onEdit}>
              Editar
            </button>
            {!p.manual && (
              <button type="button" className="btn-ghost text-xs" onClick={onLoad} title="Abrir en la calculadora">
                Cargar
              </button>
            )}
            <button type="button" className="btn-ghost text-xs" onClick={onDuplicate}>
              Duplicar
            </button>
            <button type="button" className="btn-ghost text-xs text-red-700 hover:text-red-800 dark:text-red-400 dark:hover:text-red-300" onClick={onDelete}>
              Eliminar
            </button>
          </div>
        </div>
      )}
    </li>
  );
}

function Miniatura({ foto }: { foto: string | null }) {
  return foto ? (
    <img src={foto} alt="" loading="lazy" className="size-11 shrink-0 rounded-lg object-cover" />
  ) : (
    <span aria-hidden className="flex size-11 shrink-0 items-center justify-center rounded-lg bg-stone-100 text-lg text-stone-400 dark:bg-stone-800">
      ▢
    </span>
  );
}
