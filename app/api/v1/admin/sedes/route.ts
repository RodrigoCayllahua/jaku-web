import type { NextRequest } from 'next/server';
import { z } from 'zod';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  crearSedeOperativa,
  listarSedesOperativas,
} from '@/modulos/admin/cuentasServicio';
import { verificarAdminAutenticado } from '@/modulos/admin/servicio';

const esquemaCrearSede = z.object({
  nombre: z
    .string()
    .trim()
    .min(3, 'El nombre de la sede debe tener al menos 3 caracteres.')
    .max(120),
  ciudad: z
    .string()
    .trim()
    .min(2, 'Indica la ciudad o provincia.')
    .max(80),
  zona: z.string().trim().max(200).optional().default('Cobertura Distrital'),
  adminEmail: z
    .string()
    .trim()
    .email('Ingresa un correo válido para el Administrador de Sede.'),
  adminNombre: z.string().trim().max(80).optional(),
  adminPassword: z
    .string()
    .min(8, 'La contraseña del Admin de Sede debe tener al menos 8 caracteres.')
    .max(72)
    .optional()
    .or(z.literal('').transform(() => undefined)),
});

export async function GET() {
  const auth = await verificarAdminAutenticado();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  try {
    const sedes = await listarSedesOperativas();
    return respuestaExitoApi({ sedes }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_LISTAR_SEDES',
      error instanceof Error ? error.message : 'No se pudieron cargar las sedes.',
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

  const validacion = esquemaCrearSede.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos de la sede.',
      400
    );
  }

  try {
    const sede = await crearSedeOperativa(validacion.data);
    return respuestaExitoApi({ ok: true, sede }, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_CREAR_SEDE',
      error instanceof Error ? error.message : 'No se pudo crear la sede.',
      400
    );
  }
}
