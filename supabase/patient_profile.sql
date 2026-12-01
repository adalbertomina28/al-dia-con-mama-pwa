-- ============================================================================
-- Al Día con Mamá — Tabla de Ficha Clínica y Emergencia (patient_profile)
-- ============================================================================
-- Ejecuta este script en Supabase → SQL Editor para habilitar la Tarjeta de
-- Emergencia editable de Rossana Castillo en la pestaña Resumen Médico.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.patient_profile (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre_completo TEXT NOT NULL DEFAULT 'Rossana Castillo',
  fecha_nacimiento DATE,
  cedula_id TEXT,
  tipo_sangre TEXT,
  alergias TEXT,
  diagnosticos TEXT,
  seguro_medico TEXT,
  medico_cabecera TEXT,
  medico_telefono TEXT,
  contacto_emergencia_nombre TEXT,
  contacto_emergencia_telefono TEXT,
  notas_adicionales TEXT,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

DROP TRIGGER IF EXISTS trg_patient_profile_updated_at ON public.patient_profile;
CREATE TRIGGER trg_patient_profile_updated_at
  BEFORE UPDATE ON public.patient_profile
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

REVOKE ALL ON TABLE public.patient_profile FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE public.patient_profile TO authenticated;

ALTER TABLE public.patient_profile ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Family full access patient_profile" ON public.patient_profile;
CREATE POLICY "Family full access patient_profile"
  ON public.patient_profile
  FOR ALL
  TO authenticated
  USING ((SELECT auth.uid()) IS NOT NULL)
  WITH CHECK ((SELECT auth.uid()) IS NOT NULL);

-- Inserta la ficha inicial si la tabla está vacía
INSERT INTO public.patient_profile (nombre_completo)
SELECT 'Rossana Castillo'
WHERE NOT EXISTS (SELECT 1 FROM public.patient_profile);
