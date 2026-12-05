import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { actualizarCuentaAdminSistema } from '@/modulos/admin/cuentasServicio';
import { verificarAdminAutenticado } from '@/modulos/admin/servicio';

const esquemaActualizarCuenta = z.object({
  nombre: z.string().trim().min(2).max(80).optional(),
  rol: z.enum(['superadmin', 'admin', 'admin_sede', 'propietario']).optional(),
  sedeId: z.string().trim().nullable().optional(),
  estado: z.enum(['activo', 'suspendido']).optional(),
  password: z
    .string()
    .min(8, 'La nueva contraseña debe tener al menos 8 caracteres.')
    .max(72)
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  const auth = await verificarAdminAutenticado();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaActualizarCuenta.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de actualización inválidos.',
      400
    );
  }

  const { id } = await context.params;
  try {
    const cuenta = await actualizarCuentaAdminSistema({
      targetUserId: id,
      actorUserId: auth.perfil.id,
      ...validacion.data,
    });
    return respuestaExitoApi({ ok: true, cuenta }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZAR_CUENTA',
      error instanceof Error ? error.message : 'No se pudo actualizar la cuenta.',
      400
    );
  }
}
