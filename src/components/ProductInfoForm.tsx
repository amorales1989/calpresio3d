import { useState } from "react";
import { formatMoney, round2 } from "../lib/calc";
import type { ProductInfo } from "../lib/model";
import { NumberField } from "./NumberField";
import { TextField } from "./TextField";

/** Precio de venta editable (solo al editar un producto guardado). */
export interface PrecioEditable {
  valor: number;
  /** El que sale de la calculadora, para volver a él. */
  calculado: number;
  symbol: string;
}

/** Nombre, material y detalle de un producto: al guardarlo desde Resultados y al editarlo en Mis productos. */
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
  onSubmit: (info: ProductInfo, precio?: number) => void;
  onCancel: () => void;
}) {
  const [info, setInfo] = useState<ProductInfo>(initial ?? { name: "", material: "", description: "" });
  const [valor, setValor] = useState(precio?.valor ?? 0);
  const distinto = precio !== undefined && Math.abs(round2(valor) - round2(precio.calculado)) > 0.004;
  const set = (k: keyof ProductInfo) => (v: string) => setInfo((x) => ({ ...x, [k]: v }));

  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!info.name.trim()) return;
        onSubmit(
          { name: info.name.trim(), material: info.material.trim(), description: info.description.trim() },
          precio ? round2(valor) : undefined,
        );
      }}
      onKeyDown={(e) => e.key === "Escape" && onCancel()}
    >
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
        <div className="sm:max-w-xs">
          <NumberField
            label="Precio de venta"
            prefix={precio.symbol}
            step={100}
            value={valor}
            onChange={setValor}
            hint={
              distinto ? (
                <>
                  Calculado: {formatMoney(precio.calculado, precio.symbol)} ·{" "}
                  <button type="button" className="text-teal-700 underline dark:text-teal-400" onClick={() => setValor(round2(precio.calculado))}>
                    usar ese
                  </button>
                </>
              ) : (
                "Es el precio calculado. Cambialo si querés cobrar otro."
              )
            }
          />
        </div>
      )}
      <div className="flex gap-2">
        <button type="submit" className="btn-primary flex-1" disabled={!info.name.trim()}>
          {submitLabel}
        </button>
        <button type="button" className="btn-secondary" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </form>
  );
}
