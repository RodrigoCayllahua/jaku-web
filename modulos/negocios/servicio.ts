import {
  guardarJsonPrivado,
  leerJsonPrivado,
  tablaSistemaExiste,
  validarMagicBytesMedia,
} from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  BUCKET_FOTOS_LOCALES,
  MAX_TAMANO_FOTO_BYTES,
} from '@/compartido/constantes/huamanga';
import {
  tieneSupabaseAdmin,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import type {
  AccionAuditoriaLocal,
  AuditoriaLocal,
  LocalDetalle,
  ModuloAuditoriaLocal,
  PerfilUsuario,
  ProductoLocal,
  ReelLocal,
  RolNegocio,
  TrabajadorLocal,
} from '@/compartido/tipos';
import { generarSlug } from '@/compartido/utilidades/formato';
import { obtenerUsuarioAuthDesdeRequest, resolverPerfilUsuario } from '@/modulos/cuentas/servicio';
import { obtenerLocalAdminPorId } from '@/modulos/admin/servicio';
import type {
  EntradaActualizarNegocioPropio,
  EntradaActualizarProductoLocal,
  EntradaActualizarReelLocal,
  EntradaActualizarTrabajadorLocal,
  EntradaProductoLocal,
  EntradaReelLocal,
  EntradaTrabajadorLocal,
} from '@/modulos/negocios/esquemas';

function calcularRangoPresupuesto(precio: number): 1 | 2 | 3 {
  if (precio <= 20) return 1;
  if (precio <= 50) return 2;
  return 3;
}

const MAX_TAMANO_VIDEO_BYTES = 20 * 1024 * 1024; // 20 MB

export interface ContextoNegocioAutenticado {
  perfil: PerfilUsuario;
  localId: string;
  rolNegocio: RolNegocio;
}

export async function verificarAccesoNegocio(): Promise<
  | { ok: true; contexto: ContextoNegocioAutenticado }
  | { ok: false; status: 401 | 403; codigo: string; mensaje: string }
> {
  const { user, bearerToken } = await obtenerUsuarioAuthDesdeRequest();
  if (!user) {
    if (!tieneSupabasePublico() && bearerToken && bearerToken.startsWith('jaku-negocio-')) {
      const match = bearerToken
        .replace('jaku-negocio-', '')
        .replace('-token', '') as RolNegocio;
      const rolNegocio: RolNegocio = (
        ['propietario', 'gerente', 'editor_catalogo', 'operador'] as RolNegocio[]
      ).includes(match)
        ? match
        : 'editor_catalogo';

      return {
        ok: true,
        contexto: {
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
          localId: '11111111-1111-4111-8111-111111111101',
          rolNegocio,
        },
      };
    }

    return {
      ok: false,
      status: 401,
      codigo: 'NO_AUTENTICADO',
      mensaje: 'Inicia sesión con la cuenta de tu negocio para continuar.',
    };
  }

  const perfil = await resolverPerfilUsuario(user);
  if (perfil.estado === 'suspendido') {
    return {
      ok: false,
      status: 403,
      codigo: 'CUENTA_SUSPENDIDA',
      mensaje: 'Esta cuenta de negocio se encuentra suspendida.',
    };
  }

  let localId = perfil.local_id;
  let rolNegocio: RolNegocio | null = perfil.negocio_rol;

  // Verificar trabajador activo en tabla trabajador_local si existe
  if (!localId && tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data: trab } = await admin
      .from('trabajador_local')
      .select('local_id, rol_negocio, activo')
      .eq('usuario_id', user.id)
      .eq('activo', true)
      .maybeSingle();

    if (trab) {
      localId = trab.local_id as string;
      rolNegocio = trab.rol_negocio as RolNegocio;
    }
  }

  if (!localId) {
    return {
      ok: false,
      status: 403,
      codigo: 'SIN_NEGOCIO_ASIGNADO',
      mensaje:
        'Esta cuenta no está vinculada a ningún negocio independiente. Ingresa con las credenciales de tu local.',
    };
  }

  if (!rolNegocio) {
    rolNegocio = perfil.rol === 'propietario' ? 'propietario' : 'editor_catalogo';
  }

  // Verificar que el trabajador no haya sido desactivado en la lista de trabajadores del local
  const trabajadores = await listarTrabajadoresLocal(localId);
  const registroTrabajador = trabajadores.find(
    (t) => t.usuario_id === user.id || t.email.toLowerCase() === perfil.email.toLowerCase()
  );
  if (registroTrabajador && !registroTrabajador.activo) {
    return {
      ok: false,
      status: 403,
      codigo: 'TRABAJADOR_INACTIVO',
      mensaje: 'Tu acceso como trabajador de este negocio fue desactivado.',
    };
  }

  return {
    ok: true,
    contexto: {
      perfil,
      localId,
      rolNegocio: registroTrabajador?.rol_negocio ?? rolNegocio,
    },
  };
}

export function puedeGestionarTrabajadores(rol: RolNegocio): boolean {
  return rol === 'propietario' || rol === 'gerente';
}

export function puedeEditarNegocio(rol: RolNegocio): boolean {
  return rol === 'propietario' || rol === 'gerente';
}

export function puedeGestionarCatalogo(rol: RolNegocio): boolean {
  return (
    rol === 'propietario' ||
    rol === 'gerente' ||
    rol === 'editor_catalogo' ||
    rol === 'operador'
  );
}

// ============================================================================
// AUDITORÍA POR NEGOCIO (INMUTABLE)
// ============================================================================

