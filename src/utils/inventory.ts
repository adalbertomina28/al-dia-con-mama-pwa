import type {
  InventoryProjection,
  MedicationWithDetails,
  Prescription,
  PrescriptionAlert,
  TrafficLightStatus,
} from '../types/database';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * Devuelve la fecha local actual en formato YYYY-MM-DD (sin desfases UTC).
 */
export function getTodayISO(date: Date = new Date()): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Parsea una fecha YYYY-MM-DD a timestamp UTC de medianoche para diferencias exactas en días.
 */
function parseISODateToUTCMidnight(isoDate: string): number {
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  return Date.UTC(y, (m || 1) - 1, d || 1);
}

/**
 * Calcula la diferencia en días calendario (toISO - fromISO).
 */
export function diffDaysISO(fromISO: string, toISO: string): number {
  const fromMs = parseISODateToUTCMidnight(fromISO);
  const toMs = parseISODateToUTCMidnight(toISO);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

/**
 * Redondea a 2 decimales para evitar imprecisiones de punto flotante (ej. 0.30000000000000004).
 */
export function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * Calcula el estado del semáforo de urgencia:
 * - Rojo (Crítico): diasRestantes <= umbral (por defecto 5)
 * - Amarillo (Preventivo): umbral < diasRestantes <= 10 (o max(10, umbral + 5))
 * - Verde (Cubierto): > 10
 */
export function getTrafficLightStatus(
  diasRestantes: number,
  umbralAlertaDias: number = 5
): TrafficLightStatus {
  const rojoLimite = Math.max(0, umbralAlertaDias);
  const amarilloLimite = Math.max(10, rojoLimite);

  if (diasRestantes <= rojoLimite) {
    return 'rojo';
  }
  if (diasRestantes <= amarilloLimite) {
    return 'amarillo';
  }
  return 'verde';
}

/**
 * Calcula la proyección matemática de inventario para un medicamento diario.
 */
export function calculateProjection(
  cantidadBase: number,
  fechaConteo: string,
  dosisDiaria: number,
  umbralAlertaDias: number = 5,
  todayISO: string = getTodayISO()
): InventoryProjection {
  const safeCantidadBase = Number.isFinite(cantidadBase) ? Math.max(0, cantidadBase) : 0;
  const safeDosis = Number.isFinite(dosisDiaria) ? Math.max(0, dosisDiaria) : 0;

  const diasTranscurridos = Math.max(0, diffDaysISO(fechaConteo, todayISO));
  const stockEstimado = round2(Math.max(0, safeCantidadBase - diasTranscurridos * safeDosis));
  const diasRestantes = safeDosis > 0 ? Math.floor(stockEstimado / safeDosis) : 0;
  const estadoSemaforo = getTrafficLightStatus(diasRestantes, umbralAlertaDias);

  return {
    diasTranscurridos,
    stockEstimado,
    diasRestantes,
    estadoSemaforo,
  };
}

/**
 * Evalúa si un medicamento tiene alertas de receta:
 * - requiere_receta_retenida = true
 * - receta activa con fecha_vencimiento <= 15 días o ya vencida
 */
export function getPrescriptionAlert(
  prescriptions: Prescription[],
  todayISO: string = getTodayISO()
): PrescriptionAlert {
  const activePrescriptions = prescriptions.filter((p) => p.activa);
  const isRetained = activePrescriptions.some((p) => p.requiere_receta_retenida);

  let minDays: number | null = null;
  for (const rx of activePrescriptions) {
    if (!rx.fecha_vencimiento) continue;
    const days = diffDaysISO(todayISO, rx.fecha_vencimiento);
    if (minDays === null || days < minDays) {
      minDays = days;
    }
  }

  const isExpired = minDays !== null && minDays < 0;
  const isExpiringSoon = minDays !== null && minDays >= 0 && minDays <= 15;
  const hasAlert = isRetained || isExpired || isExpiringSoon;

  let label: string | null = null;
  if (isExpired) {
    label = 'Receta vencida';
  } else if (isExpiringSoon && minDays !== null) {
    label =
      minDays === 0
        ? 'Receta vence hoy'
        : `Receta vence en ${minDays} ${minDays === 1 ? 'día' : 'días'}`;
  } else if (isRetained) {
    label = 'Receta retenida';
  }

  return {
    hasAlert,
    isRetained,
    isExpiringSoon,
    isExpired,
    daysUntilExpiration: minDays,
    label,
  };
}

/**
 * Evalúa si el lote está vencido o por vencer en menos de 30 días.
 */
export function getLotExpirationStatus(
  fechaExpiracionLote: string | null | undefined,
  todayISO: string = getTodayISO()
): { status: 'ok' | 'por_vencer' | 'vencido' | 'sin_fecha'; daysRemaining: number | null } {
  if (!fechaExpiracionLote) {
    return { status: 'sin_fecha', daysRemaining: null };
  }
  const days = diffDaysISO(todayISO, fechaExpiracionLote);
  if (days < 0) {
    return { status: 'vencido', daysRemaining: days };
  }
  if (days < 30) {
    return { status: 'por_vencer', daysRemaining: days };
  }
  return { status: 'ok', daysRemaining: days };
}

/**
 * Formatea cantidades numéricas eliminando ceros innecesarios (ej. 30.00 -> "30", 12.50 -> "12.5").
 */
export function formatQuantity(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) return '0';
  return String(round2(value));
}

