'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Lock, Loader2, ArrowLeft } from 'lucide-react';
import type { PerfilAdmin } from '@/compartido/tipos';
import {
  guardarSesionAdminSnapshot,
  guardarTokenAdmin,
} from '@/modulos/admin/clienteAuth';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';

interface PropiedadesFormularioLoginAdmin {
  rutaSiguiente?: string;
  errorInicial?: string;
  modoDemo?: boolean;
  alLoginExitoso?: (datos: {
    perfil: PerfilAdmin;
    locales: LocalAdminConMetricas[];
  }) => void;
}

export function FormularioLoginAdmin({
  rutaSiguiente = '/admin',
  errorInicial,
  alLoginExitoso,
}: PropiedadesFormularioLoginAdmin) {
  const router = useRouter();
  const [correo, setCorreo] = useState('');
  const [contrasena, setContrasena] = useState('');
  const [cargando, setCargando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(
    errorInicial === 'sin_permiso'
      ? 'Tu cuenta no está registrada como administrador de JAKU.'
      : null
  );

  const manejarSubmit = async (evento: FormEvent) => {
    evento.preventDefault();
    setCargando(true);
    setErrorMsg(null);

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 12000);

    try {
      const destino = rutaSiguiente.startsWith('/admin')
        ? rutaSiguiente
        : '/admin';

      const res = await fetch('/api/v1/admin/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        signal: controlador.signal,
        body: JSON.stringify({
          email: correo.trim(),
          password: contrasena,
        }),
      });

      const payload = (await res.json()) as {
        ok?: boolean;
        accessToken?: string | null;
        perfil?: PerfilAdmin;
        locales?: LocalAdminConMetricas[];
        error?: { mensaje?: string };
      };

      if (!res.ok || !payload.ok) {
        setErrorMsg(
          payload.error?.mensaje ?? 'Correo o contraseña incorrectos.'
        );
        setCargando(false);
        return;
      }

      guardarTokenAdmin(payload.accessToken);
      if (payload.perfil) {
        guardarSesionAdminSnapshot({
          perfil: payload.perfil,
          locales: payload.locales ?? [],
        });
      }

      if (alLoginExitoso && payload.perfil) {
        alLoginExitoso({
          perfil: payload.perfil,
          locales: payload.locales ?? [],
        });
        return;
      }

      router.replace(destino);
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') {
        setErrorMsg('El servidor tardó demasiado en responder. Inténtalo de nuevo.');
      } else {
        setErrorMsg('Ocurrió un error al iniciar sesión.');
      }
      setCargando(false);
    } finally {
      clearTimeout(temporizador);
    }
  };

  return (
    <div className="mx-auto w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
      <div className="mb-6 flex flex-col items-center text-center">
        <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-600 text-white shadow-sm">
          <Lock className="h-5 w-5" />
        </div>
        <h1 className="text-xl font-bold text-slate-900">Panel Administrador JAKU</h1>
        <p className="mt-1 text-sm text-slate-600">
          Acceso exclusivo para administradores del catálogo de Huamanga.
        </p>
      </div>

      {errorMsg && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-sm text-rose-700">
          {errorMsg}
        </div>
      )}

      <form onSubmit={manejarSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="admin-correo"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Correo electrónico
          </label>
          <input
            id="admin-correo"
            type="email"
            required
            autoComplete="email"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            placeholder="usuario@jaku.pe"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <div>
          <label
            htmlFor="admin-contrasena"
            className="mb-1 block text-xs font-semibold text-slate-700"
          >
            Contraseña
          </label>
          <input
            id="admin-contrasena"
            type="password"
            required
            autoComplete="current-password"
            value={contrasena}
            onChange={(e) => setContrasena(e.target.value)}
            placeholder="••••••••"
            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-100"
          />
        </div>

        <button
          type="submit"
          disabled={cargando}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-blue-700 disabled:opacity-60"
        >
          {cargando && <Loader2 className="h-4 w-4 animate-spin" />}
          Ingresar al panel
        </button>
      </form>

      <div className="mt-6 text-center">
        <Link
          href="/explorar"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 hover:text-slate-800"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Volver al catálogo público
        </Link>
      </div>
    </div>
  );
}
