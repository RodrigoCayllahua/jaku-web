'use client';

import { Suspense, useEffect, useState } from 'react';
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

const CargadorPanel = (
  <main className="flex min-h-screen items-center justify-center bg-[#F8FAFC] px-4">
    <div className="flex items-center gap-2.5 text-sm font-medium text-[#475569]">
      <Loader2 className="h-5 w-5 animate-spin text-[#1E56F0]" />
      Abriendo panel de administración...
    </div>
  </main>
);

const PanelAdminViewDinamico = dynamic(
  () =>
    import('@/modulos/admin/componentes/PanelAdminView').then(
      (mod) => mod.PanelAdminView
    ),
  {
    ssr: false,
    loading: () => CargadorPanel,
  }
);

export function PuertaAdminIframe() {
  const [autorizado, setAutorizado] = useState(false);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [perfil, setPerfil] = useState<PerfilAdmin | null>(null);
  const [locales, setLocales] = useState<LocalAdminConMetricas[]>([]);

  useEffect(() => {
    let cancelado = false;
    const token = obtenerTokenAdmin();

    if (!token) {
      queueMicrotask(() => {
        if (!cancelado) {
          setVerificandoSesion(false);
        }
      });
      return () => {
        cancelado = true;
      };
    }

    const snapshot = leerSesionAdminSnapshot();
    if (snapshot) {
      queueMicrotask(() => {
        if (!cancelado) {
          setPerfil(snapshot.perfil);
          setLocales(snapshot.locales);
          setAutorizado(true);
          setVerificandoSesion(false);
        }
      });
      return () => {
        cancelado = true;
      };
    }

    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 5000);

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
        if (!cancelado) setVerificandoSesion(false);
      }
    };

    void verificar();

    return () => {
      cancelado = true;
      clearTimeout(temporizador);
      controlador.abort();
    };
  }, []);

  if (verificandoSesion) {
    return CargadorPanel;
  }

  if (autorizado && perfil) {
    return (
      <Suspense fallback={CargadorPanel}>
        <PanelAdminViewDinamico
          perfilAdmin={perfil}
          localesIniciales={locales}
          alCerrarSesion={() => {
            setPerfil(null);
            setLocales([]);
            setAutorizado(false);
          }}
        />
      </Suspense>
    );
  }

  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
      <FormularioLoginAdmin
        alLoginExitoso={({ perfil: nuevoPerfil, locales: nuevosLocales }) => {
          setVerificandoSesion(false);
          setPerfil(nuevoPerfil);
          setLocales(nuevosLocales);
          setAutorizado(true);
        }}
      />
    </main>
  );
}