export async function registrarAuditoriaLocal(entrada: {
  localId: string;
  usuarioId: string | null;
  usuarioNombre: string;
  usuarioRol: string;
  modulo: ModuloAuditoriaLocal;
  accion: AccionAuditoriaLocal;
  entidadId?: string | null;
  detalle: string;
  datosPrevios?: Record<string, unknown> | null;
  datosNuevos?: Record<string, unknown> | null;
}): Promise<AuditoriaLocal> {
  const nuevo: AuditoriaLocal = {
    id: crypto.randomUUID(),
    local_id: entrada.localId,
    usuario_id: entrada.usuarioId,
    usuario_nombre: entrada.usuarioNombre,
    usuario_rol: entrada.usuarioRol,
    modulo: entrada.modulo,
    accion: entrada.accion,
    entidad_id: entrada.entidadId ?? null,
    detalle: entrada.detalle,
    datos_previos: entrada.datosPrevios ?? null,
    datos_nuevos: entrada.datosNuevos ?? null,
    fecha: new Date().toISOString(),
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('auditoria_local'))) {
    const admin = crearClienteSupabaseAdmin();
    await admin.from('auditoria_local').insert({
      id: nuevo.id,
      local_id: nuevo.local_id,
      usuario_id: nuevo.usuario_id,
      usuario_nombre: nuevo.usuario_nombre,
      usuario_rol: nuevo.usuario_rol,
      modulo: nuevo.modulo,
      accion: nuevo.accion,
      entidad_id: nuevo.entidad_id,
      detalle: nuevo.detalle,
      datos_previos: nuevo.datos_previos,
      datos_nuevos: nuevo.datos_nuevos,
      fecha: nuevo.fecha,
    });
    return nuevo;
  }

  const ruta = `negocios/${entrada.localId}/auditoria.json`;
  const actuales = await leerJsonPrivado<AuditoriaLocal[]>(ruta, []);
  const actualizados = [nuevo, ...actuales].slice(0, 300);
  await guardarJsonPrivado(ruta, actualizados);
  return nuevo;
}

export async function listarAuditoriaLocal(
  localId: string
): Promise<AuditoriaLocal[]> {
  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('auditoria_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data, error } = await admin
      .from('auditoria_local')
      .select('*')
      .eq('local_id', localId)
      .order('fecha', { ascending: false })
      .limit(200);

    if (!error && data) {
      return data as AuditoriaLocal[];
    }
  }

  return leerJsonPrivado<AuditoriaLocal[]>(
    `negocios/${localId}/auditoria.json`,
    []
  );
}

// ============================================================================
// CATÁLOGO DE PLATILLOS, PRODUCTOS, SERVICIOS Y TOPS DEL NEGOCIO
// ============================================================================

export async function listarProductosLocal(
  localId: string,
  soloDisponibles = false
): Promise<ProductoLocal[]> {
  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('producto_local'))) {
    const admin = crearClienteSupabaseAdmin();
    let query = admin
      .from('producto_local')
      .select('*')
      .eq('local_id', localId)
      .order('es_top', { ascending: false })
      .order('orden', { ascending: true })
      .order('creado', { ascending: false });

    if (soloDisponibles) {
      query = query.eq('disponible', true);
    }

    const { data, error } = await query;
    if (!error && data) {
      return (data as Array<Record<string, unknown>>).map((row) => ({
        ...(row as unknown as ProductoLocal),
        precio: Number(row.precio),
      }));
    }
  }

  const todos = await leerJsonPrivado<ProductoLocal[]>(
    `negocios/${localId}/catalogo.json`,
    []
  );
  const filtrados = soloDisponibles
    ? todos.filter((p) => p.disponible)
    : todos;

  return filtrados.sort((a, b) => {
    if (a.es_top !== b.es_top) return a.es_top ? -1 : 1;
    if (a.orden !== b.orden) return a.orden - b.orden;
    return b.creado.localeCompare(a.creado);
  });
}

export async function crearProductoLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaProductoLocal
): Promise<ProductoLocal> {
  const ahora = new Date().toISOString();
  const nuevo: ProductoLocal = {
    id: crypto.randomUUID(),
    local_id: ctx.localId,
    nombre: datos.nombre,
    tipo: datos.tipo,
    descripcion: datos.descripcion ?? null,
    precio: Number(datos.precio),
    imagen_url: datos.imagen_url ?? null,
    es_top: datos.es_top,
    disponible: datos.disponible,
    orden: datos.orden,
    creado: ahora,
    actualizado: ahora,
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('producto_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data, error } = await admin
      .from('producto_local')
      .insert(nuevo)
      .select('*')
      .single();

    if (error || !data) {
      throw new Error(error?.message ?? 'No se pudo guardar el producto.');
    }

    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'catalogo',
      accion: 'crear',
      entidadId: nuevo.id,
      detalle: `Agregó "${nuevo.nombre}" (${nuevo.tipo}) · S/ ${nuevo.precio.toFixed(2)}${nuevo.es_top ? ' [TOP]' : ''}`,
      datosNuevos: { nombre: nuevo.nombre, precio: nuevo.precio, tipo: nuevo.tipo, es_top: nuevo.es_top },
    });

    return { ...(data as ProductoLocal), precio: Number((data as ProductoLocal).precio) };
  }

  const ruta = `negocios/${ctx.localId}/catalogo.json`;
  const actuales = await leerJsonPrivado<ProductoLocal[]>(ruta, []);
  await guardarJsonPrivado(ruta, [nuevo, ...actuales]);

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'catalogo',
    accion: 'crear',
    entidadId: nuevo.id,
    detalle: `Agregó "${nuevo.nombre}" (${nuevo.tipo}) · S/ ${nuevo.precio.toFixed(2)}${nuevo.es_top ? ' [TOP]' : ''}`,
    datosNuevos: { nombre: nuevo.nombre, precio: nuevo.precio, tipo: nuevo.tipo, es_top: nuevo.es_top },
  });

  return nuevo;
}

