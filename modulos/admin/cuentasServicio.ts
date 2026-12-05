import {
  guardarJsonPrivado,
  leerJsonPrivado,
} from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { tieneSupabaseAdmin } from '@/compartido/supabase/config';
import type {
  CuentaSistemaResumen,
  EstadoCuenta,
  RolNegocio,
  RolUsuario,
  SedeOperativa,
} from '@/compartido/tipos';
import { generarSlug } from '@/compartido/utilidades/formato';
import { listarLocalesAdmin } from '@/modulos/admin/servicio';

const RUTA_SEDES_SISTEMA = 'sistema/sedes.json';

const SEDE_HUAMANGA_DEFAULT: SedeOperativa = {
  id: 'sede-huamanga-01',
  nombre: 'Huamanga Centro y Alrededores',
  ciudad: 'Ayacucho',
  zona: 'Distrito de Ayacucho, San Juan Bautista, Carmen Alto y Jesús Nazareno',
  adminEmail: 'sede.huamanga@jaku.pe',
  estado: 'activa',
  creado: '2026-01-01T00:00:00.000Z',
};

export async function listarSedesOperativas(): Promise<SedeOperativa[]> {
  const guardadas = await leerJsonPrivado<SedeOperativa[]>(RUTA_SEDES_SISTEMA, []);
  if (guardadas.length === 0) {
    return [SEDE_HUAMANGA_DEFAULT];
  }
  const tieneHuamanga = guardadas.some((s) => s.id === SEDE_HUAMANGA_DEFAULT.id);
  return tieneHuamanga ? guardadas : [SEDE_HUAMANGA_DEFAULT, ...guardadas];
}

export async function obtenerSedePorId(
  sedeId: string | null | undefined
): Promise<SedeOperativa> {
  const sedes = await listarSedesOperativas();
  if (!sedeId) {
    return sedes[0] ?? SEDE_HUAMANGA_DEFAULT;
  }
  return sedes.find((s) => s.id === sedeId) ?? sedes[0] ?? SEDE_HUAMANGA_DEFAULT;
}

export async function crearSedeOperativa(entrada: {
  nombre: string;
  ciudad: string;
  zona: string;
  adminEmail: string;
  adminNombre?: string;
  adminPassword?: string;
}): Promise<SedeOperativa> {
  const actuales = await listarSedesOperativas();
  const slugBase = generarSlug(entrada.ciudad || entrada.nombre) || 'sede';
  const idGenerado = `sede-${slugBase}-${Date.now().toString(36).slice(-4)}`;
  const emailLower = entrada.adminEmail.trim().toLowerCase();

  const nuevaSede: SedeOperativa = {
    id: idGenerado,
    nombre: entrada.nombre.trim(),
    ciudad: entrada.ciudad.trim(),
    zona: entrada.zona.trim() || 'Cobertura Distrital',
    adminEmail: emailLower,
    estado: 'activa',
    creado: new Date().toISOString(),
  };

  if (tieneSupabaseAdmin() && entrada.adminPassword) {
    await crearOVincularAdminSede({
      email: emailLower,
      nombre:
        entrada.adminNombre?.trim() || `Admin ${nuevaSede.ciudad}`,
      password: entrada.adminPassword,
      sedeId: nuevaSede.id,
    });
  }

  await guardarJsonPrivado(RUTA_SEDES_SISTEMA, [nuevaSede, ...actuales]);
  return nuevaSede;
}

export async function actualizarSedeOperativa(
  sedeId: string,
  cambios: {
    nombre?: string;
    ciudad?: string;
    zona?: string;
    adminEmail?: string;
    estado?: 'activa' | 'suspendida';
  }
): Promise<SedeOperativa | null> {
  const actuales = await listarSedesOperativas();
  const existente = actuales.find((s) => s.id === sedeId);
  if (!existente) return null;

  const actualizada: SedeOperativa = {
    ...existente,
    nombre: cambios.nombre !== undefined ? cambios.nombre.trim() : existente.nombre,
    ciudad: cambios.ciudad !== undefined ? cambios.ciudad.trim() : existente.ciudad,
    zona: cambios.zona !== undefined ? cambios.zona.trim() : existente.zona,
    adminEmail:
      cambios.adminEmail !== undefined
        ? cambios.adminEmail.trim().toLowerCase()
        : existente.adminEmail,
    estado: cambios.estado ?? existente.estado,
  };

  const lista = actuales.map((s) => (s.id === sedeId ? actualizada : s));
  await guardarJsonPrivado(RUTA_SEDES_SISTEMA, lista);
  return actualizada;
}

