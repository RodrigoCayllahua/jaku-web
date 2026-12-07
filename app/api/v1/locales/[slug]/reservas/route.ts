import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  esquemaCancelarReservaPublica,
  esquemaCrearReservaPublica,
} from '@/modulos/negocios/esquemas';
import {
  cancelarReservaPublicaLocal,
  crearReservaPublicaLocal,
} from '@/modulos/negocios/servicioOperativo';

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

  const validacion = esquemaCrearReservaPublica.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos de tu reserva.',
      400
    );
  }

  try {
    const resultado = await crearReservaPublicaLocal(localId, validacion.data);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...resultado }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_RESERVA',
      error instanceof Error ? error.message : 'No se pudo registrar la reserva.',
      400
    );
  }
}

export async function PATCH(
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

  const validacion = esquemaCancelarReservaPublica.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos inválidos para cancelar.',
      400
    );
  }

  try {
    const resultado = await cancelarReservaPublicaLocal(localId, validacion.data);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...resultado }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_CANCELAR_RESERVA',
      error instanceof Error
        ? error.message
        : 'No se pudo cancelar la reserva.',
      400
    );
  }
}
