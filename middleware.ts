import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
} from '@/compartido/supabase/config';

function crearRespuestaErrorJson(
  codigo: string,
  mensaje: string,
  status: number
): NextResponse {
  return NextResponse.json(
    { error: { codigo, mensaje } },
    { status }
  );
}

export async function middleware(request: NextRequest): Promise<NextResponse> {
  const { pathname, search } = request.nextUrl;

  const esRutaPaginaAdmin =
    pathname === '/admin' || pathname.startsWith('/admin/');
  const esRutaApiAdmin = pathname.startsWith('/api/v1/admin');
  const esLoginAdmin = pathname === '/admin/login';
  const esApiAuthAdmin =
    pathname === '/api/v1/admin/login' || pathname === '/api/v1/admin/logout';

  if (esApiAuthAdmin || (!esRutaPaginaAdmin && !esRutaApiAdmin)) {
    return NextResponse.next();
  }

  let response = NextResponse.next({
    request: {
      headers: request.headers,
    },
  });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  const authHeader = request.headers.get('authorization') ?? '';
  const bearerToken = authHeader.startsWith('Bearer ')
    ? authHeader.slice(7).trim()
    : null;

  if (!supabaseUrl || !supabaseAnonKey) {
    const esDemoAdmin =
      request.cookies.get(COOKIE_DEMO_ADMIN)?.value === '1' ||
      bearerToken === 'demo-admin-token';

    if (!esDemoAdmin) {
      if (esLoginAdmin || esRutaPaginaAdmin) {
        return response;
      }
      if (esRutaApiAdmin) {
        return crearRespuestaErrorJson(
          'NO_AUTENTICADO',
          'Debes iniciar sesión para acceder a este recurso.',
          401
        );
      }
      const loginUrl = new URL('/admin/login', request.url);
      loginUrl.searchParams.set('next', `${pathname}${search}`);
      return NextResponse.redirect(loginUrl);
    }

    if (esLoginAdmin) {
      return NextResponse.redirect(new URL('/admin', request.url));
    }

    return response;
  }

  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);
  const tieneCookieSupabase = request.cookies
    .getAll()
    .some((c) => c.name.startsWith('sb-'));

  if (!bearerToken && !tieneCookieSupabase) {
    if (esLoginAdmin || esRutaPaginaAdmin) {
      return response;
    }
    return crearRespuestaErrorJson(
      'NO_AUTENTICADO',
      'Debes iniciar sesión para acceder a este recurso.',
      401
    );
  }

  // La página /admin realiza su propia verificación en el servidor y ofrece el acceso inline para iframes
  if (esRutaPaginaAdmin && !esLoginAdmin) {
    return response;
  }

  const supabase = createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet) {
        cookiesToSet.forEach(({ name, value }) => {
          request.cookies.set(name, value);
        });
        response = NextResponse.next({
          request: {
            headers: request.headers,
          },
        });
        cookiesToSet.forEach(({ name, value, options }) => {
          response.cookies.set(
            name,
            value,
            opcionesCookieIframe(esHttps, options)
          );
        });
      },
    },
  });

  const {
    data: { user },
    error: authError,
  } = bearerToken
    ? await supabase.auth.getUser(bearerToken)
    : await supabase.auth.getUser();

  if (authError || !user) {
    if (esLoginAdmin || esRutaPaginaAdmin) {
      return response;
    }

    if (esRutaApiAdmin) {
      return crearRespuestaErrorJson(
        'NO_AUTENTICADO',
        'Debes iniciar sesión para acceder a este recurso.',
        401
      );
    }

    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('next', `${pathname}${search}`);
    return NextResponse.redirect(loginUrl);
  }

  const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
  if (appMeta.estado === 'suspendido') {
    if (esRutaApiAdmin) {
      return crearRespuestaErrorJson(
        'CUENTA_SUSPENDIDA',
        'Tu cuenta administrativa se encuentra suspendida.',
        403
      );
    }
    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('error', 'sin_permiso');
    return NextResponse.redirect(loginUrl);
  }

  const rolAppMeta = typeof appMeta.rol === 'string' ? appMeta.rol : null;
  const esRolAdminEnMeta =
    rolAppMeta === 'superadmin' ||
    rolAppMeta === 'admin' ||
    rolAppMeta === 'admin_sede';

  let esAdminValido = esRolAdminEnMeta;
  if (!esAdminValido) {
    const { data: perfilAdmin, error: perfilError } = await supabase
      .from('perfil_admin')
      .select('id, rol')
      .eq('id', user.id)
      .maybeSingle();

    esAdminValido = !perfilError && perfilAdmin !== null;
  }

  if (!esAdminValido && !bearerToken) {
    if (esLoginAdmin) {
      return response;
    }

    if (esRutaApiAdmin) {
      return crearRespuestaErrorJson(
        'NO_AUTORIZADO',
        'Tu cuenta no tiene permisos de administrador.',
        403
      );
    }

    const loginUrl = new URL('/admin/login', request.url);
    loginUrl.searchParams.set('error', 'sin_permiso');
    return NextResponse.redirect(loginUrl);
  }

  if (esLoginAdmin && esAdminValido) {
    return NextResponse.redirect(new URL('/admin', request.url));
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/api/v1/admin/:path*'],
};
