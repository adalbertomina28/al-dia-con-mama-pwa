# Al Día con Mamá (PWA)

Aplicación Web Progresiva (PWA) Mobile-First de uso privado familiar para llevar el control de medicamentos diarios, medicamentos SOS, recetas médicas y bitácora de compras de **Rossana Castillo**.

## Stack

- **Frontend:** React + TypeScript + Vite + Tailwind CSS + `lucide-react`
- **PWA:** `vite-plugin-pwa` (instalable en iOS y Android)
- **Backend:** Supabase (PostgreSQL, Auth, Storage)

## Configuración desde cero en Supabase

1. Crea un nuevo proyecto en [supabase.com](https://supabase.com).
2. **Deshabilita el registro público:** en **Authentication → Providers → Email** (o Sign In / Providers), apaga *Allow new users to sign up*.
3. **Crea los usuarios familiares:** en **Authentication → Users → Add user**, crea las cuentas (por ejemplo Rachel, Giselle). Opcionalmente agrega `{"display_name": "Rachel"}` en *User Metadata* para mostrar el nombre corto en la bitácora.
4. **Ejecuta el esquema SQL:** abre **SQL Editor**, pega el contenido completo de [`supabase/schema.sql`](supabase/schema.sql) y ejecútalo. Esto crea:
   - Tablas `medications`, `inventory`, `prescriptions` y `activity_log`
   - Triggers de `updated_at` e índices
   - Políticas RLS exclusivas para usuarios `authenticated`
   - Bucket privado `med-files` con políticas de lectura/escritura/upsert
5. **Configura las variables locales:** copia `.env.example` a `.env.local` y pega tu `Project URL` y `anon/publishable key` desde **Project Settings → API**:

```bash
cp .env.example .env.local
```

## Desarrollo local

```bash
npm install
npm run dev
```

## Pruebas y compilación

```bash
npm run test
npm run build
```

## Despliegue (Vercel / Netlify)

1. Conecta este repositorio a Vercel o Netlify.
2. Configura las variables de entorno `VITE_SUPABASE_URL` y `VITE_SUPABASE_ANON_KEY`.
3. Build command: `npm run build` · Output directory: `dist`.
4. Abre la URL HTTPS en el celular y elige **"Agregar a pantalla de inicio"** para instalarla como app.
