import { z } from 'zod';

export const esquemaRegistroUsuario = z
  .object({
    nombre: z
      .string()
      .trim()
      .min(2, 'Ingresa tu nombre completo (mínimo 2 caracteres).')
      .max(80, 'El nombre no puede superar 80 caracteres.'),
    email: z
      .string()
      .trim()
      .email('Ingresa un correo electrónico válido.')
      .max(120),
    password: z
      .string()
      .min(8, 'La contraseña debe tener al menos 8 caracteres.')
      .max(72, 'La contraseña no debe superar 72 caracteres.'),
    confirmarPassword: z
      .string()
      .min(8, 'Confirma tu contraseña.'),
    aceptoTerminos: z
      .boolean()
      .refine((v) => v === true, {
        message: 'Debes aceptar los Términos de uso y la Política de privacidad.',
      }),
  })
  .refine((data) => data.password === data.confirmarPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarPassword'],
  });

export const esquemaLoginUsuario = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z.string().min(1, 'Ingresa tu contraseña.'),
});

export const esquemaActualizarPerfilUsuario = z.object({
  nombre: z
    .string()
    .trim()
    .min(2, 'El nombre debe tener al menos 2 caracteres.')
    .max(80, 'El nombre no puede superar 80 caracteres.'),
  telefono: z
    .string()
    .trim()
    .max(20, 'El teléfono no puede superar 20 caracteres.')
    .nullable()
    .optional(),
});

export const esquemaRecuperarPassword = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
});

export const esquemaRestablecerPassword = z
  .object({
    password: z
      .string()
      .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
      .max(72),
    confirmarPassword: z.string().min(8, 'Confirma la nueva contraseña.'),
  })
  .refine((d) => d.password === d.confirmarPassword, {
    message: 'Las contraseñas no coinciden.',
    path: ['confirmarPassword'],
  });

export const esquemaToggleFavorito = z.object({
  localId: z.string().uuid('Identificador de local inválido.'),
});
