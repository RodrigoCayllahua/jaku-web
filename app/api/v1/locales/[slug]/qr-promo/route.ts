import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaGenerarQrPromoPublico } from '@/modulos/negocios/esquemas';
import { generarQrPromoPublico } from '@/modulos/negocios/servicioOperativo';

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

  const validacion = esquemaGenerarQrPromoPublico.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa tus datos.',
      400
    );
  }

  try {
    const qr = await generarQrPromoPublico(localId, validacion.data);
    return respuestaExitoApi({ ok: true, qr }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_GENERAR_QR',
      error instanceof Error ? error.message : 'No se pudo generar el QR de promoción.',
      400
    );
  }
}
