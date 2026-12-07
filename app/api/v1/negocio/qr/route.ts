import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaValidarOCanjearQr } from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import {
  listarQrsLocal,
  verificarOCanjearQr,
} from '@/modulos/negocios/servicioOperativo';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  const qrs = await listarQrsLocal(auth.contexto.localId);
  return respuestaExitoApi({ qrs }, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para validar o canjear QRs.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaValidarOCanjearQr.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Código QR inválido.',
      400
    );
  }

  try {
    const resultado = await verificarOCanjearQr(
      auth.contexto,
      validacion.data.codigo,
      validacion.data.accion,
      null,
      {
        id: validacion.data.item_aplicado_id ?? null,
        nombre: validacion.data.item_aplicado_nombre ?? null,
      }
    );
    const qrs = await listarQrsLocal(auth.contexto.localId);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...resultado, qrs }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_QR',
      error instanceof Error ? error.message : 'No se pudo procesar el QR.',
      400
    );
  }
}
