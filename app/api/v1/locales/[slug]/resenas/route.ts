import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaCrearResenaPublica } from '@/modulos/negocios/esquemas';
import {
  crearResenaPublicaLocal,
  listarResenasLocal,
} from '@/modulos/negocios/servicioOperativo';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: localId } = await context.params;
  const resenas = await listarResenasLocal(localId);
  return respuestaExitoApi({ resenas }, 200);
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ slug: string }> }
) {
  const { slug: localId } = await context.params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaCrearResenaPublica.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos de tu reseña.',
      400
    );
  }

  try {
    const resena = await crearResenaPublicaLocal(localId, validacion.data);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, resena }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_RESENA',
      error instanceof Error ? error.message : 'No se pudo publicar tu reseña.',
      400
    );
  }
}
