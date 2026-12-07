import { MAX_FOTOS_LOCAL } from '@/compartido/constantes/huamanga';
import {
  guardarJsonPrivado,
  leerJsonPrivado,
} from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { tieneSupabaseAdmin } from '@/compartido/supabase/config';
import {
  actualizarLocalAdminMock,
  obtenerLocalAdminPorIdMock,
} from '@/compartido/supabase/mockStore';
import type {
  AsistenciaTrabajadorLocal,
  CajaDiariaLocal,
  CodigoQrJaku,
  ConfigOperativaLocal,
  DisponibilidadLocalPublica,
  EstadoMesaLocal,
  Foto,
  ItemVentaLocal,
  MesaLocal,
  ResenaLocal,
  ReservaLocal,
  VentaLocal,
} from '@/compartido/tipos';
import { evaluarVigenciaHorarioReel } from '@/compartido/utilidades/horario';
import {
  usaMesasYReservas,
  usaVentasPos,
} from '@/compartido/utilidades/modulosNegocio';
import type {
  EntradaActualizarFotosNegocio,
  EntradaActualizarMesaLocal,
  EntradaActualizarReservaLocal,
  EntradaAsistenciaTrabajador,
  EntradaCancelarReservaPublica,
  EntradaCrearMesaLocal,
  EntradaCrearResenaPublica,
  EntradaCrearReservaPublica,
  EntradaGenerarQrPromoPublico,
  EntradaRegistrarVentaLocal,
} from '@/modulos/negocios/esquemas';
import {
  listarProductosLocal,
  listarReelsLocal,
  listarTrabajadoresLocal,
  registrarAuditoriaLocal,
  type ContextoNegocioAutenticado,
} from '@/modulos/negocios/servicio';

interface EstadoMesasArchivo {
  iniciado: boolean;
  config: ConfigOperativaLocal;
  mesas: MesaLocal[];
}

interface EstadoVentasArchivo {
  ventas: VentaLocal[];
  cajas: CajaDiariaLocal[];
}

async function obtenerLocalVerificadoBasico(
  localId: string
): Promise<{ id: string; categoria: string; estado: string } | null> {
  if (!tieneSupabaseAdmin()) {
    const mock = obtenerLocalAdminPorIdMock(localId);
    if (!mock) return null;
    return { id: mock.id, categoria: mock.categoria, estado: mock.estado };
  }
  const admin = crearClienteSupabaseAdmin();
  const { data, error } = await admin
    .from('local')
    .select('id, categoria, estado')
    .eq('id', localId)
    .maybeSingle();
  if (error || !data) return null;
  return {
    id: String(data.id),
    categoria: String(data.categoria),
    estado: String(data.estado),
  };
}

function generarCodigoCorto(prefijo: 'P' | 'R'): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let sufijo = '';
  for (let i = 0; i < 6; i += 1) {
    sufijo += chars[Math.floor(Math.random() * chars.length)];
  }
  return `JK-${prefijo}${sufijo}`;
}

function extraerCodigoDeTexto(raw: string): string {
  const limpio = raw.trim().toUpperCase();
  const match = limpio.match(/JK-[PR][A-Z0-9]{4,10}/);
  if (match) return match[0];
  return limpio;
}

function redondearDinero(n: number): number {
  return Math.round(n * 100) / 100;
}

function obtenerFechaLimaHoy(): string {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'America/Lima',
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

function crearMesasIniciales(localId: string): MesaLocal[] {
  const ahora = new Date().toISOString();
  return [1, 2, 3, 4].map((num) => ({
    id: `${localId}-mesa-${num}`,
    local_id: localId,
    numero: `Mesa ${num}`,
    capacidad: 4,
    zona: 'Salón principal',
    estado: 'libre',
    actualizado: ahora,
  }));
}

// ============================================================================
// 1. GALERÍA DE FOTOS DEL ESTABLECIMIENTO DESDE /MI-NEGOCIO
// ============================================================================

export async function actualizarFotosNegocioPropio(
  ctx: ContextoNegocioAutenticado,
  entrada: EntradaActualizarFotosNegocio
): Promise<Foto[]> {
  const fotosLimpias = entrada.fotos.slice(0, MAX_FOTOS_LOCAL).map((f, idx) => ({
    url: f.url,
    orden: f.orden ?? idx,
  }));

  if (!tieneSupabaseAdmin()) {
    const actualizado = actualizarLocalAdminMock(ctx.localId, {
      fotos: fotosLimpias,
    });
    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'fotos',
      accion: 'actualizar',
      entidadId: ctx.localId,
      detalle: `Actualizó la galería del establecimiento (${fotosLimpias.length}/${MAX_FOTOS_LOCAL} fotos)`,
      datosNuevos: { cantidad: fotosLimpias.length },
    });
    return actualizado?.fotos ?? [];
  }

  const admin = crearClienteSupabaseAdmin();
  const { error: errDel } = await admin
    .from('foto')
    .delete()
    .eq('local_id', ctx.localId);

  if (errDel) {
    throw new Error(`No se pudieron actualizar las fotos: ${errDel.message}`);
  }

  let insertadas: Foto[] = [];
  if (fotosLimpias.length > 0) {
    const { data, error: errIns } = await admin
      .from('foto')
      .insert(
        fotosLimpias.map((f, idx) => ({
          local_id: ctx.localId,
          url: f.url,
          orden: idx,
        }))
      )
      .select('id, local_id, url, orden');

    if (errIns) {
      throw new Error(`Error al guardar las nuevas fotos: ${errIns.message}`);
    }
    insertadas = (data ?? []) as Foto[];
  }

  await admin
    .from('local')
    .update({ actualizado: new Date().toISOString() })
    .eq('id', ctx.localId);

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'fotos',
    accion: 'actualizar',
    entidadId: ctx.localId,
    detalle: `Actualizó la galería del establecimiento (${fotosLimpias.length}/${MAX_FOTOS_LOCAL} fotos)`,
    datosNuevos: { cantidad: fotosLimpias.length },
  });

  return insertadas.sort((a, b) => a.orden - b.orden);
}

// ============================================================================
// 2. TABLERO DE MESAS Y DISPONIBILIDAD EN VIVO
// ============================================================================

