import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { FormularioRegistroNegocio } from '@/modulos/negocios/componentes/FormularioRegistroNegocio';

export const dynamic = 'force-dynamic';

export default function PaginaRegistrarNegocio() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <main className="mx-auto w-full flex-1 px-4 py-10 sm:px-6">
        <FormularioRegistroNegocio />
      </main>
      <PiePagina />
    </div>
  );
}
