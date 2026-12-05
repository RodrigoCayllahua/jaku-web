import { cookies, headers } from 'next/headers';
import { COOKIE_DEMO_ADMIN, tieneSupabasePublico } from '@/compartido/supabase/config';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { crearClienteSupabaseServidor } from '@/compartido/supabase/server';
import type { PerfilAdmin } from '@/compartido/tipos';
import { listarLocalesAdmin, type LocalAdminConMetricas } from '@/modulos/admin/servicio';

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
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  const cookieStore = await cookies();
  if (
    cookieStore.get(COOKIE_DEMO_ADMIN)?.value === '1' ||
    bearerToken === 'demo-admin-token' ||
    bearerToken === 'jaku-admin-sede-token' ||
    cookieStore.get('jaku_token')?.value === 'jaku-admin-sede-token'
  ) {
    return {
      ok: true,
      perfil: {
        id: 'demo-admin-sede',
        nombre: 'Administrador de Sede Huamanga Centro',
        rol: 'admin_sede',
      },
      sede: {
        id: 'sede-huamanga-01',
        nombre: 'Huamanga Centro y Alrededores',
        ciudad: 'Ayacucho',
        zona: 'Centro Histórico y Expansión',
        estado: 'activa',
        creado: new Date().toISOString(),
      },
    };
  }

  if (!tieneSupabasePublico()) {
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

  const admin = crearClienteSupabaseAdmin();
  const { data: perfilData } = await admin
    .from('perfil_usuario')
    .select('id, nombre, rol')
    .eq('id', user.id)
    .maybeSingle();

  if (!perfilData || (perfilData.rol !== 'admin_sede' && perfilData.rol !== 'superadmin' && perfilData.rol !== 'admin')) {
    return {
      ok: false,
      status: 403,
      codigo: 'NO_AUTORIZADO',
      mensaje: 'Tu cuenta no tiene permisos de administrador de sede.',
    };
  }

  return {
    ok: true,
    perfil: {
      id: perfilData.id as string,
      nombre: perfilData.nombre as string,
      rol: perfilData.rol as string,
    },
    sede: {
      id: 'sede-huamanga-01',
      nombre: 'Huamanga Centro y Alrededores',
      ciudad: 'Ayacucho',
      zona: 'Centro Histórico',
      estado: 'activa',
      creado: new Date().toISOString(),
    },
  };
}

export async function obtenerDatosSede(): Promise<{
  sede: SedeInfo;
  locales: LocalAdminConMetricas[];
  estadisticas: {
    totalLocales: number;
    verificados: number;
    borradores: number;
    visitasTotales: number;
  };
}> {
  const locales = await listarLocalesAdmin();
  const verificados = locales.filter((l) => l.estado === 'verificado').length;
  const borradores = locales.filter((l) => l.estado === 'borrador').length;
  const visitasTotales = locales.reduce((acc, l) => acc + l.metricas.vistas, 0);

  return {
    sede: {
      id: 'sede-huamanga-01',
      nombre: 'Huamanga Centro y Alrededores',
      ciudad: 'Ayacucho',
      zona: 'Centro Histórico',
      estado: 'activa',
      creado: new Date().toISOString(),
    },
    locales,
    estadisticas: {
      totalLocales: locales.length,
      verificados,
      borradores,
      visitasTotales,
    },
  };
}