async function crearOVincularAdminSede(params: {
  email: string;
  nombre: string;
  password: string;
  sedeId: string;
}) {
  const admin = crearClienteSupabaseAdmin();
  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });

  const existente = (usersPage?.users ?? []).find(
    (u) => (u.email ?? '').toLowerCase() === params.email.toLowerCase()
  );

  if (existente) {
    const appMeta = (existente.app_metadata ?? {}) as Record<string, unknown>;
    if (appMeta.rol === 'superadmin' || appMeta.rol === 'admin') {
      throw new Error(
        'Ese correo corresponde a un Super Admin. Usa un correo distinto para la sede.'
      );
    }
    if (typeof appMeta.local_id === 'string' && appMeta.local_id.trim() !== '') {
      throw new Error(
        'Ese correo ya está vinculado como propietario o trabajador de un negocio.'
      );
    }

    const { error } = await admin.auth.admin.updateUserById(existente.id, {
      password: params.password,
      email_confirm: true,
      user_metadata: {
        ...(existente.user_metadata ?? {}),
        nombre: params.nombre,
      },
      app_metadata: {
        ...appMeta,
        rol: 'admin_sede',
        sede_id: params.sedeId,
        estado: 'activo',
      },
    });
    if (error) {
      throw new Error(`No se pudo asignar el admin de sede: ${error.message}`);
    }
    return existente.id;
  }

  const { data: creado, error: createErr } = await admin.auth.admin.createUser({
    email: params.email,
    password: params.password,
    email_confirm: true,
    user_metadata: {
      nombre: params.nombre,
    },
    app_metadata: {
      rol: 'admin_sede',
      sede_id: params.sedeId,
      estado: 'activo',
    },
  });

  if (createErr || !creado.user) {
    throw new Error(
      createErr?.message ?? 'No se pudo crear la cuenta de Admin de Sede.'
    );
  }
  return creado.user.id;
}

