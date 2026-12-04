'use client';

import { useEffect, useState } from 'react';
import dynamic from 'next/dynamic';
import { Loader2 } from 'lucide-react';
import type { PerfilAdmin } from '@/compartido/tipos';
import {
  guardarSesionAdminSnapshot,
  leerSesionAdminSnapshot,
  limpiarTokenAdmin,
  obtenerTokenAdmin,
} from '@/modulos/admin/clienteAuth';
import { FormularioLoginAdmin } from '@/modulos/admin/componentes/FormularioLoginAdmin';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';

const PanelAdminViewDinamico = dynamic(
  () =>
    import('@/modulos/admin/componentes/PanelAdminView').then(
      (mod) => mod.PanelAdminView
    ),
  {
    ssr: false,
    loading: () => (
      <main className="flex min-h-screen items-center justify-center bg-slate-50 px-4">
        <div className="flex items-center gap-2.5 text-sm font-medium text-slate-600">
          <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
          Abriendo panel de administración...
        </div>
      </main>
    ),
  }
);

export function PuertaAdminIframe() {
  const [autorizado, setAutorizado] = useState(false);
  const [restaurandoSesion, setRestaurandoSesion] = useState(false);
  const [perfil, setPerfil] = useState<PerfilAdmin | null>(null);
  const [locales, setLocales] = useState<LocalAdminConMetricas[]>([]);

  useEffect(() => {
    let cancelado = false;
    const token = obtenerTokenAdmin();

    if (!token) {
      return;
    }

    const snapshot = leerSesionAdminSnapshot();
    if (snapshot) {
      queueMicrotask(() => {
        if (!cancelado) {
          setPerfil(snapshot.perfil);
          setLocales(snapshot.locales);
          setAutorizado(true);
        }
      });
      return () => {
        cancelado = true;
      };
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 5000);

    queueMicrotask(() => {
      if (!cancelado) setRestaurandoSesion(true);
    });

    const verificar = async () => {
      try {
        const res = await fetch('/api/v1/admin/locales', {
          headers: { Authorization: `Bearer ${token}` },
          credentials: 'include',
          signal: controlador.signal,
        });

        if (!res.ok) {
          limpiarTokenAdmin();
          return;
        }

        const data = (await res.json()) as {
          locales?: LocalAdminConMetricas[];
          perfil?: PerfilAdmin;
        };

        if (!cancelado && data.perfil) {
          const lista = data.locales ?? [];
          guardarSesionAdminSnapshot({ perfil: data.perfil, locales: lista });
          setPerfil(data.perfil);
          setLocales(lista);
          setAutorizado(true);
        } else {
          limpiarTokenAdmin();
        }
      } catch {
        limpiarTokenAdmin();
      } finally {
        clearTimeout(temporizador);
        if (!cancelado) setRestaurandoSesion(false);
      }
    };

    void verificar();

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
      controlador.abort();
    };
  }, []);

  if (autorizado && perfil) {
    return (
      <PanelAdminViewDinamico
        perfilAdmin={perfil}
        localesIniciales={locales}
        alCerrarSesion={() => {
          setPerfil(null);
          setLocales([]);
          setAutorizado(false);
        }}
      />
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
      {restaurandoSesion && (
        <div className="mb-4 inline-flex items-center gap-2 rounded-xl border border-blue-200 bg-blue-50 px-4 py-2 text-xs font-medium text-blue-700">
          <Loader2 className="h-3.5 w-3.5 animate-spin" />
          Restaurando sesión guardada...
        </div>
      )}
      <FormularioLoginAdmin
        alLoginExitoso={({ perfil: nuevoPerfil, locales: nuevosLocales }) => {
          setRestaurandoSesion(false);
          setPerfil(nuevoPerfil);
          setLocales(nuevosLocales);
          setAutorizado(true);
        }}
      />
    </main>
  );
}
