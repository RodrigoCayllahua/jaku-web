'use client';

import 'leaflet/dist/leaflet.css';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  MapContainer,
  Marker,
  TileLayer,
  useMap,
  useMapEvents,
} from 'react-leaflet';
import {
  Check,
  Compass,
  Copy,
  Loader2,
  LocateFixed,
  MapPin,
  Search,
  Signpost,
  Sparkles,
} from 'lucide-react';
import { crearIconoDivLocal } from '@/modulos/mapa/iconos';

export interface PropiedadesSelectorUbicacionInner {
  lat: number;
  lng: number;
  categoria?: string;
  alCambiar: (lat: number, lng: number) => void;
  alSugerirDireccion?: (direccion: string) => void;
  direccionActual?: string;
  referenciaActual?: string;
  alCambiarReferencia?: (referencia: string) => void;
  alturaClase?: string;
}

const PUNTOS_REFERENCIA_HUAMANGA = [
  { nombre: 'Plaza Mayor', lat: -13.16058, lng: -74.22567 },
  { nombre: 'Jr. 28 de Julio', lat: -13.1625, lng: -74.2248 },
  { nombre: 'Jr. Asamblea', lat: -13.1595, lng: -74.2242 },
  { nombre: 'Jr. 9 de Diciembre', lat: -13.1618, lng: -74.2268 },
  { nombre: 'Mercado Magdalena', lat: -13.1662, lng: -74.223 },
  { nombre: 'Mercado Central', lat: -13.161, lng: -74.2205 },
  { nombre: 'UNSCH (Campus Universitario)', lat: -13.1448, lng: -74.2185 },
  { nombre: 'Mirador Acuchimay', lat: -13.1725, lng: -74.2238 },
  { nombre: 'Carmen Alto', lat: -13.1795, lng: -74.2215 },
  { nombre: 'San Juan Bautista', lat: -13.1685, lng: -74.232 },
];

function extraerCoordenadas(texto: string): { lat: number; lng: number } | null {
  let limpio = texto.trim();
  try {
    limpio = decodeURIComponent(limpio);
  } catch {
    // Mantener original si no es decodificable
  }

  // !3dLAT!4dLNG (pin exacto en enlaces largos de Google Maps)
  const pinGoogle = limpio.match(/!3d(-?\d{1,2}\.\d{3,8})!4d(-?\d{1,3}\.\d{3,8})/);
  if (pinGoogle) {
    return {
      lat: Number(Number(pinGoogle[1]).toFixed(6)),
      lng: Number(Number(pinGoogle[2]).toFixed(6)),
    };
  }

  // @LAT,LNG o ?q=LAT,LNG o ll=LAT,LNG
  const atGoogle = limpio.match(
    /(?:@|[?&](?:q|ll|center)=)(-?\d{1,2}\.\d{3,8}),\s*(-?\d{1,3}\.\d{3,8})/
  );
  if (atGoogle) {
    return {
      lat: Number(Number(atGoogle[1]).toFixed(6)),
      lng: Number(Number(atGoogle[2]).toFixed(6)),
    };
  }

  const coincidenciaHuamanga = limpio.match(/(-?1[2-4]\.\d{2,8})[^\d.-]+(-?7[3-5]\.\d{2,8})/);
  if (coincidenciaHuamanga) {
    const l1 = Number(Number(coincidenciaHuamanga[1]).toFixed(6));
    const l2 = Number(Number(coincidenciaHuamanga[2]).toFixed(6));
    if (!Number.isNaN(l1) && !Number.isNaN(l2)) {
      return { lat: l1, lng: l2 };
    }
  }

  const generico = limpio.match(/(-?\d{1,2}\.\d{3,8})[^\d.-]+(-?\d{1,3}\.\d{3,8})/);
  if (generico) {
    const l1 = Number(Number(generico[1]).toFixed(6));
    const l2 = Number(Number(generico[2]).toFixed(6));
    if (!Number.isNaN(l1) && !Number.isNaN(l2)) {
      return { lat: l1, lng: l2 };
    }
  }

  return null;
}

function esUrlGoogleMaps(texto: string): boolean {
  const t = texto.trim().toLowerCase();
  return (
    t.startsWith('https://maps.app.goo.gl/') ||
    t.startsWith('https://goo.gl/maps/') ||
    t.startsWith('https://www.google.com/maps') ||
    t.startsWith('https://maps.google.com')
  );
}