export async function listarCuentasSistema(): Promise<CuentaSistemaResumen[]> {
  const [sedes, locales] = await Promise.all([
    listarSedesOperativas(),
    listarLocalesAdmin(),
  ]);

  const mapaSedes = new Map(sedes.map((s) => [s.id, s.nombre]));
  const mapaLocales = new Map(locales.map((l) => [l.id, l.nombre]));

  if (!tieneSupabaseAdmin()) {
    return [
      {
        id: 'demo-admin',
        nombre: 'Administrador General JAKU',
        email: 'admin@jaku.test',
        rol: 'superadmin',
        estado: 'activo',
        sedeId: null,
        sedeNombre: null,
        localId: null,
        localNombre: null,
        negocioRol: null,
        creado: '2026-01-01T00:00:00.000Z',
      },
      {
        id: 'demo-admin-sede',
        nombre: 'Administrador Sede Huamanga',
        email: 'sede.huamanga@jaku.pe',
        rol: 'admin_sede',
        estado: 'activo',
        sedeId: 'sede-huamanga-01',
        sedeNombre: mapaSedes.get('sede-huamanga-01') ?? 'Huamanga Centro',
        localId: null,
        localNombre: null,
        negocioRol: null,
        creado: '2026-01-01T00:00:00.000Z',
      },
    ];
  }

  const admin = crearClienteSupabaseAdmin();
  const [usersRes, adminsRes] = await Promise.all([
    admin.auth.admin.listUsers({ page: 1, perPage: 1000 }),
    admin.from('perfil_admin').select('id, nombre, rol'),
  ]);

  const mapaAdmins = new Map<string, { nombre: string; rol: string }>();
  if (!adminsRes.error && adminsRes.data) {
    for (const fila of adminsRes.data as Array<{
      id: string;
      nombre: string;
      rol: string;
    }>) {
      mapaAdmins.set(fila.id, { nombre: fila.nombre, rol: fila.rol });
    }
  }

  const cuentas: CuentaSistemaResumen[] = [];
  for (const user of usersRes.data?.users ?? []) {
    const appMeta = (user.app_metadata ?? {}) as Record<string, unknown>;
    const userMeta = (user.user_metadata ?? {}) as Record<string, unknown>;
    const filaAdmin = mapaAdmins.get(user.id);

    let rol: RolUsuario =
      typeof appMeta.rol === 'string'
        ? (appMeta.rol as RolUsuario)
        : filaAdmin?.rol === 'superadmin'
          ? 'superadmin'
          : filaAdmin
            ? 'admin'
            : 'usuario';

    if (filaAdmin && rol === 'usuario') {
      rol = filaAdmin.rol === 'superadmin' ? 'superadmin' : 'admin';
    }

    if (
      rol !== 'superadmin' &&
      rol !== 'admin' &&
      rol !== 'admin_sede' &&
      rol !== 'propietario'
    ) {
      continue;
    }

    const sedeId =
      typeof appMeta.sede_id === 'string' ? appMeta.sede_id : null;
    const localId =
      typeof appMeta.local_id === 'string' ? appMeta.local_id : null;
    const negocioRol =
      typeof appMeta.negocio_rol === 'string'
        ? (appMeta.negocio_rol as RolNegocio)
        : null;
    const estado: EstadoCuenta =
      appMeta.estado === 'suspendido' ? 'suspendido' : 'activo';

    const nombre =
      (typeof userMeta.nombre === 'string' && userMeta.nombre.trim()) ||
      filaAdmin?.nombre ||
      user.email?.split('@')[0] ||
      'Cuenta JAKU';

    cuentas.push({
      id: user.id,
      nombre,
      email: user.email ?? '',
      rol,
      estado,
      sedeId,
      sedeNombre: sedeId ? (mapaSedes.get(sedeId) ?? sedeId) : null,
      localId,
      localNombre: localId ? (mapaLocales.get(localId) ?? 'Negocio registrado') : null,
      negocioRol,
      creado: user.created_at,
    });
  }

  const prioridadRol: Record<string, number> = {
    superadmin: 1,
    admin: 2,
    admin_sede: 3,
    propietario: 4,
  };

  return cuentas.sort((a, b) => {
    const pA = prioridadRol[a.rol] ?? 9;
    const pB = prioridadRol[b.rol] ?? 9;
    if (pA !== pB) return pA - pB;
    return a.email.localeCompare(b.email);
  });
}

export async function crearCuentaAdminSistema(params: {
  nombre: string;
  email: string;
  password: string;
  rol: 'superadmin' | 'admin_sede';
  sedeId?: string | null;
}): Promise<CuentaSistemaResumen> {
  if (!tieneSupabaseAdmin()) {
    throw new Error('La gestión de cuentas requiere Supabase Admin configurado.');
  }

  const admin = crearClienteSupabaseAdmin();
  const emailLower = params.email.trim().toLowerCase();

  const { data: usersPage } = await admin.auth.admin.listUsers({
    page: 1,
    perPage: 1000,
  });
  const yaExiste = (usersPage?.users ?? []).some(
    (u) => (u.email ?? '').toLowerCase() === emailLower
  );
  if (yaExiste) {
    throw new Error('Ya existe una cuenta registrada con ese correo electrónico.');
  }

  const sedeAsignada =
    params.rol === 'admin_sede'
      ? params.sedeId?.trim() || 'sede-huamanga-01'
      : null;

  const { data: creado, error: createErr } = await admin.auth.admin.createUser({
    email: emailLower,
    password: params.password,
    email_confirm: true,
    user_metadata: {
      nombre: params.nombre.trim(),
    },
    app_metadata: {
      rol: params.rol,
      sede_id: sedeAsignada,
      estado: 'activo',
    },
  });

  if (createErr || !creado.user) {
    throw new Error(createErr?.message ?? 'No se pudo crear la cuenta.');
  }

  if (params.rol === 'superadmin') {
    await admin.from('perfil_admin').upsert(
      {
        id: creado.user.id,
        nombre: params.nombre.trim(),
        rol: 'superadmin',
      },
      { onConflict: 'id' }
    );
  }

  const sedes = await listarSedesOperativas();
  const sedeNombre = sedeAsignada
    ? (sedes.find((s) => s.id === sedeAsignada)?.nombre ?? sedeAsignada)
    : null;

  return {
    id: creado.user.id,
    nombre: params.nombre.trim(),
    email: emailLower,
    rol: params.rol,
    estado: 'activo',
    sedeId: sedeAsignada,
    sedeNombre,
    localId: null,
    localNombre: null,
    negocioRol: null,
    creado: creado.user.created_at,
  };
}

