export const COOKIE_DEMO_ADMIN = 'jaku_demo_admin';

export function tieneSupabasePublico(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
}

export function tieneSupabaseAdmin(): boolean {
  return Boolean(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
      process.env.SUPABASE_SERVICE_ROLE_KEY
  );
}

export function esPeticionHttps(
  headersList: { get(name: string): string | null },
  protocol?: string
): boolean {
  if (protocol === 'https:') return true;
  const xfProto = headersList.get('x-forwarded-proto') ?? '';
  if (xfProto.includes('https')) return true;
  const origin = headersList.get('origin') ?? '';
  if (origin.startsWith('https://')) return true;
  const referer = headersList.get('referer') ?? '';
  if (referer.startsWith('https://')) return true;
  const host = headersList.get('host') ?? '';
  if (host.endsWith('.run.app') || host.endsWith('.vercel.app')) return true;
  if ((process.env.APP_URL ?? '').startsWith('https://')) return true;
  return false;
}

export function opcionesCookieIframe(
  esHttps: boolean,
  options?: Record<string, unknown>
): Record<string, unknown> | undefined {
  if (!esHttps) return options;
  return {
    ...(options ?? {}),
    path: '/',
    sameSite: 'none' as const,
    secure: true,
    partitioned: true,
  };
}
