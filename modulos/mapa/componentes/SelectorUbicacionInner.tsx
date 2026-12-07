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
  const limpio = texto.trim();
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
    map.setView([lat, lng], map.getZoom() < 15 ? 16 : map.getZoom(), {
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

  // Detección automática de dirección (Reverse Geocoding)
  const [detectandoDireccion, setDetectandoDireccion] = useState(false);
  const [direccionDetectada, setDireccionDetectada] = useState<string | null>(null);
  const [autoActualizar, setAutoActualizar] = useState(true);

  const temporizadorRef = useRef<NodeJS.Timeout | null>(null);

  // Reverse Geocoding cuando cambia lat/lng
  useEffect(() => {
    if (temporizadorRef.current) {
      clearTimeout(temporizadorRef.current);
    }

    temporizadorRef.current = setTimeout(async () => {
      setDetectandoDireccion(true);
      try {
        const respuesta = await fetch(
          `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}&zoom=18&addressdetails=1`
        );
        if (!respuesta.ok) {
          setDetectandoDireccion(false);
          return;
        }
        const data = (await respuesta.json()) as {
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
        }
      } catch {
        // Fallback silencioso si no hay conexión o Nominatim no responde
      } finally {
        setDetectandoDireccion(false);
      }
    }, 450);

    return () => {
      if (temporizadorRef.current) {
        clearTimeout(temporizadorRef.current);
      }
    };
  }, [lat, lng, autoActualizar, alSugerirDireccion]);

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
        // Notificación sutil, sin alarmas rojas gigantes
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

    // 1. ¿Es coordenada numérica o link de Google Maps?
    const coords = extraerCoordenadas(consulta);
    if (coords) {
      alCambiar(coords.lat, coords.lng);
      setTextoBusqueda('');
      setNotaGps(`Coordenadas aplicadas: ${coords.lat}, ${coords.lng}`);
      setTimeout(() => setNotaGps(null), 3000);
      return;
    }

    // 2. ¿Coincide con algún punto clave local de Huamanga?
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

    // 3. Geocodificación por nombre en OpenStreetMap
    setBuscando(true);
    try {
      const termino = consulta.includes('Ayacucho') || consulta.includes('Huamanga')
        ? consulta
        : `${consulta}, Ayacucho`;

      const res = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&q=${encodeURIComponent(
          termino
        )}&limit=1&viewbox=-74.25,-13.12,-74.19,-13.20`
      );
      const data = (await res.json()) as Array<{ lat: string; lon: string; display_name: string }>;
      if (data && data.length > 0) {
        const item = data[0];
        const nuevaLat = Number(Number(item.lat).toFixed(6));
        const nuevaLng = Number(Number(item.lon).toFixed(6));
        alCambiar(nuevaLat, nuevaLng);
        setTextoBusqueda('');
        setNotaGps(`Punto encontrado en Huamanga`);
        setTimeout(() => setNotaGps(null), 3000);
      } else {
        setNotaGps('No se encontró esa calle. Puedes ubicarla haciendo clic en el mapa.');
        setTimeout(() => setNotaGps(null), 4000);
      }
    } catch {
      setNotaGps('Error al buscar. Marca el punto directamente en el mapa.');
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
      {/* Barra unificada superior: Buscador + GPS + Dropdown de puntos clave */}
      <div className="flex flex-col gap-2">
        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
          {/* Buscador inteligente */}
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
              placeholder="Buscar calle o pegar coords (-13.16..., -74.22... o link)"
              className="h-9 w-full rounded-xl border border-slate-200 bg-slate-50 pl-9 pr-16 text-xs text-slate-800 placeholder-slate-400 focus:bg-white focus:outline-none focus:ring-2 focus:ring-[#1E56F0] focus:border-transparent transition"
            />
            <button
              type="button"
              onClick={() => void manejarBusquedaOEntrada()}
              disabled={buscando || !textoBusqueda.trim()}
              className="absolute right-1.5 h-6 rounded-lg bg-[#1E56F0] px-2 text-[11px] font-semibold text-white hover:bg-[#1545c7] disabled:opacity-40 transition"
            >
              {buscando ? <Loader2 className="h-3 w-3 animate-spin" /> : 'Ir'}
            </button>
          </div>

          {/* Acciones compactas: GPS y Puntos de Referencia */}
          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={detectarGPS}
              disabled={obteniendoGps}
              title="Centrar en la ubicación física de tu celular o computadora"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-blue-200 bg-blue-50/80 px-2.5 text-xs font-semibold text-[#1E56F0] hover:bg-blue-100/70 active:scale-95 transition disabled:opacity-60"
            >
              {obteniendoGps ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              <span>GPS</span>
            </button>

            {/* Selector desplegable de lugares de Huamanga */}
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

        {/* Notificación sutil (temporal, nunca bloqueante ni roja alarmante) */}
        {notaGps && (
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-blue-700 bg-blue-50/70 rounded-lg px-2.5 py-1">
            <Compass className="h-3 w-3 shrink-0" />
            <span>{notaGps}</span>
          </div>
        )}

        {/* Barra de Dirección Detectada Automáticamente (Reverse Geocoding) */}
        {alSugerirDireccion && (
          <div className="flex flex-wrap items-center justify-between gap-1.5 rounded-xl bg-slate-50 border border-slate-200/80 px-2.5 py-1.5 text-xs">
            <div className="flex items-center gap-1.5 min-w-0">
              <MapPin className="h-3.5 w-3.5 shrink-0 text-[#FF5A0F]" />
              <span className="text-[11px] font-medium text-slate-500 shrink-0">
                Dirección en el mapa:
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
                  Usar como dirección exacta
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
      </div>

      {/* Contenedor del mapa Leaflet */}
      <div
        className={`relative ${alturaClase} w-full overflow-hidden rounded-xl border border-slate-300 shadow-inner`}
      >
        <MapContainer
          center={[lat, lng]}
          zoom={16}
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

        {/* Badge discreto de coordenadas en la esquina superior derecha */}
        <div className="absolute top-2 right-2 z-[400] flex items-center gap-1 rounded-lg bg-white/95 px-2 py-1 text-[11px] font-mono text-slate-700 shadow border border-slate-200/90 backdrop-blur-sm">
          <span>{lat.toFixed(5)}, {lng.toFixed(5)}</span>
          <button
            type="button"
            onClick={copiarCoordenadas}
            title="Copiar coordenadas"
            className="ml-1 text-slate-400 hover:text-slate-700"
          >
            {copiado ? <Check className="h-3 w-3 text-emerald-600" /> : <Copy className="h-3 w-3" />}
          </button>
        </div>

        {/* Guía flotante centrada en la parte inferior */}
        <div className="pointer-events-none absolute bottom-2 left-2 right-2 z-[400] flex justify-center">
          <div className="rounded-lg bg-[#0B1226]/80 px-2.5 py-1 text-center text-[10px] sm:text-[11px] font-medium text-white shadow backdrop-blur-sm">
            📍 Haz clic o arrastra el pin exactamente en la puerta de tu local
          </div>
        </div>
      </div>
    </div>
  );
}
