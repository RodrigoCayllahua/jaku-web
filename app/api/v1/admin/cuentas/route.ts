import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  crearCuentaAdminSistema,
  listarCuentasSistema,
} from '@/modulos/admin/cuentasServicio';
import { verificarAdminAutenticado } from '@/modulos/admin/servicio';

const esquemaCrearCuenta = z.object({
  nombre: z.string().trim().min(2, 'Ingresa el nombre completo.').max(80),
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z
    .string()
    .min(8, 'La contraseña debe tener al menos 8 caracteres.')
    .max(72),
  rol: z.enum(['superadmin', 'admin_sede']).default('admin_sede'),
  sedeId: z.string().trim().nullable().optional(),
});

export async function GET() {
  const auth = await verificarAdminAutenticado();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  try {
    const cuentas = await listarCuentasSistema();
    return respuestaExitoApi({ cuentas }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_LISTAR_CUENTAS',
      error instanceof Error
        ? error.message
        : 'No se pudieron cargar las cuentas del sistema.',
      500
    );
  }
}

export async function POST(request: NextRequest) {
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

  const validacion = esquemaCrearCuenta.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos de la cuenta.',
      400
    );
  }

  try {
    const cuenta = await crearCuentaAdminSistema(validacion.data);
    return respuestaExitoApi({ ok: true, cuenta }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_CREAR_CUENTA',
      error instanceof Error ? error.message : 'No se pudo crear la cuenta.',
      400
    );
  }
}