export async function actualizarProductoLocal(
  ctx: ContextoNegocioAutenticado,
  productoId: string,
  datos: EntradaActualizarProductoLocal
): Promise<ProductoLocal | null> {
  const actuales = await listarProductosLocal(ctx.localId, false);
  const previo = actuales.find((p) => p.id === productoId);
  if (!previo) return null;

  const actualizado: ProductoLocal = {
    ...previo,
    nombre: datos.nombre ?? previo.nombre,
    tipo: datos.tipo ?? previo.tipo,
    descripcion: datos.descripcion !== undefined ? datos.descripcion : previo.descripcion,
    precio: datos.precio !== undefined ? Number(datos.precio) : previo.precio,
    imagen_url: datos.imagen_url !== undefined ? datos.imagen_url : previo.imagen_url,
    es_top: datos.es_top !== undefined ? datos.es_top : previo.es_top,
    disponible: datos.disponible !== undefined ? datos.disponible : previo.disponible,
    orden: datos.orden !== undefined ? datos.orden : previo.orden,
    actualizado: new Date().toISOString(),
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('producto_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data, error } = await admin
      .from('producto_local')
      .update({
        nombre: actualizado.nombre,
        tipo: actualizado.tipo,
        descripcion: actualizado.descripcion,
        precio: actualizado.precio,
        imagen_url: actualizado.imagen_url,
        es_top: actualizado.es_top,
        disponible: actualizado.disponible,
        orden: actualizado.orden,
        actualizado: actualizado.actualizado,
      })
      .eq('id', productoId)
      .eq('local_id', ctx.localId)
      .select('*')
      .single();

    if (error || !data) return null;
  } else {
    const ruta = `negocios/${ctx.localId}/catalogo.json`;
    const lista = actuales.map((p) => (p.id === productoId ? actualizado : p));
    await guardarJsonPrivado(ruta, lista);
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'catalogo',
    accion: 'actualizar',
    entidadId: productoId,
    detalle: `Actualizó "${actualizado.nombre}" · S/ ${actualizado.precio.toFixed(2)}${actualizado.es_top ? ' [TOP]' : ''}`,
    datosPrevios: {
      nombre: previo.nombre,
      precio: previo.precio,
      es_top: previo.es_top,
      disponible: previo.disponible,
    },
    datosNuevos: {
      nombre: actualizado.nombre,
      precio: actualizado.precio,
      es_top: actualizado.es_top,
      disponible: actualizado.disponible,
    },
  });

  return actualizado;
}

export async function eliminarProductoLocal(
  ctx: ContextoNegocioAutenticado,
  productoId: string
): Promise<boolean> {
  const actuales = await listarProductosLocal(ctx.localId, false);
  const previo = actuales.find((p) => p.id === productoId);
  if (!previo) return false;

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('producto_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { error } = await admin
      .from('producto_local')
      .delete()
      .eq('id', productoId)
      .eq('local_id', ctx.localId);
    if (error) return false;
  } else {
    const ruta = `negocios/${ctx.localId}/catalogo.json`;
    await guardarJsonPrivado(
      ruta,
      actuales.filter((p) => p.id !== productoId)
    );
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'catalogo',
    accion: 'eliminar',
    entidadId: productoId,
    detalle: `Eliminó "${previo.nombre}" del catálogo`,
    datosPrevios: { nombre: previo.nombre, precio: previo.precio },
  });

  return true;
}

// ============================================================================
// REELS, OFERTAS Y TOPS VISUALES DEL NEGOCIO
// ============================================================================

type MetadataReelExtra = {
  hora_inicio: string | null;
  hora_fin: string | null;
  tipo_descuento?: import('@/compartido/tipos').TipoDescuentoOferta | null;
  descuento_porcentaje?: number | null;
  producto_id?: string | null;
  producto_nombre?: string | null;
};

type MapaMetadataReels = Record<string, MetadataReelExtra>;

async function leerMetadataReels(localId: string): Promise<MapaMetadataReels> {
  return leerJsonPrivado<MapaMetadataReels>(
    `negocios/${localId}/reels_horarios.json`,
    {}
  );
}

async function guardarMetadataReel(
  localId: string,
  reelId: string,
  datos: MetadataReelExtra
): Promise<void> {
  const mapa = await leerMetadataReels(localId);
  const tieneDatos =
    Boolean(datos.hora_inicio && datos.hora_fin) ||
    Boolean(datos.tipo_descuento) ||
    Boolean(datos.descuento_porcentaje) ||
    Boolean(datos.producto_id) ||
    Boolean(datos.producto_nombre);

  if (tieneDatos) {
    mapa[reelId] = datos;
  } else {
    delete mapa[reelId];
  }
  await guardarJsonPrivado(`negocios/${localId}/reels_horarios.json`, mapa);
}

export async function listarReelsLocal(
  localId: string,
  soloActivos = false
): Promise<ReelLocal[]> {
  const metadataMap = await leerMetadataReels(localId);

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('reel_local'))) {
    const admin = crearClienteSupabaseAdmin();
    let query = admin
      .from('reel_local')
      .select('*')
      .eq('local_id', localId)
      .order('orden', { ascending: true })
      .order('creado', { ascending: false });

    if (soloActivos) {
      query = query.eq('activo', true);
    }

    const { data, error } = await query;
    if (!error && data) {
      return (data as Array<Record<string, unknown>>).map((row) => {
        const base = row as unknown as ReelLocal;
        const meta = metadataMap[base.id];
        return {
          ...base,
          precio_oferta:
            row.precio_oferta !== null && row.precio_oferta !== undefined
              ? Number(row.precio_oferta)
              : null,
          precio_regular:
            row.precio_regular !== null && row.precio_regular !== undefined
              ? Number(row.precio_regular)
              : null,
          hora_inicio: meta?.hora_inicio ?? base.hora_inicio ?? null,
          hora_fin: meta?.hora_fin ?? base.hora_fin ?? null,
          tipo_descuento:
            meta?.tipo_descuento ??
            base.tipo_descuento ??
            (base.precio_oferta !== null ? 'item_especifico' : null),
          descuento_porcentaje:
            meta?.descuento_porcentaje ?? base.descuento_porcentaje ?? null,
          producto_id: meta?.producto_id ?? base.producto_id ?? null,
          producto_nombre: meta?.producto_nombre ?? base.producto_nombre ?? null,
        };
      });
    }
  }

  const todos = await leerJsonPrivado<ReelLocal[]>(
    `negocios/${localId}/reels.json`,
    []
  );
  const filtrados = soloActivos ? todos.filter((r) => r.activo) : todos;
  return filtrados
    .map((r) => {
      const meta = metadataMap[r.id];
      return {
        ...r,
        hora_inicio: r.hora_inicio ?? meta?.hora_inicio ?? null,
        hora_fin: r.hora_fin ?? meta?.hora_fin ?? null,
        tipo_descuento:
          r.tipo_descuento ??
          meta?.tipo_descuento ??
          (r.precio_oferta !== null ? 'item_especifico' : null),
        descuento_porcentaje:
          r.descuento_porcentaje ?? meta?.descuento_porcentaje ?? null,
        producto_id: r.producto_id ?? meta?.producto_id ?? null,
        producto_nombre: r.producto_nombre ?? meta?.producto_nombre ?? null,
      };
    })
    .sort((a, b) => {
      if (a.orden !== b.orden) return a.orden - b.orden;
      return b.creado.localeCompare(a.creado);
    });
}

