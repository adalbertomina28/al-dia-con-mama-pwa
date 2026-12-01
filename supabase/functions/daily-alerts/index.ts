// Supabase Edge Function: daily-alerts
// Revisa diariamente medicamentos con <= 3 días restantes, recetas por vencer
// en <= 10 días y lotes próximos a vencer (< 30 días), y envía un resumen
// por correo electrónico usando Resend.
//
// Variables de entorno (Secrets en Supabase Dashboard → Edge Functions → Secrets):
//   RESEND_API_KEY   (obligatoria) API key de Resend (re_...)
//   ALERT_EMAILS     (obligatoria) correos separados por coma: "rachel@...,giselle@..."
//   EMAIL_FROM       (opcional)    por defecto: "Al Día con Mamá <onboarding@resend.dev>"
//   APP_URL          (opcional)    URL pública de tu PWA en Vercel/Netlify
//   CRON_SECRET      (recomendada) clave secreta enviada en header x-cron-secret por pg_cron
//   TIMEZONE         (opcional)    por defecto: "America/Panama" (UTC-5)

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.4';

interface InventoryRow {
  cantidad_base: number;
  fecha_conteo: string;
  fecha_expiracion_lote: string | null;
  umbral_alerta_dias: number;
}

interface PrescriptionRow {
  medico: string | null;
  fecha_vencimiento: string | null;
  requiere_receta_retenida: boolean;
  activa: boolean;
}

interface MedicationRow {
  id: string;
  nombre: string;
  presentacion: string;
  tipo: 'diario' | 'sos';
  dosis_diaria: number;
  activo: boolean;
  inventory: InventoryRow | InventoryRow[] | null;
  prescriptions: PrescriptionRow[] | null;
}

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function getTodayISOInTimezone(timeZone: string): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date());

  const year = parts.find((p) => p.type === 'year')?.value ?? '2026';
  const month = parts.find((p) => p.type === 'month')?.value ?? '01';
  const day = parts.find((p) => p.type === 'day')?.value ?? '01';
  return `${year}-${month}-${day}`;
}

function diffDaysISO(fromISO: string, toISO: string): number {
  const [fy, fm, fd] = fromISO.slice(0, 10).split('-').map(Number);
  const [ty, tm, td] = toISO.slice(0, 10).split('-').map(Number);
  const fromMs = Date.UTC(fy, (fm || 1) - 1, fd || 1);
  const toMs = Date.UTC(ty, (tm || 1) - 1, td || 1);
  return Math.round((toMs - fromMs) / MS_PER_DAY);
}

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

