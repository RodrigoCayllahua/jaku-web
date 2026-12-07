'use client';

import 'leaflet/dist/leaflet.css';
import { useMemo } from 'react';
import { MapContainer, Marker, Popup, TileLayer } from 'react-leaflet';
import { crearIconoDivLocal } from '@/modulos/mapa/iconos';

interface PropiedadesMapaDetalleInner {
  nombre: string;
  direccion: string;
  referencia?: string | null;
  categoria?: string;
  lat: number;
  lng: number;
}

export default function MapaDetalleInner({
  nombre,
  direccion,
  referencia,
  categoria = 'otros',
  lat,
  lng,
}: PropiedadesMapaDetalleInner) {
  const icono = useMemo(
    () => crearIconoDivLocal(categoria, '', true),
    [categoria]
  );

  return (
    <div className="h-64 w-full overflow-hidden rounded-xl border border-slate-200">
      <MapContainer
        center={[lat, lng]}
        zoom={16}
        scrollWheelZoom={false}
        className="h-full w-full z-0"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <Marker position={[lat, lng]} icon={icono}>
          <Popup>
            <div className="text-xs">
              <p className="font-bold text-slate-900">{nombre}</p>
              <p className="text-slate-600">{direccion}</p>
              {referencia && (
                <p className="mt-1 font-medium text-[#1E56F0]">
                  Ref: {referencia}
                </p>
              )}
            </div>
          </Popup>
        </Marker>
      </MapContainer>
    </div>
  );
}
