import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';
import { evaluarVigenciaHorarioReel } from '@/compartido/utilidades/horario';
import { buscarLocalesCatalogo } from '@/modulos/catalogo/servicio';
import { listarReelsLocal } from '@/modulos/negocios/servicio';
import type { LocalBusqueda, ReelLocal } from '@/compartido/tipos';

export interface OfertaNegocioPublica {
  reel: ReelLocal;
  local: LocalBusqueda;
  enHorarioAhora: boolean;
  textoHorario: string | null;
}

export async function GET() {
  try {
    const catalogo = await buscarLocalesCatalogo({
      limite: 50,
      pagina: 1,
      orden: 'recientes',
    });

    const resultados = await Promise.all(
      catalogo.locales.map(async (local) => {
        const reels = await listarReelsLocal(local.id, true);
        const ofertasValidas = reels
          .filter(
            (r) =>
              r.tipo === 'oferta' ||
              r.precio_oferta !== null ||
              (r.descuento_porcentaje !== null && r.descuento_porcentaje !== undefined)
          )
          .map((reel) => {
            const vig = evaluarVigenciaHorarioReel(reel);
            return { reel, vig };
          })
          .filter((item) => !item.vig.expiradaPorFecha);

        return ofertasValidas.map(
          ({ reel, vig }): OfertaNegocioPublica => ({
            reel,
            local,
            enHorarioAhora: vig.enHorarioAhora,
            textoHorario: vig.textoHorario,
          })
        );
      })
    );

    const ofertas = resultados.flat().sort((a, b) => {
      if (a.enHorarioAhora !== b.enHorarioAhora) {
        return a.enHorarioAhora ? -1 : 1;
      }
      return b.reel.creado.localeCompare(a.reel.creado);
    });

    return respuestaExitoApi({ ofertas }, 200);
  } catch (error) {
    return respuestaErrorApi(
      'ERROR_OFERTAS',
      error instanceof Error ? error.message : 'No se pudieron cargar las ofertas.',
      500
    );
  }
}
