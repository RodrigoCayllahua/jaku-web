import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { User } from '@supabase/supabase-js';
import {
  guardarJsonPrivado,
  leerJsonPrivado,
  tablaSistemaExiste,
} from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  tieneSupabaseAdmin,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import { obtenerLocalAdminPorIdMock } from '@/compartido/supabase/mockStore';
import { crearClienteSupabaseServidor } from '@/compartido/supabase/server';
import type {
  DiaSemana,
  EstadoCuenta,
  LocalBusqueda,
  PerfilUsuario,
  RangoPresupuesto,
  RolNegocio,
  RolUsuario,
} from '@/compartido/tipos';
import { parsearUbicacionPostGIS } from '@/modulos/locales/ubicacion';

interface FavoritoGuardadoFallback {
  local_id: string;
  creado: string;
}

const ROLES_VALIDOS = new Set<RolUsuario>([
  'usuario',
  'propietario',
  'trabajador',
  'admin',
  'superadmin',
  'admin_sede',
]);

const ROLES_NEGOCIO_VALIDOS = new Set<RolNegocio>([
  'propietario',
  'gerente',
  'editor_catalogo',
  'operador',
]);

export async function obtenerUsuarioAuthDesdeRequest(): Promise<{
  user: User | null;
  bearerToken: string | null;
}> {
  const headerStore = await headers();
  const authHeader = headerStore.get('authorization') ?? '';
  const bearerTokenFromHeader = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  const cookieStore = await cookies();
  const bearerToken = bearerTokenFromHeader || cookieStore.get('jaku_token')?.value || null;

  if (!tieneSupabasePublico()) {
    return { user: null, bearerToken };
  }

  const tieneCookieSupabase = cookieStore
    .getAll()
    .some((c) => c.name.startsWith('sb-'));

  if (!bearerToken && !tieneCookieSupabase) {
    return { user: null, bearerToken: null };
  }

  const supabase = await crearClienteSupabaseServidor();
  const {
    data: { user },
    error,
  } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();

  if (error || !user) {
    return { user: null, bearerToken: null };
  }

  return { user, bearerToken };
}

