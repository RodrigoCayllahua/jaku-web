'use client';

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Heart, UserPlus, X } from 'lucide-react';
import { crearClienteSupabaseBrowser } from '@/compartido/supabase/browser';
import type { PerfilUsuario } from '@/compartido/tipos';
import { limpiarTokenAdmin } from '@/modulos/admin/clienteAuth';

function esRutaAutenticacion(ruta: string): boolean {
  return (
    ruta.startsWith('/acceso') ||
    ruta.startsWith('/admin/login') ||
    ruta.startsWith('/cuenta/restablecer')
  );
}

interface ContextoSesion {
  perfil: PerfilUsuario | null;
  favoritosIds: string[];
  accessToken: string | null;
  cargando: boolean;
  establecerSesion: (datos: {
    perfil: PerfilUsuario;
    favoritosIds?: string[];
    accessToken?: string | null;
  }) => void;
  cerrarSesion: () => Promise<void>;
  refrescarSesion: () => Promise<void>;
  alternarFavorito: (localId: string) => Promise<void>;
  esFavorito: (localId: string) => boolean;
  abrirModalUnete: (motivo?: string) => void;
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
}

const SesionContext = createContext<ContextoSesion>({
  perfil: null,
  favoritosIds: [],
  accessToken: null,
  cargando: false,
  establecerSesion: () => {},
  cerrarSesion: async () => {},
  refrescarSesion: async () => {},
  alternarFavorito: async () => {},
  esFavorito: () => false,
  abrirModalUnete: () => {},
  obtenerHeadersAuth: () => ({}),
});