export async function actualizarCuentaAdminSistema(params: {
  targetUserId: string;
  actorUserId: string;
  nombre?: string;
  rol?: 'superadmin' | 'admin' | 'admin_sede' | 'propietario';
  sedeId?: string | null;
  estado?: EstadoCuenta;
  password?: string;
}): Promise<CuentaSistemaResumen> {
  if (!tieneSupabaseAdmin()) {
    throw new Error('La edición de cuentas requiere Supabase Admin configurado.');
  }

  const admin = crearClienteSupabaseAdmin();
  const { data: userRes, error: getErr } = await admin.auth.admin.getUserById(
    params.targetUserId
  );
  if (getErr || !userRes?.user) {
    throw new Error('Cuenta no encontrada.');
  }

  const usr = userRes.user;
  const appMeta = (usr.app_metadata ?? {}) as Record<string, unknown>;
  const userMeta = (usr.user_metadata ?? {}) as Record<string, unknown>;

  if (
    params.targetUserId === params.actorUserId &&
    params.estado === 'suspendido'
  ) {
    throw new Error('No puedes suspender tu propia sesión de Super Admin.');
  }

  const nuevoRol =
    params.rol ??
    (typeof appMeta.rol === 'string' ? (appMeta.rol as RolUsuario) : 'usuario');
  const nuevoEstado: EstadoCuenta =
    params.estado ??
    (appMeta.estado === 'suspendido' ? 'suspendido' : 'activo');
  const nuevaSedeId =
    params.sedeId !== undefined
      ? params.sedeId
      : typeof appMeta.sede_id === 'string'
        ? appMeta.sede_id
        : null;
  const nuevoNombre =
    params.nombre !== undefined && params.nombre.trim() !== ''
      ? params.nombre.trim()
      : (typeof userMeta.nombre === 'string' && userMeta.nombre.trim()) ||
        usr.email?.split('@')[0] ||
        'Usuario JAKU';

  const { error: updErr } = await admin.auth.admin.updateUserById(
    params.targetUserId,
    {
      ...(params.password ? { password: params.password } : {}),
      user_metadata: {
        ...userMeta,
        nombre: nuevoNombre,
      },
      app_metadata: {
        ...appMeta,
        rol: nuevoRol,
        sede_id: nuevoRol === 'admin_sede' ? nuevaSedeId : null,
        estado: nuevoEstado,
      },
    }
  );

  if (updErr) {
    throw new Error(`No se pudo actualizar la cuenta: ${updErr.message}`);
  }

  if (nuevoRol === 'superadmin' || nuevoRol === 'admin') {
    await admin.from('perfil_admin').upsert(
      {
        id: params.targetUserId,
        nombre: nuevoNombre,
        rol: nuevoRol,
      },
      { onConflict: 'id' }
    );
  }

  const todas = await listarCuentasSistema();
  const actualizada = todas.find((c) => c.id === params.targetUserId);
  if (!actualizada) {
    throw new Error('No se pudo recargar la cuenta actualizada.');
  }
  return actualizada;
}
