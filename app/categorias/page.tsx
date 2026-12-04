import Link from 'next/link';
import {
  Coffee,
  Flame,
  Landmark,
  Utensils,
  Wine,
} from 'lucide-react';
import { CATEGORIAS_LOCAL } from '@/compartido/constantes/huamanga';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { contarLocalesPorCategoria } from '@/modulos/catalogo/servicio';

export const dynamic = 'force-dynamic';

export default async function PaginaCategorias() {
  const conteos = await contarLocalesPorCategoria();

  const iconoPorCat = (cat: string) => {
    const l = cat.toLowerCase();
    if (l.includes('café') || l.includes('helad')) return Coffee;
    if (l.includes('bar') || l.includes('discoteca')) return Wine;
    if (l.includes('mirador') || l.includes('museo')) return Landmark;
    if (l.includes('pollería')) return Flame;
    return Utensils;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <div className="space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            Descubrimiento por tipo
          </span>
          <h1 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
            Todas las categorías en Huamanga
          </h1>
          <p className="text-sm text-[#475569]">
            Encuentra restaurantes, cafeterías, miradores, chifas y más establecimientos locales.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4">
          {CATEGORIAS_LOCAL.map((cat) => {
            const Icono = iconoPorCat(cat);
            const total = conteos[cat] ?? 0;
            return (
              <Link
                key={cat}
                href={`/explorar?categoria=${encodeURIComponent(cat)}`}
                className="group flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 transition hover:-translate-y-0.5 hover:border-[#1E56F0] hover:shadow-md"
              >
                <div className="flex items-start justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#1E56F0] transition group-hover:bg-[#1E56F0] group-hover:text-white">
                    <Icono className="h-6 w-6" />
                  </div>
                  <span className="text-xs font-bold tabular-nums text-[#64748B]">
                    {total} {total === 1 ? 'lugar' : 'lugares'}
                  </span>
                </div>
                <div className="mt-5">
                  <h2 className="font-display text-lg font-bold text-[#0B1226] group-hover:text-[#1E56F0]">
                    {cat}
                  </h2>
                  <p className="mt-0.5 text-xs text-[#64748B]">
                    Ver establecimientos de {cat.toLowerCase()}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      </main>

      <PiePagina />
    </div>
  );
}
