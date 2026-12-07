'use client';

import dynamic from 'next/dynamic';

export interface PropiedadesSelectorUbicacion {
  lat: number;
  lng: number;
  categoria?: string;
  alCambiar: (lat: number, lng: number) => void;
  alSugerirDireccion?: (direccion: string) => void;
  direccionActual?: string;
  referenciaActual?: string;
  alCambiarReferencia?: (referencia: string) => void;
  alturaClase?: string;
}

const SelectorUbicacionDinamico = dynamic(
  () => import('@/modulos/mapa/componentes/SelectorUbicacionInner'),
  {
    ssr: false,
    loading: () => (
      <div className="flex h-80 w-full flex-col items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-slate-50 text-xs font-medium text-slate-500">
        <div className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-[#1E56F0]" />
        <span>Cargando mapa interactivo de Huamanga...</span>
      </div>
    ),
  }
);

export function SelectorUbicacion(props: PropiedadesSelectorUbicacion) {
  return <SelectorUbicacionDinamico {...props} />;
}