export async function resolverPerfilUsuario(
  user: User
): Promise<PerfilUsuario> {
  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;

  const rolAppMeta =
    typeof appMeta.rol === 'string' && ROLES_VALIDOS.has(appMeta.rol as RolUsuario)
      ? (appMeta.rol as RolUsuario)
      : 'usuario';
  const localIdAppMeta =
    typeof appMeta.local_id === 'string' ? appMeta.local_id : null;
  const negocioRolAppMeta =
    typeof appMeta.negocio_rol === 'string' &&
    ROLES_NEGOCIO_VALIDOS.has(appMeta.negocio_rol as RolNegocio)
      ? (appMeta.negocio_rol as RolNegocio)
      : null;
  const estadoAppMeta: EstadoCuenta =
    appMeta.estado === 'suspendido' ? 'suspendido' : 'activo';

  const nombreBase =
    typeof userMeta.nombre === 'string' && userMeta.nombre.trim() !== ''
      ? userMeta.nombre.trim()
      : (user.email?.split('@')[0] ?? 'Usuario JAKU');
  const telefonoBase =
    typeof userMeta.telefono === 'string' && userMeta.telefono.trim() !== ''
      ? userMeta.telefono.trim()
      : null;
  const aceptoTerminosBase =
    typeof userMeta.acepto_terminos_en === 'string'
      ? userMeta.acepto_terminos_en
      : null;

  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    const usaTablaPerfil = await tablaSistemaExiste('perfil_usuario');

    if (usaTablaPerfil) {
      const { data: filaPerfil } = await admin
        .from('perfil_usuario')
        .select(
          'id, nombre, email, telefono, rol, local_id, negocio_rol, estado, acepto_terminos_en, creado'
        )
        .eq('id', user.id)
        .maybeSingle();

      if (filaPerfil) {
        return {
          id: filaPerfil.id as string,
          nombre: filaPerfil.nombre as string,
          email: filaPerfil.email as string,
          telefono: (filaPerfil.telefono as string | null) ?? null,
          rol: filaPerfil.rol as RolUsuario,
          local_id: (filaPerfil.local_id as string | null) ?? localIdAppMeta,
          negocio_rol:
            (filaPerfil.negocio_rol as RolNegocio | null) ?? negocioRolAppMeta,
          estado: (filaPerfil.estado as EstadoCuenta) ?? 'activo',
          acepto_terminos_en:
            (filaPerfil.acepto_terminos_en as string | null) ??
            aceptoTerminosBase,
          creado: filaPerfil.creado as string,
        };
      }
    }

    // Verificar también si es administrador global en perfil_admin
    const { data: adminGlobal } = await admin
      .from('perfil_admin')
      .select('id, nombre, rol')
      .eq('id', user.id)
      .maybeSingle();

    if (adminGlobal) {
      return {
        id: user.id,
        nombre: (adminGlobal.nombre as string) || nombreBase,
        email: user.email ?? '',
        telefono: telefonoBase,
        rol: adminGlobal.rol === 'superadmin' ? 'superadmin' : 'admin',
        local_id: localIdAppMeta,
        negocio_rol: negocioRolAppMeta,
        estado: estadoAppMeta,
        acepto_terminos_en: aceptoTerminosBase,
        creado: user.created_at,
      };
    }
  }

  return {
    id: user.id,
    nombre: nombreBase,
    email: user.email ?? '',
    telefono: telefonoBase,
    rol: rolAppMeta,
    local_id: localIdAppMeta,
    negocio_rol: negocioRolAppMeta,
    estado: estadoAppMeta,
    acepto_terminos_en: aceptoTerminosBase,
    creado: user.created_at,
  };
}

export async function obtenerSesionUsuarioActual(): Promise<{
  perfil: PerfilUsuario;
  favoritosIds: string[];
  accessToken: string | null;
} | null> {
  const { user, bearerToken } = await obtenerUsuarioAuthDesdeRequest();
  if (!user) {
    if (bearerToken === 'demo-admin-token') {
      return {
        perfil: {
          id: 'demo-admin',
          nombre: 'Administrador General JAKU',
          email: 'admin@jaku.test',
          telefono: null,
          rol: 'superadmin',
          local_id: null,
          negocio_rol: null,
          estado: 'activo',
          acepto_terminos_en: new Date().toISOString(),
          creado: new Date().toISOString(),
        },
        favoritosIds: [],
        accessToken: bearerToken,
      };
    }
    if (bearerToken === 'jaku-admin-sede-token') {
      return {
        perfil: {
          id: 'demo-admin-sede',
          nombre: 'Admin Sede Huamanga',
          email: 'sede.huamanga@jaku.pe',
          telefono: null,
          rol: 'admin_sede',
          local_id: null,
          negocio_rol: null,
          estado: 'activo',
          acepto_terminos_en: new Date().toISOString(),
          creado: new Date().toISOString(),
        },
        favoritosIds: [],
        accessToken: bearerToken,
      };
    }
    if (bearerToken && bearerToken.startsWith('jaku-negocio-')) {
      const match = bearerToken
        .replace('jaku-negocio-', '')
        .replace('-token', '') as RolNegocio;
      const rolNegocio: RolNegocio = (
        ['propietario', 'gerente', 'editor_catalogo', 'operador'] as RolNegocio[]
      ).includes(match)
        ? match
        : 'editor_catalogo';
      return {
        perfil: {
          id: `demo-${rolNegocio}`,
          nombre: `${rolNegocio === 'propietario' ? 'Propietario' : 'Personal'} Café Plaza Mayor`,
          email: `${rolNegocio}@jaku.pe`,
          telefono: '966101202',
          rol: rolNegocio === 'propietario' ? 'propietario' : 'trabajador',
          local_id: '11111111-1111-4111-8111-111111111101',
          negocio_rol: rolNegocio,
          estado: 'activo',
          acepto_terminos_en: new Date().toISOString(),
          creado: new Date().toISOString(),
        },
        favoritosIds: [],
        accessToken: bearerToken,
      };
    }
    if (bearerToken === 'jaku-cliente-token') {
      return {
        perfil: {
          id: 'demo-cliente',
          nombre: 'Cliente Explorador JAKU',
          email: 'cliente@jaku.pe',
          telefono: null,
          rol: 'usuario',
          local_id: null,
          negocio_rol: null,
          estado: 'activo',
          acepto_terminos_en: new Date().toISOString(),
          creado: new Date().toISOString(),
        },
        favoritosIds: [],
        accessToken: bearerToken,
      };
    }
    return null;
  }

  const perfil = await resolverPerfilUsuario(user);
  if (perfil.estado === 'suspendido') {
    return null;
  }

  const favoritosIds = await listarFavoritosIdsUsuario(user.id);
  return {
    perfil,
    favoritosIds,
    accessToken: bearerToken,
  };
}

