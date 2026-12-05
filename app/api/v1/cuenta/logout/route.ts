import { NextResponse, type NextRequest } from 'next/server';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import { crearClienteAuthParaRequest } from '@/modulos/cuentas/servicio';

export async function POST(request: NextRequest) {
  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);
  const cookiesParaEscribir: Array<{
    name: string;
    value: string;
    options?: Record<string, unknown>;
  }> = [];

  if (tieneSupabasePublico()) {
    const supabase = crearClienteAuthParaRequest(
      request.cookies,
      cookiesParaEscribir
    );
    await supabase.auth.signOut();
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });

  // Limpiar siempre cookies auxiliares para evitar sesiones residuales entre roles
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
