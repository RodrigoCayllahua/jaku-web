import { NextResponse, type NextRequest } from 'next/server';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabasePublico,
} from '@/compartido/supabase/config';
import { tablaSistemaExiste } from '@/compartido/supabase/almacenSistema';
import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import { esquemaLoginUsuario } from '@/modulos/cuentas/esquemas';
import {
  crearClienteAuthParaRequest,
  resolverPerfilUsuario,
} from '@/modulos/cuentas/servicio';
import {
  listarTrabajadoresLocal,
  registrarAuditoriaLocal,
} from '@/modulos/negocios/servicio';

export async function POST(request: NextRequest) {
  if (!tieneSupabasePublico()) {
    return respuestaErrorApi(
      'AUTH_NO_DISPONIBLE',
      'El acceso independiente de negocios requiere Supabase activo.',
      503
    );
  }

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

  const { data, error } = await supabase.auth.signInWithPassword({
    email: validacion.data.email,
    password: validacion.data.password,
  });

  if (error || !data.user) {
    return respuestaErrorApi(
      'CREDENCIALES_INVALIDAS',
      'Correo o contraseña incorrectos.',
      401
    );
  }

  const perfil = await resolverPerfilUsuario(data.user);
  let localId = perfil.local_id;
  let rolNegocio = perfil.negocio_rol;

  if (!localId && (await tablaSistemaExiste('trabajador_local'))) {
    const admin = crearClienteSupabaseAdmin();
    const { data: trab } = await admin
      .from('trabajador_local')
      .select('local_id, rol_negocio, activo')
      .eq('usuario_id', data.user.id)
      .maybeSingle();
    if (trab && trab.activo) {
      localId = trab.local_id as string;
      rolNegocio = trab.rol_negocio as NonNullable<typeof rolNegocio>;
    }
  }

  if (!localId) {
    await supabase.auth.signOut();
    return respuestaErrorApi(
      'SIN_NEGOCIO_ASIGNADO',
      'Esta cuenta no está vinculada a ningún negocio en JAKU.',
      403
    );
  }

  const trabajadores = await listarTrabajadoresLocal(localId);
  const registro = trabajadores.find(
    (t) =>
      t.usuario_id === data.user!.id ||
      t.email.toLowerCase() === (data.user!.email ?? '').toLowerCase()
  );

  if (perfil.estado === 'suspendido' || (registro && !registro.activo)) {
    await supabase.auth.signOut();
    return respuestaErrorApi(
      'CUENTA_SUSPENDIDA',
      'Tu acceso en este negocio está desactivado. Consulta con el propietario.',
      403
    );
  }

  const rolEfectivo = registro?.rol_negocio ?? rolNegocio ?? 'editor_catalogo';

  await registrarAuditoriaLocal({
    localId,
    usuarioId: perfil.id,
    usuarioNombre: perfil.nombre,
    usuarioRol: rolEfectivo,
    modulo: 'acceso',
    accion: 'login',
    entidadId: perfil.id,
    detalle: `Inició sesión en el panel independiente del negocio (${rolEfectivo})`,
  });

  const response = NextResponse.json(
    {
      ok: true,
      accessToken: data.session?.access_token ?? null,
      perfil: {
        ...perfil,
        local_id: localId,
        negocio_rol: rolEfectivo,
      },
      localId,
      rolNegocio: rolEfectivo,
    },
    { status: 200 }
  );

  cookiesParaEscribir.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, opcionesCookieIframe(esHttps, options));
  });
  response.cookies.set(
    'jaku_token',
    '',
    opcionesCookieIframe(esHttps, { maxAge: 0, path: '/' }) ?? { maxAge: 0, path: '/' }
  );
  response.cookies.set(
    COOKIE_DEMO_ADMIN,
    '',
    opcionesCookieIframe(esHttps, { maxAge: 0, path: '/' }) ?? { maxAge: 0, path: '/' }
  );

  return response;
}
