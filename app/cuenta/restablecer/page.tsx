'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { CheckCircle2, KeyRound, Loader2 } from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { crearClienteSupabaseBrowser } from '@/compartido/supabase/browser';

export default function PaginaRestablecerPassword() {
  const router = useRouter();
  const [password, setPassword] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [listo, setListo] = useState(false);

  const manejarSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password.length < 8) {
      setError('La contraseña debe tener al menos 8 caracteres.');
      return;
    }
    if (password !== confirmar) {
      setError('Las contraseñas no coinciden.');
      return;
    }

    setCargando(true);
    try {
      const sb = crearClienteSupabaseBrowser();
      const { error: updErr } = await sb.auth.updateUser({ password });
      if (updErr) {
        setError(updErr.message);
        return;
      }
      setListo(true);
      setTimeout(() => router.replace('/acceso'), 1800);
    } catch {
      setError('No pudimos actualizar la contraseña. Vuelve a solicitar el enlace.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center px-4 py-12">
        <div className="mb-4">
          <BackButton fallbackHref="/" label="Volver al inicio" />
        </div>
        <div className="w-full rounded-2xl border border-[#D5E5FF] bg-white p-6 shadow-sm sm:p-8">
          <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
            Nueva contraseña
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Elige una contraseña segura de al menos 8 caracteres para tu cuenta.
          </p>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {listo ? (
            <div className="mt-6 space-y-4">
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                Contraseña actualizada. Redirigiendo...
              </div>
              <Link
                href="/acceso"
                className="inline-flex w-full items-center justify-center rounded-xl bg-[#1E56F0] px-4 py-2.5 text-sm font-semibold text-white"
              >
                Ir a iniciar sesión
              </Link>
            </div>
          ) : (
            <form onSubmit={manejarSubmit} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="nueva-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Nueva contraseña
                </label>
                <input
                  id="nueva-pass"
                  type="password"
                  required
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm outline-none focus:border-[#1E56F0] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="conf-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Confirmar nueva contraseña
                </label>
                <input
                  id="conf-pass"
                  type="password"
                  required
                  minLength={8}
                  value={confirmar}
                  onChange={(e) => setConfirmar(e.target.value)}
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm outline-none focus:border-[#1E56F0] focus:bg-white"
                />
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white disabled:opacity-60"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                Guardar nueva contraseña
              </button>
            </form>
          )}
        </div>
      </main>
      <PiePagina />
    </div>
  );
}
