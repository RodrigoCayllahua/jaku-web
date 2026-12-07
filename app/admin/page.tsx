import { Suspense } from 'react';
import { tieneSupabasePublico } from '@/compartido/supabase/config';
import {
  listarLocalesAdmin,
  verificarAdminAutenticado,
} from '@/modulos/admin/servicio';
import { PanelAdminView } from '@/modulos/admin/componentes/PanelAdminView';
import { PuertaAdminIframe } from '@/modulos/admin/componentes/PuertaAdminIframe';

export const dynamic = 'force-dynamic';

export default async function PaginaAdmin() {
  const auth = await verificarAdminAutenticado();
  if (!auth.ok) {
    return <PuertaAdminIframe />;
  }

  const locales = await listarLocalesAdmin();

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-[#475569]">
          Cargando panel de administración...
        </div>
      }
    >
      <PanelAdminView
        perfilAdmin={auth.perfil}
        localesIniciales={locales}
        modoDemo={!tieneSupabasePublico()}
      />
    </Suspense>
  );
}
