import type { NextRequest } from 'next/server';
import { tieneSupabasePublico } from '@/compartido/supabase/config';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { esquemaRecuperarPassword } from '@/modulos/cuentas/esquemas';
import { crearClienteAuthParaRequest } from '@/modulos/cuentas/servicio';

export async function POST(request: NextRequest) {
  if (!tieneSupabasePublico()) {
    return respuestaErrorApi(
      'AUTH_NO_DISPONIBLE',
      'El servicio de recuperación requiere conexión a Supabase.',
      503
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaRecuperarPassword.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Correo inválido.',
      400
    );
  }

  const supabase = crearClienteAuthParaRequest(request.cookies, []);
  const origin = request.nextUrl.origin;

  await supabase.auth.resetPasswordForEmail(validacion.data.email, {
    redirectTo: `${origin}/cuenta/restablecer`,
  });

  // Respuesta genérica para evitar enumeración de correos
  return respuestaExitoApi(
    {
      ok: true,
      mensaje:
        'Si el correo está registrado en JAKU, recibirás un enlace para restablecer tu contraseña en unos minutos.',
    },
    200
  );
}