export async function obtenerOperativoLocal(
  localId: string,
  categoria?: string
): Promise<{ config: ConfigOperativaLocal; mesas: MesaLocal[] }> {
  const ruta = `negocios/${localId}/operativo.json`;
  const archivo = await leerJsonPrivado<EstadoMesasArchivo | null>(ruta, null);

  if (archivo && archivo.iniciado) {
    return {
      config: {
        local_lleno: Boolean(archivo.config?.local_lleno),
        acepta_reservas: archivo.config?.acepta_reservas ?? true,
        mensaje_estado: archivo.config?.mensaje_estado ?? null,
        referencia: archivo.config?.referencia ?? null,
        titulo_vitrina: archivo.config?.titulo_vitrina ?? null,
        subtitulo_vitrina: archivo.config?.subtitulo_vitrina ?? null,
      },
      mesas: Array.isArray(archivo.mesas) ? archivo.mesas : [],
    };
  }

  const conMesas = categoria ? usaMesasYReservas(categoria) : true;
  const inicial: EstadoMesasArchivo = {
    iniciado: true,
    config: {
      local_lleno: false,
      acepta_reservas: conMesas,
      mensaje_estado: null,
      referencia: null,
      titulo_vitrina: null,
      subtitulo_vitrina: null,
    },
    mesas: conMesas ? crearMesasIniciales(localId) : [],
  };
  await guardarJsonPrivado(ruta, inicial);
  return { config: inicial.config, mesas: inicial.mesas };
}

export async function guardarReferenciaDirectaLocal(
  localId: string,
  referencia: string | null,
  categoria?: string
): Promise<void> {
  const actual = await obtenerOperativoLocal(localId, categoria);
  await guardarJsonPrivado<EstadoMesasArchivo>(`negocios/${localId}/operativo.json`, {
    iniciado: true,
    config: {
      ...actual.config,
      referencia: referencia && referencia.trim() !== '' ? referencia.trim() : null,
    },
    mesas: actual.mesas,
  });
}

export async function obtenerDisponibilidadPublicaLocal(
  localId: string,
  categoria: string
): Promise<DisponibilidadLocalPublica> {
  const conMesas = usaMesasYReservas(categoria);
  const conPos = usaVentasPos(categoria);
  const operativo = await obtenerOperativoLocal(localId, categoria);
  const mesasLibres = operativo.config.local_lleno
    ? 0
    : operativo.mesas.filter((m) => m.estado === 'libre').length;

  return {
    usaMesas: conMesas,
    usaPos: conPos,
    localLleno: operativo.config.local_lleno,
    aceptaReservas: operativo.config.acepta_reservas && !operativo.config.local_lleno,
    mesasLibres,
    totalMesas: operativo.mesas.length,
    mesas: conMesas
      ? operativo.mesas.map((m) => ({
          id: m.id,
          numero: m.numero,
          capacidad: m.capacidad,
          zona: m.zona,
          estado: operativo.config.local_lleno ? 'ocupada' : m.estado,
        }))
      : [],
    mensajeEstado: operativo.config.mensaje_estado,
    referencia: operativo.config.referencia ?? null,
    tituloVitrina: operativo.config.titulo_vitrina ?? null,
    subtituloVitrina: operativo.config.subtitulo_vitrina ?? null,
  };
}

export async function crearMesaLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaCrearMesaLocal
): Promise<MesaLocal> {
  const actual = await obtenerOperativoLocal(ctx.localId);
  if (
    actual.mesas.some(
      (m) => m.numero.trim().toLowerCase() === datos.numero.trim().toLowerCase()
    )
  ) {
    throw new Error(`Ya existe una mesa llamada "${datos.numero}".`);
  }

  const nueva: MesaLocal = {
    id: crypto.randomUUID(),
    local_id: ctx.localId,
    numero: datos.numero.trim(),
    capacidad: datos.capacidad,
    zona: datos.zona?.trim() || null,
    estado: 'libre',
    actualizado: new Date().toISOString(),
  };

  const mesasActualizadas = [...actual.mesas, nueva];
  await guardarJsonPrivado<EstadoMesasArchivo>(`negocios/${ctx.localId}/operativo.json`, {
    iniciado: true,
    config: actual.config,
    mesas: mesasActualizadas,
  });

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'mesas',
    accion: 'crear',
    entidadId: nueva.id,
    detalle: `Creó "${nueva.numero}" (${nueva.capacidad} personas)`,
  });

  return nueva;
}

export async function actualizarMesaOModoLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaActualizarMesaLocal
): Promise<{ config: ConfigOperativaLocal; mesas: MesaLocal[] }> {
  const actual = await obtenerOperativoLocal(ctx.localId);
  let configNueva = { ...actual.config };
  let mesasNuevas = [...actual.mesas];

  if (datos.local_lleno !== undefined) {
    configNueva = { ...configNueva, local_lleno: datos.local_lleno };
  }
  if (datos.acepta_reservas !== undefined) {
    configNueva = { ...configNueva, acepta_reservas: datos.acepta_reservas };
  }
  if (datos.mensaje_estado !== undefined) {
    configNueva = { ...configNueva, mensaje_estado: datos.mensaje_estado };
  }
  if (datos.referencia !== undefined) {
    configNueva = {
      ...configNueva,
      referencia:
        datos.referencia && datos.referencia.trim() !== ''
          ? datos.referencia.trim()
          : null,
    };
  }
  if (datos.titulo_vitrina !== undefined) {
    configNueva = {
      ...configNueva,
      titulo_vitrina:
        datos.titulo_vitrina && datos.titulo_vitrina.trim() !== ''
          ? datos.titulo_vitrina.trim()
          : null,
    };
  }
  if (datos.subtitulo_vitrina !== undefined) {
    configNueva = {
      ...configNueva,
      subtitulo_vitrina:
        datos.subtitulo_vitrina && datos.subtitulo_vitrina.trim() !== ''
          ? datos.subtitulo_vitrina.trim()
          : null,
    };
  }

  let detalleAudit = '';

  if (datos.mesaId) {
    const previa = mesasNuevas.find((m) => m.id === datos.mesaId);
    if (!previa) {
      throw new Error('Mesa no encontrada.');
    }
    mesasNuevas = mesasNuevas.map((m) =>
      m.id === datos.mesaId
        ? {
            ...m,
            numero: datos.numero?.trim() ?? m.numero,
            capacidad: datos.capacidad ?? m.capacidad,
            zona: datos.zona !== undefined ? datos.zona : m.zona,
            estado: datos.estado ?? m.estado,
            actualizado: new Date().toISOString(),
          }
        : m
    );
    detalleAudit = datos.estado
      ? `Cambió "${previa.numero}" a estado ${datos.estado}`
      : `Actualizó "${previa.numero}"`;
  } else if (datos.local_lleno !== undefined || datos.acepta_reservas !== undefined) {
    detalleAudit = datos.local_lleno
      ? 'Activó modo "Local lleno" (reservas pausadas)'
      : 'Actualizó disponibilidad general de mesas y reservas';
  } else if (
    datos.titulo_vitrina !== undefined ||
    datos.subtitulo_vitrina !== undefined
  ) {
    detalleAudit = 'Personalizó los textos de la vitrina pública de Reels y Ofertas';
  } else if (datos.referencia !== undefined) {
    detalleAudit = 'Actualizó la referencia de ubicación del establecimiento';
  }

  await guardarJsonPrivado<EstadoMesasArchivo>(`negocios/${ctx.localId}/operativo.json`, {
    iniciado: true,
    config: configNueva,
    mesas: mesasNuevas,
  });

  if (detalleAudit) {
    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'mesas',
      accion: 'estado',
      entidadId: datos.mesaId ?? ctx.localId,
      detalle: detalleAudit,
    });
  }

  return { config: configNueva, mesas: mesasNuevas };
}

