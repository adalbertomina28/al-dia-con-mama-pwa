# Especificación de Proyecto: Al Día con Mamá (PWA)

## 1. Contexto y Objetivo del Proyecto

**Problema:** Rossana Castillo es una paciente adulta mayor con dificultades físicas y mentales que requiere tomar múltiples medicamentos diarios (con dosis específicas) y medicamentos ocasionales ("SOS" cuando se siente mal). Al no poder llevar el control por sí misma, sus cuidadoras —sus hijas **Rachel** y **Giselle** (familia Guerra)— y familiares cercanos sufren emergencias constantes porque las pastillas se acaban sin previo aviso, las recetas vencen o hay falta de coordinación sobre quién compró qué.

**Solución:** Construir **Al Día con Mamá**, una **Aplicación Web Progresiva (PWA) Mobile-First** de uso privado familiar que centralice el inventario de medicamentos, recetas médicas, dosis y bitácora de compras.

**Principio Rector (Cero Fricción):** La aplicación **NO** debe exigir que Rachel o Giselle marquen cada toma diaria. El inventario de medicamentos diarios se calcula automáticamente por proyección matemática basada en el último conteo físico y la dosis diaria.

## 2. Stack Tecnológico Recomendado

* **Frontend:** React + TypeScript + Vite (o Next.js App Router) con Tailwind CSS.

* **PWA:** `vite-plugin-pwa` (manifest + service worker) para instalarla en la pantalla de inicio de iOS/Android.
  * `name`: `"Al Día con Mamá"`
  * `short_name`: `"Al Día Mamá"`

* **Iconos:** `lucide-react`.

* **Backend & Base de Datos:** Supabase (PostgreSQL, Auth, Storage).

* **Autenticación:** Supabase Auth (Email/Password) con registro público deshabilitado (solo cuentas creadas para el núcleo familiar: Rachel, Giselle y colaboradores cercanos).

* **Despliegue:** Vercel o Netlify.

## 3. Reglas de Negocio y Lógica Central

### 3.1. Cálculo de Inventario Proyectado (Medicamentos Diarios)

Para cada medicamento con `tipo = 'diario'`, el sistema calcula el stock actual estimado en tiempo real:

$$
\text{Días transcurridos} = \max(0, \text{Fecha actual} - \text{fecha\_conteo})
$$

$$
\text{Stock estimado} = \max(0, \text{cantidad\_base} - (\text{Días transcurridos} \times \text{dosis\_diaria}))
$$

$$
\text{Días restantes} = \begin{cases} \lfloor \frac{\text{Stock estimado}}{\text{dosis\_diaria}} \rfloor & \text{si } \text{dosis\_diaria} > 0 \\ 0 & \text{en otro caso} \end{cases}
$$

*Nota: `dosis_diaria` debe soportar decimales (ej. `0.5` para media pastilla diaria, `1.5`, `2`, etc.).*

### 3.2. Semáforo de Urgencia (Dashboard)

Los medicamentos diarios se ordenan siempre de **menor a mayor `días restantes`** y muestran un indicador visual:

* **Rojo (Crítico):** $\text{Días restantes} \le 5$ (o menor al `umbral_alerta_dias` configurado). Acción: *Comprar de inmediato*.

* **Amarillo (Preventivo):** $5 < \text{Días restantes} \le 10$. Acción: *Planificar compra / revisar receta*.

* **Verde (Cubierto):** $\text{Días restantes} > 10$.

### 3.3. Acciones Rápidas de Inventario

1. **Sumar Caja / Reposición (`+ Reposición`):**

   * Toma el `Stock estimado` actual, le suma la cantidad comprada (ej. `+30`), actualiza `cantidad_base` con ese nuevo total y establece `fecha_conteo = hoy`.

   * Permite actualizar opcionalmente `fecha_expiracion_lote`.

   * Registra automáticamente una entrada en `activity_log`.

2. **Ajuste de Conteo Real (`Ajustar stock`):**

   * Permite ingresar el número exacto de pastillas contadas físicamente en el pastillero/caja.

   * Sobrescribe `cantidad_base` con el valor ingresado y establece `fecha_conteo = hoy`.

   * Registra la acción en `activity_log`.

