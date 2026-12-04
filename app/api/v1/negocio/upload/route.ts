import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  puedeGestionarCatalogo,
  subirMediaNegocio,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function POST(request: NextRequest) {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }
  if (!puedeGestionarCatalogo(auth.contexto.rolNegocio)) {
    return respuestaErrorApi(
      'SIN_PERMISO',
      'No tienes permiso para subir archivos en este negocio.',
      403
    );
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return respuestaErrorApi('FORM_INVALIDO', 'Se esperaba multipart/form-data.', 400);
  }

  const archivo = formData.get('archivo');
  if (!(archivo instanceof File)) {
    return respuestaErrorApi(
      'ARCHIVO_REQUERIDO',
      'Adjunta una imagen o video corto en el campo "archivo".',
      400
    );
  }

  const permitirVideo = formData.get('tipo') === 'reel';

  try {
    const resultado = await subirMediaNegocio(
      auth.contexto.localId,
      archivo,
      permitirVideo
    );
    return respuestaExitoApi(resultado, 201);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_SUBIDA_MEDIA',
      error instanceof Error ? error.message : 'No se pudo subir el archivo.',
      400
    );
  }
}
