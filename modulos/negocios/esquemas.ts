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
