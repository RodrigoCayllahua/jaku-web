'use client';

import { Heart } from 'lucide-react';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';

interface PropiedadesBotonFavorito {
  localId: string;
  variante?: 'icono' | 'boton';
  className?: string;
}

export function BotonFavorito({
  localId,
  variante = 'icono',
  className = '',
}: PropiedadesBotonFavorito) {
  const { esFavorito, alternarFavorito } = useSesionJaku();
  const guardado = esFavorito(localId);

  if (variante === 'boton') {
    return (
      <button
        type="button"
        onClick={() => void alternarFavorito(localId)}
        aria-pressed={guardado}
        className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
          guardado
            ? 'border-[#FF5A0F] bg-[#FFF3EF] text-[#C2410C]'
            : 'border-slate-200 bg-white text-[#0B1226] hover:border-[#FF5A0F] hover:text-[#C2410C]'
        } ${className}`}
      >
        <Heart
          className={`h-4 w-4 ${guardado ? 'fill-[#FF5A0F] text-[#FF5A0F]' : ''}`}
          aria-hidden="true"
        />
        {guardado ? 'En favoritos' : 'Guardar favorito'}
      </button>
    );
  }

  return (
    <button
      type="button"
      onClick={(e) => {
        e.preventDefault();
        e.stopPropagation();
        void alternarFavorito(localId);
      }}
      aria-pressed={guardado}
      aria-label={guardado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      title={guardado ? 'Quitar de favoritos' : 'Guardar en favoritos'}
      className={`inline-flex h-10 w-10 items-center justify-center rounded-xl border border-white/60 bg-white/90 text-[#0B1226] shadow-sm backdrop-blur-xs transition hover:scale-105 hover:bg-white focus-visible:outline-2 focus-visible:outline-[#1E56F0] ${className}`}
    >
      <Heart
        className={`h-4.5 w-4.5 transition-colors ${
          guardado ? 'fill-[#FF5A0F] text-[#FF5A0F]' : 'text-[#475569]'
        }`}
        aria-hidden="true"
      />
    </button>
  );
}
