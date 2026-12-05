import { cookies, headers } from 'next/headers';
import { COOKIE_DEMO_ADMIN, tieneSupabasePublico } from '@/compartido/supabase/config';
import { crearClienteSupabaseServidor } from '@/compartido/supabase/server';
import type { PerfilAdmin } from '@/compartido/tipos';
import { obtenerSedePorId } from '@/modulos/admin/cuentasServicio';
import { listarLocalesAdmin, type LocalAdminConMetricas } from '@/modulos/admin/servicio';
import { resolverPerfilUsuario } from '@/modulos/cuentas/servicio';

export interface SedeInfo {
  id: string;
  nombre: string;
  ciudad: string;
  zona: string;
  estado: 'activa' | 'suspendida';
  creado: string;
}

export async function verificarAdminSedeAutenticado(): Promise<
  | { ok: true; perfil: PerfilAdmin; sede: SedeInfo }
  | { ok: false; status: 401 | 403; codigo: string; mensaje: string }
> {
  const headerStore = await headers();
  const authHeader = headerStore.get('authorization') ?? '';
  const bearerTokenFromHeader = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  const cookieStore = await cookies();
  const bearerToken =
    bearerTokenFromHeader || cookieStore.get('jaku_token')?.value || null;

  if (!tieneSupabasePublico()) {
    if (
      cookieStore.get(COOKIE_DEMO_ADMIN)?.value === '1' ||
      bearerToken === 'demo-admin-token' ||
      bearerToken === 'jaku-admin-sede-token'
    ) {
      const sedeDefault = await obtenerSedePorId('sede-huamanga-01');
      return {
        ok: true,
        perfil: {
          id: 'demo-admin-sede',
          nombre: 'Administrador de Sede Huamanga Centro',
          rol: 'admin_sede',
        },
        sede: sedeDefault,
      };
    }

    return {
      ok: false,
      status: 401,
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Debes iniciar sesión como administrador de sede.',
    };
  }

  const tieneCookieSupabase = cookieStore
    .getAll()
    .some((c) => c.name.startsWith('sb-'));

  if (!bearerToken && !tieneCookieSupabase) {
    return {
      ok: false,
      status: 401,
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Debes iniciar sesión como administrador de sede.',
    };
  }

  const supabase = await crearClienteSupabaseServidor();
  const {
    data: { user },
    error: authError,
  } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();

  if (authError || !user) {
    return {
      ok: false,
      status: 401,
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Debes iniciar sesión.',
    };
  }

  const perfil = await resolverPerfilUsuario(user);
  if (perfil.estado === 'suspendido') {
    return {
      ok: false,
      status: 403,
      codigo: 'CUENTA_SUSPENDIDA',
      mensaje: 'Tu cuenta administrativa se encuentra suspendida.',
    };
  }

  if (
    perfil.rol !== 'admin_sede' &&
    perfil.rol !== 'superadmin' &&
    perfil.rol !== 'admin'
  ) {
    return {
      ok: false,
      status: 403,
      codigo: 'NO_AUTORIZADO',
      mensaje: 'Tu cuenta no tiene permisos de administrador de sede.',
    };
  }

  const sede = await obtenerSedePorId(perfil.sede_id);

  return {
    ok: true,
    perfil: {
      id: perfil.id,
      nombre: perfil.nombre,
      rol: perfil.rol,
    },
    sede,
  };
}

export async function obtenerDatosSede(sedeId?: string | null): Promise<{
  sede: SedeInfo;
  locales: LocalAdminConMetricas[];
  estadisticas: {
    totalLocales: number;
    verificados: number;
    borradores: number;
    visitasTotales: number;
  };
}> {
  const [sede, locales] = await Promise.all([
    obtenerSedePorId(sedeId),
    listarLocalesAdmin(),
  ]);
  const verificados = locales.filter((l) => l.estado === 'verificado').length;
  const borradores = locales.filter((l) => l.estado === 'borrador').length;
  const visitasTotales = locales.reduce((acc, l) => acc + l.metricas.vistas, 0);

  return {
    sede,
    locales,
    estadisticas: {
      totalLocales: locales.length,
      verificados,
      borradores,
      visitasTotales,
    },
  };
}
