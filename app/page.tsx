import { LIMITE_PAGINA_CATALOGO } from '@/compartido/constantes/huamanga';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import {
  buscarLocalesCatalogo,
  contarLocalesPorCategoria,
} from '@/modulos/catalogo/servicio';
import { ExperienciaPrincipal } from '@/modulos/catalogo/componentes/ExperienciaPrincipal';

export const revalidate = 60;

export default async function PaginaInicio() {
  const [datosIniciales, conteosPorCategoria] = await Promise.all([
    buscarLocalesCatalogo({
      orden: 'recientes',
      pagina: 1,
      limite: LIMITE_PAGINA_CATALOGO,
    }),
    contarLocalesPorCategoria(),
  ]);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="flex-1">
        <ExperienciaPrincipal
          localesIniciales={datosIniciales.locales}
          hayMasInicial={datosIniciales.hayMas}
          conteosPorCategoria={conteosPorCategoria}
        />
      </main>
      <PiePagina />
    </div>
  );
}
