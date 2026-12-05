import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { z } from 'zod';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabaseAdmin,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import type { PerfilAdmin } from '@/compartido/tipos';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import { listarLocalesAdmin } from '@/modulos/admin/servicio';
import { resolverPerfilUsuario } from '@/modulos/cuentas/servicio';

const esquemaLogin = z.object({
  email: z.string().trim().email('Ingresa un correo electrónico válido.'),
  password: z.string().min(1, 'Ingresa tu contraseña.'),
});

export async function POST(request: NextRequest) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Cuerpo JSON inválido.', 400);
  }

  const validacion = esquemaLogin.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Credenciales inválidas.',
      400
    );
  }

  const emailNormalizado = validacion.data.email.trim().toLowerCase();
  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);

  if (!tieneSupabasePublico()) {
    if (
      emailNormalizado !== 'admin@jaku.test' ||
      validacion.data.password !== 'Jaku#Super2026!'
    ) {
      return respuestaErrorApi(
        'CREDENCIALES_INVALIDAS',
        'Correo o contraseña incorrectos.',
        401
      );
    }

    const perfilDemo: PerfilAdmin = {
      id: 'demo-admin',
      nombre: 'Administrador General JAKU',
      rol: 'superadmin',
    };
    const localesDemo = await listarLocalesAdmin();
    const res = NextResponse.json(
      {
        ok: true,
        demo: true,
        accessToken: 'demo-admin-token',
        perfil: perfilDemo,
        locales: localesDemo,
      },
      { status: 200 }
    );
    res.cookies.set(
      COOKIE_DEMO_ADMIN,
      '1',
      opcionesCookieIframe(esHttps, { path: '/', sameSite: 'lax' })
    );
    return res;
  }

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

  const cookiesParaEscribir: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach((c) => cookiesParaEscribir.push(c));
      },
    },
  });

  const { data, error } = await supabase.auth.signInWithPassword({
    email: emailNormalizado,
    password: validacion.data.password,
  });

  if (error || !data.user) {
    const msg = error?.message ?? '';
    if (msg.toLowerCase().includes('email not confirmed')) {
      return respuestaErrorApi(
        'EMAIL_NO_CONFIRMADO',
        'Debes confirmar tu correo electrónico en Supabase antes de ingresar.',
        401
      );
    }
    return respuestaErrorApi(
      'CREDENCIALES_INVALIDAS',
      'Correo o contraseña incorrectos.',
      401
    );
  }

  const perfilUsuario = await resolverPerfilUsuario(data.user);
  if (perfilUsuario.estado === 'suspendido') {
    await supabase.auth.signOut();
    return respuestaErrorApi(
      'CUENTA_SUSPENDIDA',
      'Esta cuenta administrativa se encuentra suspendida.',
      403
    );
  }

  let perfil: PerfilAdmin | null = null;

  if (
    perfilUsuario.rol === 'superadmin' ||
    perfilUsuario.rol === 'admin' ||
    perfilUsuario.rol === 'admin_sede'
  ) {
    perfil = {
      id: perfilUsuario.id,
      nombre: perfilUsuario.nombre,
      rol: perfilUsuario.rol,
    };
  } else if (tieneSupabaseAdmin()) {
    const admin = crearClienteSupabaseAdmin();
    const res = await admin
      .from('perfil_admin')
      .select('id, nombre, rol')
      .eq('id', data.user.id)
      .maybeSingle();
    if (res.data) {
      perfil = res.data as PerfilAdmin;
    }
  }

  if (!perfil) {
    await supabase.auth.signOut();
    return respuestaErrorApi(
      'NO_AUTORIZADO',
      'Esta cuenta no tiene permisos de administrador.',
      403
    );
  }

  const locales = await listarLocalesAdmin();

  const response = NextResponse.json(
    {
      ok: true,
      accessToken: data.session?.access_token ?? null,
      perfil,
      locales,
    },
    { status: 200 }
  );
  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });
  response.cookies.set(
    COOKIE_DEMO_ADMIN,
    '',
    opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
  );
  response.cookies.set(
    'jaku_token',
    '',
    opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
  );

  return response;
}
