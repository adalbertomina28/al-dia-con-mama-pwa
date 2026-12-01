-- ============================================================================
-- Al Día con Mamá — Programación Diaria de Alertas por Correo (pg_cron)
-- ============================================================================
-- Ejecuta este script en Supabase → SQL Editor DESPUÉS de desplegar la
-- Edge Function `daily-alerts` y configurar los secrets.
--
-- Antes de ejecutar:
--   1. Reemplaza TU_CRON_SECRET por el mismo valor que guardaste en el
--      secret `CRON_SECRET` de Supabase Edge Functions.
--   2. El horario '0 13 * * *' corresponde a las 8:00 AM en zona UTC-5
--      (Colombia / Panamá / Perú / Ecuador). Ajusta la hora UTC si estás
--      en otra zona horaria.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pg_cron WITH SCHEMA extensions;
CREATE EXTENSION IF NOT EXISTS pg_net WITH SCHEMA extensions;

-- Elimina el job previo si ya existía para evitar duplicados
SELECT cron.unschedule('al-dia-mama-daily-alerts')
WHERE EXISTS (
  SELECT 1 FROM cron.job WHERE jobname = 'al-dia-mama-daily-alerts'
);

-- Programa la llamada diaria a las 8:00 AM (UTC-5 = 13:00 UTC)
SELECT cron.schedule(
  'al-dia-mama-daily-alerts',
  '0 13 * * *',
  $$
  SELECT net.http_post(
    url := 'https://zlbtlplpagbbtgyxfaav.supabase.co/functions/v1/daily-alerts',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', 'Amina0518**'
    ),
    body := '{}'::jsonb
  );
  $$
);

-- Verifica que el job quedó programado correctamente:
SELECT jobid, jobname, schedule, active FROM cron.job;
