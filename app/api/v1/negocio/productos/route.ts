import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaProductoLocal } from '@/modulos/negocios/esquemas';
import {
  crearProductoLocal,
  listarProductosLocal,
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  const productos = await listarProductosLocal(auth.contexto.localId, false);
  return respuestaExitoApi({ productos }, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para agregar elementos al catálogo.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaProductoLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos del producto.',
      400
    );
  }

  try {
    const producto = await crearProductoLocal(auth.contexto, validacion.data);
    return respuestaExitoApi({ ok: true, producto }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_CREAR_PRODUCTO',
      error instanceof Error ? error.message : 'No se pudo agregar al catálogo.',
      400
    );
  }
}
