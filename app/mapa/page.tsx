import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { buscarLocalesCatalogo } from '@/modulos/catalogo/servicio';
import { VistaMapaView } from '@/modulos/mapa/componentes/VistaMapaView';

export const dynamic = 'force-dynamic';

export default async function PaginaMapaGlobal() {
  const datos = await buscarLocalesCatalogo({
    orden: 'recientes',
    pagina: 1,
    limite: 100,
  });

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="flex-1">
        <VistaMapaView localesIniciales={datos.locales} />
      </main>
      <PiePagina />
    </div>
  );
}