export async function crearReelLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaReelLocal
): Promise<ReelLocal> {
  const ahora = new Date().toISOString();
  const horaInicio =
    datos.hora_inicio && datos.hora_fin ? datos.hora_inicio : null;
  const horaFin =
    datos.hora_inicio && datos.hora_fin ? datos.hora_fin : null;
  const tipoDescuento =
    datos.tipo_descuento ??
    (datos.descuento_porcentaje
      ? 'total_porcentaje'
      : datos.precio_oferta !== null
        ? 'item_especifico'
        : null);

  const nuevo: ReelLocal = {
    id: crypto.randomUUID(),
    local_id: ctx.localId,
    titulo: datos.titulo,
    descripcion: datos.descripcion ?? null,
    tipo: datos.tipo,
    media_url: datos.media_url,
    media_tipo: datos.media_tipo,
    precio_oferta:
      datos.precio_oferta !== null && datos.precio_oferta !== undefined
        ? Number(datos.precio_oferta)
        : null,
    precio_regular:
      datos.precio_regular !== null && datos.precio_regular !== undefined
        ? Number(datos.precio_regular)
        : null,
    vigencia_hasta: datos.vigencia_hasta ?? null,
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    tipo_descuento: tipoDescuento,
    descuento_porcentaje:
      datos.descuento_porcentaje !== null && datos.descuento_porcentaje !== undefined
        ? Number(datos.descuento_porcentaje)
        : null,
    producto_id: datos.producto_id ?? null,
    producto_nombre: datos.producto_nombre ?? null,
    activo: datos.activo,
    orden: datos.orden,
    creado: ahora,
    actualizado: ahora,
  };

  const metaExtra: MetadataReelExtra = {
    hora_inicio: horaInicio,
    hora_fin: horaFin,
    tipo_descuento: nuevo.tipo_descuento,
    descuento_porcentaje: nuevo.descuento_porcentaje,
    producto_id: nuevo.producto_id,
    producto_nombre: nuevo.producto_nombre,
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('reel_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const {
      hora_inicio: _hi,
      hora_fin: _hf,
      tipo_descuento: _td,
      descuento_porcentaje: _dp,
      producto_id: _pi,
      producto_nombre: _pn,
      ...filaSupabase
    } = nuevo;
    void _hi;
    void _hf;
    void _td;
    void _dp;
    void _pi;
    void _pn;
    const { data, error } = await admin
      .from('reel_local')
      .insert(filaSupabase)
      .select('*')
      .single();
    if (error || !data) {
      throw new Error(error?.message ?? 'No se pudo publicar el reel u oferta.');
    }
    await guardarMetadataReel(ctx.localId, nuevo.id, metaExtra);
  } else {
    const ruta = `negocios/${ctx.localId}/reels.json`;
    const actuales = await leerJsonPrivado<ReelLocal[]>(ruta, []);
    await guardarJsonPrivado(ruta, [nuevo, ...actuales]);
    await guardarMetadataReel(ctx.localId, nuevo.id, metaExtra);
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'reels',
    accion: 'crear',
    entidadId: nuevo.id,
    detalle: `Publicó ${nuevo.tipo} "${nuevo.titulo}"${
      horaInicio && horaFin ? ` (${horaInicio} - ${horaFin})` : ''
    }${
      nuevo.tipo_descuento === 'total_porcentaje'
        ? ` · ${nuevo.descuento_porcentaje}% al total`
        : nuevo.producto_nombre
          ? ` · Aplica a ${nuevo.producto_nombre}`
          : ''
    }`,
    datosNuevos: {
      titulo: nuevo.titulo,
      tipo: nuevo.tipo,
      precio_oferta: nuevo.precio_oferta,
      tipo_descuento: nuevo.tipo_descuento,
      descuento_porcentaje: nuevo.descuento_porcentaje,
      hora_inicio: horaInicio,
      hora_fin: horaFin,
    },
  });

  return nuevo;
}

