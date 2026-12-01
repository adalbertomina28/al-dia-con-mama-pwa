import { useState } from 'react';
import {
  HeartPulse,
  MinusCircle,
  PackagePlus,
  AlertTriangle,
  Plus,
  ChevronRight,
  Calendar,
} from 'lucide-react';
import type { MedicationWithDetails } from '../types/database';
import {
  formatQuantity,
  formatShortDate,
  getLotExpirationStatus,
} from '../utils/inventory';

interface SosViewProps {
  medications: MedicationWithDetails[];
  onLogDose: (med: MedicationWithDetails) => Promise<void>;
  onRestock: (med: MedicationWithDetails) => void;
  onSelectDetail: (med: MedicationWithDetails) => void;
  onAddNewSos: () => void;
}

export function SosView({
  medications,
  onLogDose,
  onRestock,
  onSelectDetail,
  onAddNewSos,
}: SosViewProps) {
  const [busyId, setBusyId] = useState<string | null>(null);
  const sosMeds = medications.filter((m) => m.tipo === 'sos');

  const handleTakeOne = async (med: MedicationWithDetails) => {
    setBusyId(med.id);
    try {
      await onLogDose(med);
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-teal-50 border border-teal-200 p-3.5 text-sm text-teal-950">
        <strong>Medicamentos ocasionales (SOS):</strong> no se descuentan automáticamente por día. Usa <strong>-1 Toma</strong> cuando Rossana los necesite.
      </div>

      {sosMeds.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <HeartPulse className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-stone-900">
            No hay medicamentos SOS
          </h2>
          <p className="text-sm text-stone-600">
            Registra analgésicos u otros medicamentos de emergencia para saber cuándo vencen y cuántas unidades quedan.
          </p>
          <button
            type="button"
            onClick={onAddNewSos}
            className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm shadow-sm cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Agregar SOS
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {sosMeds.map((med) => {
            const stock = med.inventory?.cantidad_base ?? 0;
            const lotStatus = getLotExpirationStatus(
              med.inventory?.fecha_expiracion_lote
            );
            const hasExpAlert =
              lotStatus.status === 'vencido' || lotStatus.status === 'por_vencer';

            return (
              <article
                key={med.id}
                className="rounded-2xl bg-white border border-stone-200 shadow-xs p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <h2 className="text-lg font-bold text-stone-900">
                      {med.nombre}
                    </h2>
                    <p className="text-sm font-medium text-stone-600">
                      {med.presentacion}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onSelectDetail(med)}
                    className="min-h-10 px-2.5 rounded-xl bg-stone-100 hover:bg-stone-200 text-xs font-semibold text-stone-700 inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    Detalle
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>

                {med.notas_uso && (
                  <div className="rounded-xl bg-stone-50 border border-stone-200 px-3 py-2 text-sm text-stone-800">
                    <span className="font-semibold text-stone-900">Para: </span>
                    {med.notas_uso}
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="text-stone-700">
                    Stock físico:{' '}
                    <strong
                      className={
                        stock <= 2 ? 'text-red-700 text-base' : 'text-stone-900 text-base'
                      }
                    >
                      {formatQuantity(stock)} u.
                    </strong>
                  </span>
                  {med.horarios && (
                    <span className="text-xs text-stone-600 font-medium">
                      {med.horarios}
                    </span>
                  )}
                </div>

                {med.inventory?.fecha_expiracion_lote && (
                  <div
                    className={`rounded-xl px-3 py-2 text-xs font-semibold flex items-center gap-2 ${
                      lotStatus.status === 'vencido'
                        ? 'bg-red-50 border border-red-200 text-red-900'
                        : lotStatus.status === 'por_vencer'
                        ? 'bg-amber-50 border border-amber-200 text-amber-950'
                        : 'bg-stone-50 text-stone-600'
                    }`}
                  >
                    {hasExpAlert ? (
                      <AlertTriangle className="w-4 h-4 shrink-0" />
                    ) : (
                      <Calendar className="w-4 h-4 shrink-0" />
                    )}
                    <span>
                      {lotStatus.status === 'vencido'
                        ? `¡Lote vencido! (${formatShortDate(med.inventory.fecha_expiracion_lote)})`
                        : lotStatus.status === 'por_vencer'
                        ? `Vence pronto: ${formatShortDate(med.inventory.fecha_expiracion_lote)} (${lotStatus.daysRemaining} días)`
                        : `Vence: ${formatShortDate(med.inventory.fecha_expiracion_lote)}`}
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 pt-1">
                  <button
                    type="button"
                    disabled={busyId === med.id || stock <= 0}
                    onClick={() => handleTakeOne(med)}
                    className="min-h-12 px-3 rounded-xl bg-rose-600 hover:bg-rose-700 active:bg-rose-800 disabled:opacity-40 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <MinusCircle className="w-4 h-4 shrink-0" />
                    {busyId === med.id ? 'Registrando...' : '-1 Toma'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onRestock(med)}
                    className="min-h-12 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <PackagePlus className="w-4 h-4 shrink-0" />
                    + Reposición
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}

      <button
        type="button"
        onClick={onAddNewSos}
        aria-label="Agregar medicamento SOS"
        className="no-print fixed right-4 bottom-24 z-20 w-14 h-14 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-95 text-white shadow-lg flex items-center justify-center transition-transform cursor-pointer"
      >
        <Plus className="w-7 h-7" strokeWidth={2.5} />
      </button>
    </div>
  );
}
