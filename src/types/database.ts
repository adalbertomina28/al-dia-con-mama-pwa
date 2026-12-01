export type MedicationType = 'diario' | 'sos';

export type ActivityAction =
  | 'compra'
  | 'ajuste'
  | 'toma_sos'
  | 'cambio_dosis'
  | 'receta';

export type TrafficLightStatus = 'rojo' | 'amarillo' | 'verde';

export interface Medication {
  id: string;
  nombre: string;
  presentacion: string;
  tipo: MedicationType;
  dosis_diaria: number;
  horarios: string | null;
  notas_uso: string | null;
  foto_caja_url: string | null;
  unidades_por_caja: number;
  activo: boolean;
  created_at: string;
  updated_at: string;
}

export interface Inventory {
  id: string;
  medication_id: string;
  cantidad_base: number;
  fecha_conteo: string; // YYYY-MM-DD
  fecha_expiracion_lote: string | null; // YYYY-MM-DD
  umbral_alerta_dias: number;
  updated_at: string;
}

export interface Prescription {
  id: string;
  medication_id: string;
  medico: string | null;
  foto_receta_url: string | null;
  fecha_emision: string | null; // YYYY-MM-DD
  fecha_vencimiento: string | null; // YYYY-MM-DD
  requiere_receta_retenida: boolean;
  activa: boolean;
  created_at: string;
}

export interface ActivityLog {
  id: string;
  medication_id: string;
  user_id: string | null;
  user_name: string;
  accion: ActivityAction;
  cantidad: number | null;
  nota: string | null;
  created_at: string;
  medications?: {
    nombre: string;
    presentacion: string;
  } | null;
}

export interface MedicationWithDetails extends Medication {
  inventory: Inventory | null;
  prescriptions: Prescription[];
}

export interface InventoryProjection {
  diasTranscurridos: number;
  stockEstimado: number;
  diasRestantes: number;
  estadoSemaforo: TrafficLightStatus;
}

export interface PrescriptionAlert {
  hasAlert: boolean;
  isRetained: boolean;
  isExpiringSoon: boolean;
  isExpired: boolean;
  daysUntilExpiration: number | null;
  label: string | null;
}