export async function actualizarReelLocal(
  ctx: ContextoNegocioAutenticado,
  reelId: string,
  datos: EntradaActualizarReelLocal
): Promise<ReelLocal | null> {
  const actuales = await listarReelsLocal(ctx.localId, false);
  const previo = actuales.find((r) => r.id === reelId);
  if (!previo) return null;

  const actualizado: ReelLocal = {
    ...previo,
    titulo: datos.titulo ?? previo.titulo,
    descripcion:
      datos.descripcion !== undefined ? datos.descripcion : previo.descripcion,
    tipo: datos.tipo ?? previo.tipo,
    media_url: datos.media_url ?? previo.media_url,
    media_tipo: datos.media_tipo ?? previo.media_tipo,
    precio_oferta:
      datos.precio_oferta !== undefined
        ? datos.precio_oferta === null
          ? null
          : Number(datos.precio_oferta)
        : previo.precio_oferta,
    precio_regular:
      datos.precio_regular !== undefined
        ? datos.precio_regular === null
          ? null
          : Number(datos.precio_regular)
        : previo.precio_regular,
    vigencia_hasta:
      datos.vigencia_hasta !== undefined
        ? datos.vigencia_hasta
        : previo.vigencia_hasta,
    hora_inicio:
      datos.hora_inicio !== undefined
        ? datos.hora_inicio
        : previo.hora_inicio ?? null,
    hora_fin:
      datos.hora_fin !== undefined ? datos.hora_fin : previo.hora_fin ?? null,
    tipo_descuento:
      datos.tipo_descuento !== undefined
        ? datos.tipo_descuento
        : previo.tipo_descuento ?? null,
    descuento_porcentaje:
      datos.descuento_porcentaje !== undefined
        ? datos.descuento_porcentaje === null
          ? null
          : Number(datos.descuento_porcentaje)
        : previo.descuento_porcentaje ?? null,
    producto_id:
      datos.producto_id !== undefined ? datos.producto_id : previo.producto_id ?? null,
    producto_nombre:
      datos.producto_nombre !== undefined
        ? datos.producto_nombre
        : previo.producto_nombre ?? null,
    activo: datos.activo !== undefined ? datos.activo : previo.activo,
    orden: datos.orden !== undefined ? datos.orden : previo.orden,
    actualizado: new Date().toISOString(),
  };

  const horarioValido =
    actualizado.hora_inicio && actualizado.hora_fin
      ? {
          hora_inicio: actualizado.hora_inicio,
          hora_fin: actualizado.hora_fin,
        }
      : { hora_inicio: null, hora_fin: null };
  actualizado.hora_inicio = horarioValido.hora_inicio;
  actualizado.hora_fin = horarioValido.hora_fin;

  const metaExtra: MetadataReelExtra = {
    hora_inicio: actualizado.hora_inicio,
    hora_fin: actualizado.hora_fin,
    tipo_descuento: actualizado.tipo_descuento,
    descuento_porcentaje: actualizado.descuento_porcentaje,
    producto_id: actualizado.producto_id,
    producto_nombre: actualizado.producto_nombre,
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('reel_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { error } = await admin
      .from('reel_local')
      .update({
        titulo: actualizado.titulo,
        descripcion: actualizado.descripcion,
        tipo: actualizado.tipo,
        media_url: actualizado.media_url,
        media_tipo: actualizado.media_tipo,
        precio_oferta: actualizado.precio_oferta,
        precio_regular: actualizado.precio_regular,
        vigencia_hasta: actualizado.vigencia_hasta,
        activo: actualizado.activo,
        orden: actualizado.orden,
        actualizado: actualizado.actualizado,
      })
      .eq('id', reelId)
      .eq('local_id', ctx.localId);
    if (error) return null;
    await guardarMetadataReel(ctx.localId, reelId, metaExtra);
  } else {
    const ruta = `negocios/${ctx.localId}/reels.json`;
    await guardarJsonPrivado(
      ruta,
      actuales.map((r) => (r.id === reelId ? actualizado : r))
    );
    await guardarMetadataReel(ctx.localId, reelId, metaExtra);
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'reels',
    accion: 'actualizar',
    entidadId: reelId,
    detalle: `Editó ${actualizado.tipo} "${actualizado.titulo}" (${actualizado.activo ? 'activo' : 'pausado'})`,
    datosPrevios: { titulo: previo.titulo, activo: previo.activo },
    datosNuevos: { titulo: actualizado.titulo, activo: actualizado.activo },
  });

  return actualizado;
}

export async function eliminarReelLocal(
  ctx: ContextoNegocioAutenticado,
  reelId: string
): Promise<boolean> {
  const actuales = await listarReelsLocal(ctx.localId, false);
  const previo = actuales.find((r) => r.id === reelId);
  if (!previo) return false;

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('reel_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { error } = await admin
      .from('reel_local')
      .delete()
      .eq('id', reelId)
      .eq('local_id', ctx.localId);
    if (error) return false;
  } else {
    const ruta = `negocios/${ctx.localId}/reels.json`;
    await guardarJsonPrivado(
      ruta,
      actuales.filter((r) => r.id !== reelId)
    );
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'reels',
    accion: 'eliminar',
    entidadId: reelId,
    detalle: `Eliminó ${previo.tipo} "${previo.titulo}"`,
    datosPrevios: { titulo: previo.titulo },
  });

  return true;
}

// ============================================================================
// TRABAJADORES INDEPENDIENTES DEL NEGOCIO
// ============================================================================

export async function listarTrabajadoresLocal(
  localId: string
): Promise<TrabajadorLocal[]> {
  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data, error } = await admin
      .from('trabajador_local')
      .select('*')
      .eq('local_id', localId)
      .order('creado', { ascending: false });

    if (!error && data) {
      return data as TrabajadorLocal[];
    }
  }

  return leerJsonPrivado<TrabajadorLocal[]>(
    `negocios/${localId}/trabajadores.json`,
    []
  );
}

async function crearOVincularCuentaSupabaseNegocio(params: {
  email: string;
  password?: string;
  nombre: string;
  rolUsuario: 'propietario' | 'trabajador';
  rolNegocio: RolNegocio;
  localId: string;
}): Promise<string> {
  if (!tieneSupabaseAdmin()) {
    return crypto.randomUUID();
  }

  const admin = crearClienteSupabaseAdmin();
  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const existente = (usersPage?.users ?? []).find(
    (u) => (u.email ?? '').toLowerCase() === params.email.toLowerCase()
  );

  let userId: string;

  if (existente) {
    // Seguridad: no permitir desvincular cuentas administrativas ni de otro negocio
    const appMeta = (existente.app_metadata ?? {}) as Record<string, unknown>;
    if (
      appMeta.rol === 'superadmin' ||
      appMeta.rol === 'admin' ||
      appMeta.rol === 'admin_sede'
    ) {
      throw new Error(
        'Ese correo pertenece a una cuenta administrativa de JAKU y no puede usarse como personal de negocio.'
      );
    }
    if (
      typeof appMeta.local_id === 'string' &&
      appMeta.local_id !== params.localId
    ) {
      throw new Error(
        'Ese correo ya pertenece al equipo de otro negocio independiente.'
      );
    }

    const { error: updErr } = await admin.auth.admin.updateUserById(
      existente.id,
      {
        ...(params.password ? { password: params.password } : {}),
        email_confirm: true,
        user_metadata: {
          ...(existente.user_metadata ?? {}),
          nombre: params.nombre,
        },
        app_metadata: {
          ...appMeta,
          rol: params.rolUsuario,
          local_id: params.localId,
          negocio_rol: params.rolNegocio,
          estado: 'activo',
        },
      }
    );
    if (updErr) {
      throw new Error(`No se pudo actualizar el acceso: ${updErr.message}`);
    }
    userId = existente.id;
  } else {
    if (!params.password) {
      throw new Error(
        'Debes definir una contraseña inicial de al menos 8 caracteres para esta nueva cuenta.'
      );
    }
    const { data: creado, error: createErr } = await admin.auth.admin.createUser({
      email: params.email,
      password: params.password,
      email_confirm: true,
      user_metadata: {
        nombre: params.nombre,
      },
      app_metadata: {
        rol: params.rolUsuario,
        local_id: params.localId,
        negocio_rol: params.rolNegocio,
        estado: 'activo',
      },
    });
    if (createErr || !creado.user) {
      throw new Error(
        createErr?.message ?? 'No se pudo crear la cuenta de acceso.'
      );
    }
    userId = creado.user.id;
  }

  if (await tablaSistemaExiste('perfil_usuario')) {
    await admin.from('perfil_usuario').upsert(
      {
        id: userId,
        nombre: params.nombre,
        email: params.email.toLowerCase(),
        rol: params.rolUsuario,
        local_id: params.localId,
        negocio_rol: params.rolNegocio,
        estado: 'activo',
        actualizado: new Date().toISOString(),
      },
      { onConflict: 'id' }
    );
  }

  return userId;
}

