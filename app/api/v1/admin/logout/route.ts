import { NextResponse, type NextRequest } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';

export async function POST(request: NextRequest) {
  const esHttps = esPeticionHttps(request.headers, request.nextUrl.protocol);

  if (!tieneSupabasePublico()) {
    const res = NextResponse.json({ ok: true }, { status: 200 });
    res.cookies.set(
      COOKIE_DEMO_ADMIN,
      '',
      opcionesCookieIframe(esHttps, { path: '/', maxAge: 0, sameSite: 'lax' })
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

  await supabase.auth.signOut();

  const response = NextResponse.json({ ok: true }, { status: 200 });
  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });

  return response;
}
