export type EstadoLocal = 'borrador' | 'verificado' | 'oculto';

export type RangoPresupuesto = 1 | 2 | 3;

export type TipoEvento = 'vista' | 'como_llegar' | 'compartir';

export type DiaSemana = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export type RolUsuario =
  | 'usuario'
  | 'propietario'
  | 'trabajador'
  | 'admin'
  | 'superadmin'
  | 'admin_sede';

export type EstadoCuenta = 'activo' | 'suspendido';

export type RolNegocio =
  | 'propietario'
  | 'gerente'
  | 'editor_catalogo'
  | 'operador';

export type TipoProductoLocal =
  | 'platillo'
  | 'servicio'
  | 'producto'
  | 'bebida'
  | 'combo';

export type TipoReelLocal = 'reel' | 'oferta' | 'top';

export type MediaTipoReel = 'imagen' | 'video';

export type ModuloAuditoriaLocal =
  | 'catalogo'
  | 'reels'
  | 'trabajadores'
  | 'negocio'
  | 'acceso'
  | 'fotos'
  | 'mesas'
  | 'reservas'
  | 'ventas'
  | 'caja'
  | 'asistencia'
  | 'qr'
  | 'resenas';

export type AccionAuditoriaLocal =
  | 'crear'
  | 'actualizar'
  | 'eliminar'
  | 'estado'
  | 'login'
  | 'canjear'
  | 'anular';

export interface Horario {
  id: string;
  local_id: string;
  dia: DiaSemana;
  abre: string;
  cierra: string;
}

export interface HorarioItem {
  dia: DiaSemana;
  abre: string;
  cierra: string;
}

export interface Foto {
  id: string;
  local_id: string;
  url: string;
  orden: number;
}

export interface ProductoLocal {
  id: string;
  local_id: string;
  nombre: string;
  tipo: TipoProductoLocal;
  descripcion: string | null;
  precio: number;
  imagen_url: string | null;
  es_top: boolean;
  disponible: boolean;
  orden: number;
  creado: string;
  actualizado: string;
}

export type TipoDescuentoOferta =
  | 'item_especifico'
  | 'total_porcentaje'
  | 'total_fijo';

export interface ReelLocal {
  id: string;
  local_id: string;
  titulo: string;
  descripcion: string | null;
  tipo: TipoReelLocal;
  media_url: string;
  media_tipo: MediaTipoReel;
  precio_oferta: number | null;
  precio_regular: number | null;
  vigencia_hasta: string | null;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  tipo_descuento?: TipoDescuentoOferta | null;
  descuento_porcentaje?: number | null;
  producto_id?: string | null;
  producto_nombre?: string | null;
  activo: boolean;
  orden: number;
  creado: string;
  actualizado: string;
}

export interface TrabajadorLocal {
  id: string;
  local_id: string;
  usuario_id: string | null;
  nombre: string;
  dni?: string | null;
  email: string;
  cargo: string;
  rol_negocio: RolNegocio;
  activo: boolean;
  creado: string;
  actualizado: string;
}

export interface SedeOperativa {
  id: string;
  nombre: string;
  ciudad: string;
  zona: string;
  adminEmail: string;
  estado: 'activa' | 'suspendida';
  creado: string;
}

export interface CuentaSistemaResumen {
  id: string;
  nombre: string;
  email: string;
  rol: RolUsuario;
  estado: EstadoCuenta;
  sedeId?: string | null;
  sedeNombre?: string | null;
  localId?: string | null;
  localNombre?: string | null;
  negocioRol?: RolNegocio | null;
  creado: string;
}

export interface AuditoriaLocal {
  id: string;
  local_id: string;
  usuario_id: string | null;
  usuario_nombre: string;
  usuario_rol: string;
  modulo: ModuloAuditoriaLocal;
  accion: AccionAuditoriaLocal;
  entidad_id: string | null;
  detalle: string;
  datos_previos: Record<string, unknown> | null;
  datos_nuevos: Record<string, unknown> | null;
  fecha: string;
}

export interface PerfilAdmin {
  id: string;
  nombre: string;
  rol: string;
}

export interface PerfilUsuario {
  id: string;
  nombre: string;
  email: string;
  telefono: string | null;
  rol: RolUsuario;
  local_id: string | null;
  negocio_rol: RolNegocio | null;
  sede_id?: string | null;
  estado: EstadoCuenta;
  acepto_terminos_en: string | null;
  creado: string;
}

export interface Evento {
  id: string;
  local_id: string;
  tipo: TipoEvento;
  fecha: string;
}

export interface LocalBase {
  id: string;
  nombre: string;
  slug: string;
  categoria: string;
  descripcion: string | null;
  precio_ref: number;
  rango: RangoPresupuesto;
  direccion: string;
  telefono: string | null;
  estado: EstadoLocal;
  actualizado: string;
}

export interface LocalBusqueda extends LocalBase {
  lat: number;
  lng: number;
  distancia_metros: number | null;
  foto_principal: string | null;
  horarios: HorarioItem[];
}

export type EstadoMesaLocal = 'libre' | 'ocupada' | 'reservada';

export interface MesaLocal {
  id: string;
  local_id: string;
  numero: string;
  capacidad: number;
  zona: string | null;
  estado: EstadoMesaLocal;
  actualizado: string;
}

