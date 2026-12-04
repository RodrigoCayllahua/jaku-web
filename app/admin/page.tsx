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
    <PanelAdminView
      perfilAdmin={auth.perfil}
      localesIniciales={locales}
      modoDemo={!tieneSupabasePublico()}
    />
  );
}