export async function eliminarMesaLocal(
  ctx: ContextoNegocioAutenticado,
  mesaId: string
): Promise<MesaLocal[]> {
  const actual = await obtenerOperativoLocal(ctx.localId);
  const previa = actual.mesas.find((m) => m.id === mesaId);
  if (!previa) return actual.mesas;

  const restantes = actual.mesas.filter((m) => m.id !== mesaId);
  await guardarJsonPrivado<EstadoMesasArchivo>(`negocios/${ctx.localId}/operativo.json`, {
    iniciado: true,
    config: actual.config,
    mesas: restantes,
  });

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'mesas',
    accion: 'eliminar',
    entidadId: mesaId,
    detalle: `Eliminó "${previa.numero}" del tablero`,
  });

  return restantes;
}

// ============================================================================
// 3. CÓDIGOS QR ÚNICOS (PROMOCIONES CON DESCUENTO Y RESERVAS)
// ============================================================================

export async function listarQrsLocal(localId: string): Promise<CodigoQrJaku[]> {
  return leerJsonPrivado<CodigoQrJaku[]>(`negocios/${localId}/qrs.json`, []);
}

export async function generarQrPromoPublico(
  localId: string,
  entrada: EntradaGenerarQrPromoPublico
): Promise<CodigoQrJaku> {
  const local = await obtenerLocalVerificadoBasico(localId);
  if (!local || local.estado !== 'verificado') {
    throw new Error('Este negocio no está disponible para emitir QRs.');
  }

  const reels = await listarReelsLocal(localId, true);
  const reel = reels.find((r) => r.id === entrada.reel_id);
  if (!reel) {
    throw new Error('La promoción seleccionada ya no está activa.');
  }

  const actuales = await listarQrsLocal(localId);
  let codigo = generarCodigoCorto('P');
  while (actuales.some((q) => q.codigo === codigo)) {
    codigo = generarCodigoCorto('P');
  }

  const descuento =
    reel.tipo_descuento === 'total_porcentaje'
      ? null
      : reel.precio_regular !== null &&
          reel.precio_oferta !== null &&
          reel.precio_regular > reel.precio_oferta
        ? redondearDinero(reel.precio_regular - reel.precio_oferta)
        : null;

  const vigencia = evaluarVigenciaHorarioReel(reel);
  if (vigencia.expiradaPorFecha) {
    throw new Error('Esta promoción ya venció.');
  }

  const ahora = new Date();
  const expiraEn = reel.vigencia_hasta
    ? reel.vigencia_hasta
    : new Date(ahora.getTime() + 48 * 60 * 60 * 1000).toISOString();

  const nuevoQr: CodigoQrJaku = {
    id: crypto.randomUUID(),
    local_id: localId,
    codigo,
    tipo: 'promo',
    reel_id: reel.id,
    titulo_promo: reel.titulo,
    tipo_descuento: reel.tipo_descuento ?? (reel.precio_oferta !== null ? 'item_especifico' : null),
    descuento_porcentaje: reel.descuento_porcentaje ?? null,
    producto_id: reel.producto_id ?? null,
    producto_nombre: reel.producto_nombre ?? null,
    precio_oferta: reel.precio_oferta,
    precio_regular: reel.precio_regular,
    descuento_monto: descuento,
    reserva_id: null,
    cliente_nombre: entrada.cliente_nombre.trim(),
    cliente_telefono: entrada.cliente_telefono?.trim() || null,
    estado: 'pendiente',
    creado: ahora.toISOString(),
    expira_en: expiraEn,
    hora_inicio: reel.hora_inicio ?? null,
    hora_fin: reel.hora_fin ?? null,
    canjeado_en: null,
    canjeado_por: null,
    venta_id: null,
  };

  await guardarJsonPrivado(`negocios/${localId}/qrs.json`, [
    nuevoQr,
    ...actuales,
  ]);

  return nuevoQr;
}

export async function verificarOCanjearQr(
  ctx: ContextoNegocioAutenticado,
  codigoCrudo: string,
  accion: 'verificar' | 'canjear',
  ventaId?: string | null,
  itemAplicado?: { id?: string | null; nombre?: string | null }
): Promise<{
  qr: CodigoQrJaku;
  reservaActualizada?: ReservaLocal | null;
  mesaAsignada?: MesaLocal | null;
}> {
  const codigo = extraerCodigoDeTexto(codigoCrudo);
  const actuales = await listarQrsLocal(ctx.localId);
  const encontrado = actuales.find((q) => q.codigo.toUpperCase() === codigo);

  if (!encontrado) {
    throw new Error(
      `No encontramos el código "${codigo}" en este negocio. Verifica que pertenezca a este local.`
    );
  }

  if (encontrado.estado === 'canjeado') {
    throw new Error(
      `Este QR (${encontrado.codigo}) ya fue canjeado el ${new Date(
        encontrado.canjeado_en ?? encontrado.creado
      ).toLocaleString('es-PE')}.`
    );
  }
  if (encontrado.estado === 'cancelado') {
    throw new Error(`El código QR (${encontrado.codigo}) fue cancelado.`);
  }
  if (new Date(encontrado.expira_en).getTime() < Date.now()) {
    throw new Error(`El código QR (${encontrado.codigo}) ya venció.`);
  }

  if (accion === 'canjear' && encontrado.tipo === 'promo') {
    const vigenciaHorario = evaluarVigenciaHorarioReel({
      hora_inicio: encontrado.hora_inicio,
      hora_fin: encontrado.hora_fin,
      vigencia_hasta: encontrado.expira_en,
    });
    if (vigenciaHorario.tieneHorario && !vigenciaHorario.enHorarioAhora) {
      throw new Error(
        `Este cupón QR (${encontrado.codigo}) es válido únicamente de ${encontrado.hora_inicio} a ${encontrado.hora_fin}.`
      );
    }
  }

  if (accion === 'verificar') {
    return { qr: encontrado };
  }

  const ahora = new Date().toISOString();
  const actualizado: CodigoQrJaku = {
    ...encontrado,
    estado: 'canjeado',
    canjeado_en: ahora,
    canjeado_por: ctx.perfil.nombre,
    venta_id: ventaId ?? encontrado.venta_id,
    item_aplicado_id: itemAplicado?.id !== undefined ? itemAplicado.id : (encontrado.item_aplicado_id ?? null),
    item_aplicado_nombre: itemAplicado?.nombre !== undefined ? itemAplicado.nombre : (encontrado.item_aplicado_nombre ?? null),
  };

  await guardarJsonPrivado(
    `negocios/${ctx.localId}/qrs.json`,
    actuales.map((q) => (q.id === actualizado.id ? actualizado : q))
  );

  let reservaActualizada: ReservaLocal | null = null;
  let mesaAsignada: MesaLocal | null = null;

  if (encontrado.tipo === 'reserva' && encontrado.reserva_id) {
    const reservas = await listarReservasLocal(ctx.localId);
    const resObj = reservas.find((r) => r.id === encontrado.reserva_id);
    if (resObj) {
      const op = await obtenerOperativoLocal(ctx.localId);
      const mesaObjetivo =
        (resObj.mesa_id
          ? op.mesas.find((m) => m.id === resObj.mesa_id)
          : null) ?? op.mesas.find((m) => m.estado === 'libre') ?? null;

      if (mesaObjetivo) {
        const resOp = await actualizarMesaOModoLocal(ctx, {
          mesaId: mesaObjetivo.id,
          estado: 'ocupada',
        });
        mesaAsignada =
          resOp.mesas.find((m) => m.id === mesaObjetivo.id) ?? null;
      }

      reservaActualizada = {
        ...resObj,
        estado: 'llego',
        mesa_id: mesaAsignada?.id ?? resObj.mesa_id,
        mesa_numero: mesaAsignada?.numero ?? resObj.mesa_numero,
        actualizado: ahora,
      };
      await guardarJsonPrivado(
        `negocios/${ctx.localId}/reservas.json`,
        reservas.map((r) =>
          r.id === reservaActualizada?.id ? reservaActualizada : r
        )
      );
    }
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'qr',
    accion: 'canjear',
    entidadId: actualizado.id,
    detalle:
      actualizado.tipo === 'promo'
        ? `Canjeó QR de promo "${actualizado.titulo_promo ?? actualizado.codigo}" (${actualizado.cliente_nombre})`
        : `Validó QR de reserva ${actualizado.codigo} para ${actualizado.cliente_nombre}`,
  });

  return { qr: actualizado, reservaActualizada, mesaAsignada };
}

