import { revalidatePath } from 'next/cache';
import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { obtenerLocalAdminPorId } from '@/modulos/admin/servicio';
import {
  esquemaActualizarMesaLocal,
  esquemaCrearMesaLocal,
} from '@/modulos/negocios/esquemas';
import {
  puedeGestionarCatalogo,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';
import {
  actualizarMesaOModoLocal,
  crearMesaLocal,
  eliminarMesaLocal,
  obtenerOperativoLocal,
} from '@/modulos/negocios/servicioOperativo';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  const local = await obtenerLocalAdminPorId(auth.contexto.localId);
  const operativo = await obtenerOperativoLocal(
    auth.contexto.localId,
    local?.categoria
  );
  return respuestaExitoApi(operativo, 200);
}

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi('SIN_PERMISO', 'Sin permisos para crear mesas.', 403);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaCrearMesaLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de mesa inválidos.',
      400
    );
  }

  try {
    const mesa = await crearMesaLocal(auth.contexto, validacion.data);
    const operativo = await obtenerOperativoLocal(auth.contexto.localId);
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, mesa, ...operativo }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_MESA',
      error instanceof Error ? error.message : 'No se pudo crear la mesa.',
      400
    );
  }
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarMesaLocal.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos inválidos.',
      400
    );
  }

  try {
    const operativo = await actualizarMesaOModoLocal(
      auth.contexto,
      validacion.data
    );
    revalidatePath('/local/[slug]', 'page');
    return respuestaExitoApi({ ok: true, ...operativo }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_MESA',
      error instanceof Error ? error.message : 'No se pudo actualizar.',
      400
    );
  }
}

export async function DELETE(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi('SIN_PERMISO', 'Sin permisos para eliminar mesas.', 403);
  }

  const mesaId = request.nextUrl.searchParams.get('id');
  if (!mesaId) {
    return respuestaErrorApi('ID_REQUERIDO', 'Falta el ID de la mesa.', 400);
  }

  const mesas = await eliminarMesaLocal(auth.contexto, mesaId);
  revalidatePath('/local/[slug]', 'page');
  return respuestaExitoApi({ ok: true, mesas }, 200);
}
