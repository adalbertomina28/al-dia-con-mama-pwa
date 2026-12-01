import { useState } from 'react';
import {
  ArrowLeft,
  PackagePlus,
  SlidersHorizontal,
  Pencil,
  Archive,
  FilePlus2,
  FileWarning,
  Calendar,
  Clock,
  Trash2,
  CheckCircle2,
} from 'lucide-react';
import type { MedicationWithDetails } from '../types/database';
import type { PrescriptionFormInput } from '../hooks/useMedicationsData';
import {
  calculateProjection,
  formatQuantity,
  formatShortDate,
  getLotExpirationStatus,
  getPrescriptionAlert,
} from '../utils/inventory';
import { SignedImage } from './SignedImage';
import { PrescriptionFormModal } from './PrescriptionFormModal';

interface MedicationDetailViewProps {
  medication: MedicationWithDetails;
  onBack: () => void;
  onRestock: () => void;
  onAdjustStock: () => void;
  onEdit: () => void;
  onArchive: () => Promise<void>;
  onAddPrescription: (input: PrescriptionFormInput) => Promise<void>;
  onTogglePrescription: (id: string, activa: boolean) => Promise<void>;
  onDeletePrescription: (id: string) => Promise<void>;
}

export function MedicationDetailView({
  medication,
  onBack,
  onRestock,
  onAdjustStock,
  onEdit,
  onArchive,
  onAddPrescription,
  onTogglePrescription,
  onDeletePrescription,
}: MedicationDetailViewProps) {
  const [showRxModal, setShowRxModal] = useState(false);
  const [archiving, setArchiving] = useState(false);

  const isDaily = medication.tipo === 'diario';
  const projection = isDaily
    ? calculateProjection(
        medication.inventory?.cantidad_base ?? 0,
        medication.inventory?.fecha_conteo ?? new Date().toISOString().slice(0, 10),
        medication.dosis_diaria,
        medication.inventory?.umbral_alerta_dias ?? 5
      )
    : null;

  const lotStatus = getLotExpirationStatus(
    medication.inventory?.fecha_expiracion_lote
  );
  const rxAlert = getPrescriptionAlert(medication.prescriptions);

  const handleArchive = async () => {
    const confirmed = window.confirm(
      `¿Archivar "${medication.nombre} ${medication.presentacion}"? Dejará de aparecer en las listas activas.`
    );
    if (!confirmed) return;
    setArchiving(true);
    try {
      await onArchive();
      onBack();
    } finally {
      setArchiving(false);
    }
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Top bar */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBack}
          className="min-h-11 px-3 -ml-2 rounded-xl hover:bg-stone-200/70 text-stone-800 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
        >
          <ArrowLeft className="w-5 h-5" />
          Volver
        </button>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onEdit}
            className="min-h-11 px-3.5 rounded-xl bg-white border border-stone-200 hover:bg-stone-100 text-stone-800 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-4 h-4" />
            Editar
          </button>
          <button
            type="button"
            disabled={archiving}
            onClick={handleArchive}
            aria-label="Archivar medicamento"
            className="min-h-11 w-11 rounded-xl bg-white border border-stone-200 hover:bg-red-50 hover:border-red-200 hover:text-red-700 text-stone-600 flex items-center justify-center cursor-pointer"
          >
            <Archive className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Cabecera e imagen de caja */}
      <div className="rounded-2xl bg-white border border-stone-200 p-4 space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <span className="inline-block text-xs font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-teal-50 text-teal-800 mb-1.5">
              {isDaily ? 'Medicamento Diario' : 'Medicamento SOS'}
            </span>
            <h2 className="text-xl font-bold text-stone-900">
              {medication.nombre}
            </h2>
            <p className="text-sm font-medium text-stone-600">
              {medication.presentacion}
            </p>
          </div>

          {projection && (
            <div className="text-right">
              <div className="text-2xl font-extrabold text-stone-900 leading-none">
                {projection.diasRestantes}
              </div>
              <div className="text-xs font-medium text-stone-500 mt-1">
                días restantes
              </div>
            </div>
          )}
        </div>

        {medication.foto_caja_url && (
          <SignedImage
            path={medication.foto_caja_url}
            alt={`Caja de ${medication.nombre} ${medication.presentacion}`}
            className="w-full h-52 object-cover rounded-xl border border-stone-200"
          />
        )}

        {/* Métricas de stock */}
        <div className="grid grid-cols-2 gap-2.5 text-sm">
          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            <div className="text-xs text-stone-500">
              {isDaily ? 'Stock estimado hoy' : 'Stock físico actual'}
            </div>
            <div className="text-lg font-bold text-stone-900 mt-0.5">
              {formatQuantity(
                isDaily
                  ? projection?.stockEstimado
                  : medication.inventory?.cantidad_base ?? 0
              )}{' '}
              u.
            </div>
            <div className="text-[11px] text-stone-500 mt-0.5">
              Conteo: {formatShortDate(medication.inventory?.fecha_conteo)}
            </div>
          </div>

          <div className="rounded-xl bg-stone-50 border border-stone-200 p-3">
            <div className="text-xs text-stone-500">
              {isDaily ? 'Dosis diaria' : 'Unidades por caja'}
            </div>
            <div className="text-lg font-bold text-stone-900 mt-0.5">
              {isDaily
                ? `${formatQuantity(medication.dosis_diaria)}/día`
                : `${medication.unidades_por_caja} u.`}
            </div>
            <div className="text-[11px] text-stone-500 mt-0.5">
              Caja: {medication.unidades_por_caja} u.
            </div>
          </div>
        </div>

        {/* Detalles clínicos */}
        <div className="space-y-2 text-sm text-stone-700 pt-1">
          {medication.horarios && (
            <div className="flex items-start gap-2">
              <Clock className="w-4 h-4 text-teal-700 shrink-0 mt-0.5" />
              <span>
                <strong className="text-stone-900">
                  {isDaily ? 'Horarios:' : 'Dosis máxima:'}
                </strong>{' '}
                {medication.horarios}
              </span>
            </div>
          )}

          {medication.notas_uso && (
            <div className="rounded-xl bg-amber-50/70 border border-amber-200/80 p-3 text-stone-800">
              <strong className="block text-xs uppercase tracking-wide text-amber-900 mb-0.5">
                {isDaily ? 'Notas de uso' : 'Síntoma / Indicación'}
              </strong>
              {medication.notas_uso}
            </div>
          )}

          {medication.inventory?.fecha_expiracion_lote && (
            <div
              className={`flex items-center gap-2 text-sm font-medium ${
                lotStatus.status === 'vencido'
                  ? 'text-red-700'
                  : lotStatus.status === 'por_vencer'
                  ? 'text-amber-700'
                  : 'text-stone-600'
              }`}
            >
              <Calendar className="w-4 h-4 shrink-0" />
              <span>
                Vencimiento lote:{' '}
                {formatShortDate(medication.inventory.fecha_expiracion_lote)}
                {lotStatus.status === 'vencido' && ' (Vencido)'}
                {lotStatus.status === 'por_vencer' &&
                  ` (vence en ${lotStatus.daysRemaining} días)`}
              </span>
            </div>
          )}
        </div>

        {/* Acciones rápidas de inventario */}
        <div className="grid grid-cols-2 gap-2.5 pt-2">
          <button
            type="button"
            onClick={onRestock}
            className="min-h-12 px-3 rounded-xl bg-teal-700 hover:bg-teal-800 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <PackagePlus className="w-4 h-4" />
            + Reposición
          </button>
          <button
            type="button"
            onClick={onAdjustStock}
            className="min-h-12 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm flex items-center justify-center gap-1.5 cursor-pointer"
          >
            <SlidersHorizontal className="w-4 h-4" />
            Ajustar stock
          </button>
        </div>
      </div>

      {/* Sección de Recetas Médicas */}
      <section className="rounded-2xl bg-white border border-stone-200 p-4 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-stone-900">Recetas médicas</h3>
            {rxAlert.hasAlert && rxAlert.label && (
              <p className="text-xs font-semibold text-rose-700 flex items-center gap-1 mt-0.5">
                <FileWarning className="w-3.5 h-3.5" />
                {rxAlert.label}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => setShowRxModal(true)}
            className="min-h-11 px-3.5 rounded-xl bg-teal-50 hover:bg-teal-100 text-teal-800 font-semibold text-sm inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FilePlus2 className="w-4 h-4" />
            Agregar receta
          </button>
        </div>

        {medication.prescriptions.length === 0 ? (
          <p className="text-sm text-stone-500 py-3 text-center">
            No hay recetas guardadas para este medicamento.
          </p>
        ) : (
          <div className="space-y-3">
            {medication.prescriptions.map((rx) => (
              <div
                key={rx.id}
                className={`rounded-xl border p-3.5 space-y-2.5 ${
                  rx.activa
                    ? 'border-stone-200 bg-stone-50/70'
                    : 'border-stone-200 bg-stone-100/50 opacity-70'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="font-semibold text-sm text-stone-900">
                      {rx.medico || 'Médico no especificado'}
                    </div>
                    <div className="text-xs text-stone-600 mt-0.5 space-x-2">
                      {rx.fecha_emision && (
                        <span>Emitida: {formatShortDate(rx.fecha_emision)}</span>
                      )}
                      {rx.fecha_vencimiento && (
                        <span>· Vence: {formatShortDate(rx.fecha_vencimiento)}</span>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {rx.requiere_receta_retenida && (
                      <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-100 text-rose-800">
                        Retenida
                      </span>
                    )}
                    <span
                      className={`text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                        rx.activa
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-stone-200 text-stone-600'
                      }`}
                    >
                      {rx.activa ? 'Activa' : 'Histórica'}
                    </span>
                  </div>
                </div>

                {rx.foto_receta_url && (
                  <SignedImage
                    path={rx.foto_receta_url}
                    alt={`Receta de ${medication.nombre} (${rx.medico || 'Sin médico'})`}
                    className="w-full h-44 object-cover rounded-xl border border-stone-200"
                  />
                )}

                <div className="flex items-center justify-end gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => onTogglePrescription(rx.id, !rx.activa)}
                    className="min-h-9 px-3 rounded-lg bg-white border border-stone-200 hover:bg-stone-100 text-xs font-medium text-stone-700 inline-flex items-center gap-1 cursor-pointer"
                  >
                    <CheckCircle2 className="w-3.5 h-3.5" />
                    {rx.activa ? 'Marcar histórica' : 'Reactivar'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (window.confirm('¿Eliminar esta receta?')) {
                        void onDeletePrescription(rx.id);
                      }
                    }}
                    aria-label="Eliminar receta"
                    className="min-h-9 px-2.5 rounded-lg bg-white border border-stone-200 hover:bg-red-50 hover:text-red-700 text-stone-500 cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {showRxModal && (
        <PrescriptionFormModal
          medicationName={`${medication.nombre} ${medication.presentacion}`}
          onClose={() => setShowRxModal(false)}
          onSubmit={onAddPrescription}
        />
      )}
    </div>
  );
}
