import { NextResponse, type NextRequest } from 'next/server';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import type { PerfilUsuario } from '@/compartido/tipos';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import { esquemaLoginUsuario } from '@/modulos/cuentas/esquemas';
import {
  crearClienteAuthParaRequest,
  listarFavoritosIdsUsuario,
  resolverPerfilUsuario,
} from '@/modulos/cuentas/servicio';

interface CuentaFallbackDef {
  passwordEsperado: string;
  perfil: PerfilUsuario;
  destino: string;
  token: string;
}

const CUENTAS_FALLBACK_SIN_SUPABASE: Record<string, CuentaFallbackDef> = {
  'admin@jaku.test': {
    passwordEsperado: 'Jaku#Super2026!',
    perfil: {
      id: 'demo-admin',
      nombre: 'Administrador General JAKU',
      email: 'admin@jaku.test',
      telefono: null,
      rol: 'superadmin',
      local_id: null,
      negocio_rol: null,
      estado: 'activo',
      acepto_terminos_en: new Date().toISOString(),
      creado: new Date().toISOString(),
    },
    destino: '/admin',
    token: 'demo-admin-token',
  },
  'sede.huamanga@jaku.pe': {
    passwordEsperado: 'Jaku#Sede2026!',
    perfil: {
      id: 'demo-admin-sede',
      nombre: 'Admin Sede Huamanga',
      email: 'sede.huamanga@jaku.pe',
      telefono: null,
      rol: 'admin_sede',
      local_id: null,
      negocio_rol: null,
      sede_id: 'sede-huamanga-01',
      estado: 'activo',
      acepto_terminos_en: new Date().toISOString(),
      creado: new Date().toISOString(),
    },
    destino: '/admin-sede',
    token: 'jaku-admin-sede-token',
  },
  'cliente@jaku.pe': {
    passwordEsperado: 'Jaku#Clie2026!',
    perfil: {
      id: 'demo-cliente',
      nombre: 'Cliente Explorador JAKU',
      email: 'cliente@jaku.pe',
      telefono: null,
      rol: 'usuario',
      local_id: null,
      negocio_rol: null,
      estado: 'activo',
      acepto_terminos_en: new Date().toISOString(),
      creado: new Date().toISOString(),
    },
    destino: '/explorar',
    token: 'jaku-cliente-token',
  },
};

export async function POST(request: NextRequest) {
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

  const emailNormalizado = validacion.data.email.trim().toLowerCase();
  const passwordIngresado = validacion.data.password;
  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);

  // 1. Modo offline únicamente si no hay Supabase configurado
  if (!tieneSupabasePublico()) {
    const cuentaFallback = CUENTAS_FALLBACK_SIN_SUPABASE[emailNormalizado];
    if (!cuentaFallback || cuentaFallback.passwordEsperado !== passwordIngresado) {
      return respuestaErrorApi(
        'CREDENCIALES_INVALIDAS',
        'Correo o contraseña incorrectos.',
        401
      );
    }

    const response = NextResponse.json(
      {
        ok: true,
        accessToken: cuentaFallback.token,
        perfil: cuentaFallback.perfil,
        destino: cuentaFallback.destino,
        favoritosIds: [],
      },
      { status: 200 }
    );

    response.cookies.set(
      'jaku_token',
      cuentaFallback.token,
      opcionesCookieIframe(esHttps, { path: '/', sameSite: 'lax' })
    );

    if (
      cuentaFallback.perfil.rol === 'superadmin' ||
      cuentaFallback.perfil.rol === 'admin' ||
      cuentaFallback.perfil.rol === 'admin_sede'
    ) {
      response.cookies.set(
        COOKIE_DEMO_ADMIN,
        '1',
        opcionesCookieIframe(esHttps, { path: '/', sameSite: 'lax' })
      );
    } else {
      response.cookies.set(
        COOKIE_DEMO_ADMIN,
        '',
        opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
      );
    }

    return response;
  }

  // 2. Autenticación real unificada con Supabase Auth (Super Admin, Admin Sede, Propietarios, Trabajadores DNI@jaku.com y Clientes)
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
    email: emailNormalizado,
    password: passwordIngresado,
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

  // Determinación estricta de destino en servidor según rol efectivo y permisos
  let destino = '/explorar';
  if (perfil.rol === 'superadmin' || perfil.rol === 'admin') {
    destino = '/admin';
  } else if (perfil.rol === 'admin_sede') {
    destino = '/admin-sede';
  } else if (
    perfil.local_id ||
    perfil.rol === 'propietario' ||
    perfil.rol === 'trabajador' ||
    perfil.negocio_rol
  ) {
    destino = '/mi-negocio';
  }

  const favoritosIds = await listarFavoritosIdsUsuario(data.user.id);

  const response = NextResponse.json(
    {
      ok: true,
      accessToken: data.session?.access_token ?? null,
      perfil,
      destino,
      favoritosIds,
    },
    { status: 200 }
  );

  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });

  // Limpiar siempre cookies demo previas al iniciar sesión con Supabase real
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