export async function actualizarPerfilBasicoUsuario(
  user: User,
  datos: { nombre: string; telefono?: string | null }
): Promise<PerfilUsuario> {
  const telefonoLimpio =
    datos.telefono && datos.telefono.trim() !== '' ? datos.telefono.trim() : null;

  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    await admin.auth.admin.updateUserById(user.id, {
      user_metadata: {
        ...(user.user_metadata ?? {}),
        nombre: datos.nombre,
        telefono: telefonoLimpio,
      },
    });

    if (await tablaSistemaExiste('perfil_usuario')) {
      await admin
        .from('perfil_usuario')
        .upsert(
          {
            id: user.id,
            nombre: datos.nombre,
            email: user.email ?? '',
            telefono: telefonoLimpio,
            actualizado: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
    }
  }

  const { data: userActualizado } = tieneSupabaseAdmin()
    ? await crearClienteSupabaseAdmin().auth.admin.getUserById(user.id)
    : { data: { user } };

  return resolverPerfilUsuario(userActualizado?.user ?? user);
}

export async function listarFavoritosIdsUsuario(
  usuarioId: string
): Promise<string[]> {
  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('favorito'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data, error } = await admin
      .from('favorito')
      .select('local_id')
      .eq('usuario_id', usuarioId)
      .order('creado', { ascending: false });

    if (!error && data) {
      return data.map((f) => f.local_id as string);
    }
  }

  const lista = await leerJsonPrivado<FavoritoGuardadoFallback[]>(
    `favoritos/${usuarioId}.json`,
    []
  );
  return lista.map((f) => f.local_id);
}

