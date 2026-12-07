import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaRegistrarVentaLocal } from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import {
  anularVentaLocal,
  obtenerVentasYCajaLocal,
  registrarVentaOCajaLocal,
} from '@/modulos/negocios/servicioOperativo';

const esquemaAnular = z.object({
  ventaId: z.string().min(1, 'ID de venta requerido.'),
});

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  const datos = await obtenerVentasYCajaLocal(auth.contexto.localId);
  return respuestaExitoApi(datos, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para registrar ventas o movimientos de caja.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaRegistrarVentaLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de venta inválidos.',
      400
    );
  }

  try {
    const resultado = await registrarVentaOCajaLocal(
      auth.contexto,
      validacion.data
    );
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...resultado }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_VENTA',
      error instanceof Error
        ? error.message
        : 'No se pudo registrar la operación.',
      400
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para anular ventas.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaAnular.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi('DATOS_INVALIDOS', 'ID de venta inválido.', 400);
  }

  try {
    const ventas = await anularVentaLocal(
      auth.contexto,
      validacion.data.ventaId
    );
    return respuestaExitoApi({ ok: true, ventas }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ANULAR_VENTA',
      error instanceof Error ? error.message : 'No se pudo anular la venta.',
      400
    );
  }
}