export async function crearTrabajadorLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaTrabajadorLocal
): Promise<TrabajadorLocal> {
  const dniLimpio = datos.dni?.trim() || null;
  const emailCrudo =
    datos.email?.trim() || (dniLimpio ? `${dniLimpio}@jaku.com` : '');
  const emailLower = emailCrudo.toLowerCase();

  if (!emailLower) {
    throw new Error('Debes indicar el DNI de 8 dígitos o el correo electrónico.');
  }

  const actuales = await listarTrabajadoresLocal(ctx.localId);
  if (actuales.some((t) => t.email.toLowerCase() === emailLower)) {
    throw new Error('Ya existe un trabajador con ese correo en tu negocio.');
  }
  if (dniLimpio && actuales.some((t) => t.dni === dniLimpio)) {
    throw new Error('Ya existe un trabajador registrado con ese DNI en tu negocio.');
  }

  const usuarioId = await crearOVincularCuentaSupabaseNegocio({
    email: emailLower,
    password: datos.password,
    nombre: datos.nombre,
    rolUsuario: 'trabajador',
    rolNegocio: datos.rol_negocio,
    localId: ctx.localId,
  });

  const ahora = new Date().toISOString();
  const nuevo: TrabajadorLocal = {
    id: crypto.randomUUID(),
    local_id: ctx.localId,
    usuario_id: usuarioId,
    nombre: datos.nombre,
    dni: dniLimpio,
    email: emailLower,
    cargo: datos.cargo,
    rol_negocio: datos.rol_negocio,
    activo: datos.activo,
    creado: ahora,
    actualizado: ahora,
  };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { error } = await admin.from('trabajador_local').insert(nuevo);
    if (error) {
      throw new Error(`No se pudo guardar trabajador: ${error.message}`);
    }
  } else {
    const ruta = `negocios/${ctx.localId}/trabajadores.json`;
    await guardarJsonPrivado(ruta, [nuevo, ...actuales]);
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'trabajadores',
    accion: 'crear',
    entidadId: nuevo.id,
    detalle: `Registró al trabajador "${nuevo.nombre}" (${dniLimpio ? `DNI ${dniLimpio} · ` : ''}${nuevo.email} · ${nuevo.cargo})`,
    datosNuevos: {
      nombre: nuevo.nombre,
      dni: nuevo.dni,
      email: nuevo.email,
      cargo: nuevo.cargo,
      rol_negocio: nuevo.rol_negocio,
    },
  });

  return nuevo;
}

