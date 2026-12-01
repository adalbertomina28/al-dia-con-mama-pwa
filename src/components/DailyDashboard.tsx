import { useMemo } from 'react';
import {
  Plus,
  PackagePlus,
  ChevronRight,
  FileWarning,
  Clock,
  Pill,
} from 'lucide-react';
import type { MedicationWithDetails, TrafficLightStatus } from '../types/database';
import {
  calculateProjection,
  formatQuantity,
  getPrescriptionAlert,
} from '../utils/inventory';

interface DailyDashboardProps {
  medications: MedicationWithDetails[];
  onRestock: (med: MedicationWithDetails) => void;
  onSelectDetail: (med: MedicationWithDetails) => void;
  onAddNew: () => void;
}

const STATUS_STYLES: Record<
  TrafficLightStatus,
  { badge: string; border: string; dot: string; label: string }
> = {
  rojo: {
    badge: 'bg-red-100 text-red-900 border-red-200',
    border: 'border-l-4 border-l-red-600',
    dot: 'bg-red-600',
    label: 'Por acabarse',
  },
  amarillo: {
    badge: 'bg-amber-100 text-amber-950 border-amber-200',
    border: 'border-l-4 border-l-amber-500',
    dot: 'bg-amber-500',
    label: 'Reponer pronto',
  },
  verde: {
    badge: 'bg-emerald-100 text-emerald-900 border-emerald-200',
    border: 'border-l-4 border-l-emerald-600',
    dot: 'bg-emerald-600',
    label: 'Con stock',
  },
};