export async function listarLocalesFavoritosUsuario(
  usuarioId: string
): Promise<LocalBusqueda[]> {
  const ids = await listarFavoritosIdsUsuario(usuarioId);
  if (ids.length === 0) return [];

  if (!tieneSupabaseAdmin()) {
    return ids
      .map((id) => obtenerLocalAdminPorIdMock(id))
      .filter((l): l is NonNullable<typeof l> => Boolean(l && l.estado === 'verificado'))
      .map((l) => ({
        id: l.id,
        nombre: l.nombre,
        slug: l.slug,
        categoria: l.categoria,
        descripcion: l.descripcion,
        precio_ref: l.precio_ref,
        rango: l.rango,
        direccion: l.direccion,
        telefono: l.telefono,
        estado: l.estado,
        actualizado: l.actualizado,
        lat: l.lat,
        lng: l.lng,
        distancia_metros: null,
        foto_principal: l.fotos[0]?.url ?? null,
        horarios: l.horarios.map((h) => ({
          dia: h.dia,
          abre: h.abre,
          cierra: h.cierra,
        })),
      }));
  }

  const admin = crearClienteSupabaseAdmin();
  const { data, error } = await admin
    .from('local')
    .select(
      `
      id,
      nombre,
      slug,
      categoria,
      descripcion,
      precio_ref,
      rango,
      direccion,
      ubicacion,
      telefono,
      estado,
      actualizado,
      foto ( url, orden ),
      horario ( dia, abre, cierra )
      `
    )
    .in('id', ids)
    .eq('estado', 'verificado');

  if (error || !data) return [];

  const mapaOrden = new Map(ids.map((id, idx) => [id, idx]));

  const locales = (
    data as unknown as Array<{
      id: string;
      nombre: string;
      slug: string;
      categoria: string;
      descripcion: string | null;
      precio_ref: number;
      rango: number;
      direccion: string;
      ubicacion: unknown;
      telefono: string | null;
      estado: 'verificado';
      actualizado: string;
      foto?: Array<{ url: string; orden: number }>;
      horario?: Array<{ dia: number; abre: string; cierra: string }>;
    }>
  ).map((fila) => {
    const coords = parsearUbicacionPostGIS(fila.ubicacion);
    const fotos = (fila.foto ?? []).slice().sort((a, b) => a.orden - b.orden);
    return {
      id: fila.id,
      nombre: fila.nombre,
      slug: fila.slug,
      categoria: fila.categoria,
      descripcion: fila.descripcion,
      precio_ref: Number(fila.precio_ref),
      rango: fila.rango as RangoPresupuesto,
      direccion: fila.direccion,
      telefono: fila.telefono,
      estado: fila.estado,
      actualizado: fila.actualizado,
      lat: coords.lat,
      lng: coords.lng,
      distancia_metros: null,
      foto_principal: fotos[0]?.url ?? null,
      horarios: (fila.horario ?? []).map((h) => ({
        dia: h.dia as DiaSemana,
        abre: h.abre,
        cierra: h.cierra,
      })),
    };
  });

  locales.sort(
    (a, b) => (mapaOrden.get(a.id) ?? 999) - (mapaOrden.get(b.id) ?? 999)
  );
  return locales;
}

export async function alternarFavoritoUsuario(
  usuarioId: string,
  localId: string
): Promise<{ esFavorito: boolean; favoritosIds: string[] }> {
  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('favorito'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data: existente } = await admin
      .from('favorito')
      .select('id')
      .eq('usuario_id', usuarioId)
      .eq('local_id', localId)
      .maybeSingle();

    if (existente) {
      await admin.from('favorito').delete().eq('id', existente.id);
      const favoritosIds = await listarFavoritosIdsUsuario(usuarioId);
      return { esFavorito: false, favoritosIds };
    }

    await admin.from('favorito').insert({
      usuario_id: usuarioId,
      local_id: localId,
    });
    const favoritosIds = await listarFavoritosIdsUsuario(usuarioId);
    return { esFavorito: true, favoritosIds };
  }

  const ruta = `favoritos/${usuarioId}.json`;
  const actuales = await leerJsonPrivado<FavoritoGuardadoFallback[]>(ruta, []);
  const yaExiste = actuales.some((item) => item.local_id === localId);

  const nuevos = yaExiste
    ? actuales.filter((item) => item.local_id !== localId)
    : [{ local_id: localId, creado: new Date().toISOString() }, ...actuales];

  await guardarJsonPrivado(ruta, nuevos);

  return {
    esFavorito: !yaExiste,
    favoritosIds: nuevos.map((f) => f.local_id),
  };
}

export function crearClienteAuthParaRequest(
  cookiesEntrantes: { getAll: () => Array<{ name: string; value: string }> },
  cookiesParaEscribir: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }>
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookiesEntrantes.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach((c) => cookiesParaEscribir.push(c));
      },
    },
  });
}