// ============================================================================
// 4. RESERVAS DESDE LA FICHA PÚBLICA Y GESTIÓN EN /MI-NEGOCIO
// ============================================================================

export async function listarReservasLocal(
  localId: string
): Promise<ReservaLocal[]> {
  return leerJsonPrivado<ReservaLocal[]>(`negocios/${localId}/reservas.json`, []);
}

export async function crearReservaPublicaLocal(
  localId: string,
  entrada: EntradaCrearReservaPublica
): Promise<{ reserva: ReservaLocal; qr: CodigoQrJaku }> {
  const local = await obtenerLocalVerificadoBasico(localId);
  if (!local || local.estado !== 'verificado') {
    throw new Error('Este establecimiento no está disponible para reservas.');
  }

  const operativo = await obtenerOperativoLocal(localId, local.categoria);
  if (operativo.config.local_lleno || !operativo.config.acepta_reservas) {
    throw new Error(
      'Este local pausó temporalmente las reservas porque está lleno o no acepta reservas en este momento.'
    );
  }

  const reservasActuales = await listarReservasLocal(localId);
  const telNormalizado = entrada.cliente_telefono.replace(/\D/g, '');
  if (telNormalizado.length >= 6) {
    const activasMismoTel = reservasActuales.filter(
      (r) =>
        r.cliente_telefono.replace(/\D/g, '') === telNormalizado &&
        (r.estado === 'pendiente' || r.estado === 'confirmada')
    );
    if (activasMismoTel.length >= 2) {
      throw new Error(
        'Ya tienes reservas activas en este local. Si cambiaste de planes, cancélala primero desde Mis Favoritos y Reservas.'
      );
    }
    const noAsistioCount = reservasActuales.filter(
      (r) =>
        r.cliente_telefono.replace(/\D/g, '') === telNormalizado &&
        r.estado === 'no_asistio'
    ).length;
    if (noAsistioCount >= 2) {
      throw new Error(
        'Tu número registra inasistencias previas en este local. Comunícate directamente por WhatsApp para coordinar.'
      );
    }
  }

  let mesaSeleccionada: MesaLocal | null = null;
  if (entrada.mesa_id) {
    const encontradaMesa = operativo.mesas.find((m) => m.id === entrada.mesa_id);
    if (!encontradaMesa) {
      throw new Error('La mesa elegida ya no existe.');
    }
    if (encontradaMesa.estado !== 'libre') {
      throw new Error(
        `${encontradaMesa.numero} ya fue ocupada o reservada. Elige otra mesa libre.`
      );
    }
    mesaSeleccionada = encontradaMesa;
  }

  const qrsActuales = await listarQrsLocal(localId);
  let codigo = generarCodigoCorto('R');
  while (qrsActuales.some((q) => q.codigo === codigo)) {
    codigo = generarCodigoCorto('R');
  }

  const ahora = new Date().toISOString();
  const reservaId = crypto.randomUUID();
  const fechaReservaMs = new Date(entrada.fecha_hora).getTime();
  const expiraMs = Number.isFinite(fechaReservaMs)
    ? Math.max(fechaReservaMs + 6 * 60 * 60 * 1000, Date.now() + 24 * 60 * 60 * 1000)
    : Date.now() + 48 * 60 * 60 * 1000;

  // Si escogió una mesa libre para las próximas 3 horas, la apartamos automáticamente en el tablero
  let apartarMesaAhora = false;
  if (
    mesaSeleccionada &&
    Number.isFinite(fechaReservaMs) &&
    fechaReservaMs - Date.now() <= 3 * 60 * 60 * 1000
  ) {
    apartarMesaAhora = true;
    const mesasActualizadas = operativo.mesas.map((m) =>
      m.id === mesaSeleccionada!.id
        ? { ...m, estado: 'reservada' as const, actualizado: ahora }
        : m
    );
    await guardarJsonPrivado<EstadoMesasArchivo>(
      `negocios/${localId}/operativo.json`,
      {
        iniciado: true,
        config: operativo.config,
        mesas: mesasActualizadas,
      }
    );
  }

  const nuevaReserva: ReservaLocal = {
    id: reservaId,
    local_id: localId,
    mesa_id: mesaSeleccionada?.id ?? null,
    mesa_numero: mesaSeleccionada?.numero ?? null,
    cliente_nombre: entrada.cliente_nombre.trim(),
    cliente_telefono: entrada.cliente_telefono.trim(),
    personas: entrada.personas,
    fecha_hora: entrada.fecha_hora,
    notas: entrada.notas?.trim() || null,
    estado: apartarMesaAhora ? 'confirmada' : 'pendiente',
    codigo_qr: codigo,
    creado: ahora,
    actualizado: ahora,
  };

  const nuevoQr: CodigoQrJaku = {
    id: crypto.randomUUID(),
    local_id: localId,
    codigo,
    tipo: 'reserva',
    reel_id: null,
    titulo_promo: `Reserva para ${entrada.personas} persona${entrada.personas === 1 ? '' : 's'}${
      mesaSeleccionada ? ` (${mesaSeleccionada.numero})` : ''
    }`,
    precio_oferta: null,
    precio_regular: null,
    descuento_monto: null,
    reserva_id: reservaId,
    cliente_nombre: entrada.cliente_nombre.trim(),
    cliente_telefono: entrada.cliente_telefono.trim(),
    estado: 'pendiente',
    creado: ahora,
    expira_en: new Date(expiraMs).toISOString(),
    canjeado_en: null,
    canjeado_por: null,
    venta_id: null,
  };

  await Promise.all([
    guardarJsonPrivado(`negocios/${localId}/reservas.json`, [
      nuevaReserva,
      ...reservasActuales,
    ]),
    guardarJsonPrivado(`negocios/${localId}/qrs.json`, [
      nuevoQr,
      ...qrsActuales,
    ]),
  ]);

  return { reserva: nuevaReserva, qr: nuevoQr };
}

