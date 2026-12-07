'use client';

import 'leaflet/dist/leaflet.css';
import { useEffect, useMemo, useRef } from 'react';
import Link from 'next/link';
import {
  Circle,
  MapContainer,
  Marker,
  Popup,
  TileLayer,
  Tooltip,
  useMap,
} from 'react-leaflet';
import { PLAZA_ARMAS_HUAMANGA } from '@/compartido/constantes/huamanga';
import type { LocalBusqueda } from '@/compartido/tipos';
import {
  formatearDistancia,
  formatearMoneda,
  formatearRangoSimbolo,
} from '@/compartido/utilidades/formato';
import { crearIconoDivLocal, crearIconoUsuario } from '@/modulos/mapa/iconos';

interface PropiedadesMapaLocalesInner {
  locales: LocalBusqueda[];
  centroLat?: number;
  centroLng?: number;
  usuarioLat?: number;
  usuarioLng?: number;
  tieneUbicacionUsuario: boolean;
  radioMetros?: number;
  localSeleccionadoId?: string | null;
  alSeleccionarLocal?: (id: string) => void;
}

function ControladorMapa({
  lat,
  lng,
  localSeleccionado,
}: {
  lat: number;
  lng: number;
  localSeleccionado: LocalBusqueda | undefined;
}) {
  const map = useMap();
  const prevSeleccionadoIdRef = useRef<string | null>(null);
  const prevCentroRef = useRef<{ lat: number; lng: number }>({ lat, lng });

  useEffect(() => {
    if (localSeleccionado) {
      if (prevSeleccionadoIdRef.current !== localSeleccionado.id) {
        prevSeleccionadoIdRef.current = localSeleccionado.id;
        prevCentroRef.current = {
          lat: localSeleccionado.lat,
          lng: localSeleccionado.lng,
        };
        map.flyTo(
          [localSeleccionado.lat, localSeleccionado.lng],
          Math.max(map.getZoom(), 17),
          { duration: 0.6 }
        );
      }
      return;
    }

    prevSeleccionadoIdRef.current = null;
    if (
      prevCentroRef.current.lat !== lat ||
      prevCentroRef.current.lng !== lng
    ) {
      prevCentroRef.current = { lat, lng };
      map.flyTo([lat, lng], 15, { duration: 0.5 });
    }
  }, [lat, lng, localSeleccionado, map]);

  return null;
}

export default function MapaLocalesInner({
  locales,
  centroLat = PLAZA_ARMAS_HUAMANGA.lat,
  centroLng = PLAZA_ARMAS_HUAMANGA.lng,
  usuarioLat,
  usuarioLng,
  tieneUbicacionUsuario,
  radioMetros,
  localSeleccionadoId,
  alSeleccionarLocal,
}: PropiedadesMapaLocalesInner) {
  const iconoUsuario = useMemo(() => crearIconoUsuario(), []);

  const localSeleccionado = useMemo(
    () => locales.find((l) => l.id === localSeleccionadoId),
    [locales, localSeleccionadoId]
  );

  const iconosPorLocal = useMemo(() => {
    const mapa = new Map<string, ReturnType<typeof crearIconoDivLocal>>();
    for (const local of locales) {
      const seleccionado = local.id === localSeleccionadoId;
      const simbolo = formatearRangoSimbolo(local.rango);
      mapa.set(
        local.id,
        crearIconoDivLocal(local.categoria, simbolo, seleccionado)
      );
    }
    return mapa;
  }, [locales, localSeleccionadoId]);

  return (
    <div className="h-[440px] w-full overflow-hidden rounded-2xl border border-slate-200 shadow-sm sm:h-[540px]">
      <MapContainer
        center={[centroLat, centroLng]}
        zoom={15}
        scrollWheelZoom
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />

        <ControladorMapa
          lat={centroLat}
          lng={centroLng}
          localSeleccionado={localSeleccionado}
        />

        {tieneUbicacionUsuario && (
          <Marker
            position={[usuarioLat ?? centroLat, usuarioLng ?? centroLng]}
            icon={iconoUsuario}
            zIndexOffset={900}
          >
            <Tooltip direction="top" offset={[0, -10]} className="jaku-tip">
              <span className="font-semibold">Tu ubicación actual</span>
            </Tooltip>
            <Popup>
              <div className="text-xs font-semibold text-slate-800">
                Tu ubicación actual
              </div>
            </Popup>
          </Marker>
        )}

        {tieneUbicacionUsuario && radioMetros && radioMetros > 0 && (
          <Circle
            center={[usuarioLat ?? centroLat, usuarioLng ?? centroLng]}
            radius={radioMetros}
            pathOptions={{
              color: '#1E56F0',
              fillColor: '#E6F1FF',
              fillOpacity: 0.14,
              weight: 1.5,
            }}
          />
        )}

        {locales.map((local) => {
          const seleccionado = local.id === localSeleccionadoId;
          const simbolo = formatearRangoSimbolo(local.rango);
          const distancia = formatearDistancia(local.distancia_metros);
          const icono =
            iconosPorLocal.get(local.id) ??
            crearIconoDivLocal(local.categoria, simbolo, seleccionado);

          return (
            <Marker
              key={local.id}
              position={[local.lat, local.lng]}
              icon={icono}
              zIndexOffset={seleccionado ? 1000 : 1}
              eventHandlers={{
                click: () => {
                  alSeleccionarLocal?.(local.id);
                },
              }}
            >
              <Tooltip
                direction="top"
                offset={[0, -40]}
                className="jaku-tip"
              >
                <div>
                  <b className="font-display font-bold">{local.nombre}</b>
                  <div className="text-[11px] opacity-90">
                    {local.categoria}
                    {local.precio_ref
                      ? ` · ${formatearMoneda(local.precio_ref)}`
                      : ''}
                    {distancia ? ` · a ${distancia}` : ''}
                  </div>
                </div>
              </Tooltip>

              <Popup>
                <div className="min-w-[190px] space-y-1.5 py-0.5">
                  <span className="inline-block rounded bg-[#E6F1FF] px-2 py-0.5 text-[11px] font-semibold text-[#1E56F0]">
                    {local.categoria}
                  </span>
                  <h3 className="font-display text-sm font-bold text-[#0B1226]">
                    {local.nombre}
                  </h3>
                  <p className="text-xs font-medium text-slate-700">
                    {formatearMoneda(local.precio_ref)} · {simbolo}
                    {distancia ? ` · a ${distancia}` : ''}
                  </p>
                  <p className="text-[11px] text-slate-500">{local.direccion}</p>
                  <Link
                    href={`/local/${local.slug}`}
                    className="mt-1 inline-block w-full rounded-lg bg-[#1E56F0] px-3 py-1.5 text-center text-xs font-semibold text-white hover:bg-[#1640B8]"
                  >
                    Ver ficha
                  </Link>
                </div>
              </Popup>
            </Marker>
          );
        })}
      </MapContainer>
    </div>
  );
}
