-- ============================================================================
-- Al Día con Mamá (PWA) — Esquema de Base de Datos, RLS y Storage (Supabase)
-- ============================================================================
-- Instrucciones:
-- 1. Crea tu proyecto en Supabase.
-- 2. En Authentication → Providers → Email, deshabilita el registro público
--    ("Allow new users to sign up" = OFF) y crea manualmente las cuentas
--    familiares (ej. Rachel, Giselle).
-- 3. Ejecuta este script completo en el SQL Editor de Supabase.
-- ============================================================================

-- 1. Tabla de Medicamentos
CREATE TABLE IF NOT EXISTS public.medications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  presentacion TEXT NOT NULL, -- ej: "50mg", "500mg Tabletas"
  tipo TEXT NOT NULL CHECK (tipo IN ('diario', 'sos')),
  dosis_diaria NUMERIC(5,2) NOT NULL DEFAULT 0 CHECK (dosis_diaria >= 0), -- soporta medias pastillas (0.5)
  horarios TEXT, -- ej: "1 en ayunas, 1 en la noche"
  notas_uso TEXT, -- ej: "Tomar con comida" o síntoma para SOS
  foto_caja_url TEXT, -- ruta interna en Storage, ej: "boxes/<id>.jpg"
  unidades_por_caja INTEGER NOT NULL DEFAULT 30 CHECK (unidades_por_caja > 0),
  activo BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 2. Tabla de Inventario (1 a 1 con medications para el lote/estado actual)
CREATE TABLE IF NOT EXISTS public.inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID NOT NULL REFERENCES public.medications(id) ON DELETE CASCADE UNIQUE,
  cantidad_base NUMERIC(6,2) NOT NULL DEFAULT 0 CHECK (cantidad_base >= 0),
  fecha_conteo DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_expiracion_lote DATE,
  umbral_alerta_dias INTEGER NOT NULL DEFAULT 5 CHECK (umbral_alerta_dias >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 3. Tabla de Recetas Médicas
CREATE TABLE IF NOT EXISTS public.prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID NOT NULL REFERENCES public.medications(id) ON DELETE CASCADE,
  medico TEXT,
  foto_receta_url TEXT, -- ruta interna en Storage, ej: "prescriptions/<id>.jpg"
  fecha_emision DATE,
  fecha_vencimiento DATE,
  requiere_receta_retenida BOOLEAN NOT NULL DEFAULT false,
  activa BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 4. Bitácora de Actividad Familiar
CREATE TABLE IF NOT EXISTS public.activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID NOT NULL REFERENCES public.medications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  user_name TEXT NOT NULL DEFAULT 'Familia',
  accion TEXT NOT NULL CHECK (accion IN ('compra', 'ajuste', 'toma_sos', 'cambio_dosis', 'receta')),
  cantidad NUMERIC(6,2),
  nota TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Índices para consultas frecuentes y llaves foráneas
CREATE INDEX IF NOT EXISTS idx_medications_tipo_activo ON public.medications (tipo, activo);
CREATE INDEX IF NOT EXISTS idx_prescriptions_medication_id ON public.prescriptions (medication_id);
CREATE INDEX IF NOT EXISTS idx_prescriptions_activa_vencimiento ON public.prescriptions (activa, fecha_vencimiento);
CREATE INDEX IF NOT EXISTS idx_activity_log_medication_id ON public.activity_log (medication_id);
CREATE INDEX IF NOT EXISTS idx_activity_log_created_at_desc ON public.activity_log (created_at DESC);

-- Trigger para actualizar updated_at automáticamente
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_medications_updated_at ON public.medications;
CREATE TRIGGER trg_medications_updated_at
  BEFORE UPDATE ON public.medications
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_inventory_updated_at ON public.inventory;
CREATE TRIGGER trg_inventory_updated_at
  BEFORE UPDATE ON public.inventory
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- Permisos y Row Level Security (RLS)
-- ============================================================================
-- Solo usuarios autenticados de la familia tienen acceso; anon bloqueado.

REVOKE ALL ON TABLE public.medications, public.inventory, public.prescriptions, public.activity_log FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.medications, public.inventory, public.prescriptions, public.activity_log TO authenticated;

ALTER TABLE public.medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activity_log ENABLE ROW LEVEL SECURITY;

-- Políticas explícitas usando TO authenticated (estándar actual de Supabase)
DROP POLICY IF EXISTS "Family full access medications" ON public.medications;
CREATE POLICY "Family full access medications"
  ON public.medications
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family full access inventory" ON public.inventory;
CREATE POLICY "Family full access inventory"
  ON public.inventory
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family full access prescriptions" ON public.prescriptions;
CREATE POLICY "Family full access prescriptions"
  ON public.prescriptions
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family full access activity_log" ON public.activity_log;
CREATE POLICY "Family full access activity_log"
  ON public.activity_log
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- ============================================================================
-- Supabase Storage: Bucket privado `med-files`
-- ============================================================================
-- Almacena:
--   boxes/{medication_id}.jpg
--   prescriptions/{prescription_id}.jpg

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'med-files',
  'med-files',
  false,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/heic']
)
ON CONFLICT (id) DO NOTHING;

-- Políticas de Storage (SELECT + INSERT + UPDATE + DELETE para soportar upsert)
DROP POLICY IF EXISTS "Family read med-files" ON storage.objects;
CREATE POLICY "Family read med-files"
  ON storage.objects
  FOR SELECT
  TO authenticated
  USING (bucket_id = 'med-files' AND (SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family upload med-files" ON storage.objects;
CREATE POLICY "Family upload med-files"
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'med-files' AND (SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family update med-files" ON storage.objects;
CREATE POLICY "Family update med-files"
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (bucket_id = 'med-files' AND (SELECT auth.uid()) IS NOT NULL)
  WITH CHECK (bucket_id = 'med-files' AND (SELECT auth.uid()) IS NOT NULL);

DROP POLICY IF EXISTS "Family delete med-files" ON storage.objects;
CREATE POLICY "Family delete med-files"
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (bucket_id = 'med-files' AND (SELECT auth.uid()) IS NOT NULL);
