import { useState, type FormEvent } from 'react';
import { X, PackagePlus, Loader2 } from 'lucide-react';
import type { MedicationWithDetails } from '../types/database';
import { calculateProjection, formatQuantity } from '../utils/inventory';

interface RestockModalProps {
  medication: MedicationWithDetails;
  onClose: () => void;
  onConfirm: (
    cantidadComprada: number,
    fechaExpiracionLote?: string,
    nota?: string
  ) => Promise<void>;
}

export function RestockModal({ medication, onClose, onConfirm }: RestockModalProps) {
  const [cantidad, setCantidad] = useState(String(medication.unidades_por_caja || 30));
  const [fechaExp, setFechaExp] = useState(
    medication.inventory?.fecha_expiracion_lote ?? ''
  );
  const [nota, setNota] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const stockActual =
    medication.tipo === 'diario' && medication.inventory
      ? calculateProjection(
          medication.inventory.cantidad_base,
          medication.inventory.fecha_conteo,
          medication.dosis_diaria,
          medication.inventory.umbral_alerta_dias
        ).stockEstimado
      : medication.inventory?.cantidad_base ?? 0;

  const addedNum = Math.max(0, Number(cantidad) || 0);
  const totalNuevo = Math.round((stockActual + addedNum) * 100) / 100;

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (addedNum <= 0) {
      setError('Ingresa una cantidad mayor a 0.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onConfirm(addedNum, fechaExp, nota);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar reposición.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="restock-title"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-xl p-5 pb-7 sm:p-6 space-y-4 max-h-[90dvh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="restock-title" className="text-lg font-bold text-stone-900">
              + Reposición rápida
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

        <div className="rounded-2xl bg-teal-50 border border-teal-200 p-3.5 flex items-center justify-between text-sm">
          <div>
            <span className="text-teal-900">Stock actual estimado: </span>
            <strong className="text-teal-950">{formatQuantity(stockActual)}</strong>
          </div>
          <div className="text-right">
            <span className="text-teal-900">Nuevo total: </span>
            <strong className="text-teal-800 text-base">{formatQuantity(totalNuevo)}</strong>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-semibold text-stone-800 mb-1.5">
              Unidades compradas
            </label>
            <input
              type="number"
              inputMode="decimal"
              step="any"
              min="0.5"
              required
              value={cantidad}
              onChange={(e) => setCantidad(e.target.value)}
              className="w-full min-h-12 px-4 rounded-xl border border-stone-300 text-lg font-bold text-stone-900 focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
            <div className="flex gap-2 mt-2">
              {[1, 2].map((mult) => {
                const qty = (medication.unidades_por_caja || 30) * mult;
                return (
                  <button
                    key={mult}
                    type="button"
                    onClick={() => setCantidad(String(qty))}
                    className="min-h-10 px-3 rounded-lg bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-800 cursor-pointer"
                  >
                    +{mult} {mult === 1 ? 'caja' : 'cajas'} ({qty})
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1.5">
              Vencimiento del nuevo lote (opcional)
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
              Nota corta (opcional)
            </label>
            <input
              type="text"
              value={nota}
              onChange={(e) => setNota(e.target.value)}
              placeholder="Ej. Comprado en Farmacia Cruz Verde"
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
            className="w-full min-h-13 rounded-xl bg-teal-700 hover:bg-teal-800 active:bg-teal-900 disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Guardando...
              </>
            ) : (
              <>
                <PackagePlus className="w-5 h-5" />
                Confirmar +{formatQuantity(addedNum)} unidades
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
