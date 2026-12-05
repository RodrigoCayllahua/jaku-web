import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  obtenerLocalAdminPorId,
  verificarAdminAutenticado,
} from '@/modulos/admin/servicio';
import { esquemaAsignarAccesoNegocioAdmin } from '@/modulos/negocios/esquemas';
import { asignarPropietarioNegocio } from '@/modulos/negocios/servicio';

export async function POST(request: NextRequest) {
  const auth = await verificarAdminAutenticado({ permitirAdminSede: true });
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaAsignarAccesoNegocioAdmin.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos inválidos.',
      400
    );
  }

  const local = await obtenerLocalAdminPorId(validacion.data.local_id);
  if (!local) {
    return respuestaErrorApi(
      'LOCAL_NO_ENCONTRADO',
      'El establecimiento seleccionado no existe.',
      404
    );
  }

  try {
    const propietario = await asignarPropietarioNegocio({
      localId: local.id,
      nombre: validacion.data.nombre,
      email: validacion.data.email,
      password: validacion.data.password,
      actorNombre: auth.perfil.nombre,
    });

    return respuestaExitoApi({ ok: true, propietario }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ASIGNAR_ACCESO',
      error instanceof Error
        ? error.message
        : 'No se pudo asignar las credenciales independientes.',
      400
    );
  }
}
