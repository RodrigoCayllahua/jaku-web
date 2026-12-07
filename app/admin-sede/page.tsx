import { Suspense } from 'react';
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
      <main className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 py-12">
        <FormularioLoginAdmin
          rutaSiguiente="/admin-sede"
          errorInicial="sin_permiso"
        />
      </main>
    );
  }

  const datos = await obtenerDatosSede(auth.sede.id);

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#F8FAFC] text-sm font-medium text-[#475569]">
          Cargando panel de sede...
        </div>
      }
    >
      <PanelAdminSedeView
        perfil={auth.perfil}
        sede={datos.sede}
        locales={datos.locales}
        estadisticas={datos.estadisticas}
      />
    </Suspense>
  );
}
