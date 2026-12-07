'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Building2,
  ChevronDown,
  Heart,
  LogOut,
  Menu,
  ShieldCheck,
  User,
  X,
} from 'lucide-react';
import { Logo } from '@/compartido/componentes/Logo';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';

export function EncabezadoPrincipal() {
  const router = useRouter();
  const pathname = usePathname();
  const { perfil, favoritosIds, cerrarSesion, cargando } = useSesionJaku();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [dropdownAbierto, setDropdownAbierto] = useState(false);

  const enlaces = [
    { href: '/explorar', etiqueta: 'Explorar' },
    { href: '/categorias', etiqueta: 'Categorías' },
    { href: '/mapa', etiqueta: 'Mapa' },
    { href: '/cuenta/favoritos#ofertas', etiqueta: 'Ofertas y QR' },
    { href: '/como-funciona', etiqueta: 'Cómo funciona' },
  ];

  const manejarSalir = async () => {
    setDropdownAbierto(false);
    setMenuAbierto(false);
    await cerrarSesion();
    router.refresh();
  };

  return (
    <header className="sticky top-0 z-40 border-b border-[#D5E5FF]/80 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center justify-between gap-8 px-4 py-3 sm:px-6">
        <Link
          href="/"
          className="inline-flex items-center whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E56F0]"
        >
          <Logo variant="claro" />
        </Link>

        <nav
          aria-label="Navegación principal"
          className="hidden items-center gap-6 text-sm font-medium text-[#475569] md:flex"
        >
          {enlaces.map((item) => {
            const rutaBase = item.href.split('#')[0];
            const activo =
              pathname === rutaBase ||
              (rutaBase !== '/' && pathname.startsWith(rutaBase));
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`whitespace-nowrap shrink-0 transition-colors ${
                  activo
                    ? 'font-bold text-[#1E56F0] underline underline-offset-4'
                    : 'hover:text-[#1E56F0] hover:underline hover:underline-offset-4'
                }`}
              >
                {item.etiqueta}
              </Link>
            );
          })}
        </nav>

        <div className="hidden items-center gap-4 shrink-0 md:flex">
          {!cargando && perfil ? (
            <div className="relative">
              <button
                type="button"
                onClick={() => setDropdownAbierto((v) => !v)}
                aria-expanded={dropdownAbierto}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] px-3.5 py-2 text-sm font-semibold text-[#0B1226] transition hover:border-[#1E56F0] hover:bg-[#E6F1FF]/60"
              >
                <User className="h-4 w-4 text-[#1E56F0]" aria-hidden="true" />
                <span className="max-w-[140px] truncate">{perfil.nombre}</span>
                <ChevronDown className="h-4 w-4 text-[#64748B]" aria-hidden="true" />
              </button>

              {dropdownAbierto && (
                <div className="absolute right-0 mt-2 w-60 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg">
                  <div className="border-b border-slate-100 px-3 py-2">
                    <p className="truncate text-xs font-bold text-[#0B1226]">
                      {perfil.nombre}
                    </p>
                    <p className="truncate text-[11px] text-[#64748B]">
                      {perfil.email}
                    </p>
                  </div>

                  <div className="mt-1 space-y-0.5">
                    <Link
                      href="/cuenta/perfil"
                      onClick={() => setDropdownAbierto(false)}
                      className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-medium text-[#0B1226] hover:bg-[#E6F1FF]/60"
                    >
                      <User className="h-4 w-4 text-[#1E56F0]" />
                      Mi perfil
                    </Link>
                    <Link
                      href="/cuenta/favoritos"
                      onClick={() => setDropdownAbierto(false)}
                      className="flex items-center justify-between rounded-xl px-3 py-2 text-sm font-medium text-[#0B1226] hover:bg-[#E6F1FF]/60"
                    >
                      <span className="flex items-center gap-2">
                        <Heart className="h-4 w-4 text-[#FF5A0F]" />
                        Favoritos, Reservas y Ofertas
                      </span>
                      <span className="text-xs font-semibold tabular-nums text-[#64748B]">
                        {favoritosIds.length}
                      </span>
                    </Link>

                    {perfil.local_id && (
                      <Link
                        href="/mi-negocio"
                        onClick={() => setDropdownAbierto(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#1E56F0] hover:bg-[#E6F1FF]/60"
                      >
                        <Building2 className="h-4 w-4" />
                        Panel de mi negocio
                      </Link>
                    )}

                    {(perfil.rol === 'admin' || perfil.rol === 'superadmin') && (
                      <Link
                        href="/admin"
                        onClick={() => setDropdownAbierto(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#0B1226] hover:bg-slate-100"
                      >
                        <ShieldCheck className="h-4 w-4 text-[#FF5A0F]" />
                        Administración JAKU (Global)
                      </Link>
                    )}

                    {(perfil.rol === 'admin' || perfil.rol === 'superadmin' || perfil.rol === 'admin_sede') && (
                      <Link
                        href="/admin-sede"
                        onClick={() => setDropdownAbierto(false)}
                        className="flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#0B1226] hover:bg-slate-100"
                      >
                        <Building2 className="h-4 w-4 text-[#1E56F0]" />
                        Panel Admin Sede Huamanga
                      </Link>
                    )}

                    <button
                      type="button"
                      onClick={() => void manejarSalir()}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-sm font-medium text-rose-600 hover:bg-rose-50"
                    >
                      <LogOut className="h-4 w-4" />
                      Cerrar sesión
                    </button>
                  </div>
                </div>
              )}
            </div>
          ) : (
            <>
              <Link
                href="/acceso"
                className="whitespace-nowrap shrink-0 text-sm font-semibold text-[#0B1226] transition-colors hover:text-[#1E56F0]"
              >
                Iniciar sesión
              </Link>
              <Link
                href="/acceso?modo=registro"
                className="inline-flex min-h-[40px] items-center justify-center whitespace-nowrap shrink-0 rounded-xl bg-[#1E56F0] px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#1640B8] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E56F0]"
              >
                Registrarse
              </Link>
            </>
          )}
        </div>

        <button
          type="button"
          aria-expanded={menuAbierto}
          aria-label={menuAbierto ? 'Cerrar menú' : 'Abrir menú'}
          onClick={() => setMenuAbierto((prev) => !prev)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border border-slate-200 text-[#0B1226] transition hover:bg-[#E6F1FF]/60 md:hidden"
        >
          {menuAbierto ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuAbierto && (
        <div className="border-t border-slate-200 bg-white px-4 py-4 md:hidden">
          <nav aria-label="Menú móvil" className="flex flex-col gap-1">
            {enlaces.map((item) => {
              const rutaBase = item.href.split('#')[0];
              const activo =
                pathname === rutaBase ||
                (rutaBase !== '/' && pathname.startsWith(rutaBase));
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMenuAbierto(false)}
                  className={`flex min-h-[44px] items-center rounded-xl px-3 text-sm font-semibold transition ${
                    activo
                      ? 'bg-[#E6F1FF] text-[#1E56F0]'
                      : 'text-[#0B1226] hover:bg-[#E6F1FF]/60 hover:text-[#1E56F0]'
                  }`}
                >
                  {item.etiqueta}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3">
            {perfil ? (
              <>
                <Link
                  href="/cuenta/perfil"
                  onClick={() => setMenuAbierto(false)}
                  className="flex min-h-[44px] items-center gap-2 rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0B1226]"
                >
                  <User className="h-4 w-4 text-[#1E56F0]" />
                  Mi perfil ({perfil.nombre})
                </Link>
                <Link
                  href="/cuenta/favoritos"
                  onClick={() => setMenuAbierto(false)}
                  className="flex min-h-[44px] items-center justify-between rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0B1226]"
                >
                  <span className="flex items-center gap-2">
                    <Heart className="h-4 w-4 text-[#FF5A0F]" />
                    Favoritos, Reservas y Ofertas
                  </span>
                  <span className="tabular-nums text-xs text-[#64748B]">
                    {favoritosIds.length}
                  </span>
                </Link>
                {perfil.local_id && (
                  <Link
                    href="/mi-negocio"
                    onClick={() => setMenuAbierto(false)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl bg-[#1E56F0] px-4 text-sm font-semibold text-white"
                  >
                    <Building2 className="h-4 w-4" />
                    Panel de mi negocio
                  </Link>
                )}

                {(perfil.rol === 'admin' || perfil.rol === 'superadmin' || perfil.rol === 'admin_sede') && (
                  <Link
                    href="/admin-sede"
                    onClick={() => setMenuAbierto(false)}
                    className="flex min-h-[44px] items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 text-sm font-semibold text-[#1E56F0]"
                  >
                    <Building2 className="h-4 w-4" />
                    Panel Admin Sede Huamanga
                  </Link>
                )}
                <button
                  type="button"
                  onClick={() => void manejarSalir()}
                  className="flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 text-sm font-semibold text-rose-700"
                >
                  <LogOut className="h-4 w-4" />
                  Cerrar sesión
                </button>
              </>
            ) : (
              <>
                <Link
                  href="/acceso"
                  onClick={() => setMenuAbierto(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl border border-slate-200 px-4 text-sm font-semibold text-[#0B1226] hover:bg-slate-50"
                >
                  Iniciar sesión
                </Link>
                <Link
                  href="/acceso?modo=registro"
                  onClick={() => setMenuAbierto(false)}
                  className="flex min-h-[44px] items-center justify-center rounded-xl bg-[#1E56F0] px-4 text-sm font-semibold text-white hover:bg-[#1640B8]"
                >
                  Registrarse
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
