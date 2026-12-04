import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaActualizarPerfilUsuario } from '@/modulos/cuentas/esquemas';
import {
  actualizarPerfilBasicoUsuario,
  obtenerSesionUsuarioActual,
  obtenerUsuarioAuthDesdeRequest,
} from '@/modulos/cuentas/servicio';

export async function GET() {
  const sesion = await obtenerSesionUsuarioActual();
  if (!sesion) {
    return respuestaExitoApi(
      {
        autenticado: false,
        perfil: null,
        favoritosIds: [],
      },
      200
    );
  }

  return respuestaExitoApi(
    {
      autenticado: true,
      perfil: sesion.perfil,
      favoritosIds: sesion.favoritosIds,
    },
    200
  );
}

export async function PATCH(request: NextRequest) {
  const { user } = await obtenerUsuarioAuthDesdeRequest();
  if (!user) {
    return respuestaErrorApi(
      'NO_AUTENTICADO',
      'Inicia sesión para editar tu perfil.',
      401
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarPerfilUsuario.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de perfil inválidos.',
      400
    );
  }

  const perfil = await actualizarPerfilBasicoUsuario(user, validacion.data);
  return respuestaExitoApi({ ok: true, perfil }, 200);
}
