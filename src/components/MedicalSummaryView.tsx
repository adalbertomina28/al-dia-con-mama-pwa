import { useState } from 'react';
import { Copy, Check, Printer, Pill, HeartPulse } from 'lucide-react';
import type { MedicationWithDetails } from '../types/database';
import {
  formatQuantity,
  formatShortDate,
  generateWhatsAppSummary,
  getTodayISO,
} from '../utils/inventory';

interface MedicalSummaryViewProps {
  medications: MedicationWithDetails[];
}

export function MedicalSummaryView({ medications }: MedicalSummaryViewProps) {
  const [copied, setCopied] = useState(false);

  const diarios = medications.filter((m) => m.tipo === 'diario');
  const sos = medications.filter((m) => m.tipo === 'sos');
  const todayFormatted = formatShortDate(getTodayISO());

  const handleCopyWhatsApp = async () => {
    const text = generateWhatsAppSummary(medications);
    try {
      await navigator.clipboard.writeText(text);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = text;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2500);
  };

  return (
    <div className="space-y-4">
      {/* Botones de acción (ocultos al imprimir) */}
      <div className="no-print grid grid-cols-2 gap-2.5">
        <button
          type="button"
          onClick={handleCopyWhatsApp}
          className="min-h-12 px-3 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs cursor-pointer"
        >
          {copied ? (
            <>
              <Check className="w-4 h-4 shrink-0" />
              ¡Copiado!
            </>
          ) : (
            <>
              <Copy className="w-4 h-4 shrink-0" />
              Copiar WhatsApp
            </>
          )}
        </button>

        <button
          type="button"
          onClick={() => window.print()}
          className="min-h-12 px-3 rounded-xl bg-stone-900 hover:bg-stone-800 text-white font-semibold text-sm flex items-center justify-center gap-2 shadow-xs cursor-pointer"
        >
          <Printer className="w-4 h-4 shrink-0" />
          Imprimir / PDF
        </button>
      </div>

      {/* Ficha Clínica */}
      <article className="print-card rounded-2xl bg-white border border-stone-200 p-5 space-y-5 shadow-xs">
        <header className="border-b border-stone-200 pb-4">
          <p className="text-xs font-bold uppercase tracking-wider text-teal-700">
            Al Día con Mamá · Resumen Clínico
          </p>
          <h2 className="text-xl font-bold text-stone-900 mt-1">
            Ficha Médica — Rossana Castillo
          </h2>
          <p className="text-xs text-stone-500 mt-1">
            Actualizado al {todayFormatted}
          </p>
        </header>

        {/* Diarios */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-stone-700 flex items-center gap-2">
            <Pill className="w-4 h-4 text-teal-700" />
            Medicamentos Diarios ({diarios.length})
          </h3>

          {diarios.length === 0 ? (
            <p className="text-sm text-stone-500">Sin medicamentos diarios activos.</p>
          ) : (
            <ul className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
              {diarios.map((med) => (
                <li key={med.id} className="p-3.5 bg-white">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-bold text-stone-900">
                      {med.nombre}{' '}
                      <span className="font-medium text-stone-600">
                        {med.presentacion}
                      </span>
                    </span>
                    <span className="shrink-0 text-sm font-bold text-teal-800">
                      {formatQuantity(med.dosis_diaria)}/día
                    </span>
                  </div>
                  {med.horarios && (
                    <p className="text-sm text-stone-700 mt-1">
                      <strong>Horarios:</strong> {med.horarios}
                    </p>
                  )}
                  {med.notas_uso && (
                    <p className="text-xs text-stone-600 mt-1">
                      <strong>Notas:</strong> {med.notas_uso}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* SOS */}
        <section className="space-y-3">
          <h3 className="text-sm font-bold uppercase tracking-wide text-stone-700 flex items-center gap-2">
            <HeartPulse className="w-4 h-4 text-rose-600" />
            Medicamentos SOS / Ocasionales ({sos.length})
          </h3>

          {sos.length === 0 ? (
            <p className="text-sm text-stone-500">Sin medicamentos SOS activos.</p>
          ) : (
            <ul className="divide-y divide-stone-200 border border-stone-200 rounded-xl overflow-hidden">
              {sos.map((med) => (
                <li key={med.id} className="p-3.5 bg-white">
                  <div className="font-bold text-stone-900">
                    {med.nombre}{' '}
                    <span className="font-medium text-stone-600">
                      {med.presentacion}
                    </span>
                  </div>
                  {med.notas_uso && (
                    <p className="text-sm text-stone-700 mt-1">
                      <strong>Indicación:</strong> {med.notas_uso}
                    </p>
                  )}
                  {med.horarios && (
                    <p className="text-xs text-stone-600 mt-1">
                      <strong>Dosis máx.:</strong> {med.horarios}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </article>
    </div>
  );
}