function formatearDireccionNominatim(datos: {
  road?: string;
  house_number?: string;
  suburb?: string;
  neighbourhood?: string;
  city?: string;
}): string | null {
  const partes: string[] = [];
  if (datos.road) {
    if (datos.house_number) {
      partes.push(`${datos.road} ${datos.house_number}`);
    } else {
      partes.push(datos.road);
    }
  }

  const zona = datos.suburb || datos.neighbourhood;
  if (zona && (!datos.road || !datos.road.toLowerCase().includes(zona.toLowerCase()))) {
    partes.push(zona);
  }

  partes.push('Huamanga');
  return partes.length > 1 ? partes.join(', ') : null;
}

function calcularReferenciaPuntoCercano(lat: number, lng: number): string {
  let masCercano = PUNTOS_REFERENCIA_HUAMANGA[0];
  let menorDist = Number.POSITIVE_INFINITY;
  for (const p of PUNTOS_REFERENCIA_HUAMANGA) {
    const dLat = (p.lat - lat) * 111_000;
    const dLng = (p.lng - lng) * 108_000;
    const dist = Math.hypot(dLat, dLng);
    if (dist < menorDist) {
      menorDist = dist;
      masCercano = p;
    }
  }
  const metros = Math.max(20, Math.round(menorDist / 10) * 10);
  if (metros <= 120) {
    return `A pasos de ${masCercano.nombre}`;
  }
  return `A aprox. ${metros} m de ${masCercano.nombre}`;
}

function ManejadorEventosMapa({
  lat,
  lng,
  alCambiar,
}: {
  lat: number;
  lng: number;
  alCambiar: (lat: number, lng: number) => void;
}) {
  const map = useMap();

  useEffect(() => {
    map.setView([lat, lng], map.getZoom() < 16 ? 17 : map.getZoom(), {
      animate: true,
    });
  }, [lat, lng, map]);

  useMapEvents({
    click(evento) {
      alCambiar(
        Number(evento.latlng.lat.toFixed(6)),
        Number(evento.latlng.lng.toFixed(6))
      );
    },
  });

  return null;
}