Deno.serve(async (req: Request) => {
  try {
    // Validar secreto si está configurado (protege el endpoint público)
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (cronSecret) {
      const provided = req.headers.get('x-cron-secret');
      if (provided !== cronSecret) {
        return new Response(JSON.stringify({ error: 'Unauthorized' }), {
          status: 401,
          headers: { 'Content-Type': 'application/json' },
        });
      }
    }

    const supabaseUrl = Deno.env.get('SUPABASE_URL');
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const resendApiKey = Deno.env.get('RESEND_API_KEY');
    const alertEmailsRaw = Deno.env.get('ALERT_EMAILS');
    const emailFrom =
      Deno.env.get('EMAIL_FROM') || 'Al Día con Mamá <onboarding@resend.dev>';
    const appUrl = Deno.env.get('APP_URL') || '';
    const timeZone = Deno.env.get('TIMEZONE') || 'America/Panama';

    if (!supabaseUrl || !serviceRoleKey) {
      return new Response(
        JSON.stringify({ error: 'Faltan variables de Supabase en el entorno.' }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    if (!resendApiKey || !alertEmailsRaw) {
      return new Response(
        JSON.stringify({
          error: 'Configura los secrets RESEND_API_KEY y ALERT_EMAILS en Supabase.',
        }),
        { status: 500, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const recipients = alertEmailsRaw
      .split(',')
      .map((e) => e.trim())
      .filter(Boolean);

    if (recipients.length === 0) {
      return new Response(
        JSON.stringify({ error: 'ALERT_EMAILS no contiene correos válidos.' }),
        { status: 400, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const url = new URL(req.url);
    const forceSend = url.searchParams.get('force') === 'true';

    const supabase = createClient(supabaseUrl, serviceRoleKey);
    const { data, error } = await supabase
      .from('medications')
      .select('id, nombre, presentacion, tipo, dosis_diaria, activo, inventory(*), prescriptions(*)')
      .eq('activo', true);

    if (error) {
      throw new Error(`Error consultando base de datos: ${error.message}`);
    }

    const todayISO = getTodayISOInTimezone(timeZone);
    const meds = (data ?? []) as MedicationRow[];

    const stockAlerts: {
      nombre: string;
      presentacion: string;
      diasRestantes: number;
      stockEstimado: number;
      critico: boolean;
    }[] = [];

    const rxAlerts: {
      nombre: string;
      presentacion: string;
      dias: number;
      medico: string | null;
    }[] = [];

    const lotAlerts: {
      nombre: string;
      presentacion: string;
      tipo: string;
      dias: number;
      fecha: string;
    }[] = [];

    for (const med of meds) {
      const inv = Array.isArray(med.inventory)
        ? med.inventory[0] ?? null
        : med.inventory;

      // 1. Proyección de medicamentos diarios (alerta si <= 3 días)
      if (med.tipo === 'diario' && inv) {
        const dosis = Number(med.dosis_diaria ?? 0);
        const base = Number(inv.cantidad_base ?? 0);
        const umbral = Number(inv.umbral_alerta_dias ?? 5);
        const transcurridos = Math.max(0, diffDaysISO(inv.fecha_conteo, todayISO));
        const stockEstimado = round2(Math.max(0, base - transcurridos * dosis));
        const diasRestantes = dosis > 0 ? Math.floor(stockEstimado / dosis) : 0;

        if (diasRestantes <= 3) {
          stockAlerts.push({
            nombre: med.nombre,
            presentacion: med.presentacion,
            diasRestantes,
            stockEstimado,
            critico: diasRestantes <= Math.min(3, umbral),
          });
        }
      }

      // 2. Recetas activas por vencer en <= 10 días (o ya vencidas)
      for (const rx of med.prescriptions ?? []) {
        if (!rx.activa || !rx.fecha_vencimiento) continue;
        const dias = diffDaysISO(todayISO, rx.fecha_vencimiento);
        if (dias <= 10) {
          rxAlerts.push({
            nombre: med.nombre,
            presentacion: med.presentacion,
            dias,
            medico: rx.medico,
          });
        }
      }

      // 3. Lotes vencidos o por vencer en < 30 días (especialmente SOS)
      if (inv?.fecha_expiracion_lote) {
        const dias = diffDaysISO(todayISO, inv.fecha_expiracion_lote);
        if (dias < 30) {
          lotAlerts.push({
            nombre: med.nombre,
            presentacion: med.presentacion,
            tipo: med.tipo,
            dias,
            fecha: inv.fecha_expiracion_lote,
          });
        }
      }
    }

    stockAlerts.sort((a, b) => a.diasRestantes - b.diasRestantes);
    rxAlerts.sort((a, b) => a.dias - b.dias);
    lotAlerts.sort((a, b) => a.dias - b.dias);

    const totalAlerts = stockAlerts.length + rxAlerts.length + lotAlerts.length;

    if (totalAlerts === 0 && !forceSend) {
      return new Response(
        JSON.stringify({
          sent: false,
          date: todayISO,
          reason: 'Todo está cubierto hoy. No se envió correo.',
        }),
        { status: 200, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const hasCritical =
      stockAlerts.some((a) => a.critico) ||
      rxAlerts.some((r) => r.dias <= 0) ||
      lotAlerts.some((l) => l.dias < 0);

    const subject =
      totalAlerts === 0
        ? `[Al Día con Mamá] Prueba de alertas (${todayISO}) — Todo al día`
        : hasCritical
        ? `[Al Día con Mamá] 🔴 ${totalAlerts} alerta(s) importante(s) hoy`
        : `[Al Día con Mamá] 🟡 ${totalAlerts} recordatorio(s) de medicamentos`;

    const sectionsHtml: string[] = [];

    if (stockAlerts.length > 0) {
      const items = stockAlerts
        .map((a) => {
          const badgeColor = a.critico ? '#dc2626' : '#d97706';
          const badgeBg = a.critico ? '#fef2f2' : '#fffbeb';
          const label = a.diasRestantes === 1 ? '1 día' : `${a.diasRestantes} días`;
          return `
            <li style="margin-bottom:10px;padding:12px;border-radius:10px;background:${badgeBg};border-left:4px solid ${badgeColor};">
              <strong style="color:#1c1917;">${escapeHtml(a.nombre)} ${escapeHtml(a.presentacion)}</strong>
              <span style="float:right;font-weight:700;color:${badgeColor};">${label}</span>
              <div style="font-size:13px;color:#57534e;margin-top:4px;">
                Stock estimado: ${a.stockEstimado} u. · ${a.critico ? 'Comprar de inmediato' : 'Planificar compra'}
              </div>
            </li>`;
        })
        .join('');
      sectionsHtml.push(`
        <h3 style="color:#0f766e;margin:20px 0 10px;font-size:15px;">💊 Medicamentos por acabarse</h3>
        <ul style="list-style:none;padding:0;margin:0;">${items}</ul>
      `);
    }

    if (rxAlerts.length > 0) {
      const items = rxAlerts
        .map((r) => {
          const estado =
            r.dias < 0
              ? 'Vencida'
              : r.dias === 0
              ? 'Vence hoy'
              : `Vence en ${r.dias} días`;
          return `
            <li style="margin-bottom:8px;padding:10px 12px;border-radius:10px;background:#fff1f2;border-left:4px solid #e11d48;">
              <strong>${escapeHtml(r.nombre)} ${escapeHtml(r.presentacion)}</strong> — <strong style="color:#be123c;">${estado}</strong>
              ${r.medico ? `<div style="font-size:12px;color:#57534e;">Médico: ${escapeHtml(r.medico)}</div>` : ''}
            </li>`;
        })
        .join('');
      sectionsHtml.push(`
        <h3 style="color:#be123c;margin:20px 0 10px;font-size:15px;">📋 Recetas por vencer</h3>
        <ul style="list-style:none;padding:0;margin:0;">${items}</ul>
      `);
    }

    if (lotAlerts.length > 0) {
      const items = lotAlerts
        .map((l) => {
          const estado =
            l.dias < 0 ? `Vencido (${l.fecha})` : `Vence en ${l.dias} días (${l.fecha})`;
          return `
            <li style="margin-bottom:8px;padding:10px 12px;border-radius:10px;background:#fffbeb;border-left:4px solid #d97706;">
              <strong>${escapeHtml(l.nombre)} ${escapeHtml(l.presentacion)}</strong> (${l.tipo.toUpperCase()}) — ${estado}
            </li>`;
        })
        .join('');
      sectionsHtml.push(`
        <h3 style="color:#b45309;margin:20px 0 10px;font-size:15px;">📅 Vencimiento de lotes</h3>
        <ul style="list-style:none;padding:0;margin:0;">${items}</ul>
      `);
    }

    if (sectionsHtml.length === 0) {
      sectionsHtml.push(
        `<p style="color:#166534;background:#f0fdf4;padding:14px;border-radius:10px;">✅ ¡Todo cubierto! No hay medicamentos críticos ni recetas próximas a vencer hoy.</p>`
      );
    }

    const ctaHtml = appUrl
      ? `<div style="margin-top:24px;text-align:center;">
           <a href="${escapeHtml(appUrl)}" style="display:inline-block;background:#0f766e;color:#ffffff;text-decoration:none;font-weight:700;padding:12px 24px;border-radius:10px;">
             Abrir Al Día con Mamá
           </a>
         </div>`
      : '';

    const html = `
      <div style="font-family:system-ui,-apple-system,sans-serif;max-width:520px;margin:0 auto;padding:20px;background:#fafaf9;color:#1c1917;">
        <div style="background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;padding:24px;">
          <h2 style="margin:0 0 4px;color:#0f766e;">Al Día con Mamá</h2>
          <p style="margin:0 0 16px;font-size:13px;color:#78716c;">Resumen diario · Rossana Castillo · ${todayISO}</p>
          ${sectionsHtml.join('')}
          ${ctaHtml}
        </div>
      </div>
    `;

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: emailFrom,
        to: recipients,
        subject,
        html,
      }),
    });

    const resendBody = await resendRes.text();
    if (!resendRes.ok) {
      throw new Error(`Error de Resend (${resendRes.status}): ${resendBody}`);
    }

    return new Response(
      JSON.stringify({
        sent: true,
        date: todayISO,
        recipientsCount: recipients.length,
        totalAlerts,
      }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Error inesperado';
    return new Response(JSON.stringify({ error: message }), {
      status: 500,
      headers: { 'Content-Type': 'application/json' },
    });
  }
});
