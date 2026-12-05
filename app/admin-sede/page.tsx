import {
  verificarAdminSedeAutenticado,
  obtenerDatosSede,
} from '@/modulos/adminSede/servicio';
import { PanelAdminSedeView } from '@/modulos/adminSede/componentes/PanelAdminSedeView';
import { FormularioLoginAdmin } from '@/modulos/admin/componentes/FormularioLoginAdmin';

export const dynamic = 'force-dynamic';

export default async function PaginaAdminSede() {
  const auth = await verificarAdminSedeAutenticado();
  if (!auth.ok) {
    return (
      <main className="flex min-h-screen flex-col items-center justify-center bg-slate-50 px-4 py-12">
        <FormularioLoginAdmin
          rutaSiguiente="/admin-sede"
          errorInicial="sin_permiso"
        />
      </main>
    );
  }

  const datos = await obtenerDatosSede(auth.sede.id);

  return (
    <PanelAdminSedeView
      perfil={auth.perfil}
      sede={datos.sede}
      locales={datos.locales}
      estadisticas={datos.estadisticas}
    />
  );
}
