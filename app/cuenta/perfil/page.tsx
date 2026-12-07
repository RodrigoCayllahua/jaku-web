'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  Building2,
  CheckCircle2,
  Heart,
  Loader2,
  Save,
  User,
} from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { PerfilUsuario } from '@/compartido/tipos';

function FormularioPerfil({
  perfil,
  favoritosCount,
  obtenerHeadersAuth,
  establecerSesion,
}: {
  perfil: PerfilUsuario;
  favoritosCount: number;
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
  establecerSesion: (datos: { perfil: PerfilUsuario }) => void;
}) {
  const [nombre, setNombre] = useState(perfil.nombre);
  const [telefono, setTelefono] = useState(perfil.telefono ?? '');
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const manejarGuardar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setOkMsg(null);
    setGuardando(true);

    try {
      const res = await fetch('/api/v1/cuenta/sesion', {
        method: 'PATCH',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          nombre: nombre.trim(),
          telefono: telefono.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        perfil?: PerfilUsuario;
        error?: { mensaje?: string };
      };

      if (!res.ok || !data.perfil) {
        setError(data.error?.mensaje ?? 'No se pudo actualizar tu perfil.');
        return;
      }

      establecerSesion({ perfil: data.perfil });
      setOkMsg('Tu perfil fue actualizado correctamente.');
    } catch {
      setError('Error de conexión al guardar.');
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
            Mi perfil en JAKU
          </h1>
          <p className="text-sm text-[#475569]">
            {perfil.email} · Cuenta {perfil.rol}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            href="/cuenta/favoritos"
            className="inline-flex items-center gap-2 rounded-xl border border-[#D5E5FF] bg-white px-4 py-2 text-xs font-semibold text-[#0B1226] hover:bg-[#E6F1FF]/60"
          >
            <Heart className="h-4 w-4 text-[#FF5A0F]" />
            Favoritos ({favoritosCount})
          </Link>
          {perfil.local_id && (
            <Link
              href="/mi-negocio"
              className="inline-flex items-center gap-2 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white"
            >
              <Building2 className="h-4 w-4" />
              Ir a mi negocio
            </Link>
          )}
        </div>
      </div>

      <form
        onSubmit={manejarGuardar}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"
      >
        {error && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}
        {okMsg && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
            <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            {okMsg}
          </div>
        )}

        <div>
          <label
            htmlFor="perfil-nombre"
            className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
          >
            Nombre público
          </label>
          <input
            id="perfil-nombre"
            type="text"
            required
            minLength={2}
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0] focus:bg-white"
          />
        </div>

        <div>
          <label
            htmlFor="perfil-telefono"
            className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
          >
            Teléfono de contacto (opcional)
          </label>
          <input
            id="perfil-telefono"
            type="tel"
            value={telefono}
            onChange={(e) => setTelefono(e.target.value)}
            placeholder="Ej. 966123456"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0] focus:bg-white"
          />
        </div>

        <button
          type="submit"
          disabled={guardando}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1640B8] disabled:opacity-60"
        >
          {guardando ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Save className="h-4 w-4" />
          )}
          Guardar cambios
        </button>
      </form>
    </div>
  );
}

export default function PaginaPerfilUsuario() {
  const {
    perfil,
    favoritosIds,
    cargando,
    establecerSesion,
    obtenerHeadersAuth,
  } = useSesionJaku();

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-5">
          <BackButton fallbackHref="/" label="Volver" />
        </div>
        {cargando ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E56F0]" />
          </div>
        ) : !perfil ? (
          <div className="rounded-2xl border border-[#D5E5FF] bg-white p-8 text-center shadow-sm">
            <User className="mx-auto h-10 w-10 text-[#1E56F0]" />
            <h1 className="mt-3 font-display text-2xl font-bold text-[#0B1226]">
              Inicia sesión para ver tu perfil
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Accede con tu cuenta de JAKU para editar tus datos y administrar tus
              favoritos.
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/acceso"
                className="rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Iniciar sesión
              </Link>
              <Link
                href="/acceso?modo=registro"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1226]"
              >
                Crear cuenta
              </Link>
            </div>
          </div>
        ) : (
          <FormularioPerfil
            key={perfil.id}
            perfil={perfil}
            favoritosCount={favoritosIds.length}
            obtenerHeadersAuth={obtenerHeadersAuth}
            establecerSesion={establecerSesion}
          />
        )}
      </main>

      <PiePagina />
    </div>
  );
}
