import { useCallback, useEffect, useState } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from '../context/AuthContext';
import type {
  ActivityAction,
  ActivityLog,
  Inventory,
  MedicationType,
  MedicationWithDetails,
  Prescription,
} from '../types/database';
import { calculateProjection, getTodayISO, round2 } from '../utils/inventory';
import { deleteMedImage, uploadMedImage } from '../utils/images';

export interface MedicationFormInput {
  nombre: string;
  presentacion: string;
  tipo: MedicationType;
  dosis_diaria: number;
  horarios: string;
  notas_uso: string;
  unidades_por_caja: number;
  cantidad_inicial: number;
  fecha_expiracion_lote: string;
  umbral_alerta_dias: number;
  foto_file?: File | null;
  remove_foto?: boolean;
}

export interface PrescriptionFormInput {
  medico: string;
  fecha_emision: string;
  fecha_vencimiento: string;
  requiere_receta_retenida: boolean;
  foto_file?: File | null;
}

function normalizeMedicationRow(row: Record<string, unknown>): MedicationWithDetails {
  const rawInv = row.inventory;
  let inventory: Inventory | null = null;
  if (Array.isArray(rawInv)) {
    inventory = (rawInv[0] as Inventory | undefined) ?? null;
  } else if (rawInv && typeof rawInv === 'object') {
    inventory = rawInv as Inventory;
  }

  if (inventory) {
    inventory = {
      ...inventory,
      cantidad_base: Number(inventory.cantidad_base ?? 0),
      umbral_alerta_dias: Number(inventory.umbral_alerta_dias ?? 5),
    };
  }

  const rawPrescriptions = Array.isArray(row.prescriptions)
    ? (row.prescriptions as Prescription[])
    : [];

  return {
    id: String(row.id),
    nombre: String(row.nombre),
    presentacion: String(row.presentacion),
    tipo: row.tipo as MedicationType,
    dosis_diaria: Number(row.dosis_diaria ?? 0),
    horarios: (row.horarios as string | null) ?? null,
    notas_uso: (row.notas_uso as string | null) ?? null,
    foto_caja_url: (row.foto_caja_url as string | null) ?? null,
    unidades_por_caja: Number(row.unidades_por_caja ?? 30),
    activo: Boolean(row.activo),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
    inventory,
    prescriptions: rawPrescriptions.sort((a, b) =>
      (b.created_at || '').localeCompare(a.created_at || '')
    ),
  };
}

