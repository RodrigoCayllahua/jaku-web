import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaReelLocal } from '@/modulos/negocios/esquemas';
import {
  crearReelLocal,
  listarReelsLocal,
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  const reels = await listarReelsLocal(auth.contexto.localId, false);
  return respuestaExitoApi({ reels }, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi('SIN_PERMISO', 'Sin permisos para reels u ofertas.', 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaReelLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos del reel u oferta.',
      400
    );
  }

  try {
    const reel = await crearReelLocal(auth.contexto, validacion.data);
    return respuestaExitoApi({ ok: true, reel }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_CREAR_REEL',
      error instanceof Error ? error.message : 'No se pudo publicar el reel.',
      400
    );
  }
}
