import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaActualizarProductoLocal } from '@/modulos/negocios/esquemas';
import {
  actualizarProductoLocal,
  eliminarProductoLocal,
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
      'No tienes permiso para editar productos del catálogo.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarProductoLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de actualización inválidos.',
      400
    );
  }

  const { id } = await context.params;
  try {
    const producto = await actualizarProductoLocal(
      auth.contexto,
      id,
      validacion.data
    );
    if (!producto) {
      return respuestaErrorApi(
        'PRODUCTO_NO_ENCONTRADO',
        'Elemento del catálogo no encontrado.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, producto }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZAR_PRODUCTO',
      error instanceof Error ? error.message : 'No se pudo actualizar el producto.',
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
      'No tienes permiso para eliminar productos del catálogo.',
      403
    );
  }

  const { id } = await context.params;
  try {
    const eliminado = await eliminarProductoLocal(auth.contexto, id);
    if (!eliminado) {
      return respuestaErrorApi(
        'PRODUCTO_NO_ENCONTRADO',
        'Elemento del catálogo no encontrado.',
        404
      );
    }
    return respuestaExitoApi({ ok: true, eliminado: true }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ELIMINAR_PRODUCTO',
      error instanceof Error ? error.message : 'No se pudo eliminar el producto.',
      400
    );
  }
}