### 3.4. Medicamentos "SOS" (Ocasionales)

* Tienen `tipo = 'sos'`. No se descuentan automáticamente por día.

* Muestran: para qué síntoma sirven (`notas_uso`), dosis máxima, stock físico actual (con botón rápido `-1 toma` y `+ Reposición`) y alerta si `fecha_expiracion_lote` está a menos de 30 días o vencida.

### 3.5. Control de Recetas Médicas

* Cada medicamento puede tener una o más recetas asociadas (`prescriptions`).

* Si `requiere_receta_retenida = true` o existe una receta activa cuya `fecha_vencimiento` está a $\le 15$ días, mostrar una etiqueta de alerta visible en la tarjeta del medicamento.

## 4. Esquema de Base de Datos (Supabase / PostgreSQL)

```sql
-- 1. Tabla de Medicamentos
CREATE TABLE medications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  nombre TEXT NOT NULL,
  presentacion TEXT NOT NULL, -- ej: "50mg", "500mg Tabletas"
  tipo TEXT NOT NULL CHECK (tipo IN ('diario', 'sos')),
  dosis_diaria NUMERIC(5,2) DEFAULT 0, -- soporta medias pastillas (0.5)
  horarios TEXT, -- ej: "1 en ayunas, 1 en la noche"
  notas_uso TEXT, -- ej: "Tomar con comida" o síntoma para SOS
  foto_caja_url TEXT,
  unidades_por_caja INTEGER DEFAULT 30, -- facilita el botón "+1 caja"
  activo BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 2. Tabla de Inventario (1 a 1 con medications para el lote/estado actual)
CREATE TABLE inventory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID REFERENCES medications(id) ON DELETE CASCADE UNIQUE,
  cantidad_base NUMERIC(6,2) NOT NULL DEFAULT 0,
  fecha_conteo DATE NOT NULL DEFAULT CURRENT_DATE,
  fecha_expiracion_lote DATE,
  umbral_alerta_dias INTEGER DEFAULT 5,
  updated_at TIMESTAMPTZ DEFAULT now()
);

-- 3. Tabla de Recetas Médicas
CREATE TABLE prescriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID REFERENCES medications(id) ON DELETE CASCADE,
  medico TEXT,
  foto_receta_url TEXT,
  fecha_emision DATE,
  fecha_vencimiento DATE,
  requiere_receta_retenida BOOLEAN DEFAULT false,
  activa BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- 4. Bitácora de Actividad Familiar
CREATE TABLE activity_log (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  medication_id UUID REFERENCES medications(id) ON DELETE CASCADE,
  user_id UUID REFERENCES auth.users(id),
  user_name TEXT, -- nombre corto para mostrar en UI (ej. "Rachel", "Giselle")
  accion TEXT NOT NULL CHECK (accion IN ('compra', 'ajuste', 'toma_sos', 'cambio_dosis', 'receta')),
  cantidad NUMERIC(6,2),
  nota TEXT,
  created_at TIMESTAMPTZ DEFAULT now()
);

-- Habilitar Row Level Security (RLS)
ALTER TABLE medications ENABLE ROW LEVEL SECURITY;
ALTER TABLE inventory ENABLE ROW LEVEL SECURITY;
ALTER TABLE prescriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE activity_log ENABLE ROW LEVEL SECURITY;

-- Políticas: Todo usuario autenticado de la familia tiene acceso completo
CREATE POLICY "Family full access medications" ON medications FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Family full access inventory" ON inventory FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Family full access prescriptions" ON prescriptions FOR ALL USING (auth.role() = 'authenticated');
CREATE POLICY "Family full access activity_log" ON activity_log FOR ALL USING (auth.role() = 'authenticated');
```

### Supabase Storage

Crear un bucket privado llamado `med-files` con políticas de lectura/escritura solo para usuarios autenticados (`auth.role() = 'authenticated'`) para almacenar:

* `boxes/{medication_id}.jpg` (fotos de cajas)

* `prescriptions/{prescription_id}.jpg` (fotos de recetas)

## 5. Arquitectura de Pantallas y UX (Mobile-First)

