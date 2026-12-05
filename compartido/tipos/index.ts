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
  | 'acceso';

export type AccionAuditoriaLocal =
  | 'crear'
  | 'actualizar'
  | 'eliminar'
  | 'estado'
  | 'login';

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

export interface LocalDetalle extends LocalBase {
  lat: number;
  lng: number;
  fotos: Foto[];
  horarios: Horario[];
  productos?: ProductoLocal[];
  reels?: ReelLocal[];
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
