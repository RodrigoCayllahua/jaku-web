import { cookies, headers } from 'next/headers';
import { BUCKET_FOTOS_LOCALES, MAX_TAMANO_FOTO_BYTES } from '@/compartido/constantes/huamanga';
import { validarMagicBytesMedia } from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  COOKIE_DEMO_ADMIN,
  tieneSupabaseAdmin,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import {
  actualizarLocalAdminMock,
  crearLocalAdminMock,
  eliminarLocalAdminMock,
  listarLocalesAdminMock,
  obtenerLocalAdminPorIdMock,
} from '@/compartido/supabase/mockStore';
import { crearClienteSupabaseServidor } from '@/compartido/supabase/server';
import type {
  DiaSemana,
  EstadoLocal,
  Foto,
  Horario,
  LocalDetalle,
  PerfilAdmin,
  RangoPresupuesto,
} from '@/compartido/tipos';
import { generarSlug } from '@/compartido/utilidades/formato';
import { parsearUbicacionPostGIS } from '@/modulos/locales/ubicacion';
import type {
  EntradaActualizarLocalAdmin,
  EntradaCrearLocalAdmin,
} from '@/modulos/admin/esquemas';
import {
  obtenerMetricasOperativasNegocio,
  obtenerOperativoLocal,
} from '@/modulos/negocios/servicioOperativo';

export interface LocalAdminConMetricas extends LocalDetalle {
  metricas: {
    vistas: number;
    comoLlegar: number;
    compartidos: number;
    fotosSubidas?: number;
    productosCount?: number;
    topsCount?: number;
    reelsCount?: number;
    qrGenerados?: number;
    qrCanjeados?: number;
    reservasTotal?: number;
    reservasLlegaron?: number;
    ventasCount?: number;
    ventasJakuCount?: number;
    ingresosTotales?: number;
  };
}

interface FilaAdminLocal {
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
  estado: EstadoLocal;
  actualizado: string;
  foto?: Foto[];
  horario?: Array<{
    id: string;
    local_id: string;
    dia: number;
    abre: string;
    cierra: string;
  }>;
  evento?: Array<{ tipo: 'vista' | 'como_llegar' | 'compartir' }>;
}

export async function verificarAdminAutenticado(opciones?: {
  permitirAdminSede?: boolean;
}): Promise<
  | { ok: true; perfil: PerfilAdmin }
  | { ok: false; status: 401 | 403; codigo: string; mensaje: string }
> {
  const permitirAdminSede = Boolean(opciones?.permitirAdminSede);
  const headerStore = await headers();
  const authHeader = headerStore.get('authorization') ?? '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  const cookieStore = await cookies();
  const jakuToken = cookieStore.get('jaku_token')?.value;

  if (!tieneSupabasePublico()) {
    if (
      cookieStore.get(COOKIE_DEMO_ADMIN)?.value === '1' ||
      bearerToken === 'demo-admin-token' ||
      jakuToken === 'demo-admin-token'
    ) {
      return {
        ok: true,
        perfil: {
          id: 'demo-admin',
          nombre: 'Administrador General JAKU',
          rol: 'superadmin',
        },
      };
    }

    if (
      permitirAdminSede &&
      (bearerToken === 'jaku-admin-sede-token' ||
        jakuToken === 'jaku-admin-sede-token')
    ) {
      return {
        ok: true,
        perfil: {
          id: 'demo-admin-sede',
          nombre: 'Administrador Sede Huamanga',
          rol: 'admin_sede',
        },
      };
    }

    return {
      ok: false,
      status: 401,
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Debes iniciar sesión como administrador.',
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
      mensaje: 'Debes iniciar sesión como administrador.',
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
      mensaje: 'Debes iniciar sesión como administrador.',
    };
  }

  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;

  if (appMeta.estado === 'suspendido') {
    return {
      ok: false,
      status: 403,
      codigo: 'CUENTA_SUSPENDIDA',
      mensaje: 'Tu cuenta administrativa se encuentra suspendida.',
    };
  }

  const rolAppMeta = typeof appMeta.rol === 'string' ? appMeta.rol : null;
  if (
    rolAppMeta === 'superadmin' ||
    rolAppMeta === 'admin' ||
    (permitirAdminSede && rolAppMeta === 'admin_sede')
  ) {
    const nombreMeta =
      typeof userMeta.nombre === 'string' && userMeta.nombre.trim() !== ''
        ? userMeta.nombre.trim()
        : (user.email ?? 'Administrador JAKU');
    return {
      ok: true,
      perfil: {
        id: user.id,
        nombre: nombreMeta,
        rol: rolAppMeta,
      },
    };
  }

  let perfil: PerfilAdmin | null = null;
  let perfilError: unknown = null;

  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    const res = await admin
      .from('perfil_admin')
      .select('id, nombre, rol')
      .eq('id', user.id)
      .maybeSingle();
    perfil = res.data as PerfilAdmin | null;
    perfilError = res.error;
  } else {
    const res = await supabase
      .from('perfil_admin')
      .select('id, nombre, rol')
      .eq('id', user.id)
      .maybeSingle();
    perfil = res.data as PerfilAdmin | null;
    perfilError = res.error;
  }

  if (perfilError || !perfil) {
    return {
      ok: false,
      status: 403,
      codigo: 'NO_AUTORIZADO',
      mensaje: 'Tu cuenta no tiene permisos de administrador.',
    };
  }

  return {
    ok: true,
    perfil,
  };
}

