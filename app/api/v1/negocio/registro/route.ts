import { NextResponse, type NextRequest } from 'next/server';
import {
  COOKIE_DEMO_ADMIN,
  esPeticionHttps,
  opcionesCookieIframe,
  tieneSupabaseAdmin,
} from '@/compartido/supabase/config';
import { respuestaErrorApi } from '@/compartido/utilidades/api';
import {
  crearClienteAuthParaRequest,
  resolverPerfilUsuario,
} from '@/modulos/cuentas/servicio';
import { esquemaRegistroNuevoNegocio } from '@/modulos/negocios/esquemas';
import { registrarNuevoNegocioConPropietario } from '@/modulos/negocios/servicio';
import { guardarReferenciaDirectaLocal } from '@/modulos/negocios/servicioOperativo';

export async function POST(request: NextRequest) {
  if (!tieneSupabaseAdmin()) {
    return respuestaErrorApi(
      'SERVICIO_NO_DISPONIBLE',
      'El registro de negocios requiere conexión activa a Supabase.',
      503
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respuestaErrorApi('JSON_INVALIDO', 'Solicitud inválida.', 400);
  }

  const validacion = esquemaRegistroNuevoNegocio.safeParse(body);
  if (!validacion.success) {
    return respuestaErrorApi(
      'DATOS_INVALIDOS',
      validacion.error.issues[0]?.message ?? 'Revisa los datos del formulario.',
      400
    );
  }

  try {
    const { localId, slug } = await registrarNuevoNegocioConPropietario({
      nombreNegocio: validacion.data.nombreNegocio,
      categoria: validacion.data.categoria,
      precio_ref: validacion.data.precio_ref,
      direccion: validacion.data.direccion,
      telefono: validacion.data.telefono ?? null,
      descripcion: validacion.data.descripcion ?? null,
      lat: validacion.data.lat,
      lng: validacion.data.lng,
      nombrePropietario: validacion.data.nombrePropietario,
      email: validacion.data.email,
      password: validacion.data.password,
    });

    if (validacion.data.referencia) {
      await guardarReferenciaDirectaLocal(
        localId,
        validacion.data.referencia,
        validacion.data.categoria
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

    const { data: sesionData } = await supabase.auth.signInWithPassword({
      email: validacion.data.email,
      password: validacion.data.password,
    });

    const perfil = sesionData.user
      ? await resolverPerfilUsuario(sesionData.user)
      : null;

    const response = NextResponse.json(
      {
        ok: true,
        localId,
        slug,
        accessToken: sesionData.session?.access_token ?? null,
        perfil,
      },
      { status: 201 }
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
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_REGISTRO_NEGOCIO',
      error instanceof Error
        ? error.message
        : 'No se pudo registrar el negocio.',
      400
    );
  }
}