export async function cancelarReservaPublicaLocal(
  localId: string,
  entrada: EntradaCancelarReservaPublica
): Promise<{ reserva: ReservaLocal; cancelacionTardia: boolean }> {
  const reservas = await listarReservasLocal(localId);
  const previa = reservas.find(
    (r) =>
      r.id === entrada.reserva_id &&
      r.codigo_qr?.toUpperCase() === entrada.codigo_qr.trim().toUpperCase()
  );

  if (!previa) {
    throw new Error('No se encontró la reserva con ese código.');
  }

  if (previa.estado === 'llego') {
    throw new Error('Esta reserva ya fue validada al llegar al local.');
  }
  if (previa.estado === 'cancelada') {
    return { reserva: previa, cancelacionTardia: false };
  }

  const fechaReservaMs = new Date(previa.fecha_hora).getTime();
  const minutosRestantes = Number.isFinite(fechaReservaMs)
    ? (fechaReservaMs - Date.now()) / (60 * 1000)
    : 999;
  const cancelacionTardia = minutosRestantes < 30;
  const ahora = new Date().toISOString();

  // Liberar mesa si estaba apartada como reservada
  if (previa.mesa_id) {
    const operativo = await obtenerOperativoLocal(localId);
    const mesa = operativo.mesas.find((m) => m.id === previa.mesa_id);
    if (mesa && mesa.estado === 'reservada') {
      await guardarJsonPrivado<EstadoMesasArchivo>(
        `negocios/${localId}/operativo.json`,
        {
          iniciado: true,
          config: operativo.config,
          mesas: operativo.mesas.map((m) =>
            m.id === mesa.id ? { ...m, estado: 'libre', actualizado: ahora } : m
          ),
        }
      );
    }
  }

  const motivoTexto = entrada.motivo?.trim()
    ? `Cancelada por cliente: ${entrada.motivo.trim()}`
    : cancelacionTardia
      ? 'Cancelada por cliente (< 30 min antes)'
      : 'Cancelada por cliente';

  const actualizada: ReservaLocal = {
    ...previa,
    estado: 'cancelada',
    notas: previa.notas ? `${previa.notas} · ${motivoTexto}` : motivoTexto,
    actualizado: ahora,
  };

  await guardarJsonPrivado(
    `negocios/${localId}/reservas.json`,
    reservas.map((r) => (r.id === actualizada.id ? actualizada : r))
  );

  if (previa.codigo_qr) {
    const qrs = await listarQrsLocal(localId);
    await guardarJsonPrivado(
      `negocios/${localId}/qrs.json`,
      qrs.map((q) =>
        q.codigo === previa.codigo_qr ? { ...q, estado: 'cancelado' } : q
      )
    );
  }

  await registrarAuditoriaLocal({
    localId,
    usuarioId: null,
    usuarioNombre: previa.cliente_nombre,
    usuarioRol: 'cliente_jaku',
    modulo: 'reservas',
    accion: 'estado',
    entidadId: previa.id,
    detalle: `${previa.cliente_nombre} canceló su reserva (${previa.codigo_qr})${
      previa.mesa_numero ? ` · ${previa.mesa_numero} liberada` : ''
    }${cancelacionTardia ? ' [tardía]' : ''}`,
  });

  return { reserva: actualizada, cancelacionTardia };
}

export async function sincronizarBilleteraCliente(entrada: {
  reservas: Array<{ localId: string; codigoQr: string }>;
  qrsPromo: Array<{ localId: string; codigoQr: string }>;
}): Promise<{
  reservas: Record<
    string,
    { estado: ReservaLocal['estado']; mesaNumero: string | null }
  >;
  qrsPromo: Record<
    string,
    {
      estado: CodigoQrJaku['estado'];
      canjeadoEn: string | null;
      expiraEn: string;
    }
  >;
}> {
  const localesIds = Array.from(
    new Set([
      ...entrada.reservas.map((r) => r.localId),
      ...entrada.qrsPromo.map((q) => q.localId),
    ])
  ).slice(0, 40);

  const mapaReservas: Record<
    string,
    { estado: ReservaLocal['estado']; mesaNumero: string | null }
  > = {};
  const mapaQrs: Record<
    string,
    {
      estado: CodigoQrJaku['estado'];
      canjeadoEn: string | null;
      expiraEn: string;
    }
  > = {};

  await Promise.all(
    localesIds.map(async (locId) => {
      const [resList, qrList] = await Promise.all([
        listarReservasLocal(locId),
        listarQrsLocal(locId),
      ]);

      for (const req of entrada.reservas) {
        if (req.localId !== locId) continue;
        const found = resList.find(
          (r) => r.codigo_qr?.toUpperCase() === req.codigoQr.toUpperCase()
        );
        if (found) {
          mapaReservas[`${locId}:${req.codigoQr.toUpperCase()}`] = {
            estado: found.estado,
            mesaNumero: found.mesa_numero,
          };
        }
      }

      for (const req of entrada.qrsPromo) {
        if (req.localId !== locId) continue;
        const found = qrList.find(
          (q) => q.codigo.toUpperCase() === req.codigoQr.toUpperCase()
        );
        if (found) {
          const vencido =
            found.estado === 'pendiente' &&
            new Date(found.expira_en).getTime() < Date.now();
          mapaQrs[`${locId}:${req.codigoQr.toUpperCase()}`] = {
            estado: vencido ? 'expirado' : found.estado,
            canjeadoEn: found.canjeado_en,
            expiraEn: found.expira_en,
          };
        }
      }
    })
  );

  return { reservas: mapaReservas, qrsPromo: mapaQrs };
}

