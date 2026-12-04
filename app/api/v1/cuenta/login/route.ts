import { NextResponse, type NextRequest } from 'next/server';
import {
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import { esquemaLoginUsuario } from '@/modulos/cuentas/esquemas';
import {
  crearClienteAuthParaRequest,
  listarFavoritosIdsUsuario,
  resolverPerfilUsuario,
} from '@/modulos/cuentas/servicio';

export async function POST(request: NextRequest) {
  if (!tieneSupabasePublico()) {
    return respuestaErrorApi(
      'AUTH_NO_DISPONIBLE',
      'El servicio de cuentas requiere conexión a Supabase.',
      503
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaLoginUsuario.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Credenciales inválidas.',
      400
    );
  }

  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);
  const cookiesParaEscribir: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const supabase = crearClienteAuthParaRequest(
    request.cookies,
    cookiesParaEscribir
  );

  const { data, error } = await supabase.auth.signInWithPassword({
    email: validacion.data.email,
    password: validacion.data.password,
  });

  if (error || !data.user) {
    const msg = (error?.message ?? '').toLowerCase();
    if (msg.includes('email not confirmed')) {
      return respuestaErrorApi(
        'EMAIL_NO_CONFIRMADO',
        'Confirma tu correo electrónico antes de iniciar sesión.',
        401
      );
    }
    return respuestaErrorApi(
      'CREDENCIALES_INVALIDAS',
      'Correo o contraseña incorrectos.',
      401
    );
  }

  const perfil = await resolverPerfilUsuario(data.user);
  if (perfil.estado === 'suspendido') {
    await supabase.auth.signOut();
    return respuestaErrorApi(
      'CUENTA_SUSPENDIDA',
      'Tu cuenta se encuentra suspendida temporalmente.',
      403
    );
  }

  const favoritosIds = await listarFavoritosIdsUsuario(data.user.id);

  const response = NextResponse.json(
    {
      ok: true,
      accessToken: data.session?.access_token ?? null,
      perfil,
      favoritosIds,
    },
    { status: 200 }
  );

  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });

  return response;
}
