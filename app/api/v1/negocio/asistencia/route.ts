import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaAsistenciaTrabajador } from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import {
  listarAsistenciaLocal,
  registrarAsistenciaTrabajador,
} from '@/modulos/negocios/servicioOperativo';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  const asistencia = await listarAsistenciaLocal(auth.contexto.localId);
  return respuestaExitoApi({ asistencia }, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para registrar horarios del equipo.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaAsistenciaTrabajador.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de asistencia inválidos.',
      400
    );
  }

  try {
    const asistencia = await registrarAsistenciaTrabajador(
      auth.contexto,
      validacion.data
    );
    return respuestaExitoApi({ ok: true, asistencia }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ASISTENCIA',
      error instanceof Error
        ? error.message
        : 'No se pudo registrar el horario.',
      400
    );
  }
}
