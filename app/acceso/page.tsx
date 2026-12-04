import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { PortalAccesoView } from '@/modulos/cuentas/componentes/PortalAccesoView';

export const dynamic = 'force-dynamic';

export default async function PaginaAcceso({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const params = await searchParams;
  const modoRaw = typeof params.modo === 'string' ? params.modo : '';

  const modoInicial =
    modoRaw === 'registro'
      ? 'registro'
      : modoRaw === 'recuperar'
        ? 'recuperar'
        : modoRaw === 'negocio'
          ? 'negocio'
          : 'login';

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="flex flex-1 items-center">
        <PortalAccesoView modoInicial={modoInicial} />
      </main>
      <PiePagina />
    </div>
  );
}
