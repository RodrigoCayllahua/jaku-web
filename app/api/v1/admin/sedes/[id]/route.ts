import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { actualizarSedeOperativa } from '@/modulos/admin/cuentasServicio';
import { verificarAdminAutenticado } from '@/modulos/admin/servicio';

const esquemaActualizarSede = z.object({
  nombre: z.string().trim().min(3).max(120).optional(),
  ciudad: z.string().trim().min(2).max(80).optional(),
  zona: z.string().trim().max(200).optional(),
  adminEmail: z.string().trim().email('Correo inválido.').optional(),
  estado: z.enum(['activa', 'suspendida']).optional(),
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

  const validacion = esquemaActualizarSede.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Datos de sede inválidos.',
      400
    );
  }

  const { id } = await context.params;
  try {
    const sede = await actualizarSedeOperativa(id, validacion.data);
    if (!sede) {
      return respuestaErrorApi('SEDE_NO_ENCONTRADA', 'Sede no encontrada.', 404);
    }
    return respuestaExitoApi({ ok: true, sede }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_ACTUALIZAR_SEDE',
      error instanceof Error ? error.message : 'No se pudo actualizar la sede.',
      400
    );
  }
}
