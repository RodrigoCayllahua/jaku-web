import Link from 'next/link';
import Image from 'next/image';
import { CATEGORIAS_LOCAL } from '@/compartido/constantes/huamanga';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { contarLocalesPorCategoria } from '@/modulos/catalogo/servicio';
import { obtenerSlugCategoria } from '@/compartido/utilidades/categorias';

export const dynamic = 'force-dynamic';

export default async function PaginaCategorias() {
  const conteos = await contarLocalesPorCategoria();

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6 sm:py-10">
        <div className="mb-5">
          <BackButton fallbackHref="/" label="Volver" />
        </div>

        <div className="space-y-2">
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            CATEGORÍAS
          </span>
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1226] sm:text-3xl">
            ¿Qué plan se te antoja hoy?
          </h1>
          <p className="text-sm text-[#475569]">
            Elige un tipo de lugar y Jaku te muestra los más cercanos a tu presupuesto.
          </p>
        </div>

        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CATEGORIAS_LOCAL.map((cat) => {
            const total = conteos[cat] ?? 0;
            const slug = obtenerSlugCategoria(cat);
            const pinSrc = `/img/pines/pin_${slug}.svg`;
            const hayLugares = total > 0;

            const contenidoCard = (
              <div
                className={`group flex items-center gap-4 rounded-2xl border bg-white p-4 transition sm:p-5 ${
                  hayLugares
                    ? 'border-slate-200 hover:-translate-y-0.5 hover:border-[#FF5A0F] hover:shadow-[0_0_0_3px_rgba(255,90,15,0.12),0_10px_24px_-12px_rgba(255,90,15,0.35)]'
                    : 'cursor-default border-slate-100 bg-white/80 opacity-55'
                }`}
              >
                <div className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-[#E6F1FF] p-2">
                  <Image
                    src={pinSrc}
                    alt={`Pin de categoría ${cat}`}
                    width={32}
                    height={41}
                    unoptimized
                    className={`h-10 w-auto object-contain drop-shadow-xs transition-transform ${
                      hayLugares ? 'group-hover:scale-105' : 'grayscale-[25%]'
                    }`}
                  />
                </div>

                <div className="min-w-0 flex-1">
                  <h2 className="truncate font-display text-base font-bold text-[#0B1226]">
                    {cat}
                  </h2>
                  <p
                    className={`mt-0.5 text-xs tabular-nums ${
                      hayLugares
                        ? 'font-semibold text-[#1E56F0]'
                        : 'font-medium text-slate-400'
                    }`}
                  >
                    {hayLugares
                      ? `${total} ${total === 1 ? 'lugar' : 'lugares'}`
                      : 'Próximamente'}
                  </p>
                </div>
              </div>
            );

            if (hayLugares) {
              return (
                <Link
                  key={cat}
                  href={`/explorar?categoria=${encodeURIComponent(cat)}`}
                  className="block rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56F0]"
                >
                  {contenidoCard}
                </Link>
              );
            }

            return <div key={cat}>{contenidoCard}</div>;
          })}
        </div>
      </main>

      <PiePagina />
    </div>
  );
}
