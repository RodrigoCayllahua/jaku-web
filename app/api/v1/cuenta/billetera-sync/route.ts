import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { sincronizarBilleteraCliente } from '@/modulos/negocios/servicioOperativo';

const esquemaSyncBilletera = z.object({
  reservas: z
    .array(
      z.object({
        localId: z.string().min(1),
        codigoQr: z.string().min(4),
      })
    )
    .max(40)
    .default([]),
  qrsPromo: z
    .array(
      z.object({
        localId: z.string().min(1),
        codigoQr: z.string().min(4),
      })
    )
    .max(40)
    .default([]),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaSyncBilletera.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi('DATOS_INVALIDOS', 'Parámetros inválidos.', 400);
  }

  try {
    const estado = await sincronizarBilleteraCliente(validacion.data);
    return respuestaExitoApi(estado, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_SYNC',
      error instanceof Error ? error.message : 'Error al sincronizar estados.',
      500
    );
  }
}
