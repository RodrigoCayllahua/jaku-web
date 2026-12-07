import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { obtenerLocalAdminPorId } from '@/modulos/admin/servicio';
import { esquemaActualizarFotosNegocio } from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import { actualizarFotosNegocioPropio } from '@/modulos/negocios/servicioOperativo';

export async function PATCH(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para actualizar las fotos de este negocio.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarFotosNegocio.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Fotos inválidas.',
      400
    );
  }

  try {
    const fotos = await actualizarFotosNegocioPropio(
      auth.contexto,
      validacion.data
    );
    const local = await obtenerLocalAdminPorId(auth.contexto.localId);
    revalidatePath('/explorar');
    if (local?.slug) {
      revalidatePath(`/local/${local.slug}`);
    }
    return respuestaExitoApi({ ok: true, fotos }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_FOTOS',
      error instanceof Error ? error.message : 'No se pudieron guardar las fotos.',
      400
    );
  }
}