export async function actualizarEstadoReservaLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaActualizarReservaLocal
): Promise<{ reserva: ReservaLocal; mesas: MesaLocal[] }> {
  const reservas = await listarReservasLocal(ctx.localId);
  const previa = reservas.find((r) => r.id === datos.reservaId);
  if (!previa) {
    throw new Error('Reserva no encontrada.');
  }

  let operativo = await obtenerOperativoLocal(ctx.localId);
  const mesaElegida = datos.mesa_id
    ? operativo.mesas.find((m) => m.id === datos.mesa_id) ?? null
    : previa.mesa_id
      ? operativo.mesas.find((m) => m.id === previa.mesa_id) ?? null
      : null;

  if (mesaElegida) {
    let estadoMesaObjetivo: EstadoMesaLocal = mesaElegida.estado;
    if (datos.estado === 'confirmada') estadoMesaObjetivo = 'reservada';
    if (datos.estado === 'llego') estadoMesaObjetivo = 'ocupada';
    if (datos.estado === 'cancelada' || datos.estado === 'no_asistio') {
      estadoMesaObjetivo = 'libre';
    }
    if (estadoMesaObjetivo !== mesaElegida.estado) {
      const resOp = await actualizarMesaOModoLocal(ctx, {
        mesaId: mesaElegida.id,
        estado: estadoMesaObjetivo,
      });
      operativo = resOp;
    }
  }

  const actualizada: ReservaLocal = {
    ...previa,
    estado: datos.estado,
    mesa_id: mesaElegida?.id ?? previa.mesa_id,
    mesa_numero: mesaElegida?.numero ?? previa.mesa_numero,
    actualizado: new Date().toISOString(),
  };

  await guardarJsonPrivado(
    `negocios/${ctx.localId}/reservas.json`,
    reservas.map((r) => (r.id === actualizada.id ? actualizada : r))
  );

  // Sincronizar estado de QR si llegó o se canceló
  if (actualizada.codigo_qr) {
    const qrs = await listarQrsLocal(ctx.localId);
    const qrObj = qrs.find((q) => q.codigo === actualizada.codigo_qr);
    if (qrObj && qrObj.estado === 'pendiente') {
      const nuevoEstadoQr =
        datos.estado === 'llego'
          ? 'canjeado'
          : datos.estado === 'cancelada' || datos.estado === 'no_asistio'
            ? 'cancelado'
            : null;
      if (nuevoEstadoQr) {
        await guardarJsonPrivado(
          `negocios/${ctx.localId}/qrs.json`,
          qrs.map((q) =>
            q.id === qrObj.id
              ? {
                  ...q,
                  estado: nuevoEstadoQr,
                  canjeado_en:
                    nuevoEstadoQr === 'canjeado'
                      ? new Date().toISOString()
                      : q.canjeado_en,
                  canjeado_por:
                    nuevoEstadoQr === 'canjeado'
                      ? ctx.perfil.nombre
                      : q.canjeado_por,
                }
              : q
          )
        );
      }
    }
  }

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'reservas',
    accion: 'estado',
    entidadId: actualizada.id,
    detalle: `Actualizó reserva de ${actualizada.cliente_nombre} a "${actualizada.estado}"${
      actualizada.mesa_numero ? ` (${actualizada.mesa_numero})` : ''
    }`,
  });

  return { reserva: actualizada, mesas: operativo.mesas };
}

// ============================================================================
// 5. VENTAS (POS RÁPIDO), HISTORIAL DE VENTAS Y CAJA DIARIA
// ============================================================================

export async function obtenerVentasYCajaLocal(
  localId: string
): Promise<EstadoVentasArchivo> {
  return leerJsonPrivado<EstadoVentasArchivo>(
    `negocios/${localId}/ventas.json`,
    { ventas: [], cajas: [] }
  );
}

