import { NextResponse, type NextRequest } from 'next/server';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  COOKIE_DEMO_ADMIN,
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

  const emailNormalizado = validacion.data.email.trim().toLowerCase();
  const nombreLimpio = validacion.data.nombre.trim();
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

  const ahora = new Date().toISOString();

  // Si tenemos service_role (entorno servidor), creamos el usuario ya confirmado
  // para que el cliente inicie sesión inmediatamente sin quedar bloqueado por SMTP.
  if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    const { data: creado, error: createError } = await admin.auth.admin.createUser({
      email: emailNormalizado,
      password: validacion.data.password,
      email_confirm: true,
      user_metadata: {
        nombre: nombreLimpio,
        acepto_terminos_en: ahora,
      },
      app_metadata: {
        rol: 'usuario',
        estado: 'activo',
      },
    });

    if (createError || !creado.user) {
      const msg = (createError?.message ?? '').toLowerCase();
      if (
        msg.includes('already registered') ||
        msg.includes('already exists') ||
        msg.includes('already been registered')
      ) {
        return respuestaErrorApi(
          'CORREO_YA_REGISTRADO',
          'Ya existe una cuenta registrada con este correo electrónico.',
          409
        );
      }
      return respuestaErrorApi(
        'ERROR_REGISTRO',
        createError?.message ?? 'No se pudo completar el registro.',
        400
      );
    }

    if (await tablaSistemaExiste('perfil_usuario')) {
      await admin.from('perfil_usuario').upsert(
        {
          id: creado.user.id,
          nombre: nombreLimpio,
          email: emailNormalizado,
          rol: 'usuario',
          estado: 'activo',
          acepto_terminos_en: ahora,
        },
        { onConflict: 'id' }
      );
    }

    const { data: loginData, error: loginError } =
      await supabase.auth.signInWithPassword({
        email: emailNormalizado,
        password: validacion.data.password,
      });

    if (loginError || !loginData.user || !loginData.session) {
      return respuestaErrorApi(
        'ERROR_LOGIN_POST_REGISTRO',
        'Tu cuenta fue creada, pero no pudimos abrir sesión automáticamente. Intenta iniciar sesión.',
        400
      );
    }

    const perfil = await resolverPerfilUsuario(loginData.user);
    const favoritosIds = await listarFavoritosIdsUsuario(loginData.user.id);

    const response = NextResponse.json(
      {
        ok: true,
        requiereConfirmacion: false,
        accessToken: loginData.session.access_token,
        perfil,
        favoritosIds,
      },
      { status: 201 }
    );

    cookiesParaEscribir.forEach(({ name, value, options }) => {
      response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
    });
    response.cookies.set(
      'jaku_token',
      '',
      opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
    );
    response.cookies.set(
      COOKIE_DEMO_ADMIN,
      '',
      opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
    );

    return response;
  }

  const origin = request.nextUrl.origin;
  const { data, error } = await supabase.auth.signUp({
    email: emailNormalizado,
    password: validacion.data.password,
    options: {
      emailRedirectTo: `${origin}/acceso`,
      data: {
        nombre: nombreLimpio,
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
  response.cookies.set(
    'jaku_token',
    '',
    opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
  );
  response.cookies.set(
    COOKIE_DEMO_ADMIN,
    '',
    opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
  );

  return response;
}
