'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Compass, Heart, Loader2 } from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { LocalBusqueda } from '@/compartido/tipos';
import { TarjetaLocal } from '@/modulos/catalogo/componentes/TarjetaLocal';

export default function PaginaFavoritosUsuario() {
  const { perfil, favoritosIds, cargando, obtenerHeadersAuth } = useSesionJaku();
  const [locales, setLocales] = useState<LocalBusqueda[]>([]);
  const [cargadoParaUsuario, setCargadoParaUsuario] = useState<string | null>(
    null
  );

  useEffect(() => {
    if (cargando || !perfil) {
      return;
    }

    let cancelado = false;
    fetch('/api/v1/cuenta/favoritos', {
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    })
      .then((res) => (res.ok ? res.json() : { locales: [] }))
      .then((data: { locales?: LocalBusqueda[] }) => {
        if (!cancelado) {
          setLocales(Array.isArray(data.locales) ? data.locales : []);
          setCargadoParaUsuario(perfil.id);
        }
      })
      .catch(() => {
        if (!cancelado) {
          setCargadoParaUsuario(perfil.id);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [cargando, perfil, favoritosIds.length, obtenerHeadersAuth]);

  const cargandoLista = Boolean(perfil && cargadoParaUsuario !== perfil.id);
  const localesVisibles = locales.filter((l) => favoritosIds.includes(l.id));

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-5">
          <BackButton fallbackHref="/" label="Volver" />
        </div>
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h1 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
              Mis lugares favoritos
            </h1>
            <p className="mt-1 text-sm text-[#475569]">
              Guarda tus restaurantes, cafés y planes favoritos en Huamanga para
              volver rápido cuando salgas.
            </p>
          </div>
          <Link
            href="/explorar"
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
          >
            <Compass className="h-4 w-4 text-[#1E56F0]" />
            Explorar más lugares
          </Link>
        </div>

        {cargando || cargandoLista ? (
          <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-14">
            <Loader2 className="h-6 w-6 animate-spin text-[#1E56F0]" />
          </div>
        ) : !perfil ? (
          <div className="rounded-2xl border border-[#D5E5FF] bg-white p-10 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#FF5A0F]" />
            <h2 className="mt-3 font-display text-xl font-bold text-[#0B1226]">
              ¡Únete a JAKU!
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Regístrate gratis para guardar tus lugares favoritos y compartir tu
              experiencia
            </p>
            <div className="mt-5 flex justify-center gap-3">
              <Link
                href="/acceso?modo=registro"
                className="rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white"
              >
                Crear cuenta
              </Link>
              <Link
                href="/acceso"
                className="rounded-xl border border-slate-200 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1226]"
              >
                Ya tengo una cuenta
              </Link>
            </div>
          </div>
        ) : localesVisibles.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
            <Heart className="mx-auto h-10 w-10 text-[#64748B]" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#0B1226]">
              Todavía no tienes favoritos guardados
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Toca el corazón en cualquier negocio de Huamanga para guardarlo aquí.
            </p>
            <Link
              href="/explorar"
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white"
            >
              Explorar lugares
            </Link>
          </div>
        ) : (
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {localesVisibles.map((local) => (
              <TarjetaLocal key={local.id} local={local} />
            ))}
          </div>
        )}
      </main>

      <PiePagina />
    </div>
  );
}