Diseño cálido, limpio, de alto contraste y botones grandes (mínimo `44px` de altura) pensados para usarse con una mano saliendo de la farmacia. Navegación inferior fija (Bottom Navigation Bar) con 4 pestañas:

1. **Inicio (Al Día con Mamá — Diarios):**

   * Encabezado limpio con el título **Al Día con Mamá** y resumen superior rápido: conteo de medicamentos en Rojo / Amarillo / Verde.

   * Lista de tarjetas de medicamentos `diarios` ordenados por urgencia (`días restantes` ascendente).

   * Cada tarjeta muestra: Nombre + presentación, badge de días restantes (color semáforo), stock estimado actual, alerta si falta/vence receta, y dos botones rápidos: **`+ Reposición`** y **`Ver detalle`**.

   * Botón flotante (`+`) para agregar un nuevo medicamento.

2. **SOS (Ocasionales):**

   * Lista de medicamentos `sos` con énfasis en el síntoma (`notas_uso`), stock actual y fecha de vencimiento.

   * Botones rápidos: **`-1 Toma`** y **`+ Reposición`**.

3. **Resumen Médico:**

   * Vista limpia tipo ficha clínica titulada **"Ficha Médica — Rossana Castillo"** con todos los medicamentos activos, dosis, horarios y notas.

   * Botón **"Copiar para WhatsApp"** (genera un texto formateado y lo copia al portapapeles) y botón **"Imprimir / Guardar PDF"** (`window.print()` con estilos `@media print`).

4. **Actividad (Bitácora):**

   * Feed cronológico simple: *"Rachel compró Losartán 50mg (+30) - Hoy 14:20"* o *"Giselle ajustó stock de Omeprazol (12 restantes)"*. Evita compras duplicadas.

### Pantallas / Modales Secundarios

* **Detalle de Medicamento:** Foto de la caja, dosis, horarios, historial de recetas (con visor de imagen a pantalla completa para mostrar en farmacia), botón de **Ajuste de Conteo Real** y edición/archivado.

* **Modal de Reposición Rápida:** Pre-llenado con `unidades_por_caja` (ej. `+30`), campo opcional para nueva fecha de vencimiento del lote y nota corta. Confirmación en 1 toque.

* **Login:** Pantalla simple de correo y contraseña con el título **Al Día con Mamá** (sin botón de registro público).

## 6. Plan de Implementación por Fases (Instrucciones para el Agente)

### Fase 1: Scaffolding y Configuración Base

1. Inicializar proyecto React + Vite + TypeScript + Tailwind CSS.

2. Configurar `vite-plugin-pwa` con íconos y manifest (`Al Día con Mamá`) para instalación móvil.

3. Configurar cliente de Supabase (`src/lib/supabase.ts`) usando variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.

4. Implementar contexto de autenticación y pantalla de Login.

### Fase 2: Lógica de Dominio y Dashboard MVP

1. Crear funciones puras y tipadas en `src/utils/inventory.ts` para el cálculo de `stockEstimado`, `diasRestantes` y `estadoSemaforo` (rojo/amarillo/verde).

2. Construir el layout con Bottom Navigation Bar.

3. Implementar el Dashboard de medicamentos diarios, formulario de creación/edición de medicamentos y el Modal de Reposición Rápida / Ajuste de Stock.

### Fase 3: Recetas, Fotos y Sección SOS

1. Integrar subida y compresión básica de imágenes hacia el bucket `med-files` de Supabase Storage (con URLs firmadas para privacidad).

2. Implementar la pestaña **SOS** y la gestión de **Recetas** dentro del detalle del medicamento.

### Fase 4: Resumen Médico y Bitácora

1. Construir la vista **Resumen Médico** (Ficha de Rossana Castillo) con exportación a portapapeles (formato WhatsApp) y estilos de impresión.

2. Conectar el registro automático en `activity_log` en cada reposición, ajuste o toma SOS, y mostrarlo en la pestaña **Actividad**.

### Fase 5 (Opcional / Post-MVP): Alertas Automáticas

* Crear una Supabase Edge Function (programada vía `pg_cron` diariamente a las 8:00 AM) que consulte medicamentos con `dias_restantes <= 7` o recetas por vencer en 10 días y envíe un resumen vía webhook (Telegram Bot, WhatsApp API o correo electrónico).