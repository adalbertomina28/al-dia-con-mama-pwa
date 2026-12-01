import {
  PackagePlus,
  SlidersHorizontal,
  HeartPulse,
  FileText,
  Pill,
  History,
} from 'lucide-react';
import type { ActivityAction, ActivityLog } from '../types/database';
import { formatQuantity, formatRelativeDateTime } from '../utils/inventory';

interface ActivityFeedViewProps {
  logs: ActivityLog[];
}

const ACTION_CONFIG: Record<
  ActivityAction,
  { icon: typeof Pill; bg: string; color: string }
> = {
  compra: { icon: PackagePlus, bg: 'bg-emerald-100', color: 'text-emerald-800' },
  ajuste: { icon: SlidersHorizontal, bg: 'bg-sky-100', color: 'text-sky-800' },
  toma_sos: { icon: HeartPulse, bg: 'bg-rose-100', color: 'text-rose-800' },
  cambio_dosis: { icon: Pill, bg: 'bg-amber-100', color: 'text-amber-800' },
  receta: { icon: FileText, bg: 'bg-violet-100', color: 'text-violet-800' },
};

function describeActivity(log: ActivityLog): string {
  const medLabel = log.medications
    ? `${log.medications.nombre} ${log.medications.presentacion}`
    : 'un medicamento';
  const qty = log.cantidad !== null ? formatQuantity(Math.abs(log.cantidad)) : null;

  switch (log.accion) {
    case 'compra':
      return `${log.user_name} compró ${medLabel}${qty ? ` (+${qty})` : ''}`;
    case 'ajuste':
      return `${log.user_name} ajustó stock de ${medLabel}${
        qty !== null ? ` (${qty} restantes)` : ''
      }`;
    case 'toma_sos':
      return `${log.user_name} registró 1 toma SOS de ${medLabel}`;
    case 'cambio_dosis':
      return `${log.user_name} actualizó dosis de ${medLabel}${
        qty !== null ? ` (${qty}/día)` : ''
      }`;
    case 'receta':
      return `${log.user_name} agregó una receta para ${medLabel}`;
  }
}

export function ActivityFeedView({ logs }: ActivityFeedViewProps) {
  if (logs.length === 0) {
    return (
      <div className="rounded-2xl bg-white border border-stone-200 p-8 text-center space-y-3">
        <div className="w-14 h-14 rounded-2xl bg-stone-100 text-stone-500 flex items-center justify-center mx-auto">
          <History className="w-7 h-7" />
        </div>
        <h2 className="text-lg font-bold text-stone-900">Sin actividad aún</h2>
        <p className="text-sm text-stone-600">
          Cada compra, ajuste de conteo, toma SOS o receta registrada aparecerá aquí para coordinar en familia y evitar compras duplicadas.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-2.5">
      {logs.map((log) => {
        const cfg = ACTION_CONFIG[log.accion] ?? ACTION_CONFIG.ajuste;
        const Icon = cfg.icon;
        return (
          <div
            key={log.id}
            className="rounded-2xl bg-white border border-stone-200 p-3.5 flex items-start gap-3 shadow-xs"
          >
            <div
              className={`w-10 h-10 rounded-xl shrink-0 flex items-center justify-center ${cfg.bg} ${cfg.color}`}
            >
              <Icon className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-stone-900 leading-snug">
                {describeActivity(log)}
              </p>
              {log.nota && (
                <p className="text-xs text-stone-600 mt-0.5">{log.nota}</p>
              )}
              <p className="text-[11px] font-medium text-stone-400 mt-1">
                {formatRelativeDateTime(log.created_at)}
              </p>
            </div>
          </div>
        );
      })}
    </div>
  );
}
