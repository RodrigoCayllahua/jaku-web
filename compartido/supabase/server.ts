import { cookies, headers } from 'next/headers';
import { createServerClient } from '@supabase/ssr';
import type { SupabaseClient } from '@supabase/supabase-js';
import {
  esPeticionHttps,
  opcionesCookieIframe,
} from '@/compartido/supabase/config';

export async function crearClienteSupabaseServidor(): Promise<SupabaseClient> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!supabaseUrl || !supabaseAnonKey) {
    throw new Error(
      'Faltan NEXT_PUBLIC_SUPABASE_URL o NEXT_PUBLIC_SUPABASE_ANON_KEY en el entorno.'
    );
  }

  let cookieStore: ReturnType<typeof cookies> extends Promise<infer T> ? T : never;
  let headerStore: ReturnType<typeof headers> extends Promise<infer T> ? T : never;
  try {
    cookieStore = await cookies();
    headerStore = await headers();
  } catch {
    // Fallback vacíos durante pre-renderizado estático
    cookieStore = {
      getAll: () => [],
      get: () => undefined,
      set: () => {},
    } as unknown as typeof cookieStore;
    headerStore = {
      get: () => null,
    } as unknown as typeof headerStore;
  }
  const esHttps = esPeticionHttps(headerStore);

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) => {
            cookieStore.set(
              name,
              value,
              opcionesCookieIframe(esHttps, options)
            );
          });
        } catch {
          // En Server Components la escritura de cookies se ignora de forma segura.
        }
      },
    },
  });
}
