import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaActualizarReservaLocal } from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import {
  actualizarEstadoReservaLocal,
  listarReservasLocal,
} from '@/modulos/negocios/servicioOperativo';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  const reservas = await listarReservasLocal(auth.contexto.localId);
  return respuestaExitoApi({ reservas }, 200);
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para gestionar reservas.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarReservaLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de reserva inválidos.',
      400
    );
  }

  try {
    const resultado = await actualizarEstadoReservaLocal(
      auth.contexto,
      validacion.data
    );
    const reservas = await listarReservasLocal(auth.contexto.localId);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...resultado, reservas }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_RESERVA',
      error instanceof Error
        ? error.message
        : 'No se pudo actualizar la reserva.',
      400
    );
  }
}
