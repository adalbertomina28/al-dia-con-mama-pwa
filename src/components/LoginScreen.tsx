import { useState, type FormEvent } from 'react';
import { HeartHandshake, Lock, Mail, AlertTriangle, Loader2 } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginScreen() {
  const { signIn, isConfigured } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    const res = await signIn(email, password);
    if (res.error) {
      setError(res.error);
    }
    setSubmitting(false);
  };

  return (
    <div className="min-h-dvh bg-stone-50 flex flex-col justify-center px-5 py-10">
      <div className="w-full max-w-sm mx-auto">
        <div className="text-center mb-8">
          <div className="w-16 h-16 rounded-2xl bg-teal-700 text-white flex items-center justify-center mx-auto shadow-md mb-4">
            <HeartHandshake className="w-9 h-9" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-stone-900">
            Al Día con Mamá
          </h1>
          <p className="text-sm text-stone-600 mt-1">
            Control familiar de medicamentos · Rossana Castillo
          </p>
        </div>

        {!isConfigured && (
          <div className="mb-5 rounded-2xl border border-amber-300 bg-amber-50 p-4 text-sm text-amber-950">
            <div className="flex items-start gap-2.5">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="space-y-1.5">
                <p className="font-semibold">Falta configurar Supabase</p>
                <p className="text-amber-900 leading-relaxed">
                  Crea un archivo <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code> basado en{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">.env.example</code> con tu{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_URL</code> y{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">VITE_SUPABASE_ANON_KEY</code>, y ejecuta{' '}
                  <code className="font-mono bg-amber-100 px-1 rounded">supabase/schema.sql</code> en el SQL Editor.
                </p>
              </div>
            </div>
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl shadow-sm border border-stone-200 p-6 space-y-4"
        >
          <div>
            <label
              htmlFor="email"
              className="block text-sm font-medium text-stone-800 mb-1.5"
            >
              Correo electrónico
            </label>
            <div className="relative">
              <Mail className="w-5 h-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="rachel@familia.com"
                className="w-full min-h-12 pl-11 pr-4 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 text-base focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="password"
              className="block text-sm font-medium text-stone-800 mb-1.5"
            >
              Contraseña
            </label>
            <div className="relative">
              <Lock className="w-5 h-5 text-stone-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="password"
                type="password"
                required
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full min-h-12 pl-11 pr-4 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-900 text-base focus:outline-none focus:ring-2 focus:ring-teal-600 focus:border-teal-600 focus:bg-white"
              />
            </div>
          </div>

          {error && (
            <div
              role="alert"
              className="rounded-xl bg-red-50 border border-red-200 px-3.5 py-2.5 text-sm text-red-800 font-medium"
            >
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || !isConfigured}
            className="w-full min-h-12 rounded-xl bg-teal-700 hover:bg-teal-800 active:bg-teal-900 disabled:opacity-50 text-white font-semibold text-base shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer"
          >
            {submitting ? (
              <>
                <Loader2 className="w-5 h-5 animate-spin" />
                Ingresando...
              </>
            ) : (
              'Ingresar'
            )}
          </button>
        </form>

        <p className="text-center text-xs text-stone-500 mt-6">
          Acceso privado únicamente para cuentas familiares autorizadas.
        </p>
      </div>
    </div>
  );
}
