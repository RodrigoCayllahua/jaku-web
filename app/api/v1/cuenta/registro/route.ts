import { NextResponse, type NextRequest } from 'next/server';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabaseAdmin,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import { tablaSistemaExiste } from '@/compartido/supabase/almacenSistema';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import { esquemaRegistroUsuario } from '@/modulos/cuentas/esquemas';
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

  const validacion = esquemaRegistroUsuario.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos ingresados.',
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

  const origin = request.nextUrl.origin;
  const ahora = new Date().toISOString();

  const { data, error } = await supabase.auth.signUp({
    email: validacion.data.email,
    password: validacion.data.password,
    options: {
      emailRedirectTo: `${origin}/acceso`,
      data: {
        nombre: validacion.data.nombre,
        acepto_terminos_en: ahora,
      },
    },
  });

  if (error) {
    const msg = error.message.toLowerCase();
    if (msg.includes('already registered') || msg.includes('already exists')) {
      return respuestaErrorApi(
        'CORREO_YA_REGISTRADO',
        'Ya existe una cuenta registrada con este correo electrónico.',
        409
      );
    }
    return respuestaErrorApi('ERROR_REGISTRO', error.message, 400);
  }

  if (!data.user) {
    return respuestaErrorApi(
      'ERROR_REGISTRO',
      'No se pudo completar el registro.',
      400
    );
  }

  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    await admin.auth.admin.updateUserById(data.user.id, {
      app_metadata: {
        ...(data.user.app_metadata ?? {}),
        rol: 'usuario',
        estado: 'activo',
      },
    });

    if (await tablaSistemaExiste('perfil_usuario')) {
      await admin.from('perfil_usuario').upsert(
        {
          id: data.user.id,
          nombre: validacion.data.nombre,
          email: validacion.data.email.toLowerCase(),
          rol: 'usuario',
          estado: 'activo',
          acepto_terminos_en: ahora,
        },
        { onConflict: 'id' }
      );
    }
  }

  if (!data.session) {
    return NextResponse.json(
      {
        ok: true,
        requiereConfirmacion: true,
        mensaje:
          'Te enviamos un enlace de verificación a tu correo. Confírmalo para iniciar sesión.',
      },
      { status: 201 }
    );
  }

  const perfil = await resolverPerfilUsuario(data.user);
  const favoritosIds = await listarFavoritosIdsUsuario(data.user.id);

  const response = NextResponse.json(
    {
      ok: true,
      requiereConfirmacion: false,
      accessToken: data.session.access_token,
      perfil,
      favoritosIds,
    },
    { status: 201 }
  );

  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });

  return response;
}