function mapearLocalAdmin(fila: FilaAdminLocal): LocalAdminConMetricas {
  const coords = parsearUbicacionPostGIS(fila.ubicacion);
  const fotos = (fila.foto ?? []).slice().sort((a, b) => a.orden - b.orden);
  const horarios: Horario[] = (fila.horario ?? [])
    .map((h) => ({
      id: h.id,
      local_id: h.local_id,
      dia: h.dia as DiaSemana,
      abre: h.abre,
      cierra: h.cierra,
    }))
    .sort((a, b) => a.dia - b.dia);

  const eventos = fila.evento ?? [];
  const metricas = {
    vistas: eventos.filter((e) => e.tipo === 'vista').length,
    comoLlegar: eventos.filter((e) => e.tipo === 'como_llegar').length,
    compartidos: eventos.filter((e) => e.tipo === 'compartir').length,
  };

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
    fotos,
    horarios,
    metricas,
  };
}

async function enriquecerConMetricasOperativas(
  local: LocalAdminConMetricas
): Promise<LocalAdminConMetricas> {
  try {
    const [op, opConfig] = await Promise.all([
      obtenerMetricasOperativasNegocio(local.id),
      obtenerOperativoLocal(local.id, local.categoria),
    ]);
    return {
      ...local,
      referencia: opConfig.config.referencia ?? null,
      metricas: {
        ...local.metricas,
        fotosSubidas: local.fotos.length,
        ...op,
      },
    };
  } catch {
    return {
      ...local,
      metricas: {
        ...local.metricas,
        fotosSubidas: local.fotos.length,
      },
    };
  }
}

export async function listarLocalesAdmin(): Promise<LocalAdminConMetricas[]> {
  if (!tieneSupabaseAdmin()) {
    const mocks = listarLocalesAdminMock();
    return Promise.all(mocks.map(enriquecerConMetricasOperativas));
  }

  const supabase = crearClienteSupabaseAdmin();

  const { data, error } = await supabase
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
      foto ( id, local_id, url, orden ),
      horario ( id, local_id, dia, abre, cierra ),
      evento ( tipo )
      `
    )
    .order('actualizado', { ascending: false });

  if (error) {
    throw new Error(`Error al listar locales: ${error.message}`);
  }

  const mapeados = ((data ?? []) as unknown as FilaAdminLocal[]).map(
    mapearLocalAdmin
  );
  return Promise.all(mapeados.map(enriquecerConMetricasOperativas));
}

export async function obtenerLocalAdminPorId(
  id: string
): Promise<LocalAdminConMetricas | null> {
  if (!tieneSupabaseAdmin()) {
    const mock = obtenerLocalAdminPorIdMock(id);
    return mock ? enriquecerConMetricasOperativas(mock) : null;
  }

  const supabase = crearClienteSupabaseAdmin();

  const { data, error } = await supabase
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
      foto ( id, local_id, url, orden ),
      horario ( id, local_id, dia, abre, cierra ),
      evento ( tipo )
      `
    )
    .eq('id', id)
    .maybeSingle();

  if (error || !data) {
    return null;
  }

  return enriquecerConMetricasOperativas(
    mapearLocalAdmin(data as unknown as FilaAdminLocal)
  );
}

