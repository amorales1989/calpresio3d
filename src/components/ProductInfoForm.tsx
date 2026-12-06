import { useRef, useState } from "react";
import { formatMoney, round2 } from "../lib/calc";
import { comprimirFoto } from "../lib/fotoNavegador";
import type { ProductInfo } from "../lib/model";
import { NumberField } from "./NumberField";
import { TextField } from "./TextField";

/** Precio de venta editable (al editar un producto guardado o al cargar uno a mano). */
export interface PrecioEditable {
  valor: number;
  /** El que sale de la calculadora, para volver a él (no hay en los productos cargados a mano). */
  calculado?: number;
  symbol: string;
  /** Productos cargados a mano: también se edita el costo (para las estadísticas). */
  costo?: number;
}

/** Nombre, material, detalle y foto de un producto: al guardarlo desde Resultados y al editarlo en Mis productos. */
export function ProductInfoForm({
  initial,
  precio,
  submitLabel,
  onSubmit,
  onCancel,
}: {
  initial?: ProductInfo;
  precio?: PrecioEditable;
  submitLabel: string;
  onSubmit: (info: ProductInfo, precio?: number, costo?: number) => void;
  onCancel: () => void;
}) {
  const [info, setInfo] = useState<ProductInfo>(initial ?? { name: "", material: "", description: "", foto: null });
  const [fotoEstado, setFotoEstado] = useState<"" | "procesando" | "error">("");
  const fotoRef = useRef<HTMLInputElement>(null);
  const [valor, setValor] = useState(precio?.valor ?? 0);
  const [costo, setCosto] = useState(precio?.costo ?? 0);
  const calculado = precio?.calculado;
  const distinto = calculado !== undefined && Math.abs(round2(valor) - round2(calculado)) > 0.004;
  const conCosto = precio?.costo !== undefined;
  // Al cargar a mano (sin precio calculado) el precio es obligatorio
  const faltaPrecio = precio !== undefined && calculado === undefined && valor <= 0;
  const set = (k: "name" | "material" | "description") => (v: string) => setInfo((x) => ({ ...x, [k]: v }));

  async function elegirFoto(file: File | undefined) {
    if (!file) return;
    setFotoEstado("procesando");
    try {
      const foto = await comprimirFoto(file);
      setInfo((x) => ({ ...x, foto }));
      setFotoEstado("");
    } catch {
      setFotoEstado("error");
    }
  }

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!info.name.trim() || faltaPrecio) return;
        onSubmit(
          { name: info.name.trim(), material: info.material.trim(), description: info.description.trim(), foto: info.foto },
          precio ? round2(valor) : undefined,
          conCosto ? round2(costo) : undefined,
        );
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={() => fotoRef.current?.click()}
          className="flex size-20 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-dashed border-stone-300 bg-stone-50 text-xs text-stone-500 hover:bg-stone-100 dark:border-stone-700 dark:bg-stone-800/50 dark:hover:bg-stone-800"
          aria-label={info.foto ? "Cambiar foto" : "Agregar foto"}
        >
          {info.foto ? <img src={info.foto} alt="" className="size-full object-cover" /> : fotoEstado === "procesando" ? "…" : "📷 Foto"}
        </button>
        <div className="flex min-w-0 flex-col items-start gap-1 text-xs">
          <button type="button" className="text-teal-700 underline dark:text-teal-400" onClick={() => fotoRef.current?.click()}>
            {info.foto ? "Cambiar foto" : "Agregar foto (opcional)"}
          </button>
          {info.foto && (
            <button type="button" className="text-red-700 underline dark:text-red-400" onClick={() => setInfo((x) => ({ ...x, foto: null }))}>
              Quitar foto
            </button>
          )}
          {fotoEstado === "procesando" && <span className="text-stone-500">Achicando la foto…</span>}
          {fotoEstado === "error" && <span className="text-red-700 dark:text-red-400">No se pudo leer esa imagen. Probá con otra (JPG o PNG).</span>}
          {!fotoEstado && <span className="text-stone-500">Se guarda en miniatura para que ocupe poco.</span>}
        </div>
        <input
          ref={fotoRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={(e) => {
            void elegirFoto(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
      </div>
      <TextField label="Nombre del producto" value={info.name} onChange={set("name")} maxLength={80} placeholder="Ej: Soporte de auriculares" autoFocus />
      <TextField label="Material" value={info.material} onChange={set("material")} maxLength={60} placeholder="Ej: PLA negro, PETG transparente" />
      <TextField
        label="Detalle para el cliente (opcional)"
        value={info.description}
        onChange={set("description")}
        maxLength={140}
        placeholder="Ej: 12 × 8 cm, con logo grabado"
        hint="El material y el detalle aparecen en el presupuesto; los costos no."
      />
      {precio && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <NumberField
            label="Precio de venta"
            prefix={precio.symbol}
            step={100}
            value={valor}
            onChange={setValor}
            hint={
              calculado === undefined ? (
                faltaPrecio ? <span className="text-amber-700 dark:text-amber-400">Poné el precio.</span> : "Lo que le cobrás al cliente."
              ) : distinto ? (
                <>
                  Calculado: {formatMoney(calculado, precio.symbol)} ·{" "}
                  <button type="button" className="text-teal-700 underline dark:text-teal-400" onClick={() => setValor(round2(calculado))}>
                    usar ese
                  </button>
                </>
              ) : (
                "Es el precio calculado. Cambialo si querés cobrar otro."
              )
            }
          />
          {conCosto && (
            <NumberField
              label="Costo (opcional)"
              prefix={precio.symbol}
              step={100}
              value={costo}
              onChange={setCosto}
              hint="Lo que te cuesta hacerlo. Sirve para ver la ganancia en Estadísticas."
            />
          )}
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={!info.name.trim() || faltaPrecio || fotoEstado === "procesando"}>
          {submitLabel}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
