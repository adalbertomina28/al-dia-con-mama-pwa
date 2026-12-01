import { describe, expect, it } from 'vitest';
import {
  calculateProjection,
  diffDaysISO,
  formatQuantity,
  generateWhatsAppSummary,
  getLotExpirationStatus,
  getPrescriptionAlert,
  getTrafficLightStatus,
} from './inventory';
import type { MedicationWithDetails, Prescription } from '../types/database';

describe('inventory projection logic', () => {
  it('calculates exact calendar day differences across months', () => {
    expect(diffDaysISO('2026-03-01', '2026-03-11')).toBe(10);
    expect(diffDaysISO('2026-03-11', '2026-03-01')).toBe(-10);
    expect(diffDaysISO('2026-02-28', '2026-03-02')).toBe(2);
  });

  it('projects daily stock and remaining days for integer doses', () => {
    const result = calculateProjection(30, '2026-05-01', 2, 5, '2026-05-06');
    expect(result.diasTranscurridos).toBe(5);
    expect(result.stockEstimado).toBe(20);
    expect(result.diasRestantes).toBe(10);
    expect(result.estadoSemaforo).toBe('amarillo');
  });

  it('supports fractional doses like 0.5 and 1.5 tablets/day', () => {
    const halfTablet = calculateProjection(10, '2026-05-01', 0.5, 5, '2026-05-07');
    expect(halfTablet.diasTranscurridos).toBe(6);
    expect(halfTablet.stockEstimado).toBe(7);
    expect(halfTablet.diasRestantes).toBe(14);
    expect(halfTablet.estadoSemaforo).toBe('verde');

    const oneAndHalf = calculateProjection(10, '2026-05-01', 1.5, 5, '2026-05-04');
    expect(oneAndHalf.diasTranscurridos).toBe(3);
    expect(oneAndHalf.stockEstimado).toBe(5.5);
    expect(oneAndHalf.diasRestantes).toBe(3); // floor(5.5 / 1.5) = 3
    expect(oneAndHalf.estadoSemaforo).toBe('rojo');
  });

  it('clamps diasTranscurridos to 0 if fecha_conteo is in the future', () => {
    const result = calculateProjection(20, '2026-05-10', 1, 5, '2026-05-05');
    expect(result.diasTranscurridos).toBe(0);
    expect(result.stockEstimado).toBe(20);
    expect(result.diasRestantes).toBe(20);
    expect(result.estadoSemaforo).toBe('verde');
  });

  it('clamps stockEstimado to 0 when depleted and handles 0 dosis gracefully', () => {
    const depleted = calculateProjection(10, '2026-05-01', 2, 5, '2026-05-20');
    expect(depleted.stockEstimado).toBe(0);
    expect(depleted.diasRestantes).toBe(0);
    expect(depleted.estadoSemaforo).toBe('rojo');

    const zeroDose = calculateProjection(15, '2026-05-01', 0, 5, '2026-05-10');
    expect(zeroDose.stockEstimado).toBe(15);
    expect(zeroDose.diasRestantes).toBe(0);
  });

  it('respects custom umbral_alerta_dias for traffic light status', () => {
    expect(getTrafficLightStatus(5, 5)).toBe('rojo');
    expect(getTrafficLightStatus(6, 5)).toBe('amarillo');
    expect(getTrafficLightStatus(10, 5)).toBe('amarillo');
    expect(getTrafficLightStatus(11, 5)).toBe('verde');
    expect(getTrafficLightStatus(7, 8)).toBe('rojo');
  });

  it('detects prescription alerts (retained, expiring <= 15 days, expired)', () => {
    const baseRx: Prescription = {
      id: 'rx-1',
      medication_id: 'm-1',
      medico: 'Dr. Pérez',
      foto_receta_url: null,
      fecha_emision: '2026-04-01',
      fecha_vencimiento: '2026-05-15',
      requiere_receta_retenida: false,
      activa: true,
      created_at: '2026-04-01T00:00:00Z',
    };

    expect(getPrescriptionAlert([baseRx], '2026-05-01').isExpiringSoon).toBe(true);
    expect(getPrescriptionAlert([baseRx], '2026-05-01').label).toBe('Receta vence en 14 días');
    expect(getPrescriptionAlert([baseRx], '2026-05-20').isExpired).toBe(true);
    expect(
      getPrescriptionAlert(
        [{ ...baseRx, fecha_vencimiento: '2026-09-01', requiere_receta_retenida: true }],
        '2026-05-01'
      ).label
    ).toBe('Receta retenida');
  });

  it('evaluates lot expiration status for SOS/daily alerts', () => {
    expect(getLotExpirationStatus(null, '2026-05-01').status).toBe('sin_fecha');
    expect(getLotExpirationStatus('2026-04-20', '2026-05-01').status).toBe('vencido');
    expect(getLotExpirationStatus('2026-05-20', '2026-05-01').status).toBe('por_vencer');
    expect(getLotExpirationStatus('2026-07-01', '2026-05-01').status).toBe('ok');
  });

  it('formats quantities and generates WhatsApp medical summary', () => {
    expect(formatQuantity(30)).toBe('30');
    expect(formatQuantity(12.5)).toBe('12.5');

    const meds: MedicationWithDetails[] = [
      {
        id: '1',
        nombre: 'Losartán',
        presentacion: '50mg',
        tipo: 'diario',
        dosis_diaria: 1,
        horarios: '1 en la mañana',
        notas_uso: 'Tomar con agua',
        foto_caja_url: null,
        unidades_por_caja: 30,
        activo: true,
        created_at: '',
        updated_at: '',
        inventory: null,
        prescriptions: [],
      },
      {
        id: '2',
        nombre: 'Paracetamol',
        presentacion: '500mg',
        tipo: 'sos',
        dosis_diaria: 0,
        horarios: 'Máx 3 al día',
        notas_uso: 'Dolor de cabeza o fiebre',
        foto_caja_url: null,
        unidades_por_caja: 20,
        activo: true,
        created_at: '',
        updated_at: '',
        inventory: null,
        prescriptions: [],
      },
    ];

    const summary = generateWhatsAppSummary(meds, '2026-05-01');
    expect(summary).toContain('ROSSANA CASTILLO');
    expect(summary).toContain('Losartán 50mg');
    expect(summary).toContain('Paracetamol 500mg');
  });
});