export function ProveedorSesion({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [perfil, setPerfil] = useState<PerfilUsuario | null>(null);
  const [favoritosIds, setFavoritosIds] = useState<string[]>([]);
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [cargando, setCargando] = useState(true);
  const [modalUneteAbierto, setModalUneteAbierto] = useState(false);
  const [motivoModal, setMotivoModal] = useState<string | null>(null);

  useEffect(() => {
    if (typeof window === 'undefined' || !pathname) return;
    try {
      const actual = `${pathname}${window.location.search}`;
      const curr = window.sessionStorage.getItem('jaku_nav_curr');
      if (curr && curr !== actual && !esRutaAutenticacion(curr)) {
        window.sessionStorage.setItem('jaku_nav_prev', curr);
      }
      window.sessionStorage.setItem('jaku_nav_curr', actual);
    } catch {
      // Ignorar si sessionStorage no está disponible
    }
  }, [pathname]);

  useEffect(() => {
    if (!modalUneteAbierto) return;
    const manejarKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setModalUneteAbierto(false);
      }
    };
    window.addEventListener('keydown', manejarKeyDown);
    return () => window.removeEventListener('keydown', manejarKeyDown);
  }, [modalUneteAbierto]);

  const refrescarSesion = useCallback(async (tokenOpcional?: string | null) => {
    try {
      let tokenParaUsar = tokenOpcional ?? accessToken;

      if (!tokenParaUsar && typeof window !== 'undefined') {
        try {
          const sb = crearClienteSupabaseBrowser();
          const { data } = await sb.auth.getSession();
          if (data.session?.access_token) {
            tokenParaUsar = data.session.access_token;
            setAccessToken(tokenParaUsar);
          }
        } catch {
          // Ignorar si faltan variables públicas en modo demo
        }
      }

      const headers: Record<string, string> = tokenParaUsar
        ? { Authorization: `Bearer ${tokenParaUsar}` }
        : {};

      const res = await fetch('/api/v1/cuenta/sesion', {
        credentials: 'include',
        headers,
      });

      if (!res.ok) {
        setPerfil(null);
        setFavoritosIds([]);
        return;
      }

      const data = (await res.json()) as {
        autenticado: boolean;
        perfil: PerfilUsuario | null;
        favoritosIds?: string[];
      };

      if (data.autenticado && data.perfil) {
        setPerfil(data.perfil);
        setFavoritosIds(data.favoritosIds ?? []);
      } else {
        setPerfil(null);
        setFavoritosIds([]);
      }
    } finally {
      setCargando(false);
    }
  }, [accessToken]);

  useEffect(() => {
    void refrescarSesion();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const establecerSesion = useCallback(
    (datos: {
      perfil: PerfilUsuario;
      favoritosIds?: string[];
      accessToken?: string | null;
    }) => {
      setPerfil(datos.perfil);
      if (datos.favoritosIds !== undefined) {
        setFavoritosIds(datos.favoritosIds);
      }
      if (datos.accessToken !== undefined) {
        setAccessToken(datos.accessToken);
      }
      setCargando(false);
      setModalUneteAbierto(false);
    },
    []
  );

  const cerrarSesion = useCallback(async () => {
    setPerfil(null);
    setFavoritosIds([]);
    setAccessToken(null);
    limpiarTokenAdmin();
    try {
      const sb = crearClienteSupabaseBrowser();
      await sb.auth.signOut();
    } catch {
      // Ignorar
    }
    await fetch('/api/v1/cuenta/logout', {
      method: 'POST',
      credentials: 'include',
    });
  }, []);

  const obtenerHeadersAuth = useCallback(
    (extra?: Record<string, string>): Record<string, string> => ({
      ...(extra ?? {}),
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    }),
    [accessToken]
  );

  const abrirModalUnete = useCallback((motivo?: string) => {
    setMotivoModal(motivo ?? null);
    setModalUneteAbierto(true);
  }, []);

  const esFavorito = useCallback(
    (localId: string) => favoritosIds.includes(localId),
    [favoritosIds]
  );

  const alternarFavorito = useCallback(
    async (localId: string) => {
      if (!perfil) {
        abrirModalUnete('guardar tus lugares favoritos');
        return;
      }

      const yaEstaba = favoritosIds.includes(localId);
      setFavoritosIds((prev) =>
        yaEstaba ? prev.filter((id) => id !== localId) : [localId, ...prev]
      );

      try {
        const res = await fetch('/api/v1/cuenta/favoritos', {
          method: 'POST',
          credentials: 'include',
          headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ localId }),
        });

        if (res.status === 401) {
          setFavoritosIds((prev) =>
            yaEstaba ? [localId, ...prev] : prev.filter((id) => id !== localId)
          );
          abrirModalUnete('guardar tus lugares favoritos');
          return;
        }

        if (res.ok) {
          const data = (await res.json()) as { favoritosIds?: string[] };
          if (Array.isArray(data.favoritosIds)) {
            setFavoritosIds(data.favoritosIds);
          }
        }
      } catch {
        // Revertir si falla la red
        setFavoritosIds((prev) =>
          yaEstaba ? [localId, ...prev] : prev.filter((id) => id !== localId)
        );
      }
    },
    [perfil, favoritosIds, abrirModalUnete, obtenerHeadersAuth]
  );

  const valor = useMemo<ContextoSesion>(
    () => ({
      perfil,
      favoritosIds,
      accessToken,
      cargando,
      establecerSesion,
      cerrarSesion,
      refrescarSesion,
      alternarFavorito,
      esFavorito,
      abrirModalUnete,
      obtenerHeadersAuth,
    }),
    [
      perfil,
      favoritosIds,
      accessToken,
      cargando,
      establecerSesion,
      cerrarSesion,
      refrescarSesion,
      alternarFavorito,
      esFavorito,
      abrirModalUnete,
      obtenerHeadersAuth,
    ]
  );

  return (
    <SesionContext.Provider value={valor}>
      {children}

      {modalUneteAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="modal-unete-titulo"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="relative w-full max-w-md rounded-2xl border border-[#D5E5FF] bg-white p-6 shadow-xl sm:p-7">
            <button
              type="button"
              aria-label="Cerrar ventana"
              onClick={() => setModalUneteAbierto(false)}
              className="absolute right-4 top-4 inline-flex h-9 w-9 items-center justify-center rounded-xl text-[#64748B] transition hover:bg-slate-100 hover:text-[#0B1226]"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-[#E6F1FF] text-[#1E56F0]">
              {motivoModal ? (
                <Heart className="h-6 w-6 text-[#FF5A0F]" />
              ) : (
                <UserPlus className="h-6 w-6" />
              )}
            </div>

            <h2
              id="modal-unete-titulo"
              className="mt-4 font-display text-2xl font-extrabold tracking-tight text-[#0B1226]"
            >
              ¡Únete a JAKU!
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Regístrate gratis para guardar tus lugares favoritos y compartir tu
              experiencia
            </p>

            <div className="mt-6 flex flex-col gap-2.5">
              <Link
                href="/acceso?modo=registro"
                onClick={() => setModalUneteAbierto(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8]"
              >
                Crear cuenta
              </Link>
              <Link
                href="/acceso"
                onClick={() => setModalUneteAbierto(false)}
                className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] px-5 py-2.5 text-sm font-semibold text-[#0B1226] transition hover:bg-[#E6F1FF]/70"
              >
                Ya tengo una cuenta
              </Link>
              <button
                type="button"
                onClick={() => setModalUneteAbierto(false)}
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl px-4 py-2 text-xs font-semibold text-[#64748B] transition hover:text-[#0B1226]"
              >
                Continuar explorando
              </button>
            </div>
          </div>
        </div>
      )}
    </SesionContext.Provider>
  );
}

export function useSesionJaku(): ContextoSesion {
  return useContext(SesionContext);
}
