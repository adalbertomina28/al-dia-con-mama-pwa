import { useState, type FormEvent } from 'react';
import { X, Camera, Image as ImageIcon, Trash2, Loader2, FilePlus2 } from 'lucide-react';
import type { PrescriptionFormInput } from '../hooks/useMedicationsData';
import { getTodayISO } from '../utils/inventory';

interface PrescriptionFormModalProps {
  medicationName: string;
  onClose: () => void;
  onSubmit: (input: PrescriptionFormInput) => Promise<void>;
}

export function PrescriptionFormModal({
  medicationName,
  onClose,
  onSubmit,
}: PrescriptionFormModalProps) {
  const [medico, setMedico] = useState('');
  const [fechaEmision, setFechaEmision] = useState(getTodayISO());
  const [fechaVencimiento, setFechaVencimiento] = useState('');
  const [retenida, setRetenida] = useState(false);
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSubmit({
        medico,
        fecha_emision: fechaEmision,
        fecha_vencimiento: fechaVencimiento,
        requiere_receta_retenida: retenida,
        foto_file: fotoFile,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la receta.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="rx-modal-title"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-md bg-white rounded-t-3xl sm:rounded-3xl shadow-xl p-5 pb-7 sm:p-6 max-h-[90dvh] overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="rx-modal-title" className="text-lg font-bold text-stone-900">
              Nueva receta médica
            </h2>
            <p className="text-sm text-stone-600">{medicationName}</p>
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              Médico tratante
            </label>
            <input
              type="text"
              value={medico}
              onChange={(e) => setMedico(e.target.value)}
              placeholder="Ej. Dra. Morales (Geriatría)"
              className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Fecha emisión
              </label>
              <input
                type="date"
                value={fechaEmision}
                onChange={(e) => setFechaEmision(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Fecha vencimiento
              </label>
              <input
                type="date"
                value={fechaVencimiento}
                onChange={(e) => setFechaVencimiento(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <label className="flex items-center gap-3 min-h-12 px-3.5 rounded-xl bg-stone-50 border border-stone-200 cursor-pointer">
            <input
              type="checkbox"
              checked={retenida}
              onChange={(e) => setRetenida(e.target.checked)}
              className="w-5 h-5 accent-teal-700 rounded"
            />
            <span className="text-sm font-medium text-stone-800">
              Requiere receta retenida en farmacia
            </span>
          </label>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-stone-800">
                Foto de la receta
              </label>
              {fotoFile && (
                <button
                  type="button"
                  onClick={() => setFotoFile(null)}
                  className="min-h-8 px-2 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Quitar
                </button>
              )}
            </div>

            {fotoFile && (
              <p className="text-xs text-teal-800 bg-teal-50 border border-teal-200 rounded-lg px-3 py-1.5 truncate">
                Archivo seleccionado: {fotoFile.name}
              </p>
            )}

            <div className="grid grid-cols-2 gap-2.5">
              <label className="min-h-12 px-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 flex items-center justify-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
                <Camera className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Tomar foto</span>
                <input
                  type="file"
                  accept="image/*"
                  capture="environment"
                  className="hidden"
                  onChange={(e) => {
                    setFotoFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="min-h-12 px-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 flex items-center justify-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Galería</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    setFotoFile(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>
            </div>
          </div>

          {error && (
            <div className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800">
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={saving}
            className="w-full min-h-13 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Guardando receta...
              </>
            ) : (
              <>
                <FilePlus2 className="w-5 h-5" />
                Guardar receta
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
