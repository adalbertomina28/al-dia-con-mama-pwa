import { useState, type FormEvent } from 'react';
import { X, SlidersHorizontal, Loader2 } from 'lucide-react';
import type { MedicationWithDetails } from '../types/database';
import { calculateProjection, formatQuantity } from '../utils/inventory';

interface AdjustStockModalProps {
  medication: MedicationWithDetails;
  onClose: () => void;
  onConfirm: (
    cantidadReal: number,
    fechaExpiracionLote?: string,
    nota?: string
  ) => Promise<void>;
}

export function AdjustStockModal({
  medication,
  onClose,
  onConfirm,
}: AdjustStockModalProps) {
  const currentEstimated =
    medication.tipo === 'diario' && medication.inventory
      ? calculateProjection(
          medication.inventory.cantidad_base,
          medication.inventory.fecha_conteo,
          medication.dosis_diaria,
          medication.inventory.umbral_alerta_dias
        ).stockEstimado
      : medication.inventory?.cantidad_base ?? 0;

  const [cantidadReal, setCantidadReal] = useState(formatQuantity(currentEstimated));
  const [fechaExp, setFechaExp] = useState(
    medication.inventory?.fecha_expiracion_lote ?? ''
  );
  const [nota, setNota] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    const parsed = Number(cantidadReal);
    if (!Number.isFinite(parsed) || parsed < 0) {
      setError('Ingresa un número válido mayor o igual a 0.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onConfirm(parsed, fechaExp, nota || 'Conteo físico en pastillero/caja');
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al ajustar stock.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="adjust-title"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-xl p-5 pb-7 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="adjust-title" className="text-lg font-bold text-stone-900">
              Ajuste de conteo real
            </h2>
            <p className="text-sm text-stone-600">
              {medication.nombre} {medication.presentacion}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="w-11 h-11 rounded-full bg-stone-100 hover:bg-stone-200 flex items-center justify-center text-stone-700 cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <p className="text-sm text-stone-600 bg-stone-100 rounded-xl p-3">
          Ingresa el número exacto de pastillas contadas hoy en la caja o pastillero. Esto reinicia la fecha de proyección a hoy.
        </p>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-stone-800 mb-1.5">
              Pastillas / unidades contadas hoy
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0"
              required
              value={cantidadReal}
              onChange={(e) => setCantidadReal(e.target.value)}
              className="w-full min-h-12 px-4 rounded-xl border border-stone-300 text-lg font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1.5">
              Fecha de vencimiento del lote (opcional)
            </label>
            <input
              type="date"
              value={fechaExp}
              onChange={(e) => setFechaExp(e.target.value)}
              className="w-full min-h-12 px-4 rounded-xl border border-stone-300 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1.5">
              Nota (opcional)
            </label>
            <input
              type="text"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej. Conteo al armar pastillero semanal"
              className="w-full min-h-12 px-4 rounded-xl border border-stone-300 text-base text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-13 rounded-xl bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <SlidersHorizontal className="w-5 h-5" />
                Guardar conteo real
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
