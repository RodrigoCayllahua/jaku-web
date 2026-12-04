import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { obtenerLocalAdminPorId } from '@/modulos/admin/servicio';
import { esquemaActualizarNegocioPropio } from '@/modulos/negocios/esquemas';
import {
  actualizarDatosNegocioPropio,
  listarAuditoriaLocal,
  listarProductosLocal,
  listarReelsLocal,
  listarTrabajadoresLocal,
  puedeEditarNegocio,
  puedeGestionarTrabajadores,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  const { contexto } = auth;
  const [local, productos, reels, trabajadores, auditoria] = await Promise.all([
    obtenerLocalAdminPorId(contexto.localId),
    listarProductosLocal(contexto.localId, false),
    listarReelsLocal(contexto.localId, false),
    puedeGestionarTrabajadores(contexto.rolNegocio)
      ? listarTrabajadoresLocal(contexto.localId)
      : Promise.resolve([]),
    listarAuditoriaLocal(contexto.localId),
  ]);

  if (!local) {
    return respuestaErrorApi(
      'NEGOCIO_NO_ENCONTRADO',
      'No encontramos el establecimiento vinculado a tu cuenta.',
      404
    );
  }

  return respuestaExitoApi(
    {
      perfil: contexto.perfil,
      rolNegocio: contexto.rolNegocio,
      local,
      productos,
      reels,
      trabajadores,
      auditoria,
    },
    200
  );
}

export async function PATCH(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  if (!puedeEditarNegocio(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'Solo el propietario o gerente del negocio puede editar la información general.',
      403
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarNegocioPropio.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos inválidos.',
      400
    );
  }

  try {
    const local = await actualizarDatosNegocioPropio(
      auth.contexto,
      validacion.data
    );
    return respuestaExitoApi({ ok: true, local }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZACION',
      error instanceof Error ? error.message : 'No se pudo actualizar el negocio.',
      400
    );
  }
}