export async function actualizarTrabajadorLocal(
  ctx: ContextoNegocioAutenticado,
  trabajadorId: string,
  datos: EntradaActualizarTrabajadorLocal
): Promise<TrabajadorLocal | null> {
  const actuales = await listarTrabajadoresLocal(ctx.localId);
  const previo = actuales.find((t) => t.id === trabajadorId);
  if (!previo) return null;

  if (previo.rol_negocio === 'propietario') {
    throw new Error('No puedes degradar ni desactivar al propietario principal desde aquí.');
  }

  const nuevoEmail = datos.email ? datos.email.trim().toLowerCase() : previo.email;
  const emailCambio = nuevoEmail !== previo.email.toLowerCase();
  const nuevoDni = datos.dni !== undefined ? datos.dni : (previo.dni ?? null);

  if (
    emailCambio &&
    actuales.some((t) => t.id !== trabajadorId && t.email.toLowerCase() === nuevoEmail)
  ) {
    throw new Error('Otro trabajador de este negocio ya usa ese correo.');
  }
  if (
    nuevoDni &&
    actuales.some((t) => t.id !== trabajadorId && t.dni === nuevoDni)
  ) {
    throw new Error('Otro trabajador de este negocio ya tiene ese DNI.');
  }

  const actualizado: TrabajadorLocal = {
    ...previo,
    nombre: datos.nombre ?? previo.nombre,
    dni: nuevoDni,
    email: nuevoEmail,
    cargo: datos.cargo ?? previo.cargo,
    rol_negocio: datos.rol_negocio ?? previo.rol_negocio,
    activo: datos.activo !== undefined ? datos.activo : previo.activo,
    actualizado: new Date().toISOString(),
  };

  if (tieneSupabaseAdmin() && previo.usuario_id) {
    const admin = crearClienteSupabaseAdmin();
    if (emailCambio) {
      const { data: usersPage } = await admin.auth.admin.listUsers({
        page: 1,
        perPage: 1000,
      });
      const duplicado = (usersPage?.users ?? []).find(
        (u) =>
          u.id !== previo.usuario_id &&
          (u.email ?? '').toLowerCase() === nuevoEmail
      );
      if (duplicado) {
        throw new Error(
          'Ese correo electrónico ya está registrado en otra cuenta de JAKU.'
        );
      }
    }

    const { data: usr } = await admin.auth.admin.getUserById(previo.usuario_id);
    if (usr?.user) {
      const appMeta = (usr.user.app_metadata ?? {}) as Record<string, unknown>;
      const userMeta = (usr.user.user_metadata ?? {}) as Record<string, unknown>;
      const { error: updErr } = await admin.auth.admin.updateUserById(
        previo.usuario_id,
        {
          ...(emailCambio ? { email: nuevoEmail, email_confirm: true } : {}),
          ...(datos.password ? { password: datos.password } : {}),
          user_metadata: {
            ...userMeta,
            nombre: actualizado.nombre,
          },
          app_metadata: {
            ...appMeta,
            negocio_rol: actualizado.rol_negocio,
            estado: actualizado.activo ? 'activo' : 'suspendido',
          },
        }
      );
      if (updErr) {
        throw new Error(`No se pudo actualizar la cuenta de acceso: ${updErr.message}`);
      }
    }
  }

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    await admin
      .from('trabajador_local')
      .update({
        nombre: actualizado.nombre,
        dni: actualizado.dni,
        email: actualizado.email,
        cargo: actualizado.cargo,
        rol_negocio: actualizado.rol_negocio,
        activo: actualizado.activo,
        actualizado: actualizado.actualizado,
      })
      .eq('id', trabajadorId)
      .eq('local_id', ctx.localId);
  } else {
    const ruta = `negocios/${ctx.localId}/trabajadores.json`;
    await guardarJsonPrivado(
      ruta,
      actuales.map((t) => (t.id === trabajadorId ? actualizado : t))
    );
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'trabajadores',
    accion: 'actualizar',
    entidadId: trabajadorId,
    detalle: `Actualizó trabajador "${actualizado.nombre}" (${actualizado.email} · ${actualizado.cargo} · ${actualizado.activo ? 'activo' : 'suspendido'})`,
    datosPrevios: {
      nombre: previo.nombre,
      email: previo.email,
      cargo: previo.cargo,
      rol_negocio: previo.rol_negocio,
      activo: previo.activo,
    },
    datosNuevos: {
      nombre: actualizado.nombre,
      email: actualizado.email,
      cargo: actualizado.cargo,
      rol_negocio: actualizado.rol_negocio,
      activo: actualizado.activo,
    },
  });

  return actualizado;
}

export async function eliminarTrabajadorLocal(
  ctx: ContextoNegocioAutenticado,
  trabajadorId: string
): Promise<boolean> {
  const actuales = await listarTrabajadoresLocal(ctx.localId);
  const previo = actuales.find((t) => t.id === trabajadorId);
  if (!previo) return false;

  if (previo.rol_negocio === 'propietario') {
    throw new Error('El propietario principal no puede ser eliminado del equipo.');
  }

  if (tieneSupabaseAdmin() && previo.usuario_id) {
    const admin = crearClienteSupabaseAdmin();
    const { data: usr } = await admin.auth.admin.getUserById(previo.usuario_id);
    if (usr?.user) {
      const appMeta = (usr.user.app_metadata ?? {}) as Record<string, unknown>;
      await admin.auth.admin.updateUserById(previo.usuario_id, {
        app_metadata: {
          ...appMeta,
          rol: 'usuario',
          local_id: null,
          negocio_rol: null,
        },
      });
    }
  }

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    await admin
      .from('trabajador_local')
      .delete()
      .eq('id', trabajadorId)
      .eq('local_id', ctx.localId);
  } else {
    const ruta = `negocios/${ctx.localId}/trabajadores.json`;
    await guardarJsonPrivado(
      ruta,
      actuales.filter((t) => t.id !== trabajadorId)
    );
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'trabajadores',
    accion: 'eliminar',
    entidadId: trabajadorId,
    detalle: `Retiró acceso de trabajador a "${previo.nombre}" (${previo.email})`,
    datosPrevios: { nombre: previo.nombre, email: previo.email },
  });

  return true;
}

// ============================================================================
// ASIGNACIÓN DE PROPIETARIO (SUPERADMIN JAKU O AUTO-REGISTRO DE NEGOCIO)
// ============================================================================

export async function asignarPropietarioNegocio(params: {
  localId: string;
  nombre: string;
  email: string;
  password: string;
  actorNombre: string;
}): Promise<TrabajadorLocal> {
  const emailLower = params.email.toLowerCase();
  const usuarioId = await crearOVincularCuentaSupabaseNegocio({
    email: emailLower,
    password: params.password,
    nombre: params.nombre,
    rolUsuario: 'propietario',
    rolNegocio: 'propietario',
    localId: params.localId,
  });

  const actuales = await listarTrabajadoresLocal(params.localId);
  const existente = actuales.find((t) => t.email.toLowerCase() === emailLower);
  const ahora = new Date().toISOString();

  const registro: TrabajadorLocal = existente
    ? {
        ...existente,
        usuario_id: usuarioId,
        nombre: params.nombre,
        rol_negocio: 'propietario',
        activo: true,
        actualizado: ahora,
      }
    : {
        id: crypto.randomUUID(),
        local_id: params.localId,
        usuario_id: usuarioId,
        nombre: params.nombre,
        email: emailLower,
        cargo: 'Propietario / Administrador del negocio',
        rol_negocio: 'propietario',
        activo: true,
        creado: ahora,
        actualizado: ahora,
      };

  if (tieneSupabaseAdmin() && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    await admin.from('trabajador_local').upsert(registro, {
      onConflict: 'local_id,email',
    });
  } else {
    const ruta = `negocios/${params.localId}/trabajadores.json`;
    const lista = existente
      ? actuales.map((t) => (t.id === existente.id ? registro : t))
      : [registro, ...actuales];
    await guardarJsonPrivado(ruta, lista);
  }

  await registrarAuditoriaLocal({
    localId: params.localId,
    usuarioId,
    usuarioNombre: params.actorNombre,
    usuarioRol: 'administracion',
    modulo: 'acceso',
    accion: existente ? 'actualizar' : 'crear',
    entidadId: registro.id,
    detalle: `Configuró acceso independiente de propietario para ${emailLower}`,
    datosNuevos: { email: emailLower, nombre: params.nombre },
  });

  return registro;
}