export default function SelectorUbicacionInner({
  lat,
  lng,
  categoria = 'otros',
  alCambiar,
  alSugerirDireccion,
  direccionActual,
  referenciaActual,
  alCambiarReferencia,
  alturaClase = 'h-80',
}: PropiedadesSelectorUbicacionInner) {
  const icono = useMemo(
    () => crearIconoDivLocal(categoria, '', true),
    [categoria]
  );

  const [obteniendoGps, setObteniendoGps] = useState(false);
  const [notaGps, setNotaGps] = useState<string | null>(null);
  const [textoBusqueda, setTextoBusqueda] = useState('');
  const [buscando, setBuscando] = useState(false);
  const [copiado, setCopiado] = useState(false);

  // Detección automática de dirección y cruce de jirones
  const [detectandoDireccion, setDetectandoDireccion] = useState(false);
  const [direccionDetectada, setDireccionDetectada] = useState<string | null>(null);
  const [autoActualizar, setAutoActualizar] = useState(true);

  const [modoReferencia, setModoReferencia] = useState<'auto' | 'manual'>(
    referenciaActual ? 'manual' : 'auto'
  );
  const [detectandoRef, setDetectandoRef] = useState(false);
  const [referenciaSugerida, setReferenciaSugerida] = useState<string | null>(null);

  const temporizadorRef = useRef<NodeJS.Timeout | null>(null);

  // Reverse Geocoding + detección de cruce de calles cuando cambia lat/lng
  useEffect(() => {
    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
    }

    temporizadorRef.current = setTimeout(async () => {
      setDetectandoDireccion(true);
      if (alCambiarReferencia) setDetectandoRef(true);

      let fallbackZona = calcularReferenciaPuntoCercano(lat, lng);

      try {
        const [resNominatim, resCruce] = await Promise.all([
          fetch(
            `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
          ).catch(() => null),
          alCambiarReferencia
            ? fetch(`/api/v1/mapa/resolver?lat=${lat}&lng=${lng}`).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (resNominatim && resNominatim.ok) {
          const data = (await resNominatim.json()) as {
            address?: {
              road?: string;
              house_number?: string;
              suburb?: string;
              neighbourhood?: string;
              city?: string;
            };
          };
          if (data.address) {
            const direccionFormateada = formatearDireccionNominatim(data.address);
            if (direccionFormateada) {
              setDireccionDetectada(direccionFormateada);
              if (autoActualizar && alSugerirDireccion) {
                alSugerirDireccion(direccionFormateada);
              }
            }
            if (data.address.road) {
              fallbackZona = `${data.address.road} (${fallbackZona})`;
            }
          }
        }

        if (alCambiarReferencia) {
          let refFinal = fallbackZona;
          if (resCruce && resCruce.ok) {
            const datosCruce = (await resCruce.json()) as {
              referencia?: string | null;
            };
            if (datosCruce.referencia) {
              refFinal = datosCruce.referencia;
            }
          }
          setReferenciaSugerida(refFinal);
          if (modoReferencia === 'auto') {
            alCambiarReferencia(refFinal);
          }
        }
      } catch {
        // Fallback silencioso
      } finally {
        setDetectandoDireccion(false);
        setDetectandoRef(false);
      }
    }, 450);

    return () => {
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
      }
    };
  }, [
    lat,
    lng,
    autoActualizar,
    alSugerirDireccion,
    alCambiarReferencia,
    modoReferencia,
  ]);

  const detectarGPS = useCallback(() => {
    if (typeof window === 'undefined' || !navigator.geolocation) {
      setNotaGps('GPS no soportado en este navegador');
      setTimeout(() => setNotaGps(null), 3500);
      return;
    }

    setObteniendoGps(true);
    setNotaGps(null);

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        const nuevaLat = Number(posicion.coords.latitude.toFixed(6));
        const nuevaLng = Number(posicion.coords.longitude.toFixed(6));
        alCambiar(nuevaLat, nuevaLng);
        setObteniendoGps(false);
        setNotaGps(`Ubicación GPS fijada (~${Math.round(posicion.coords.accuracy)}m)`);
        setTimeout(() => setNotaGps(null), 4000);
      },
      () => {
        setObteniendoGps(false);
        setNotaGps('GPS no disponible. Puedes tocar directo en el mapa.');
        setTimeout(() => setNotaGps(null), 3500);
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
    );
  }, [alCambiar]);

  const manejarBusquedaOEntrada = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    const consulta = textoBusqueda.trim();
    if (!consulta) return;

    // 1. Coordenadas numéricas o link largo de Google Maps
    const coords = extraerCoordenadas(consulta);
    if (coords) {
      alCambiar(coords.lat, coords.lng);
      setTextoBusqueda('');
      setNotaGps(`Ubicación exacta aplicada desde Google Maps / coords (${coords.lat}, ${coords.lng})`);
      setTimeout(() => setNotaGps(null), 3500);
      return;
    }

    // 2. Link corto de Google Maps (ej. https://maps.app.goo.gl/...)
    if (esUrlGoogleMaps(consulta)) {
      setBuscando(true);
      try {
        const res = await fetch(
          `/api/v1/mapa/resolver?url=${encodeURIComponent(consulta)}`
        );
        const data = (await res.json()) as {
          lat?: number;
          lng?: number;
          error?: { mensaje?: string };
        };
        if (res.ok && typeof data.lat === 'number' && typeof data.lng === 'number') {
          alCambiar(data.lat, data.lng);
          setTextoBusqueda('');
          setNotaGps('Enlace de Google Maps ubicado con precisión. Mueve el pin si deseas afinar la puerta.');
          setTimeout(() => setNotaGps(null), 4000);
          return;
        }
        setNotaGps(
          data.error?.mensaje ??
            'No se pudo leer ese enlace corto. En Google Maps mantén presionado el punto y copia las coordenadas.'
        );
        setTimeout(() => setNotaGps(null), 4500);
        return;
      } catch {
        setNotaGps('No se pudo abrir el enlace de Google Maps. Pega las coordenadas directamente.');
        setTimeout(() => setNotaGps(null), 4000);
        return;
      } finally {
        setBuscando(false);
      }
    }

    // 3. Punto clave local de Huamanga
    const puntoLocal = PUNTOS_REFERENCIA_HUAMANGA.find((p) =>
      p.nombre.toLowerCase().includes(consulta.toLowerCase())
    );
    if (puntoLocal) {
      alCambiar(puntoLocal.lat, puntoLocal.lng);
      setTextoBusqueda('');
      setNotaGps(`Mapa centrado en ${puntoLocal.nombre}`);
      setTimeout(() => setNotaGps(null), 3000);
      return;
    }

    // 4. Geocodificación en Huamanga / Ayacucho (OpenStreetMap)
    setBuscando(true);
    try {
      const consultaNormalizada = consulta.replace(/\bJr\.?\s+/gi, 'Jirón ');
      const termino =
        consultaNormalizada.includes('Ayacucho') ||
        consultaNormalizada.includes('Huamanga')
          ? consultaNormalizada
          : `${consultaNormalizada}, Ayacucho, Perú`;

      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&countrycodes=pe&q=${encodeURIComponent(
          termino
        )}&limit=1&viewbox=-74.26,-13.11,-74.18,-13.21`
      );
      const data = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name: string;
      }>;
      if (data && data.length > 0) {
        const item = data[0];
        const nuevaLat = Number(Number(item.lat).toFixed(6));
        const nuevaLng = Number(Number(item.lon).toFixed(6));
        alCambiar(nuevaLat, nuevaLng);
        setTextoBusqueda('');
        setNotaGps('Punto encontrado en Huamanga. Puedes arrastrar el pin a la puerta exacta.');
        setTimeout(() => setNotaGps(null), 3500);
      } else {
        setNotaGps(
          'OpenStreetMap no encontró esa calle exacta. Pega el link o coordenadas de Google Maps, o toca directo en el mapa.'
        );
        setTimeout(() => setNotaGps(null), 4500);
      }
    } catch {
      setNotaGps('Error al buscar. Pega coordenadas o marca el punto directo en el mapa.');
      setTimeout(() => setNotaGps(null), 3500);
    } finally {
      setBuscando(false);
    }
  };

  const copiarCoordenadas = () => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(`${lat}, ${lng}`);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2000);
    }
  };

  const aplicarDireccionDetectada = () => {
    if (direccionDetectada && alSugerirDireccion) {
      alSugerirDireccion(direccionDetectada);
      setNotaGps('Dirección aplicada al formulario');
      setTimeout(() => setNotaGps(null), 2500);
    }
  };

  return (
    <div className="flex flex-col gap-2.5 rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      {/* Barra superior: Buscador / Google Maps + GPS + Lugares clave */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          <div className="relative flex-1 flex items-center">
            <Search className="absolute left-3 h-4 w-4 text-slate-400 pointer-events-none" />
            <input
              type="text"
              autoComplete="off"
              spellCheck={false}
              suppressHydrationWarning
              value={textoBusqueda}
              onChange={(e) => setTextoBusqueda(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void manejarBusquedaOEntrada();
                }
              }}
              placeholder="Buscar jirón, pegar link de Google Maps o coords (-13.16..., -74.22...)"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-16 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E56F0] focus:border-transparent transition"
            />
            <button
              type="button"
              onClick={() => void manejarBusquedaOEntrada()}
              disabled={buscando || !textoBusqueda.trim()}
              className="absolute right-1.5 h-6 rounded-lg bg-[#1E56F0] px-2 text-[11px] font-semibold text-white hover:bg-[#1545c7] disabled:opacity-40 transition"
            >
              {buscando ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Ubicar'}
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={detectarGPS}
              disabled={obteniendoGps}
              title="Centrar en tu ubicación GPS"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-2.5 text-xs font-semibold text-[#1E56F0] hover:bg-blue-100/70 active:scale-95 transition disabled:opacity-60"
            >
              {obteniendoGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>GPS</span>
            </button>

            <div className="relative">
              <select
                aria-label="Centrar en lugar de Huamanga"
                defaultValue=""
                onChange={(e) => {
                  const seleccionado = PUNTOS_REFERENCIA_HUAMANGA.find(
                    (p) => p.nombre === e.target.value
                  );
                  if (seleccionado) {
                    alCambiar(seleccionado.lat, seleccionado.lng);
                    setNotaGps(`Centrado en ${seleccionado.nombre}`);
                    setTimeout(() => setNotaGps(null), 3000);
                  }
                  e.target.value = '';
                }}
                className="h-9 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-700 hover:bg-slate-100 focus:outline-none focus:ring-2 focus:ring-[#1E56F0] cursor-pointer"
              >
                <option value="" disabled>
                  📍 Lugares clave...
                </option>
                {PUNTOS_REFERENCIA_HUAMANGA.map((punto) => (
                  <option key={punto.nombre} value={punto.nombre}>
                    {punto.nombre}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {notaGps && (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-blue-50/70 rounded-lg px-2.5 py-1">
            <Compass className="h-3 w-3 shrink-0" />
            <span>{notaGps}</span>
          </div>
        )}

        {/* Dirección detectada automáticamente */}
        {alSugerirDireccion && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF5A0F]" />
              <span className="text-[11px] font-medium text-slate-500 shrink-0">
                Dirección en mapa:
              </span>
              <span className="text-[11px] font-semibold text-[#0B1226] truncate">
                {detectandoDireccion ? (
                  <span className="text-slate-400 italic">Identificando calle...</span>
                ) : (
                  direccionDetectada || 'Toca el mapa para fijar'
                )}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0 text-[11px]">
              {direccionDetectada && direccionActual !== direccionDetectada && (
                <button
                  type="button"
                  onClick={aplicarDireccionDetectada}
                  className="flex items-center gap-1 rounded-md bg-white border border-[#1E56F0] px-2 py-0.5 font-semibold text-[#1E56F0] hover:bg-blue-50 transition"
                >
                  <Sparkles className="h-3 w-3" />
                  Usar dirección
                </button>
              )}
              <label className="flex items-center gap-1 cursor-pointer select-none text-slate-600">
                <input
                  type="checkbox"
                  checked={autoActualizar}
                  onChange={(e) => setAutoActualizar(e.target.checked)}
                  className="h-3.5 w-3.5 rounded border-slate-300 text-[#1E56F0] focus:ring-[#1E56F0]"
                />
                <span className="text-[10px] text-slate-500">Auto-sincronizar</span>
              </label>
            </div>
          </div>
        )}

        {/* Referencia de cruce de jirones / esquina: Automático o Manual */}
        {alCambiarReferencia && (
          <div className="rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[#0B1226]">
                <Signpost className="h-3.5 w-3.5 text-[#1E56F0]" />
                Referencia (entre qué jirones o punto cercano)
              </span>
              <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => {
                    setModoReferencia('auto');
                    if (referenciaSugerida) {
                      alCambiarReferencia(referenciaSugerida);
                    }
                  }}
                  className={`rounded-md px-2 py-0.5 transition ${
                    modoReferencia === 'auto'
                      ? 'bg-[#1E56F0] text-white'
                      : 'text-[#64748B] hover:text-[#0B1226]'
                  }`}
                >
                  Automático
                </button>
                <button
                  type="button"
                  onClick={() => setModoReferencia('manual')}
                  className={`rounded-md px-2 py-0.5 transition ${
                    modoReferencia === 'manual'
                      ? 'bg-[#1E56F0] text-white'
                      : 'text-[#64748B] hover:text-[#0B1226]'
                  }`}
                >
                  Escribir
                </button>
              </div>
            </div>

            {modoReferencia === 'auto' ? (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs">
                <span className="text-[#0B1226] truncate">
                  {detectandoRef
                    ? 'Detectando jirones cercanos...'
                    : referenciaActual ||
                      referenciaSugerida ||
                      'Mueve el pin para detectar el cruce cercano'}
                </span>
                <button
                  type="button"
                  onClick={() => setModoReferencia('manual')}
                  className="shrink-0 text-[11px] font-semibold text-[#1E56F0] hover:underline"
                >
                  Editar
                </button>
              </div>
            ) : (
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                suppressHydrationWarning
                value={referenciaActual ?? ''}
                onChange={(e) => alCambiarReferencia(e.target.value)}
                placeholder="Ej. Esquina Jr. 28 de Julio con Jr. Asamblea / Frente al arco"
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-[#0B1226] outline-none focus:border-[#1E56F0]"
              />
            )}
          </div>
        )}
      </div>

      {/* Contenedor del mapa Leaflet */}
      <div
        className={`relative ${alturaClase} w-full overflow-hidden rounded-xl border border-slate-300 shadow-inner`}
      >
        <MapContainer
          center={[lat, lng]}
          zoom={17}
          scrollWheelZoom
          className="h-full w-full z-0"
        >
          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />
          <ManejadorEventosMapa lat={lat} lng={lng} alCambiar={alCambiar} />
          <Marker
            position={[lat, lng]}
            icon={icono}
            draggable
            eventHandlers={{
              dragend(evento) {
                const marker = evento.target;
                const posicion = marker.getLatLng();
                alCambiar(
                  Number(posicion.lat.toFixed(6)),
                  Number(posicion.lng.toFixed(6))
                );
              },
            }}
          />
        </MapContainer>

        <div className="absolute top-2 right-2 z-[400] flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-mono text-slate-700 shadow border border-slate-200/90 backdrop-blur-sm">
          <span>
            {lat.toFixed(5)}, {lng.toFixed(5)}
          </span>
          <button
            type="button"
            onClick={copiarCoordenadas}
            title="Copiar coordenadas"
            className="ml-1 text-slate-400 hover:text-slate-700"
          >
            {copiado ? (
              <Check className="h-3 w-3 text-emerald-600" />
            ) : (
              <Copy className="h-3 w-3" />
            )}
          </button>
        </div>

        <div className="pointer-events-none absolute bottom-2 left-2 right-2 z-[400] flex justify-center">
          <div className="rounded-lg bg-[#0B1226]/80 px-2.5 py-1 text-center text-[10px] sm:text-[11px] font-medium text-white shadow backdrop-blur-sm">
            📍 Haz clic o arrastra el pin directo a la puerta del negocio (también puedes pegar un link de Google Maps)
          </div>
        </div>
      </div>
    </div>
  );
}
