import type { NextRequest } from 'next/server';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { tieneSupabaseAdmin } from '@/compartido/supabase/config';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaToggleFavorito } from '@/modulos/cuentas/esquemas';
import {
  alternarFavoritoUsuario,
  listarLocalesFavoritosUsuario,
  obtenerUsuarioAuthDesdeRequest,
} from '@/modulos/cuentas/servicio';

export async function GET() {
  const { user } = await obtenerUsuarioAuthDesdeRequest();
  if (!user) {
    return respuestaErrorApi(
      'NO_AUTENTICADO',
      'Inicia sesión para ver tus lugares favoritos.',
      401
    );
  }

  const locales = await listarLocalesFavoritosUsuario(user.id);
  return respuestaExitoApi(
    {
      locales,
      favoritosIds: locales.map((l) => l.id),
    },
    200
  );
}

export async function POST(request: NextRequest) {
  const { user } = await obtenerUsuarioAuthDesdeRequest();
  if (!user) {
    return respuestaErrorApi(
      'NO_AUTENTICADO',
      'Regístrate gratis para guardar tus lugares favoritos.',
      401
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaToggleFavorito.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Local inválido.',
      400
    );
  }

  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    const { data: local } = await admin
      .from('local')
      .select('id, estado')
      .eq('id', validacion.data.localId)
      .maybeSingle();

    if (!local || local.estado !== 'verificado') {
      return respuestaErrorApi(
        'LOCAL_NO_DISPONIBLE',
        'El local seleccionado no está disponible.',
        404
      );
    }
  }

  const resultado = await alternarFavoritoUsuario(
    user.id,
    validacion.data.localId
  );
  return respuestaExitoApi({ ok: true, ...resultado }, 200);
}
