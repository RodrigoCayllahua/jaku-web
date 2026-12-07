import { Suspense } from 'react';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { PanelMiNegocioView } from '@/modulos/negocios/componentes/PanelMiNegocioView';

export const dynamic = 'force-dynamic';

export default function PaginaMiNegocio() {
  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />
      <Suspense fallback={<div className="flex-1 bg-[#F8FAFC]" />}>
        <PanelMiNegocioView />
      </Suspense>
      <PiePagina />
    </div>
  );
}
