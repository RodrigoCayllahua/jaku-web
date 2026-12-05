import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaActualizarReelLocal } from '@/modulos/negocios/esquemas';
import {
  actualizarReelLocal,
  eliminarReelLocal,
  puedeGestionarCatalogo,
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
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Sin permisos para editar reels u ofertas.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarReelLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos del reel inválidos.',
      400
    );
  }

  const { id } = await context.params;
  try {
    const reel = await actualizarReelLocal(auth.contexto, id, validacion.data);
    if (!reel) {
      return respuestaErrorApi(
        'REEL_NO_ENCONTRADO',
        'Reel u oferta no encontrada.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, reel }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZAR_REEL',
      error instanceof Error ? error.message : 'No se pudo actualizar el reel.',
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
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Sin permisos para eliminar reels u ofertas.',
      403
    );
  }

  const { id } = await context.params;
  try {
    const eliminado = await eliminarReelLocal(auth.contexto, id);
    if (!eliminado) {
      return respuestaErrorApi(
        'REEL_NO_ENCONTRADO',
        'Reel u oferta no encontrada.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, eliminado: true }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ELIMINAR_REEL',
      error instanceof Error ? error.message : 'No se pudo eliminar el reel.',
      400
    );
  }
}
