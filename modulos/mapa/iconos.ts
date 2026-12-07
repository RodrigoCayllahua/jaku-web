'use client';

import L from 'leaflet';
import { obtenerSlugCategoria } from '@/compartido/utilidades/categorias';

export { obtenerSlugCategoria };

const CACHE_ICONOS_LOCAL = new Map<string, L.DivIcon>();
let iconoUsuarioCache: L.DivIcon | null = null;

function escaparHtml(valor: string): string {
  return valor
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function crearIconoDivLocal(
  categoria: string,
  precio: string,
  seleccionado = false
): L.DivIcon {
  const slug = obtenerSlugCategoria(categoria);
  const clave = `${slug}|${precio}|${seleccionado ? '1' : '0'}`;
  const existente = CACHE_ICONOS_LOCAL.get(clave);
  if (existente) {
    return existente;
  }

  const w = seleccionado ? 50 : 36;
  const h = Math.round((w * 54) / 42);
  const pinUrl = `/img/pines/pin_${slug}.svg`;
  const chipHtml = precio
    ? `<span class="jaku-chip">${escaparHtml(precio)}</span>`
    : '';

  const icono = L.divIcon({
    className: 'jaku-marker' + (seleccionado ? ' is-selected' : ''),
    html: `<img src="${pinUrl}" width="${w}" height="${h}" alt="" />${chipHtml}`,
    iconSize: [w, h],
    iconAnchor: [w / 2, Math.round((h * 52.5) / 54)],
    tooltipAnchor: [0, -h],
  });

  CACHE_ICONOS_LOCAL.set(clave, icono);
  return icono;
}

export const crearIconoLocal = crearIconoDivLocal;

export function crearIconoUsuario(): L.DivIcon {
  if (iconoUsuarioCache) {
    return iconoUsuarioCache;
  }
  iconoUsuarioCache = L.divIcon({
    className: 'jaku-pin-usuario',
    html: `
      <div style="
        width:18px;
        height:18px;
        border-radius:9999px;
        background:#1E56F0;
        border:3px solid #ffffff;
        box-shadow:0 0 0 6px rgba(30,86,240,0.25);
      "></div>
    `,
    iconSize: [18, 18],
    iconAnchor: [9, 9],
  });
  return iconoUsuarioCache;
}
