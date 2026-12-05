import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaActualizarTrabajadorLocal } from '@/modulos/negocios/esquemas';
import {
  actualizarTrabajadorLocal,
  eliminarTrabajadorLocal,
  puedeGestionarTrabajadores,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarTrabajadores(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Solo el propietario o gerente puede editar trabajadores.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarTrabajadorLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de trabajador inválidos.',
      400
    );
  }

  const { id } = await context.params;
  try {
    const trabajador = await actualizarTrabajadorLocal(
      auth.contexto,
      id,
      validacion.data
    );
    if (!trabajador) {
      return respuestaErrorApi(
        'TRABAJADOR_NO_ENCONTRADO',
        'Trabajador no encontrado en este negocio.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, trabajador }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZAR_TRABAJADOR',
      error instanceof Error
        ? error.message
        : 'No se pudo actualizar el trabajador.',
      400
    );
  }
}

export async function DELETE(
  _request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarTrabajadores(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Solo el propietario o gerente puede retirar trabajadores.',
      403
    );
  }

  const { id } = await context.params;
  try {
    const eliminado = await eliminarTrabajadorLocal(auth.contexto, id);
    if (!eliminado) {
      return respuestaErrorApi(
        'TRABAJADOR_NO_ENCONTRADO',
        'Trabajador no encontrado en este negocio.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, eliminado: true }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ELIMINAR_TRABAJADOR',
      error instanceof Error
        ? error.message
        : 'No se pudo retirar al trabajador.',
      400
    );
  }
}
