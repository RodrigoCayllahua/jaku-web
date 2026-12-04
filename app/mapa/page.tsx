import { LIMITE_PAGINA_CATALOGO } from '@/compartido/constantes/huamanga';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { buscarLocalesCatalogo } from '@/modulos/catalogo/servicio';
import { ExperienciaPrincipal } from '@/modulos/catalogo/componentes/ExperienciaPrincipal';

export const dynamic = 'force-dynamic';

export default async function PaginaMapaGlobal() {
  const datos = await buscarLocalesCatalogo({
    orden: 'recientes',
    pagina: 1,
    limite: LIMITE_PAGINA_CATALOGO,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="flex-1">
        <ExperienciaPrincipal
          localesIniciales={datos.locales}
          hayMasInicial={datos.hayMas}
          conteosPorCategoria={{}}
          modoMapaInicial={true}
        />
      </main>
      <PiePagina />
    </div>
  );
}