export async function registrarVentaOCajaLocal(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaRegistrarVentaLocal
): Promise<{
  venta?: VentaLocal;
  caja?: CajaDiariaLocal;
  ventas: VentaLocal[];
  cajas: CajaDiariaLocal[];
}> {
  const actual = await obtenerVentasYCajaLocal(ctx.localId);
  const ahora = new Date().toISOString();

  if (datos.accion === 'abrir_caja') {
    const yaAbierta = actual.cajas.find((c) => c.estado === 'abierta');
    if (yaAbierta) {
      throw new Error('Ya hay una caja abierta actualmente.');
    }
    const nuevaCaja: CajaDiariaLocal = {
      id: crypto.randomUUID(),
      local_id: ctx.localId,
      estado: 'abierta',
      monto_inicial: redondearDinero(datos.monto_inicial ?? 0),
      monto_cierre_reportado: null,
      notas: datos.notas?.trim() || null,
      abierta_por: ctx.perfil.nombre,
      cerrada_por: null,
      abierta_en: ahora,
      cerrada_en: null,
    };
    const cajasNuevas = [nuevaCaja, ...actual.cajas];
    await guardarJsonPrivado(`negocios/${ctx.localId}/ventas.json`, {
      ventas: actual.ventas,
      cajas: cajasNuevas,
    });
    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'caja',
      accion: 'crear',
      entidadId: nuevaCaja.id,
      detalle: `Abrió caja diaria con monto inicial S/ ${nuevaCaja.monto_inicial.toFixed(2)}`,
    });
    return { caja: nuevaCaja, ventas: actual.ventas, cajas: cajasNuevas };
  }

  if (datos.accion === 'cerrar_caja') {
    const cajaAbierta = actual.cajas.find((c) => c.estado === 'abierta');
    if (!cajaAbierta) {
      throw new Error('No hay ninguna caja abierta para cerrar.');
    }
    const cajaCerrada: CajaDiariaLocal = {
      ...cajaAbierta,
      estado: 'cerrada',
      monto_cierre_reportado:
        datos.monto_cierre_reportado !== undefined
          ? redondearDinero(datos.monto_cierre_reportado)
          : null,
      notas: datos.notas?.trim() || cajaAbierta.notas,
      cerrada_por: ctx.perfil.nombre,
      cerrada_en: ahora,
    };
    const cajasNuevas = actual.cajas.map((c) =>
      c.id === cajaCerrada.id ? cajaCerrada : c
    );
    await guardarJsonPrivado(`negocios/${ctx.localId}/ventas.json`, {
      ventas: actual.ventas,
      cajas: cajasNuevas,
    });
    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'caja',
      accion: 'estado',
      entidadId: cajaCerrada.id,
      detalle: `Cerró caja diaria${
        cajaCerrada.monto_cierre_reportado !== null
          ? ` (reportado: S/ ${cajaCerrada.monto_cierre_reportado.toFixed(2)})`
          : ''
      }`,
    });
    return { caja: cajaCerrada, ventas: actual.ventas, cajas: cajasNuevas };
  }

  // Acción: Registrar venta POS
  const itemsEntrada = datos.items ?? [];
  if (itemsEntrada.length === 0) {
    throw new Error('Agrega al menos un producto o servicio para cobrar.');
  }

  const items: ItemVentaLocal[] = itemsEntrada.map((it) => ({
    producto_id: it.producto_id ?? null,
    nombre: it.nombre.trim(),
    cantidad: it.cantidad,
    precio_unitario: redondearDinero(it.precio_unitario),
    subtotal: redondearDinero(it.cantidad * it.precio_unitario),
  }));

  const subtotal = redondearDinero(
    items.reduce((acc, it) => acc + it.subtotal, 0)
  );

  let descuentoQr = 0;
  let qrCanjeado: CodigoQrJaku | null = null;
  const ventaId = crypto.randomUUID();

  if (datos.codigo_qr && datos.codigo_qr.trim() !== '') {
    const resQr = await verificarOCanjearQr(
      ctx,
      datos.codigo_qr,
      'canjear',
      ventaId,
      {
        id: datos.item_descontado_id ?? null,
        nombre: datos.item_descontado_nombre ?? null,
      }
    );
    qrCanjeado = resQr.qr;
    if (qrCanjeado.tipo === 'promo') {
      if (
        qrCanjeado.tipo_descuento === 'total_porcentaje' &&
        qrCanjeado.descuento_porcentaje
      ) {
        descuentoQr = redondearDinero(
          (subtotal * qrCanjeado.descuento_porcentaje) / 100
        );
      } else if (
        qrCanjeado.tipo_descuento === 'item_especifico' &&
        (datos.item_descontado_id || datos.item_descontado_nombre)
      ) {
        const itemEncontrado = items.find(
          (it) =>
            (datos.item_descontado_id &&
              it.producto_id === datos.item_descontado_id) ||
            (datos.item_descontado_nombre &&
              it.nombre.toLowerCase() ===
                datos.item_descontado_nombre.toLowerCase())
        );
        const precioBaseItem = itemEncontrado
          ? itemEncontrado.precio_unitario
          : subtotal;

        if (
          qrCanjeado.precio_regular !== null &&
          qrCanjeado.precio_oferta !== null &&
          qrCanjeado.precio_regular > qrCanjeado.precio_oferta
        ) {
          descuentoQr = redondearDinero(
            qrCanjeado.precio_regular - qrCanjeado.precio_oferta
          );
        } else if (qrCanjeado.descuento_porcentaje) {
          descuentoQr = redondearDinero(
            (precioBaseItem * qrCanjeado.descuento_porcentaje) / 100
          );
        } else if (qrCanjeado.descuento_monto) {
          descuentoQr = qrCanjeado.descuento_monto;
        }
      } else if (qrCanjeado.descuento_monto) {
        descuentoQr = qrCanjeado.descuento_monto;
      }
    }
  }

  const descuento = redondearDinero(
    Math.min(subtotal, Math.max(0, (datos.descuento_extra ?? 0) + descuentoQr))
  );
  const total = redondearDinero(Math.max(0, subtotal - descuento));

  let mesaNumero: string | null = null;
  if (datos.mesa_id) {
    const op = await obtenerOperativoLocal(ctx.localId);
    const mesaObj = op.mesas.find((m) => m.id === datos.mesa_id);
    if (mesaObj) {
      mesaNumero = mesaObj.numero;
      if (mesaObj.estado === 'libre' || mesaObj.estado === 'reservada') {
        await actualizarMesaOModoLocal(ctx, {
          mesaId: mesaObj.id,
          estado: 'ocupada',
        });
      }
    }
  }

  const cajaActiva = actual.cajas.find((c) => c.estado === 'abierta');
  const consecutivo = actual.ventas.length + 1;
  const numeroTicket = `V-${String(consecutivo).padStart(4, '0')}`;

  const nuevaVenta: VentaLocal = {
    id: ventaId,
    local_id: ctx.localId,
    numero_ticket: numeroTicket,
    items,
    subtotal,
    descuento,
    total,
    metodo_pago: datos.metodo_pago,
    origen: qrCanjeado ? 'jaku_qr' : datos.origen,
    codigo_qr_id: qrCanjeado?.id ?? null,
    codigo_qr: qrCanjeado?.codigo ?? null,
    mesa_id: datos.mesa_id ?? null,
    mesa_numero: mesaNumero,
    cliente_nombre:
      datos.cliente_nombre?.trim() || qrCanjeado?.cliente_nombre || null,
    vendedor_nombre: ctx.perfil.nombre,
    caja_id: cajaActiva?.id ?? null,
    item_descontado_id:
      datos.item_descontado_id ?? qrCanjeado?.item_aplicado_id ?? null,
    item_descontado_nombre:
      datos.item_descontado_nombre ?? qrCanjeado?.item_aplicado_nombre ?? null,
    estado: 'completada',
    creado: ahora,
  };

  const ventasNuevas = [nuevaVenta, ...actual.ventas].slice(0, 500);
  await guardarJsonPrivado(`negocios/${ctx.localId}/ventas.json`, {
    ventas: ventasNuevas,
    cajas: actual.cajas,
  });

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'ventas',
    accion: 'crear',
    entidadId: nuevaVenta.id,
    detalle: `Registró venta ${nuevaVenta.numero_ticket} por S/ ${nuevaVenta.total.toFixed(
      2
    )} (${nuevaVenta.metodo_pago}${
      nuevaVenta.origen === 'jaku_qr' ? ' · Cliente Jaku QR' : ''
    })`,
    datosNuevos: {
      total: nuevaVenta.total,
      origen: nuevaVenta.origen,
      codigo_qr: nuevaVenta.codigo_qr,
    },
  });

  return { venta: nuevaVenta, ventas: ventasNuevas, cajas: actual.cajas };
}

export async function anularVentaLocal(
  ctx: ContextoNegocioAutenticado,
  ventaId: string
): Promise<VentaLocal[]> {
  const actual = await obtenerVentasYCajaLocal(ctx.localId);
  const previa = actual.ventas.find((v) => v.id === ventaId);
  if (!previa) {
    throw new Error('Venta no encontrada.');
  }
  if (previa.estado === 'anulada') {
    return actual.ventas;
  }

  const ventasNuevas = actual.ventas.map((v) =>
    v.id === ventaId ? { ...v, estado: 'anulada' as const } : v
  );
  await guardarJsonPrivado(`negocios/${ctx.localId}/ventas.json`, {
    ventas: ventasNuevas,
    cajas: actual.cajas,
  });

  await registrarAuditoriaLocal({
    localId: ctx.localId,
    usuarioId: ctx.perfil.id,
    usuarioNombre: ctx.perfil.nombre,
    usuarioRol: ctx.rolNegocio,
    modulo: 'ventas',
    accion: 'anular',
    entidadId: ventaId,
    detalle: `Anuló el ticket ${previa.numero_ticket} (S/ ${previa.total.toFixed(2)})`,
  });

  return ventasNuevas;
}