export function DailyDashboard({
  medications,
  onRestock,
  onSelectDetail,
  onAddNew,
}: DailyDashboardProps) {
  const dailyItems = useMemo(() => {
    return medications
      .filter((m) => m.tipo === 'diario')
      .map((med) => {
        const inv = med.inventory;
        const projection = calculateProjection(
          inv?.cantidad_base ?? 0,
          inv?.fecha_conteo ?? new Date().toISOString().slice(0, 10),
          med.dosis_diaria,
          inv?.umbral_alerta_dias ?? 5
        );
        const rxAlert = getPrescriptionAlert(med.prescriptions);
        return { med, projection, rxAlert };
      })
      .sort((a, b) => a.projection.diasRestantes - b.projection.diasRestantes);
  }, [medications]);

  const counts = useMemo(() => {
    const acc = { rojo: 0, amarillo: 0, verde: 0 };
    for (const item of dailyItems) {
      acc[item.projection.estadoSemaforo]++;
    }
    return acc;
  }, [dailyItems]);

  return (
    <div className="space-y-4">
      {/* Resumen de duración del stock */}
      <section aria-label="Resumen de duración del stock" className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-stone-500 px-0.5">
          Duración estimada del stock
        </p>
        <div className="grid grid-cols-3 gap-2.5">
          <div className="rounded-2xl bg-red-50 border border-red-200 px-2 py-3 text-center">
            <div className="text-2xl font-extrabold text-red-700 leading-none">
              {counts.rojo}
            </div>
            <div className="text-xs font-bold text-red-900 mt-1.5 leading-tight">
              Por acabarse
            </div>
            <div className="text-[11px] font-medium text-red-700/80 mt-0.5">
              ≤ 5 días
            </div>
          </div>

          <div className="rounded-2xl bg-amber-50 border border-amber-200 px-2 py-3 text-center">
            <div className="text-2xl font-extrabold text-amber-700 leading-none">
              {counts.amarillo}
            </div>
            <div className="text-xs font-bold text-amber-950 mt-1.5 leading-tight">
              Reponer pronto
            </div>
            <div className="text-[11px] font-medium text-amber-800/80 mt-0.5">
              6–10 días
            </div>
          </div>

          <div className="rounded-2xl bg-emerald-50 border border-emerald-200 px-2 py-3 text-center">
            <div className="text-2xl font-extrabold text-emerald-700 leading-none">
              {counts.verde}
            </div>
            <div className="text-xs font-bold text-emerald-900 mt-1.5 leading-tight">
              Con stock
            </div>
            <div className="text-[11px] font-medium text-emerald-800/80 mt-0.5">
              +10 días
            </div>
          </div>
        </div>
      </section>

      {/* Lista de medicamentos diarios */}
      {dailyItems.length === 0 ? (
        <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center space-y-3">
          <div className="w-14 h-14 rounded-2xl bg-teal-50 text-teal-700 flex items-center justify-center mx-auto">
            <Pill className="w-7 h-7" />
          </div>
          <h2 className="text-lg font-bold text-stone-900">
            Aún no hay medicamentos diarios
          </h2>
          <p className="text-sm text-stone-600">
            Agrega el primer medicamento de Rossana para proyectar automáticamente cuántos días de stock quedan.
          </p>
          <button
            type="button"
            onClick={onAddNew}
            className="inline-flex items-center justify-center gap-2 min-h-12 px-5 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm shadow-sm cursor-pointer"
          >
            <Plus className="w-5 h-5" />
            Agregar medicamento
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          {dailyItems.map(({ med, projection, rxAlert }) => {
            const style = STATUS_STYLES[projection.estadoSemaforo];
            return (
              <article
                key={med.id}
                className={`rounded-2xl bg-white border border-stone-200 shadow-xs overflow-hidden ${style.border}`}
              >
                <div className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-lg font-bold text-stone-900 leading-snug">
                        {med.nombre}
                      </h2>
                      <p className="text-sm font-medium text-stone-600">
                        {med.presentacion} · {formatQuantity(med.dosis_diaria)}/día
                      </p>
                    </div>
                    <span
                      className={`shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-sm font-bold ${style.badge}`}
                    >
                      <span className={`w-2 h-2 rounded-full ${style.dot}`} />
                      {projection.diasRestantes === 1
                        ? '1 día'
                        : `${projection.diasRestantes} días`}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-stone-700">
                    <span>
                      Stock estimado:{' '}
                      <strong className="text-stone-900">
                        {formatQuantity(projection.stockEstimado)}
                      </strong>{' '}
                      u.
                    </span>
                    {med.horarios && (
                      <span className="inline-flex items-center gap-1 text-stone-600">
                        <Clock className="w-3.5 h-3.5 shrink-0" />
                        {med.horarios}
                      </span>
                    )}
                  </div>

                  {rxAlert.hasAlert && rxAlert.label && (
                    <div className="inline-flex items-center gap-1.5 rounded-xl bg-rose-50 border border-rose-200 px-3 py-1.5 text-xs font-semibold text-rose-900">
                      <FileWarning className="w-4 h-4 text-rose-600 shrink-0" />
                      {rxAlert.label}
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 pt-1">
                    <button
                      type="button"
                      onClick={() => onRestock(med)}
                      className="min-h-12 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white font-semibold text-sm flex items-center justify-center gap-1.5 shadow-xs transition-colors cursor-pointer"
                    >
                      <PackagePlus className="w-4 h-4 shrink-0" />
                      + Reposición
                    </button>
                    <button
                      type="button"
                      onClick={() => onSelectDetail(med)}
                      className="min-h-12 px-3 rounded-xl bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-900 font-semibold text-sm flex items-center justify-center gap-1 transition-colors cursor-pointer"
                    >
                      Ver detalle
                      <ChevronRight className="w-4 h-4 shrink-0" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Botón flotante (+) */}
      <button
        type="button"
        onClick={onAddNew}
        aria-label="Agregar medicamento"
        className="no-print fixed right-4 bottom-24 z-20 w-14 h-14 rounded-full bg-teal-700 hover:bg-teal-800 active:scale-95 text-white shadow-lg flex items-center justify-center transition-transform cursor-pointer"
      >
        <Plus className="w-7 h-7" strokeWidth={2.5} />
      </button>
    </div>
  );
}