export async function crearLocalAdmin(
  datos: EntradaCrearLocalAdmin
): Promise<LocalAdminConMetricas> {
  if (!tieneSupabaseAdmin()) {
    return crearLocalAdminMock(datos);
  }

  const supabase = crearClienteSupabaseAdmin();
  const slugBase = generarSlug(datos.slug || datos.nombre);

  const { data: existente } = await supabase
    .from('local')
    .select('id')
    .eq('slug', slugBase)
    .maybeSingle();

  const slugFinal = existente
    ? `${slugBase}-${Date.now().toString().slice(-4)}`
    : slugBase;

  const puntoWkt = `SRID=4326;POINT(${datos.lng} ${datos.lat})`;

  const { data: insertado, error: errorInsert } = await supabase
    .from('local')
    .insert({
      nombre: datos.nombre,
      slug: slugFinal,
      categoria: datos.categoria,
      descripcion: datos.descripcion ?? null,
      precio_ref: datos.precio_ref,
      rango: datos.rango,
      direccion: datos.direccion,
      ubicacion: puntoWkt,
      telefono: datos.telefono ?? null,
      estado: datos.estado,
      actualizado: new Date().toISOString(),
    })
    .select('id')
    .single();

  if (errorInsert || !insertado) {
    throw new Error(errorInsert?.message ?? 'No se pudo crear el local.');
  }

  const localId = insertado.id as string;

  if (datos.horarios.length > 0) {
    const { error: errorHorarios } = await supabase.from('horario').insert(
      datos.horarios.map((h) => ({
        local_id: localId,
        dia: h.dia,
        abre: h.abre,
        cierra: h.cierra,
      }))
    );
    if (errorHorarios) {
      throw new Error(`Error al guardar horarios: ${errorHorarios.message}`);
    }
  }

  if (datos.fotos.length > 0) {
    const { error: errorFotos } = await supabase.from('foto').insert(
      datos.fotos.map((f, index) => ({
        local_id: localId,
        url: f.url,
        orden: f.orden ?? index,
      }))
    );
    if (errorFotos) {
      throw new Error(`Error al guardar fotos: ${errorFotos.message}`);
    }
  }

  const creado = await obtenerLocalAdminPorId(localId);
  if (!creado) {
    throw new Error('No se pudo recuperar el local recién creado.');
  }
  return creado;
}