// ============================================================================
// 6. CONTROL DE HORARIO Y ASISTENCIA DE TRABAJADORES
// ============================================================================

export async function listarAsistenciaLocal(
  localId: string
): Promise<AsistenciaTrabajadorLocal[]> {
  return leerJsonPrivado<AsistenciaTrabajadorLocal[]>(
    `negocios/${localId}/asistencia.json`,
    []
  );
}

export async function registrarAsistenciaTrabajador(
  ctx: ContextoNegocioAutenticado,
  datos: EntradaAsistenciaTrabajador
): Promise<AsistenciaTrabajadorLocal[]> {
  const trabajadores = await listarTrabajadoresLocal(ctx.localId);
  const trabajador = trabajadores.find((t) => t.id === datos.trabajador_id);
  if (!trabajador) {
    throw new Error('Trabajador no encontrado en este negocio.');
  }

  const actuales = await listarAsistenciaLocal(ctx.localId);
  const ahoraIso = new Date().toISOString();
  const fechaHoy = obtenerFechaLimaHoy();
  const enTurno = actuales.find(
    (a) => a.trabajador_id === trabajador.id && a.estado === 'en_turno'
  );

  let nuevaLista: AsistenciaTrabajadorLocal[];
  if (datos.accion === 'entrada') {
    if (enTurno) {
      throw new Error(`${trabajador.nombre} ya tiene un turno iniciado.`);
    }
    const registro: AsistenciaTrabajadorLocal = {
      id: crypto.randomUUID(),
      local_id: ctx.localId,
      trabajador_id: trabajador.id,
      trabajador_nombre: trabajador.nombre,
      trabajador_dni: trabajador.dni ?? null,
      fecha: fechaHoy,
      hora_entrada: ahoraIso,
      hora_salida: null,
      estado: 'en_turno',
    };
    nuevaLista = [registro, ...actuales].slice(0, 300);

    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'asistencia',
      accion: 'crear',
      entidadId: registro.id,
      detalle: `Marcó entrada de turno para ${trabajador.nombre}`,
    });
  } else {
    if (!enTurno) {
      throw new Error(`${trabajador.nombre} no tiene un turno abierto.`);
    }
    nuevaLista = actuales.map((a) =>
      a.id === enTurno.id
        ? { ...a, hora_salida: ahoraIso, estado: 'finalizado' as const }
        : a
    );
    await registrarAuditoriaLocal({
      localId: ctx.localId,
      usuarioId: ctx.perfil.id,
      usuarioNombre: ctx.perfil.nombre,
      usuarioRol: ctx.rolNegocio,
      modulo: 'asistencia',
      accion: 'actualizar',
      entidadId: enTurno.id,
      detalle: `Marcó salida de turno para ${trabajador.nombre}`,
    });
  }

  await guardarJsonPrivado(`negocios/${ctx.localId}/asistencia.json`, nuevaLista);
  return nuevaLista;
}

// ============================================================================
// 7. MÉTRICAS CONSOLIDADAS POR NEGOCIO PARA EL PANEL SUPER ADMIN / SEDE
// ============================================================================

export interface MetricasOperativasNegocio {
  productosCount: number;
  topsCount: number;
  reelsCount: number;
  qrGenerados: number;
  qrCanjeados: number;
  reservasTotal: number;
  reservasLlegaron: number;
  ventasCount: number;
  ventasJakuCount: number;
  ingresosTotales: number;
}

export async function obtenerMetricasOperativasNegocio(
  localId: string
): Promise<MetricasOperativasNegocio> {
  const [productos, reels, qrs, reservas, ventasData] = await Promise.all([
    listarProductosLocal(localId, false),
    listarReelsLocal(localId, false),
    listarQrsLocal(localId),
    listarReservasLocal(localId),
    obtenerVentasYCajaLocal(localId),
  ]);

  const ventasValidas = ventasData.ventas.filter((v) => v.estado === 'completada');

  return {
    productosCount: productos.length,
    topsCount: productos.filter((p) => p.es_top).length,
    reelsCount: reels.filter((r) => r.activo).length,
    qrGenerados: qrs.length,
    qrCanjeados: qrs.filter((q) => q.estado === 'canjeado').length,
    reservasTotal: reservas.length,
    reservasLlegaron: reservas.filter((r) => r.estado === 'llego').length,
    ventasCount: ventasValidas.length,
    ventasJakuCount: ventasValidas.filter((v) => v.origen === 'jaku_qr').length,
    ingresosTotales: redondearDinero(
      ventasValidas.reduce((acc, v) => acc + v.total, 0)
    ),
  };
}

// ============================================================================
// 8. RESEÑAS DE CLIENTES (CON VERIFICACIÓN DE VISITA POR QR JAKU)
// ============================================================================

export async function listarResenasLocal(localId: string): Promise<ResenaLocal[]> {
  return leerJsonPrivado<ResenaLocal[]>(`negocios/${localId}/resenas.json`, []);
}

export async function crearResenaPublicaLocal(
  localId: string,
  entrada: EntradaCrearResenaPublica
): Promise<ResenaLocal> {
  const local = await obtenerLocalVerificadoBasico(localId);
  if (!local || local.estado !== 'verificado') {
    throw new Error('Este negocio no está disponible para recibir reseñas.');
  }

  const codigoIngresado = entrada.codigo_qr
    ? extraerCodigoDeTexto(entrada.codigo_qr)
    : null;
  let verificadoJaku = false;

  if (codigoIngresado) {
    const qrs = await listarQrsLocal(localId);
    const encontrado = qrs.find((q) => q.codigo === codigoIngresado);
    if (encontrado && encontrado.estado === 'canjeado') {
      verificadoJaku = true;
    }
  }

  const nueva: ResenaLocal = {
    id: crypto.randomUUID(),
    local_id: localId,
    autor_nombre: entrada.autor_nombre.trim(),
    calificacion: Math.min(5, Math.max(1, Math.round(entrada.calificacion))),
    comentario: entrada.comentario.trim(),
    verificado_jaku: verificadoJaku,
    codigo_qr: verificadoJaku ? codigoIngresado : null,
    creado: new Date().toISOString(),
  };

  const actuales = await listarResenasLocal(localId);
  await guardarJsonPrivado(
    `negocios/${localId}/resenas.json`,
    [nueva, ...actuales].slice(0, 120)
  );

  await registrarAuditoriaLocal({
    localId,
    usuarioId: null,
    usuarioNombre: nueva.autor_nombre,
    usuarioRol: 'cliente_jaku',
    modulo: 'resenas',
    accion: 'crear',
    entidadId: nueva.id,
    detalle: `Publicó reseña (${nueva.calificacion}★${verificadoJaku ? ' · Visita verificada QR' : ''})`,
  });

  return nueva;
}
