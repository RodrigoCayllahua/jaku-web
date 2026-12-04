'use client';

import type { PerfilAdmin } from '@/compartido/tipos';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';

const CLAVE_TOKEN_ADMIN = 'jaku_admin_token';
const CLAVE_SESION_SNAPSHOT = 'jaku_admin_snapshot';
const TTL_SNAPSHOT_MS = 30_000;

let tokenEnMemoria: string | null = null;
let snapshotEnMemoria: {
  perfil: PerfilAdmin;
  locales: LocalAdminConMetricas[];
  ts: number;
} | null = null;

export function guardarTokenAdmin(token: string | null | undefined): void {
  if (!token) return;
  tokenEnMemoria = token;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(CLAVE_TOKEN_ADMIN, token);
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function obtenerTokenAdmin(): string | null {
  if (tokenEnMemoria) return tokenEnMemoria;
  if (typeof window === 'undefined') return null;
  try {
    const guardado = window.sessionStorage.getItem(CLAVE_TOKEN_ADMIN);
    if (guardado) {
      tokenEnMemoria = guardado;
    }
    return guardado;
  } catch {
    return tokenEnMemoria;
  }
}

export function guardarSesionAdminSnapshot(datos: {
  perfil: PerfilAdmin;
  locales: LocalAdminConMetricas[];
}): void {
  const payload = {
    perfil: datos.perfil,
    locales: datos.locales,
    ts: Date.now(),
  };
  snapshotEnMemoria = payload;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(CLAVE_SESION_SNAPSHOT, JSON.stringify(payload));
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function leerSesionAdminSnapshot(): {
  perfil: PerfilAdmin;
  locales: LocalAdminConMetricas[];
} | null {
  const ahora = Date.now();
  if (snapshotEnMemoria && ahora - snapshotEnMemoria.ts <= TTL_SNAPSHOT_MS) {
    return {
      perfil: snapshotEnMemoria.perfil,
      locales: snapshotEnMemoria.locales,
    };
  }
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CLAVE_SESION_SNAPSHOT);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      perfil?: PerfilAdmin;
      locales?: LocalAdminConMetricas[];
      ts?: number;
    };
    if (
      parsed.perfil &&
      Array.isArray(parsed.locales) &&
      typeof parsed.ts === 'number' &&
      ahora - parsed.ts <= TTL_SNAPSHOT_MS
    ) {
      snapshotEnMemoria = {
        perfil: parsed.perfil,
        locales: parsed.locales,
        ts: parsed.ts,
      };
      return {
        perfil: parsed.perfil,
        locales: parsed.locales,
      };
    }
    window.sessionStorage.removeItem(CLAVE_SESION_SNAPSHOT);
  } catch {
    // Ignorar errores de parseo o almacenamiento
  }
  return null;
}

export function limpiarSesionAdminSnapshot(): void {
  snapshotEnMemoria = null;
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CLAVE_SESION_SNAPSHOT);
  } catch {
    // Ignorar
  }
}

export function limpiarTokenAdmin(): void {
  tokenEnMemoria = null;
  limpiarSesionAdminSnapshot();
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(CLAVE_TOKEN_ADMIN);
  } catch {
    // Ignorar
  }
}

export function obtenerHeadersAuthAdmin(
  extra?: Record<string, string>
): Record<string, string> {
  const token = obtenerTokenAdmin();
  return {
    ...(extra ?? {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}