export async function actualizarLocalAdmin(
  id: string,
  datos: EntradaActualizarLocalAdmin
): Promise<LocalAdminConMetricas | null> {
  if (!tieneSupabaseAdmin()) {
    return actualizarLocalAdminMock(id, datos);
  }

  const supabase = crearClienteSupabaseAdmin();

  const actual = await obtenerLocalAdminPorId(id);
  if (!actual) {
    return null;
  }

  const camposActualizacion: Record<string, unknown> = {
    actualizado: new Date().toISOString(),
  };

  if (datos.nombre !== undefined) camposActualizacion.nombre = datos.nombre;
  if (datos.slug !== undefined) camposActualizacion.slug = generarSlug(datos.slug);
  if (datos.categoria !== undefined) camposActualizacion.categoria = datos.categoria;
  if (datos.descripcion !== undefined) camposActualizacion.descripcion = datos.descripcion;
  if (datos.precio_ref !== undefined) camposActualizacion.precio_ref = datos.precio_ref;
  if (datos.rango !== undefined) camposActualizacion.rango = datos.rango;
  if (datos.direccion !== undefined) camposActualizacion.direccion = datos.direccion;
  if (datos.telefono !== undefined) camposActualizacion.telefono = datos.telefono;
  if (datos.estado !== undefined) camposActualizacion.estado = datos.estado;

  if (datos.lat !== undefined && datos.lng !== undefined) {
    camposActualizacion.ubicacion = `SRID=4326;POINT(${datos.lng} ${datos.lat})`;
  }

  const { error: errorUpdate } = await supabase
    .from('local')
    .update(camposActualizacion)
    .eq('id', id);

  if (errorUpdate) {
    throw new Error(`Error al actualizar el local: ${errorUpdate.message}`);
  }

  if (datos.horarios !== undefined) {
    await supabase.from('horario').delete().eq('local_id', id);
    if (datos.horarios.length > 0) {
      const { error: errorHorarios } = await supabase.from('horario').insert(
        datos.horarios.map((h) => ({
          local_id: id,
          dia: h.dia,
          abre: h.abre,
          cierra: h.cierra,
        }))
      );
      if (errorHorarios) {
        throw new Error(`Error al actualizar horarios: ${errorHorarios.message}`);
      }
    }
  }

  if (datos.fotos !== undefined) {
    await supabase.from('foto').delete().eq('local_id', id);
    if (datos.fotos.length > 0) {
      const { error: errorFotos } = await supabase.from('foto').insert(
        datos.fotos.map((f, index) => ({
          local_id: id,
          url: f.url,
          orden: f.orden ?? index,
        }))
      );
      if (errorFotos) {
        throw new Error(`Error al actualizar fotos: ${errorFotos.message}`);
      }
    }
  }

  return obtenerLocalAdminPorId(id);
}

export async function eliminarLocalAdmin(id: string): Promise<boolean> {
  if (!tieneSupabaseAdmin()) {
    return eliminarLocalAdminMock(id);
  }

  const supabase = crearClienteSupabaseAdmin();
  const { error } = await supabase.from('local').delete().eq('id', id);
  if (error) {
    throw new Error(`Error al eliminar local: ${error.message}`);
  }
  return true;
}

const TIPOS_MIME_PERMITIDOS = new Set([
  'image/jpeg',
  'image/jpg',
  'image/png',
  'image/webp',
]);

export async function subirFotoStorageAdmin(
  archivo: File
): Promise<{ url: string; path: string }> {
  if (!TIPOS_MIME_PERMITIDOS.has(archivo.type)) {
    throw new Error('Formato no permitido. Usa JPG, PNG o WEBP.');
  }

  if (archivo.size > MAX_TAMANO_FOTO_BYTES) {
    throw new Error('La imagen supera el límite de 5 MB.');
  }

  const extension = archivo.name.split('.').pop()?.toLowerCase() || 'jpg';
  const nombreSeguro = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extension}`;
  const rutaArchivo = `locales/${nombreSeguro}`;

  const buffer = await archivo.arrayBuffer();
  const validacionMedia = validarMagicBytesMedia(buffer, false);
  if (!validacionMedia.valido || !validacionMedia.mime) {
    throw new Error(
      validacionMedia.error ?? 'Archivo de imagen inválido o corrupto.'
    );
  }

  const extensionSeguro = validacionMedia.extension ?? 'jpg';
  const rutaFinalArchivo = `locales/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${extensionSeguro}`;
  void extension;
  void rutaArchivo;

  if (!tieneSupabaseAdmin()) {
    const base64 = Buffer.from(buffer).toString('base64');
    return {
      url: `data:${validacionMedia.mime};base64,${base64}`,
      path: rutaFinalArchivo,
    };
  }

  const supabase = crearClienteSupabaseAdmin();

  const { error: uploadError } = await supabase.storage
    .from(BUCKET_FOTOS_LOCALES)
    .upload(rutaFinalArchivo, buffer, {
      contentType: validacionMedia.mime,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Error al subir foto a Storage: ${uploadError.message}`);
  }

  const { data } = supabase.storage
    .from(BUCKET_FOTOS_LOCALES)
    .getPublicUrl(rutaFinalArchivo);

  return {
    url: data.publicUrl,
    path: rutaFinalArchivo,
  };
}
