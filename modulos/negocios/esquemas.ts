import { z } from 'zod';
import { CATEGORIAS_LOCAL } from '@/compartido/constantes/huamanga';

export const TIPOS_PRODUCTO_LOCAL = [
  'platillo',
  'servicio',
  'producto',
  'bebida',
  'combo',
] as const;

export const TIPOS_REEL_LOCAL = ['reel', 'oferta', 'top'] as const;

export const ROLES_NEGOCIO = [
  'propietario',
  'gerente',
  'editor_catalogo',
  'operador',
] as const;

export const esquemaProductoLocal = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(100, 'Máximo 100 caracteres.'),
  tipo: z.enum(TIPOS_PRODUCTO_LOCAL),
  descripcion: z
    .string()
    .trim()
    .max(400, 'La descripción no debe superar 400 caracteres.')
    .nullable()
    .optional(),
  precio: z.coerce
    .number()
    .finite()
    .min(0, 'El precio no puede ser negativo.')
    .max(10000, 'El precio es demasiado alto.'),
  imagen_url: z
    .string()
    .trim()
    .url('URL de imagen inválida.')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
      message: 'Solo se permiten URLs http o https.',
    })
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  es_top: z.boolean().default(false),
  disponible: z.boolean().default(true),
  orden: z.coerce.number().int().min(0).max(999).default(0),
});

export const esquemaActualizarProductoLocal = esquemaProductoLocal.partial();

export type EntradaProductoLocal = z.infer<typeof esquemaProductoLocal>;
export type EntradaActualizarProductoLocal = z.infer<
  typeof esquemaActualizarProductoLocal
>;
export type EntradaReelLocal = z.infer<typeof esquemaReelLocal>;
export type EntradaActualizarReelLocal = z.infer<
  typeof esquemaActualizarReelLocal
>;
export type EntradaTrabajadorLocal = z.infer<typeof esquemaTrabajadorLocal>;
export type EntradaActualizarTrabajadorLocal = z.infer<
  typeof esquemaActualizarTrabajadorLocal
>;
export type EntradaActualizarNegocioPropio = z.infer<
  typeof esquemaActualizarNegocioPropio
>;

export const esquemaReelLocal = z.object({
  titulo: z
    .string()
    .trim()
    .min(2, 'El título debe tener al menos 2 caracteres.')
    .max(90, 'Máximo 90 caracteres.'),
  descripcion: z
    .string()
    .trim()
    .max(300, 'Máximo 300 caracteres.')
    .nullable()
    .optional(),
  tipo: z.enum(TIPOS_REEL_LOCAL).default('oferta'),
  media_url: z
    .string()
    .trim()
    .url('Debes subir o indicar una URL válida para el reel o imagen.')
    .refine((u) => u.startsWith('https://') || u.startsWith('http://'), {
      message: 'Solo se permiten URLs http o https.',
    }),
  media_tipo: z.enum(['imagen', 'video']).default('imagen'),
  precio_oferta: z.coerce
    .number()
    .finite()
    .min(0)
    .max(10000)
    .nullable()
    .optional(),
  precio_regular: z.coerce
    .number()
    .finite()
    .min(0)
    .max(10000)
    .nullable()
    .optional(),
  vigencia_hasta: z
    .string()
    .trim()
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  hora_inicio: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora de inicio inválida (HH:MM).')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  hora_fin: z
    .string()
    .trim()
    .regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Hora de fin inválida (HH:MM).')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  tipo_descuento: z
    .enum(['item_especifico', 'total_porcentaje', 'total_fijo'])
    .nullable()
    .optional(),
  descuento_porcentaje: z.coerce
    .number()
    .min(1, 'El porcentaje debe ser al menos 1%.')
    .max(100, 'El porcentaje no puede superar 100%.')
    .nullable()
    .optional(),
  producto_id: z.string().nullable().optional(),
  producto_nombre: z.string().trim().max(100).nullable().optional(),
  activo: z.boolean().default(true),
  orden: z.coerce.number().int().min(0).max(999).default(0),
});

export const esquemaActualizarReelLocal = esquemaReelLocal.partial();

export const esquemaTrabajadorLocal = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, 'El nombre debe tener al menos 2 caracteres.')
      .max(80),
    dni: z
      .string()
      .trim()
      .regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos numéricos.')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    email: z
      .string()
      .trim()
      .email('Ingresa un correo electrónico válido.')
      .optional()
      .or(z.literal('').transform(() => undefined)),
    cargo: z
      .string()
      .trim()
      .min(2, 'Indica el cargo (ej. Cocinero, Cajero, Marketing).')
      .max(60),
    rol_negocio: z.enum(['gerente', 'editor_catalogo', 'operador']),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres.')
      .max(72)
      .optional(),
    activo: z.boolean().default(true),
  })
  .refine((d) => Boolean(d.dni || d.email), {
    message: 'Ingresa el DNI de 8 dígitos o un correo electrónico válido.',
    path: ['dni'],
  });

