import { useState, type FormEvent } from 'react';
import { X, Save, Loader2, ShieldAlert } from 'lucide-react';
import type { PatientProfile } from '../types/database';
import type { PatientProfileInput } from '../hooks/useMedicationsData';

interface PatientProfileModalProps {
  profile: PatientProfile | null;
  onClose: () => void;
  onSave: (input: PatientProfileInput) => Promise<void>;
}

const BLOOD_TYPES = ['', 'O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'];

export function PatientProfileModal({
  profile,
  onClose,
  onSave,
}: PatientProfileModalProps) {
  const [nombreCompleto, setNombreCompleto] = useState(
    profile?.nombre_completo ?? 'Rossana Castillo'
  );
  const [fechaNacimiento, setFechaNacimiento] = useState(
    profile?.fecha_nacimiento ?? ''
  );
  const [cedulaId, setCedulaId] = useState(profile?.cedula_id ?? '');
  const [tipoSangre, setTipoSangre] = useState(profile?.tipo_sangre ?? '');
  const [alergias, setAlergias] = useState(profile?.alergias ?? '');
  const [diagnosticos, setDiagnosticos] = useState(profile?.diagnosticos ?? '');
  const [seguroMedico, setSeguroMedico] = useState(profile?.seguro_medico ?? '');
  const [medicoCabecera, setMedicoCabecera] = useState(
    profile?.medico_cabecera ?? ''
  );
  const [medicoTelefono, setMedicoTelefono] = useState(
    profile?.medico_telefono ?? ''
  );
  const [emergenciaNombre, setEmergenciaNombre] = useState(
    profile?.contacto_emergencia_nombre ?? ''
  );
  const [emergenciaTelefono, setEmergenciaTelefono] = useState(
    profile?.contacto_emergencia_telefono ?? ''
  );
  const [notasAdicionales, setNotasAdicionales] = useState(
    profile?.notas_adicionales ?? ''
  );

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await onSave({
        nombre_completo: nombreCompleto,
        fecha_nacimiento: fechaNacimiento,
        cedula_id: cedulaId,
        tipo_sangre: tipoSangre,
        alergias,
        diagnosticos,
        seguro_medico: seguroMedico,
        medico_cabecera: medicoCabecera,
        medico_telefono: medicoTelefono,
        contacto_emergencia_nombre: emergenciaNombre,
        contacto_emergencia_telefono: emergenciaTelefono,
        notas_adicionales: notasAdicionales,
      });
      onClose();
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'No se pudo guardar la ficha médica.';
      if (msg.toLowerCase().includes('patient_profile')) {
        setError(
          'Falta crear la tabla patient_profile en Supabase. Ejecuta supabase/patient_profile.sql en el SQL Editor.'
        );
      } else {
        setError(msg);
      }
      setSaving(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="profile-modal-title"
      className="fixed inset-0 z-50 bg-stone-950/50 backdrop-blur-[2px] flex items-end sm:items-center justify-center p-0 sm:p-4"
    >
      <div className="w-full sm:max-w-lg bg-white rounded-t-3xl sm:rounded-3xl shadow-xl p-5 pb-7 sm:p-6 max-h-[92dvh] overflow-y-auto space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h2 id="profile-modal-title" className="text-lg font-bold text-stone-900">
              Ficha clínica y emergencia
            </h2>
            <p className="text-xs text-stone-500">
              Datos rápidos para consultas médicas y urgencias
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

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              Nombre completo
            </label>
            <input
              type="text"
              required
              value={nombreCompleto}
              onChange={(e) => setNombreCompleto(e.target.value)}
              className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Fecha de nacimiento
              </label>
              <input
                type="date"
                value={fechaNacimiento}
                onChange={(e) => setFechaNacimiento(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Tipo de sangre
              </label>
              <select
                value={tipoSangre}
                onChange={(e) => setTipoSangre(e.target.value)}
                className="w-full min-h-12 px-3 rounded-xl border border-stone-300 text-base bg-white focus:outline-none focus:ring-2 focus:ring-teal-600"
              >
                <option value="">Seleccionar...</option>
                {BLOOD_TYPES.filter(Boolean).map((bt) => (
                  <option key={bt} value={bt}>
                    {bt}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Cédula / Documento ID
              </label>
              <input
                type="text"
                value={cedulaId}
                onChange={(e) => setCedulaId(e.target.value)}
                placeholder="Ej. 8-123-456"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-stone-800 mb-1">
                Seguro médico / Póliza
              </label>
              <input
                type="text"
                value={seguroMedico}
                onChange={(e) => setSeguroMedico(e.target.value)}
                placeholder="Ej. CSS / Póliza #12345"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 text-base focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Alergias destacadas */}
          <div className="rounded-2xl bg-red-50/70 border border-red-200 p-3.5 space-y-1.5">
            <label className="flex items-center gap-1.5 text-sm font-bold text-red-900">
              <ShieldAlert className="w-4 h-4 text-red-600" />
              Alergias a medicamentos o alimentos
            </label>
            <textarea
              rows={2}
              value={alergias}
              onChange={(e) => setAlergias(e.target.value)}
              placeholder="Ej. Penicilina, Ibuprofeno (dejar vacío si no tiene alergias conocidas)"
              className="w-full px-3 py-2 rounded-xl border border-red-200 bg-white text-sm text-stone-900 focus:outline-none focus:ring-2 focus:ring-red-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              Diagnósticos / Condiciones principales
            </label>
            <textarea
              rows={2}
              value={diagnosticos}
              onChange={(e) => setDiagnosticos(e.target.value)}
              placeholder="Ej. Hipertensión arterial, hipotiroidismo..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
            />
          </div>

          {/* Médico de cabecera */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Médico de cabecera
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={medicoCabecera}
                onChange={(e) => setMedicoCabecera(e.target.value)}
                placeholder="Nombre del médico y especialidad"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="tel"
                value={medicoTelefono}
                onChange={(e) => setMedicoTelefono(e.target.value)}
                placeholder="Teléfono (ej. +507 6000-0000)"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          {/* Contacto de emergencia */}
          <div className="rounded-2xl bg-stone-50 border border-stone-200 p-3.5 space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-stone-600">
              Contacto de emergencia familiar
            </p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <input
                type="text"
                value={emergenciaNombre}
                onChange={(e) => setEmergenciaNombre(e.target.value)}
                placeholder="Ej. Rachel Guerra (Hija)"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
              <input
                type="tel"
                value={emergenciaTelefono}
                onChange={(e) => setEmergenciaTelefono(e.target.value)}
                placeholder="Teléfono (ej. +507 6000-0000)"
                className="w-full min-h-12 px-3.5 rounded-xl border border-stone-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-stone-800 mb-1">
              Notas importantes de cuidado (opcional)
            </label>
            <textarea
              rows={2}
              value={notasAdicionales}
              onChange={(e) => setNotasAdicionales(e.target.value)}
              placeholder="Ej. Dificultad para tragar pastillas grandes, usa bastón..."
              className="w-full px-3.5 py-2.5 rounded-xl border border-stone-300 text-sm focus:outline-none focus:ring-2 focus:ring-teal-600"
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
            className="w-full min-h-13 rounded-xl bg-teal-700 hover:bg-teal-800 disabled:opacity-50 text-white font-bold text-base shadow-sm flex items-center justify-center gap-2 cursor-pointer"
          >
            {saving ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Guardando ficha...
              </>
            ) : (
              <>
                <Save className="w-5 h-5" />
                Guardar información
              </>
            )}
          </button>
        </form>
      </div>
    </div>
  );
}