export async function registrarNuevoNegocioConPropietario(datos: {
  nombreNegocio: string;
  categoria: string;
  precio_ref: number;
  direccion: string;
  telefono?: string | null;
  descripcion?: string | null;
  lat: number;
  lng: number;
  nombrePropietario: string;
  email: string;
  password: string;
}): Promise<{ localId: string; slug: string }> {
  if (!tieneSupabaseAdmin()) {
    throw new Error('El registro de negocios requiere conexión activa a Supabase.');
  }

  const admin = crearClienteSupabaseAdmin();
  const slugBase = generarSlug(datos.nombreNegocio);
  const { data: existeSlug } = await admin
    .from('local')
    .select('id')
    .eq('slug', slugBase)
    .maybeSingle();

  const slugFinal = existeSlug
    ? `${slugBase}-${Date.now().toString().slice(-4)}`
    : slugBase;

  const puntoWkt = `SRID=4326;POINT(${datos.lng} ${datos.lat})`;
  const rango = calcularRangoPresupuesto(datos.precio_ref);

  // Importante: Todo negocio registrado por propietario inicia en estado 'borrador' (pendiente de verificación admin)
  const { data: insertado, error } = await admin
    .from('local')
    .insert({
      nombre: datos.nombreNegocio,
      slug: slugFinal,
      categoria: datos.categoria,
      descripcion: datos.descripcion ?? null,
      precio_ref: datos.precio_ref,
      rango,
      direccion: datos.direccion,
      ubicacion: puntoWkt,
      telefono: datos.telefono ?? null,
      estado: 'borrador',
      actualizado: new Date().toISOString(),
    })
    .select('id, slug')
    .single();

  if (error || !insertado) {
    throw new Error(error?.message ?? 'No se pudo registrar el negocio.');
  }

  const localId = insertado.id as string;

  await asignarPropietarioNegocio({
    localId,
    nombre: datos.nombrePropietario,
    email: datos.email,
    password: datos.password,
    actorNombre: datos.nombrePropietario,
  });

  return { localId, slug: insertado.slug as string };
}

export async function actualizarDatosNegocioPropio(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaActualizarNegocioPropio
): Promise<LocalDetalle | null> {
  if (!tieneSupabaseAdmin()) {
    return null;
  }

  const admin = crearClienteSupabaseAdmin();
  const campos: Record<string, unknown> = {
    actualizado: new Date().toISOString(),
  };

  if (datos.descripcion !== undefined) campos.descripcion = datos.descripcion;
  if (datos.telefono !== undefined) campos.telefono = datos.telefono;
  if (datos.direccion !== undefined) campos.direccion = datos.direccion;
  if (datos.lat !== undefined && datos.lng !== undefined) {
    campos.ubicacion = `SRID=4326;POINT(${datos.lng} ${datos.lat})`;
  }
  if (datos.precio_ref !== undefined) {
    campos.precio_ref = datos.precio_ref;
    campos.rango = calcularRangoPresupuesto(datos.precio_ref);
  }

  const { error } = await admin
    .from('local')
    .update(campos)
    .eq('id', ctx.localId);

  if (error) {
    throw new Error(`No se pudo actualizar la ficha del negocio: ${error.message}`);
  }

  if (datos.horarios !== undefined) {
    await admin.from('horario').delete().eq('local_id', ctx.localId);
    if (datos.horarios.length > 0) {
      await admin.from('horario').insert(
        datos.horarios.map((h) => ({
          local_id: ctx.localId,
          dia: h.dia,
          abre: h.abre,
          cierra: h.cierra,
        }))
      );
    }
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'negocio',
    accion: 'actualizar',
    entidadId: ctx.localId,
    detalle: 'Actualizó información general u horarios del establecimiento',
    datosNuevos: campos,
  });

  return obtenerLocalAdminPorId(ctx.localId);
}

// ============================================================================
// SUBIDA SEGURA DE MEDIA (IMAGEN O VIDEO REEL) CON VALIDACIÓN DE MAGIC BYTES
// ============================================================================

export async function subirMediaNegocio(
  localId: string,
  archivo: File,
  permitirVideo: boolean
): Promise<{ url: string; path: string; mediaTipo: 'imagen' | 'video' }> {
  const buffer = await archivo.arrayBuffer();
  const validacion = validarMagicBytesMedia(buffer, permitirVideo);

  if (!validacion.valido || !validacion.mediaTipo || !validacion.mime) {
    throw new Error(validacion.error ?? 'Archivo no válido.');
  }

  const limite =
    validacion.mediaTipo === 'video'
      ? MAX_TAMANO_VIDEO_BYTES
      : MAX_TAMANO_FOTO_BYTES;

  if (archivo.size > limite) {
    throw new Error(
      validacion.mediaTipo === 'video'
        ? 'El video supera el límite de 20 MB.'
        : 'La imagen supera el límite de 5 MB.'
    );
  }

  const nombreSeguro = `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${validacion.extension}`;
  const rutaArchivo = `negocios/${localId}/${nombreSeguro}`;

  if (!tieneSupabaseAdmin()) {
    const base64 = Buffer.from(buffer).toString('base64');
    return {
      url: `data:${validacion.mime};base64,${base64}`,
      path: rutaArchivo,
      mediaTipo: validacion.mediaTipo,
    };
  }

  const admin = crearClienteSupabaseAdmin();
  const { error: uploadError } = await admin.storage
    .from(BUCKET_FOTOS_LOCALES)
    .upload(rutaArchivo, buffer, {
      contentType: validacion.mime,
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Error al subir archivo: ${uploadError.message}`);
  }

  const { data } = admin.storage
    .from(BUCKET_FOTOS_LOCALES)
    .getPublicUrl(rutaArchivo);

  return {
    url: data.publicUrl,
    path: rutaArchivo,
    mediaTipo: validacion.mediaTipo,
  };
}