export interface ConfigOperativaLocal {
  local_lleno: boolean;
  acepta_reservas: boolean;
  mensaje_estado: string | null;
  referencia?: string | null;
  titulo_vitrina?: string | null;
  subtitulo_vitrina?: string | null;
}

export type EstadoReservaLocal =
  | 'pendiente'
  | 'confirmada'
  | 'llego'
  | 'no_asistio'
  | 'cancelada';

export interface ReservaLocal {
  id: string;
  local_id: string;
  mesa_id: string | null;
  mesa_numero: string | null;
  cliente_nombre: string;
  cliente_telefono: string;
  personas: number;
  fecha_hora: string;
  notas: string | null;
  estado: EstadoReservaLocal;
  codigo_qr: string | null;
  creado: string;
  actualizado: string;
}

export type TipoCodigoQrJaku = 'promo' | 'reserva';
export type EstadoCodigoQrJaku = 'pendiente' | 'canjeado' | 'expirado' | 'cancelado';

export interface CodigoQrJaku {
  id: string;
  local_id: string;
  codigo: string;
  tipo: TipoCodigoQrJaku;
  reel_id: string | null;
  titulo_promo: string | null;
  tipo_descuento?: TipoDescuentoOferta | null;
  descuento_porcentaje?: number | null;
  producto_id?: string | null;
  producto_nombre?: string | null;
  precio_oferta: number | null;
  precio_regular: number | null;
  descuento_monto: number | null;
  reserva_id: string | null;
  cliente_nombre: string;
  cliente_telefono: string | null;
  estado: EstadoCodigoQrJaku;
  creado: string;
  expira_en: string;
  hora_inicio?: string | null;
  hora_fin?: string | null;
  canjeado_en: string | null;
  canjeado_por: string | null;
  venta_id: string | null;
  item_aplicado_id?: string | null;
  item_aplicado_nombre?: string | null;
}

export type MetodoPagoVenta = 'efectivo' | 'yape' | 'plin' | 'tarjeta';
export type OrigenVentaLocal = 'mostrador' | 'jaku_qr';

export interface ItemVentaLocal {
  producto_id: string | null;
  nombre: string;
  cantidad: number;
  precio_unitario: number;
  subtotal: number;
  descuento_unitario?: number;
}

export interface VentaLocal {
  id: string;
  local_id: string;
  numero_ticket: string;
  items: ItemVentaLocal[];
  subtotal: number;
  descuento: number;
  total: number;
  metodo_pago: MetodoPagoVenta;
  origen: OrigenVentaLocal;
  codigo_qr_id: string | null;
  codigo_qr: string | null;
  mesa_id: string | null;
  mesa_numero: string | null;
  cliente_nombre: string | null;
  vendedor_nombre: string;
  caja_id: string | null;
  item_descontado_id?: string | null;
  item_descontado_nombre?: string | null;
  estado: 'completada' | 'anulada';
  creado: string;
}

export interface CajaDiariaLocal {
  id: string;
  local_id: string;
  estado: 'abierta' | 'cerrada';
  monto_inicial: number;
  monto_cierre_reportado: number | null;
  notas: string | null;
  abierta_por: string;
  cerrada_por: string | null;
  abierta_en: string;
  cerrada_en: string | null;
}

export interface AsistenciaTrabajadorLocal {
  id: string;
  local_id: string;
  trabajador_id: string;
  trabajador_nombre: string;
  trabajador_dni: string | null;
  fecha: string;
  hora_entrada: string;
  hora_salida: string | null;
  estado: 'en_turno' | 'finalizado';
}

export interface ResenaLocal {
  id: string;
  local_id: string;
  autor_nombre: string;
  calificacion: number;
  comentario: string;
  verificado_jaku: boolean;
  codigo_qr: string | null;
  creado: string;
}

export interface MesaPublicaResumen {
  id: string;
  numero: string;
  capacidad: number;
  zona: string | null;
  estado: EstadoMesaLocal;
}

export interface DisponibilidadLocalPublica {
  usaMesas: boolean;
  usaPos: boolean;
  localLleno: boolean;
  aceptaReservas: boolean;
  mesasLibres: number;
  totalMesas: number;
  mesas?: MesaPublicaResumen[];
  mensajeEstado: string | null;
  referencia?: string | null;
  tituloVitrina?: string | null;
  subtituloVitrina?: string | null;
}

export interface LocalDetalle extends LocalBase {
  lat: number;
  lng: number;
  referencia?: string | null;
  fotos: Foto[];
  horarios: Horario[];
  productos?: ProductoLocal[];
  reels?: ReelLocal[];
  resenas?: ResenaLocal[];
  disponibilidad?: DisponibilidadLocalPublica;
}

export type OrdenCatalogo = 'cercania' | 'precio_asc' | 'precio_desc' | 'recientes';

export interface FiltrosCatalogo {
  q?: string;
  precioMax?: number;
  rango?: RangoPresupuesto;
  categoria?: string;
  lat?: number;
  lng?: number;
  radioMetros?: number;
  orden?: OrdenCatalogo;
  pagina?: number;
  limite?: number;
}

export interface ApiErrorPayload {
  error: {
    codigo: string;
    mensaje: string;
  };
}

export interface RespuestaPaginadaLocales {
  locales: LocalBusqueda[];
  pagina: number;
  limite: number;
  hayMas: boolean;
}
