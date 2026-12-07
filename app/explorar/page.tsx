import { LIMITE_PAGINA_CATALOGO } from '@/compartido/constantes/huamanga';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { buscarLocalesCatalogo } from '@/modulos/catalogo/servicio';
import { VistaExplorar } from '@/modulos/catalogo/componentes/VistaExplorar';

export const revalidate = 60;

export default async function PaginaExplorar({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;

  const qParam =
    typeof params.q === 'string' && params.q.trim() !== ''
      ? params.q.trim()
      : undefined;

  const rangoParam =
    typeof params.rango === 'string' ? Number(params.rango) : undefined;
  const rangoValido =
    rangoParam === 1 || rangoParam === 2 || rangoParam === 3
      ? rangoParam
      : undefined;

  const precioMaxParam =
    typeof params.precio_max === 'string'
      ? Number(params.precio_max)
      : undefined;
  const precioMaxValido =
    precioMaxParam && Number.isFinite(precioMaxParam) && precioMaxParam > 0
      ? precioMaxParam
      : undefined;

  const categoriaParam =
    typeof params.categoria === 'string' && params.categoria.trim() !== ''
      ? params.categoria.trim()
      : undefined;

  const datosIniciales = await buscarLocalesCatalogo({
    q: qParam,
    rango: rangoValido,
    precioMax: precioMaxValido,
    categoria: categoriaParam,
    orden: 'recientes',
    pagina: 1,
    limite: LIMITE_PAGINA_CATALOGO,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-8 sm:px-6">
        <div>
          <BackButton
            fallbackHref={categoriaParam ? '/categorias' : '/'}
            label={categoriaParam ? 'Volver a categorías' : 'Volver'}
          />
        </div>
        <div className="space-y-1">
          <h1 className="font-display text-2xl font-extrabold tracking-tight text-[#0B1226] sm:text-3xl">
            Explorar lugares en Huamanga
          </h1>
          <p className="text-sm text-[#475569]">
            Filtra por texto, presupuesto por persona, categoría o cercanía en
            tiempo real.
          </p>
        </div>

        <VistaExplorar
          localesIniciales={datosIniciales.locales}
          hayMasInicial={datosIniciales.hayMas}
          busquedaInicial={qParam ?? ''}
          rangoInicial={rangoValido}
          precioMaxInicial={precioMaxValido ? String(precioMaxValido) : ''}
          categoriaInicial={categoriaParam ?? ''}
        />
      </main>

      <PiePagina />
    </div>
  );
}
