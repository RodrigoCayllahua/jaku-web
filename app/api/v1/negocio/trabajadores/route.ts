import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaTrabajadorLocal } from '@/modulos/negocios/esquemas';
import {
  crearTrabajadorLocal,
  listarTrabajadoresLocal,
  puedeGestionarTrabajadores,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarTrabajadores(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Solo el propietario o gerente puede ver el equipo de trabajadores.',
      403
    );
  }

  const trabajadores = await listarTrabajadoresLocal(auth.contexto.localId);
  return respuestaExitoApi({ trabajadores }, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarTrabajadores(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Solo el propietario o gerente puede agregar trabajadores.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaTrabajadorLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de trabajador inválidos.',
      400
    );
  }

  if (!validacion.data.password) {
    return respuestaErrorApi(
      'PASSWORD_REQUERIDO',
      'Define una contraseña inicial de al menos 8 caracteres para el trabajador.',
      400
    );
  }

  try {
    const trabajador = await crearTrabajadorLocal(
      auth.contexto,
      validacion.data
    );
    return respuestaExitoApi({ ok: true, trabajador }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_TRABAJADOR',
      error instanceof Error ? error.message : 'No se pudo registrar al trabajador.',
      400
    );
  }
}
