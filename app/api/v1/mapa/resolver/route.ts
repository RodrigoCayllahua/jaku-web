import type { NextRequest } from 'next/server';
import { respuestaErrorApi, respuestaExitoApi } from '@/compartido/utilidades/api';

const HOSTS_PERMITIDOS_MAPS = new Set([
  'maps.app.goo.gl',
  'goo.gl',
  'maps.google.com',
  'www.google.com',
  'google.com',
  'www.google.com.pe',
  'google.com.pe',
]);

function extraerCoordsDeUrl(texto: string): { lat: number; lng: number } | null {
  const limpio = decodeURIComponent(texto);

  // !3dLAT!4dLNG (pin exacto en Google Maps)
  const pinMatch = limpio.match(/!3d(-?\d{1,2}\.\d{3,8})!4d(-?\d{1,3}\.\d{3,8})/);
  if (pinMatch) {
    return {
      lat: Number(Number(pinMatch[1]).toFixed(6)),
      lng: Number(Number(pinMatch[2]).toFixed(6)),
    };
  }

  // @LAT,LNG o ?q=LAT,LNG o ll=LAT,LNG
  const atMatch = limpio.match(/(?:@|[?&](?:q|ll|center)=)(-?\d{1,2}\.\d{3,8}),\s*(-?\d{1,3}\.\d{3,8})/);
  if (atMatch) {
    return {
      lat: Number(Number(atMatch[1]).toFixed(6)),
      lng: Number(Number(atMatch[2]).toFixed(6)),
    };
  }

  const generico = limpio.match(/(-?1[2-4]\.\d{3,8})[^\d.-]+(-?7[3-5]\.\d{3,8})/);
  if (generico) {
    return {
      lat: Number(Number(generico[1]).toFixed(6)),
      lng: Number(Number(generico[2]).toFixed(6)),
    };
  }

  return null;
}

export async function GET(request: NextRequest) {
  const urlRaw = request.nextUrl.searchParams.get('url')?.trim();
  const latRaw = request.nextUrl.searchParams.get('lat')?.trim();
  const lngRaw = request.nextUrl.searchParams.get('lng')?.trim();

  // Modo 1: Detectar esquinas / cruce de jirones alrededor de lat/lng (Overpass API)
  if (latRaw && lngRaw) {
    const lat = Number(latRaw);
    const lng = Number(lngRaw);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      return respuestaErrorApi('COORDS_INVALIDAS', 'Coordenadas inválidas.', 400);
    }

    try {
      const consultaOverpass = `[out:json][timeout:6];way(around:85,${lat},${lng})["highway"]["name"];out tags;`;
      const res = await fetch('https://overpass-api.de/api/interpreter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: `data=${encodeURIComponent(consultaOverpass)}`,
        signal: AbortSignal.timeout(5500),
      });

      if (res.ok) {
        const data = (await res.json()) as {
          elements?: Array<{ tags?: { name?: string } }>;
        };
        const callesUnicas: string[] = [];
        for (const el of data.elements ?? []) {
          const nombre = el.tags?.name?.trim();
          if (
            nombre &&
            !callesUnicas.some(
              (c) => c.toLowerCase() === nombre.toLowerCase()
            )
          ) {
            callesUnicas.push(nombre);
          }
          if (callesUnicas.length >= 2) break;
        }

        if (callesUnicas.length >= 2) {
          return respuestaExitoApi(
            {
              referencia: `Cruce / esquina ${callesUnicas[0]} con ${callesUnicas[1]}`,
              calles: callesUnicas,
            },
            200
          );
        }
        if (callesUnicas.length === 1) {
          return respuestaExitoApi(
            {
              referencia: `Sobre ${callesUnicas[0]}`,
              calles: callesUnicas,
            },
            200
          );
        }
      }
    } catch {
      // Fallback silencioso
    }

    return respuestaExitoApi({ referencia: null, calles: [] }, 200);
  }

  // Modo 2: Resolver enlace corto o largo de Google Maps
  if (!urlRaw) {
    return respuestaErrorApi('PARAMETRO_REQUERIDO', 'Envía url o lat/lng.', 400);
  }

  const directo = extraerCoordsDeUrl(urlRaw);
  if (directo) {
    return respuestaExitoApi(directo, 200);
  }

  let parsed: URL;
  try {
    parsed = new URL(urlRaw);
  } catch {
    return respuestaErrorApi('URL_INVALIDA', 'El enlace proporcionado no es válido.', 400);
  }

  if (
    parsed.protocol !== 'https:' ||
    !HOSTS_PERMITIDOS_MAPS.has(parsed.hostname.toLowerCase())
  ) {
    return respuestaErrorApi(
      'DOMINIO_NO_PERMITIDO',
      'Solo se resuelven enlaces oficiales de Google Maps.',
      400
    );
  }

  try {
    const res = await fetch(parsed.toString(), {
      method: 'GET',
      redirect: 'follow',
      headers: {
        'User-Agent': 'Mozilla/5.0 (compatible; JakuMapsHelper/1.0)',
      },
      signal: AbortSignal.timeout(6000),
    });

    const desdeUrlFinal = extraerCoordsDeUrl(res.url);
    if (desdeUrlFinal) {
      return respuestaExitoApi(desdeUrlFinal, 200);
    }

    const html = await res.text();
    const desdeHtml = extraerCoordsDeUrl(html);
    if (desdeHtml) {
      return respuestaExitoApi(desdeHtml, 200);
    }

    return respuestaErrorApi(
      'SIN_COORDENADAS',
      'No se pudieron extraer coordenadas exactas de ese enlace. Copia las coordenadas desde Google Maps.',
      404
    );
  } catch {
    return respuestaErrorApi(
      'ERROR_RESOLVER_MAPS',
      'No se pudo abrir el enlace corto de Google Maps. Pega las coordenadas directamente.',
      502
    );
  }
}