export const esquemaActualizarTrabajadorLocal = z.object({
  nombre: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(80).optional(),
  dni: z
    .string()
    .trim()
    .regex(/^\d{8}$/, 'El DNI debe tener exactamente 8 dígitos numéricos.')
    .nullable()
    .optional()
    .or(z.literal('').transform(() => null)),
  email: z.string().trim().email('Ingresa un correo electrónico válido.').optional(),
  cargo: z.string().trim().min(2, 'Mínimo 2 caracteres.').max(60).optional(),
  rol_negocio: z.enum(['gerente', 'editor_catalogo', 'operador']).optional(),
  activo: z.boolean().optional(),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(72)
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

export const esquemaActualizarNegocioPropio = z.object({
  descripcion: z.string().trim().max(800).nullable().optional(),
  telefono: z.string().trim().max(25).nullable().optional(),
  precio_ref: z.coerce.number().finite().min(1).max(2000).optional(),
  direccion: z.string().trim().min(5).max(200).optional(),
  referencia: z.string().trim().max(200).nullable().optional(),
  lat: z.coerce.number().min(-14).max(-12).optional(),
  lng: z.coerce.number().min(-75).max(-73).optional(),
  horarios: z
    .array(
      z.object({
        dia: z.coerce.number().int().min(0).max(6),
        abre: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
        cierra: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/),
      })
    )
    .optional(),
});

export const esquemaAsignarAccesoNegocioAdmin = z.object({
  local_id: z.string().uuid('Local inválido.'),
  nombre: z.string().trim().min(2, 'Ingresa el nombre del propietario o encargado.').max(80),
  email: z.string().trim().email('Ingresa un correo válido.'),
  password: z
    .string()
    .min(8, 'La contraseña independiente debe tener al menos 8 caracteres.')
    .max(72),
});

export const esquemaRegistroNuevoNegocio = z.object({
  nombreNegocio: z
    .string()
    .trim()
    .min(2, 'El nombre comercial es obligatorio.')
    .max(120),
  categoria: z.enum(CATEGORIAS_LOCAL),
  precio_ref: z.coerce.number().finite().min(1, 'Indica el precio referencial por persona.').max(2000),
  direccion: z
    .string()
    .trim()
    .min(5, 'Indica la dirección completa en Huamanga.')
    .max(200),
  referencia: z.string().trim().max(200).nullable().optional(),
  telefono: z.string().trim().max(25).nullable().optional(),
  descripcion: z.string().trim().max(800).nullable().optional(),
  lat: z.coerce.number().min(-14).max(-12),
  lng: z.coerce.number().min(-75).max(-73),
  nombrePropietario: z.string().trim().min(2, 'Ingresa tu nombre.').max(80),
  email: z.string().trim().email('Ingresa un correo válido para acceder a tu panel.'),
  password: z
    .string()
    .min(8, 'La contraseña independiente debe tener al menos 8 caracteres.')
    .max(72),
  confirmarPassword: z.string().min(8),
  aceptoTerminos: z.boolean().refine((v) => v === true, {
    message: 'Debes aceptar los términos y condiciones.',
  }),
}).refine((d) => d.password === d.confirmarPassword, {
  message: 'Las contraseñas no coinciden.',
  path: ['confirmarPassword'],
});

// ============================================================================
// ESQUEMAS OPERATIVOS: FOTOS, MESAS, RESERVAS, QR PROMOS, VENTAS, CAJA Y HORARIO
// ============================================================================

export const esquemaActualizarFotosNegocio = z.object({
  fotos: z
    .array(
      z.object({
        url: z
          .string()
          .trim()
          .refine(
            (u) =>
              u.startsWith('https://') ||
              u.startsWith('http://') ||
              u.startsWith('data:image/'),
            { message: 'URL de foto inválida.' }
          ),
        orden: z.coerce.number().int().min(0).max(50).optional(),
      })
    )
    .max(8, 'Puedes subir hasta 8 fotos del establecimiento.'),
});

export const esquemaCrearMesaLocal = z.object({
  numero: z.string().trim().min(1, 'Indica el nombre o número de mesa.').max(30),
  capacidad: z.coerce.number().int().min(1).max(30).default(4),
  zona: z.string().trim().max(40).nullable().optional(),
});

export const esquemaActualizarMesaLocal = z.object({
  mesaId: z.string().min(1).optional(),
  numero: z.string().trim().min(1).max(30).optional(),
  capacidad: z.coerce.number().int().min(1).max(30).optional(),
  zona: z.string().trim().max(40).nullable().optional(),
  estado: z.enum(['libre', 'ocupada', 'reservada']).optional(),
  local_lleno: z.boolean().optional(),
  acepta_reservas: z.boolean().optional(),
  mensaje_estado: z.string().trim().max(120).nullable().optional(),
  referencia: z.string().trim().max(200).nullable().optional(),
  titulo_vitrina: z.string().trim().max(90).nullable().optional(),
  subtitulo_vitrina: z.string().trim().max(180).nullable().optional(),
});

export const esquemaCrearReservaPublica = z.object({
  cliente_nombre: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre completo.')
    .max(80),
  cliente_telefono: z
    .string()
    .trim()
    .min(6, 'Ingresa un número de contacto válido.')
    .max(20),
  personas: z.coerce.number().int().min(1).max(20).default(2),
  fecha_hora: z.string().trim().min(8, 'Elige la fecha y hora de tu reserva.'),
  mesa_id: z.string().trim().max(80).nullable().optional(),
  notas: z.string().trim().max(240).nullable().optional(),
});

export const esquemaCancelarReservaPublica = z.object({
  reserva_id: z.string().min(1, 'Reserva inválida.'),
  codigo_qr: z.string().trim().min(4, 'Código de reserva inválido.').max(40),
  motivo: z.string().trim().max(200).nullable().optional(),
});

export const esquemaActualizarReservaLocal = z.object({
  reservaId: z.string().min(1),
  estado: z.enum(['pendiente', 'confirmada', 'llego', 'no_asistio', 'cancelada']),
  mesa_id: z.string().nullable().optional(),
});

export const esquemaGenerarQrPromoPublico = z.object({
  reel_id: z.string().min(1, 'Promoción inválida.'),
  cliente_nombre: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre para emitir el QR.')
    .max(80),
  cliente_telefono: z.string().trim().max(20).nullable().optional(),
});

export const esquemaValidarOCanjearQr = z.object({
  codigo: z.string().trim().min(4, 'Ingresa o escanea un código QR válido.').max(120),
  accion: z.enum(['verificar', 'canjear']).default('verificar'),
  item_aplicado_id: z.string().nullable().optional(),
  item_aplicado_nombre: z.string().trim().max(120).nullable().optional(),
});

export const esquemaRegistrarVentaLocal = z.object({
  accion: z.enum(['venta', 'abrir_caja', 'cerrar_caja']).default('venta'),
  items: z
    .array(
      z.object({
        producto_id: z.string().nullable().optional(),
        nombre: z.string().trim().min(1).max(120),
        cantidad: z.coerce.number().int().min(1).max(99),
        precio_unitario: z.coerce.number().finite().min(0).max(10000),
      })
    )
    .optional(),
  descuento_extra: z.coerce.number().finite().min(0).max(10000).default(0),
  metodo_pago: z.enum(['efectivo', 'yape', 'plin', 'tarjeta']).default('efectivo'),
  origen: z.enum(['mostrador', 'jaku_qr']).default('mostrador'),
  codigo_qr: z.string().trim().nullable().optional(),
  mesa_id: z.string().nullable().optional(),
  cliente_nombre: z.string().trim().max(80).nullable().optional(),
  item_descontado_id: z.string().nullable().optional(),
  item_descontado_nombre: z.string().trim().max(120).nullable().optional(),
  monto_inicial: z.coerce.number().finite().min(0).max(50000).optional(),
  monto_cierre_reportado: z.coerce.number().finite().min(0).max(100000).optional(),
  notas: z.string().trim().max(200).nullable().optional(),
});

export const esquemaAsistenciaTrabajador = z.object({
  trabajador_id: z.string().min(1, 'Selecciona al trabajador.'),
  accion: z.enum(['entrada', 'salida']),
});

export const esquemaCrearResenaPublica = z.object({
  autor_nombre: z
    .string()
    .trim()
    .min(2, 'Ingresa tu nombre para publicar tu reseña.')
    .max(80),
  calificacion: z.coerce.number().int().min(1).max(5),
  comentario: z
    .string()
    .trim()
    .min(6, 'Cuéntanos brevemente tu experiencia (mínimo 6 caracteres).')
    .max(400),
  codigo_qr: z.string().trim().max(30).nullable().optional(),
});

export type EntradaActualizarFotosNegocio = z.infer<
  typeof esquemaActualizarFotosNegocio
>;
export type EntradaCrearMesaLocal = z.infer<typeof esquemaCrearMesaLocal>;
export type EntradaActualizarMesaLocal = z.infer<
  typeof esquemaActualizarMesaLocal
>;
export type EntradaCrearReservaPublica = z.infer<
  typeof esquemaCrearReservaPublica
>;
export type EntradaCancelarReservaPublica = z.infer<
  typeof esquemaCancelarReservaPublica
>;
export type EntradaActualizarReservaLocal = z.infer<
  typeof esquemaActualizarReservaLocal
>;
export type EntradaGenerarQrPromoPublico = z.infer<
  typeof esquemaGenerarQrPromoPublico
>;
export type EntradaValidarOCanjearQr = z.infer<typeof esquemaValidarOCanjearQr>;
export type EntradaRegistrarVentaLocal = z.infer<
  typeof esquemaRegistrarVentaLocal
>;
export type EntradaAsistenciaTrabajador = z.infer<
  typeof esquemaAsistenciaTrabajador
>;
export type EntradaCrearResenaPublica = z.infer<
  typeof esquemaCrearResenaPublica
>;