/**
 * Formatea una fecha YYYY-MM-DD a formato legible corto en español (ej. "15 mar 2026").
 */
export function formatShortDate(isoDate: string | null | undefined): string {
  if (!isoDate) return 'Sin fecha';
  const [y, m, d] = isoDate.slice(0, 10).split('-').map(Number);
  if (!y || !m || !d) return isoDate;
  const date = new Date(y, m - 1, d);
  return date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  });
}

/**
 * Formatea un timestamp ISO para la bitácora familiar ("Hoy 14:20", "Ayer 09:15", "12 mar · 18:05").
 */
export function formatRelativeDateTime(
  isoTimestamp: string,
  now: Date = new Date()
): string {
  const date = new Date(isoTimestamp);
  if (Number.isNaN(date.getTime())) return '';

  const timeStr = date.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const dateISO = getTodayISO(date);
  const todayISO = getTodayISO(now);
  const diff = diffDaysISO(dateISO, todayISO);

  if (diff === 0) return `Hoy ${timeStr}`;
  if (diff === 1) return `Ayer ${timeStr}`;

  const shortDate = date.toLocaleDateString('es-ES', {
    day: 'numeric',
    month: 'short',
  });
  return `${shortDate} · ${timeStr}`;
}

/**
 * Genera texto formateado listo para pegar en WhatsApp desde la Ficha Médica.
 */
export function generateWhatsAppSummary(
  medications: MedicationWithDetails[],
  todayISO: string = getTodayISO()
): string {
  const active = medications.filter((m) => m.activo);
  const diarios = active.filter((m) => m.tipo === 'diario');
  const sos = active.filter((m) => m.tipo === 'sos');

  const lines: string[] = [
    '📋 *FICHA MÉDICA — ROSSANA CASTILLO*',
    `📅 Actualizado: ${formatShortDate(todayISO)}`,
    '',
  ];

  lines.push('💊 *MEDICAMENTOS DIARIOS*');
  if (diarios.length === 0) {
    lines.push('• Sin medicamentos diarios registrados.');
  } else {
    for (const med of diarios) {
      const dosis = `${formatQuantity(med.dosis_diaria)}/día`;
      const horario = med.horarios ? ` · ${med.horarios}` : '';
      lines.push(`• *${med.nombre} ${med.presentacion}* — ${dosis}${horario}`);
      if (med.notas_uso) {
        lines.push(`  _${med.notas_uso}_`);
      }
    }
  }

  lines.push('');
  lines.push('🩹 *MEDICAMENTOS SOS (OCASIONALES)*');
  if (sos.length === 0) {
    lines.push('• Sin medicamentos SOS registrados.');
  } else {
    for (const med of sos) {
      const notas = med.notas_uso ? ` — ${med.notas_uso}` : '';
      const horario = med.horarios ? ` (${med.horarios})` : '';
      lines.push(`• *${med.nombre} ${med.presentacion}*${notas}${horario}`);
    }
  }

  lines.push('');
  lines.push('_Enviado desde Al Día con Mamá_');

  return lines.join('\n');
}