export function useMedicationsData() {
  const { user, displayName } = useAuth();
  const [medications, setMedications] = useState<MedicationWithDetails[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchAll = useCallback(async () => {
    if (!user) return;
    setError(null);

    try {
      const [medsRes, logsRes] = await Promise.all([
        supabase
          .from('medications')
          .select('*, inventory(*), prescriptions(*)')
          .eq('activo', true)
          .order('nombre', { ascending: true }),
        supabase
          .from('activity_log')
          .select('*, medications(nombre, presentacion)')
          .order('created_at', { ascending: false })
          .limit(80),
      ]);

      if (medsRes.error) throw medsRes.error;
      if (logsRes.error) throw logsRes.error;

      const normalized = (medsRes.data ?? []).map((r) =>
        normalizeMedicationRow(r as Record<string, unknown>)
      );
      setMedications(normalized);
      setActivityLogs((logsRes.data ?? []) as ActivityLog[]);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Error al cargar los datos.';
      setError(msg);
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    if (user) {
      setLoading(true);
      void fetchAll();
    }
  }, [user, fetchAll]);

  const recordActivity = useCallback(
    async (
      medicationId: string,
      accion: ActivityAction,
      cantidad: number | null = null,
      nota: string | null = null
    ) => {
      if (!user) return;
      const { error: logErr } = await supabase.from('activity_log').insert({
        medication_id: medicationId,
        user_id: user.id,
        user_name: displayName,
        accion,
        cantidad,
        nota: nota?.trim() || null,
      });
      if (logErr) {
        console.error('Error registrando bitácora:', logErr.message);
      }
    },
    [user, displayName]
  );

  const createMedication = async (input: MedicationFormInput) => {
    const today = getTodayISO();

    const { data: medData, error: medError } = await supabase
      .from('medications')
      .insert({
        nombre: input.nombre.trim(),
        presentacion: input.presentacion.trim(),
        tipo: input.tipo,
        dosis_diaria: input.tipo === 'diario' ? Math.max(0, input.dosis_diaria) : 0,
        horarios: input.horarios.trim() || null,
        notas_uso: input.notas_uso.trim() || null,
        unidades_por_caja: Math.max(1, Math.round(input.unidades_por_caja)),
        activo: true,
      })
      .select()
      .single();

    if (medError || !medData) {
      throw new Error(medError?.message || 'No se pudo crear el medicamento.');
    }

    const medId = medData.id as string;

    if (input.foto_file) {
      const path = `boxes/${medId}.jpg`;
      await uploadMedImage(path, input.foto_file);
      await supabase.from('medications').update({ foto_caja_url: path }).eq('id', medId);
    }

    const { error: invError } = await supabase.from('inventory').insert({
      medication_id: medId,
      cantidad_base: Math.max(0, round2(input.cantidad_inicial)),
      fecha_conteo: today,
      fecha_expiracion_lote: input.fecha_expiracion_lote || null,
      umbral_alerta_dias: Math.max(0, Math.round(input.umbral_alerta_dias)),
    });

    if (invError) {
      throw new Error(`Medicamento creado, pero falló inventario: ${invError.message}`);
    }

    if (input.cantidad_inicial > 0) {
      await recordActivity(medId, 'ajuste', round2(input.cantidad_inicial), 'Stock inicial');
    }

    await fetchAll();
  };

  const updateMedication = async (
    med: MedicationWithDetails,
    input: MedicationFormInput
  ) => {
    let fotoPath = med.foto_caja_url;
    if (input.foto_file) {
      fotoPath = await uploadMedImage(`boxes/${med.id}.jpg`, input.foto_file);
    } else if (input.remove_foto && med.foto_caja_url) {
      await deleteMedImage(med.foto_caja_url);
      fotoPath = null;
    }

    const nextDosis = input.tipo === 'diario' ? Math.max(0, input.dosis_diaria) : 0;

    const { error: medError } = await supabase
      .from('medications')
      .update({
        nombre: input.nombre.trim(),
        presentacion: input.presentacion.trim(),
        tipo: input.tipo,
        dosis_diaria: nextDosis,
        horarios: input.horarios.trim() || null,
        notas_uso: input.notas_uso.trim() || null,
        unidades_por_caja: Math.max(1, Math.round(input.unidades_por_caja)),
        foto_caja_url: fotoPath,
      })
      .eq('id', med.id);

    if (medError) throw new Error(medError.message);

    if (med.inventory) {
      const { error: invError } = await supabase
        .from('inventory')
        .update({
          fecha_expiracion_lote: input.fecha_expiracion_lote || null,
          umbral_alerta_dias: Math.max(0, Math.round(input.umbral_alerta_dias)),
        })
        .eq('medication_id', med.id);

      if (invError) throw new Error(invError.message);
    }

    if (med.tipo === 'diario' && nextDosis !== med.dosis_diaria) {
      await recordActivity(
        med.id,
        'cambio_dosis',
        nextDosis,
        `Dosis diaria: ${med.dosis_diaria} → ${nextDosis}`
      );
    }

    await fetchAll();
  };

  const archiveMedication = async (medicationId: string) => {
    const { error: err } = await supabase
      .from('medications')
      .update({ activo: false })
      .eq('id', medicationId);

    if (err) throw new Error(err.message);
    await fetchAll();
  };

  const restockMedication = async (
    med: MedicationWithDetails,
    cantidadComprada: number,
    fechaExpiracionLote?: string,
    nota?: string
  ) => {
    const today = getTodayISO();
    const added = round2(Math.max(0, cantidadComprada));
    if (added <= 0) return;

    let stockActual = med.inventory?.cantidad_base ?? 0;
    if (med.tipo === 'diario' && med.inventory) {
      const proj = calculateProjection(
        med.inventory.cantidad_base,
        med.inventory.fecha_conteo,
        med.dosis_diaria,
        med.inventory.umbral_alerta_dias,
        today
      );
      stockActual = proj.stockEstimado;
    }

    const nuevoTotal = round2(stockActual + added);
    const nextExp =
      fechaExpiracionLote !== undefined
        ? fechaExpiracionLote || null
        : med.inventory?.fecha_expiracion_lote ?? null;

    const { error: invError } = await supabase.from('inventory').upsert(
      {
        medication_id: med.id,
        cantidad_base: nuevoTotal,
        fecha_conteo: today,
        fecha_expiracion_lote: nextExp,
        umbral_alerta_dias: med.inventory?.umbral_alerta_dias ?? 5,
      },
      { onConflict: 'medication_id' }
    );

    if (invError) throw new Error(invError.message);

    await recordActivity(med.id, 'compra', added, nota || null);
    await fetchAll();
  };

  const adjustStock = async (
    med: MedicationWithDetails,
    cantidadReal: number,
    fechaExpiracionLote?: string,
    nota?: string
  ) => {
    const today = getTodayISO();
    const exactQty = round2(Math.max(0, cantidadReal));

    const nextExp =
      fechaExpiracionLote !== undefined
        ? fechaExpiracionLote || null
        : med.inventory?.fecha_expiracion_lote ?? null;

    const { error: invError } = await supabase.from('inventory').upsert(
      {
        medication_id: med.id,
        cantidad_base: exactQty,
        fecha_conteo: today,
        fecha_expiracion_lote: nextExp,
        umbral_alerta_dias: med.inventory?.umbral_alerta_dias ?? 5,
      },
      { onConflict: 'medication_id' }
    );

    if (invError) throw new Error(invError.message);

    await recordActivity(med.id, 'ajuste', exactQty, nota || 'Conteo físico real');
    await fetchAll();
  };

  const logSosDose = async (med: MedicationWithDetails, nota?: string) => {
    const today = getTodayISO();
    const current = med.inventory?.cantidad_base ?? 0;
    const nextQty = round2(Math.max(0, current - 1));

    const { error: invError } = await supabase.from('inventory').upsert(
      {
        medication_id: med.id,
        cantidad_base: nextQty,
        fecha_conteo: today,
        fecha_expiracion_lote: med.inventory?.fecha_expiracion_lote ?? null,
        umbral_alerta_dias: med.inventory?.umbral_alerta_dias ?? 5,
      },
      { onConflict: 'medication_id' }
    );

    if (invError) throw new Error(invError.message);

    await recordActivity(med.id, 'toma_sos', -1, nota || null);
    await fetchAll();
  };

  const addPrescription = async (
    medicationId: string,
    input: PrescriptionFormInput
  ) => {
    const { data: rxData, error: rxError } = await supabase
      .from('prescriptions')
      .insert({
        medication_id: medicationId,
        medico: input.medico.trim() || null,
        fecha_emision: input.fecha_emision || null,
        fecha_vencimiento: input.fecha_vencimiento || null,
        requiere_receta_retenida: input.requiere_receta_retenida,
        activa: true,
      })
      .select()
      .single();

    if (rxError || !rxData) {
      throw new Error(rxError?.message || 'No se pudo guardar la receta.');
    }

    const rxId = rxData.id as string;

    if (input.foto_file) {
      const path = `prescriptions/${rxId}.jpg`;
      await uploadMedImage(path, input.foto_file);
      await supabase
        .from('prescriptions')
        .update({ foto_receta_url: path })
        .eq('id', rxId);
    }

    const nota = input.medico.trim()
      ? `Receta de ${input.medico.trim()}`
      : 'Nueva receta registrada';
    await recordActivity(medicationId, 'receta', null, nota);
    await fetchAll();
  };

  const togglePrescriptionActive = async (prescriptionId: string, activa: boolean) => {
    const { error: err } = await supabase
      .from('prescriptions')
      .update({ activa })
      .eq('id', prescriptionId);
    if (err) throw new Error(err.message);
    await fetchAll();
  };

  const deletePrescription = async (prescriptionId: string) => {
    const { error: err } = await supabase
      .from('prescriptions')
      .delete()
      .eq('id', prescriptionId);
    if (err) throw new Error(err.message);
    await fetchAll();
  };

  return {
    medications,
    activityLogs,
    loading,
    error,
    refresh: fetchAll,
    createMedication,
    updateMedication,
    archiveMedication,
    restockMedication,
    adjustStock,
    logSosDose,
    addPrescription,
    togglePrescriptionActive,
    deletePrescription,
  };
}
