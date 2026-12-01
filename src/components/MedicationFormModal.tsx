import { useEffect, useState, type FormEvent } from 'react';
import { X, Camera, Image as ImageIcon, Trash2, Loader2, Save } from 'lucide-react';
import type { MedicationType, MedicationWithDetails } from '../types/database';
import type { MedicationFormInput } from '../hooks/useMedicationsData';
import { SignedImage } from './SignedImage';

interface MedicationFormModalProps {
  initialMedication?: MedicationWithDetails | null;
  defaultType?: MedicationType;
  onClose: () => void;
  onSubmit: (input: MedicationFormInput) => Promise<void>;
}

export function MedicationFormModal({
  initialMedication,
  defaultType = 'diario',
  onClose,
  onSubmit,
}: MedicationFormModalProps) {
  const isEditing = Boolean(initialMedication);

  const [nombre, setNombre] = useState(initialMedication?.nombre ?? '');
  const [presentacion, setPresentacion] = useState(
    initialMedication?.presentacion ?? ''
  );
  const [tipo, setTipo] = useState<MedicationType>(
    initialMedication?.tipo ?? defaultType
  );
  const [dosisDiaria, setDosisDiaria] = useState(
    String(initialMedication?.dosis_diaria ?? 1)
  );
  const [horarios, setHorarios] = useState(initialMedication?.horarios ?? '');
  const [notasUso, setNotasUso] = useState(initialMedication?.notas_uso ?? '');
  const [unidadesPorCaja, setUnidadesPorCaja] = useState(
    String(initialMedication?.unidades_por_caja ?? 30)
  );
  const [cantidadInicial, setCantidadInicial] = useState(
    String(initialMedication?.inventory?.cantidad_base ?? 30)
  );
  const [fechaExp, setFechaExp] = useState(
    initialMedication?.inventory?.fecha_expiracion_lote ?? ''
  );
  const [umbralAlerta, setUmbralAlerta] = useState(
    String(initialMedication?.inventory?.umbral_alerta_dias ?? 5)
  );
  const [fotoFile, setFotoFile] = useState<File | null>(null);
  const [fotoPreviewUrl, setFotoPreviewUrl] = useState<string | null>(null);
  const [removeExistingFoto, setRemoveExistingFoto] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!fotoFile) {
      setFotoPreviewUrl(null);
      return;
    }
    const url = URL.createObjectURL(fotoFile);
    setFotoPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [fotoFile]);

  const hasExistingPhoto =
    Boolean(initialMedication?.foto_caja_url) && !removeExistingFoto;
  const hasAnyPhoto = Boolean(fotoFile) || hasExistingPhoto;

  const handleSelectPhoto = (file: File | null) => {
    if (!file) return;
    setFotoFile(file);
    setRemoveExistingFoto(false);
  };

  const handleRemovePhoto = () => {
    setFotoFile(null);
    if (initialMedication?.foto_caja_url) {
      setRemoveExistingFoto(true);
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!nombre.trim() || !presentacion.trim()) {
      setError('Nombre y presentación son obligatorios.');
      return;
    }

    const parsedDosis = tipo === 'diario' ? Number(dosisDiaria) : 0;
    if (tipo === 'diario' && (!Number.isFinite(parsedDosis) || parsedDosis <= 0)) {
      setError('La dosis diaria debe ser mayor a 0 (puede usar decimales como 0.5).');
      return;
    }

    setSaving(true);
    try {
      await onSubmit({
        nombre,
        presentacion,
        tipo,
        dosis_diaria: parsedDosis,
        horarios,
        notas_uso: notasUso,
        unidades_por_caja: Math.max(1, Number(unidadesPorCaja) || 30),
        cantidad_inicial: Math.max(0, Number(cantidadInicial) || 0),
        fecha_expiracion_lote: fechaExp,
        umbral_alerta_dias: Math.max(0, Number(umbralAlerta) || 5),
        foto_file: fotoFile,
        remove_foto: removeExistingFoto,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar medicamento.');
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="med-form-title"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-xl p-5 pb-7 sm:p-6 max-h-[92dvh] overflow-y-auto space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h2 id="med-form-title" className="text-lg font-bold text-stone-900">
            {isEditing ? 'Editar medicamento' : 'Nuevo medicamento'}
          </h2>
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
          {/* Selector de tipo */}
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-stone-100">
            <button
              type="button"
              onClick={() => setTipo('diario')}
              className={`min-h-11 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tipo === 'diario'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-stone-600'
              }`}
            >
              Uso diario
            </button>
            <button
              type="button"
              onClick={() => setTipo('sos')}
              className={`min-h-11 rounded-lg text-sm font-semibold transition-colors cursor-pointer ${
                tipo === 'sos'
                  ? 'bg-white text-teal-800 shadow-xs'
                  : 'text-stone-600'
              }`}
            >
              SOS (Ocasional)
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Nombre *
              </label>
              <input
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Losartán"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Presentación *
              </label>
              <input
                type="text"
                required
                value={presentacion}
                onChange={(e) => setPresentacion(e.target.value)}
                placeholder="Ej. 50mg Tabletas"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {tipo === 'diario' && (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-sm font-medium text-stone-800 mb-1">
                  Dosis diaria *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="0.25"
                  min="0.25"
                  required
                  value={dosisDiaria}
                  onChange={(e) => setDosisDiaria(e.target.value)}
                  placeholder="Ej. 0.5, 1, 2"
                  className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>

              <div>
                <label className="block text-sm font-medium text-stone-800 mb-1">
                  Alerta roja (días)
                </label>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="30"
                  value={umbralAlerta}
                  onChange={(e) => setUmbralAlerta(e.target.value)}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              {tipo === 'diario' ? 'Horarios' : 'Dosis máxima / frecuencia'}
            </label>
            <input
              type="text"
              value={horarios}
              onChange={(e) => setHorarios(e.target.value)}
              placeholder={
                tipo === 'diario'
                  ? 'Ej. 1 en ayunas, 1 en la noche'
                  : 'Ej. Máximo 3 tabletas al día (c/8h)'
              }
              className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              {tipo === 'diario' ? 'Notas de uso' : '¿Para qué síntoma sirve?'}
            </label>
            <textarea
              rows={2}
              value={notasUso}
              onChange={(e) => setNotasUso(e.target.value)}
              placeholder={
                tipo === 'diario'
                  ? 'Ej. Tomar con comida'
                  : 'Ej. Dolor de cabeza, fiebre o malestar general'
              }
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Unidades por caja
              </label>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                value={unidadesPorCaja}
                onChange={(e) => setUnidadesPorCaja(e.target.value)}
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            {!isEditing && (
              <div>
                <label className="block text-sm font-medium text-stone-800 mb-1">
                  Stock actual hoy
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  step="any"
                  min="0"
                  value={cantidadInicial}
                  onChange={(e) => setCantidadInicial(e.target.value)}
                  className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
                />
              </div>
            )}

            <div className={isEditing ? '' : 'col-span-2'}>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Vencimiento del lote (opcional)
              </label>
              <input
                type="date"
                value={fechaExp}
                onChange={(e) => setFechaExp(e.target.value)}
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Foto de caja */}
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <label className="block text-sm font-medium text-stone-800">
                Foto de la caja (opcional)
              </label>
              {hasAnyPhoto && (
                <button
                  type="button"
                  onClick={handleRemovePhoto}
                  className="min-h-9 px-2.5 rounded-lg bg-red-50 hover:bg-red-100 text-red-700 text-xs font-semibold inline-flex items-center gap-1 cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Eliminar foto
                </button>
              )}
            </div>

            {fotoPreviewUrl ? (
              <img
                src={fotoPreviewUrl}
                alt="Vista previa de la caja"
                className="w-full h-40 object-cover rounded-xl border border-stone-200"
              />
            ) : hasExistingPhoto ? (
              <SignedImage
                path={initialMedication?.foto_caja_url}
                alt={`Foto actual de ${initialMedication?.nombre ?? 'la caja'}`}
                className="w-full h-40 object-cover rounded-xl border border-stone-200"
                enableFullscreen={false}
              />
            ) : null}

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
                    handleSelectPhoto(e.target.files?.[0] ?? null);
                    e.target.value = '';
                  }}
                />
              </label>

              <label className="min-h-12 px-3 rounded-xl border border-dashed border-stone-300 bg-stone-50 hover:bg-stone-100 flex items-center justify-center gap-2 text-sm font-medium text-stone-700 cursor-pointer">
                <ImageIcon className="w-4 h-4 text-teal-700 shrink-0" />
                <span>Elegir de galería</span>
                <input
                  type="file"
                  accept="image/*"
                  className="hidden"
                  onChange={(e) => {
                    handleSelectPhoto(e.target.files?.[0] ?? null);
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
                Guardando...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                {isEditing ? 'Guardar cambios' : 'Crear medicamento'}
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
