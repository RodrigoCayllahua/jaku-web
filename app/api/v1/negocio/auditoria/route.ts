import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import {
  listarAuditoriaLocal,
  verificarAccesoNegocio,
} from '@/modulos/negocios/servicio';

export async function GET() {
  const auth = await verificarAccesoNegocio();
  if (!auth.ok) {
    return respuestaErrorApi(auth.codigo, auth.mensaje, auth.status);
  }

  const auditoria = await listarAuditoriaLocal(auth.contexto.localId);
  return respuestaExitoApi({ auditoria }, 200);
}
