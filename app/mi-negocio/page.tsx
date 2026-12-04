import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { PanelMiNegocioView } from '@/modulos/negocios/componentes/PanelMiNegocioView';

export const dynamic = 'force-dynamic';

export default function PaginaMiNegocio() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <PanelMiNegocioView />
      <PiePagina />
    </div>
  );
}
