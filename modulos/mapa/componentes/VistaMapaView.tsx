'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Compass,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
} from 'lucide-react';
import {
  CATEGORIAS_LOCAL,
  OPCIONES_RADIO_METROS,
  PLAZA_ARMAS_HUAMANGA,
  RANGOS_PRESUPUESTO,
} from '@/compartido/constantes/huamanga';
import type { LocalBusqueda, RangoPresupuesto } from '@/compartido/tipos';
import {
  formatearDistancia,
  formatearMoneda,
  formatearRangoSimbolo,
} from '@/compartido/utilidades/formato';
import { BackButton } from '@/compartido/componentes/BackButton';
import { MapaLocales } from '@/modulos/mapa/componentes/MapaLocales';

interface PropiedadesVistaMapaView {
  localesIniciales: LocalBusqueda[];
}

const DISTANCIA_MAXIMA_HUAMANGA_METROS = 25000;

function calcularDistanciaMetros(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const rad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371000;
  const dLat = rad(lat2 - lat1);
  const dLng = rad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(rad(lat1)) *
      Math.cos(rad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return Math.round(R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

export function VistaMapaView({ localesIniciales }: PropiedadesVistaMapaView) {
  const [locales] = useState<LocalBusqueda[]>(localesIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('');
  const [rangoSeleccionado, setRangoSeleccionado] = useState<
    RangoPresupuesto | undefined
  >(undefined);
  const [radioMetros, setRadioMetros] = useState<number | undefined>(undefined);

  const [centroMapa, setCentroMapa] = useState<{ lat: number; lng: number }>({
    lat: PLAZA_ARMAS_HUAMANGA.lat,
    lng: PLAZA_ARMAS_HUAMANGA.lng,
  });
  const [ubicacionUsuario, setUbicacionUsuario] = useState<{
    lat: number;
    lng: number;
  } | null>(null);
  const [puntoReferencia, setPuntoReferencia] = useState<{
    lat: number;
    lng: number;
  }>({
    lat: PLAZA_ARMAS_HUAMANGA.lat,
    lng: PLAZA_ARMAS_HUAMANGA.lng,
  });
  const [tieneUbicacion, setTieneUbicacion] = useState(false);
  const [cargandoUbicacion, setCargandoUbicacion] = useState(false);
  const [avisoUbicacion, setAvisoUbicacion] = useState<string | null>(null);
  const [localSeleccionadoId, setLocalSeleccionadoId] = useState<string | null>(
    null
  );
  const [vistaMovil, setVistaMovil] = useState<'mapa' | 'lista'>('mapa');

  const activarUbicacionUsuario = useCallback((automatico = false) => {
    setAvisoUbicacion(null);
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      if (!automatico) {
        setAvisoUbicacion(
          'Tu navegador no permite geolocalización. Se usa la Plaza Mayor de Huamanga como referencia.'
        );
      }
      setTieneUbicacion(false);
      setUbicacionUsuario(null);
      return;
    }

    setCargandoUbicacion(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nueva = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        };
        const distanciaPlaza = calcularDistanciaMetros(
          nueva.lat,
          nueva.lng,
          PLAZA_ARMAS_HUAMANGA.lat,
          PLAZA_ARMAS_HUAMANGA.lng
        );

        setCargandoUbicacion(false);
        setLocalSeleccionadoId(null);

        if (distanciaPlaza > DISTANCIA_MAXIMA_HUAMANGA_METROS) {
          setUbicacionUsuario(null);
          setTieneUbicacion(false);
          setCentroMapa({
            lat: PLAZA_ARMAS_HUAMANGA.lat,
            lng: PLAZA_ARMAS_HUAMANGA.lng,
          });
          setPuntoReferencia({
            lat: PLAZA_ARMAS_HUAMANGA.lat,
            lng: PLAZA_ARMAS_HUAMANGA.lng,
          });
          setAvisoUbicacion(
            'Tu ubicación GPS está fuera de Huamanga. Centramos el mapa en la Plaza Mayor para mostrarte los lugares disponibles.'
          );
          return;
        }

        setUbicacionUsuario(nueva);
        setCentroMapa(nueva);
        setPuntoReferencia(nueva);
        setTieneUbicacion(true);
        setAvisoUbicacion(null);
      },
      () => {
        setCargandoUbicacion(false);
        setTieneUbicacion(false);
        setUbicacionUsuario(null);
        setLocalSeleccionadoId(null);
        setCentroMapa({
          lat: PLAZA_ARMAS_HUAMANGA.lat,
          lng: PLAZA_ARMAS_HUAMANGA.lng,
        });
        setPuntoReferencia({
          lat: PLAZA_ARMAS_HUAMANGA.lat,
          lng: PLAZA_ARMAS_HUAMANGA.lng,
        });
        setAvisoUbicacion(
          automatico
            ? 'Activa el permiso de ubicación para ordenar los lugares desde donde estás. Mientras tanto mostramos referencias desde la Plaza Mayor.'
            : 'No se pudo obtener tu GPS actual. Mostrando referencias desde la Plaza Mayor de Huamanga.'
        );
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 60000 }
    );
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      activarUbicacionUsuario(true);
    }, 0);
    return () => window.clearTimeout(timer);
  }, [activarUbicacionUsuario]);

  const localesFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return locales
      .filter((l) => {
        const coincideCat =
          !categoriaSeleccionada ||
          l.categoria.toLowerCase() === categoriaSeleccionada.toLowerCase();
        const coincideRango =
          !rangoSeleccionado || l.rango === rangoSeleccionado;
        const coincideTexto =
          !termino ||
          l.nombre.toLowerCase().includes(termino) ||
          l.categoria.toLowerCase().includes(termino) ||
          l.direccion.toLowerCase().includes(termino);
        return coincideCat && coincideRango && coincideTexto;
      })
      .map((l) => ({
        ...l,
        distancia_metros: calcularDistanciaMetros(
          puntoReferencia.lat,
          puntoReferencia.lng,
          l.lat,
          l.lng
        ),
      }))
      .filter(
        (l) => !radioMetros || (l.distancia_metros ?? Infinity) <= radioMetros
      )
      .sort(
        (a, b) =>
          (a.distancia_metros ?? Infinity) - (b.distancia_metros ?? Infinity)
      );
  }, [
    locales,
    busqueda,
    categoriaSeleccionada,
    rangoSeleccionado,
    radioMetros,
    puntoReferencia,
  ]);

  return (
    <div className="flex min-h-[calc(100vh-140px)] flex-col bg-[#F8FAFC]">
      {/* Encabezado Compacto del Mapa */}
      <div className="border-b border-slate-200 bg-white px-4 py-4 sm:px-6">
        <div className="mx-auto flex max-w-7xl flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div>
            <div className="mb-2">
              <BackButton fallbackHref="/" label="Volver" />
            </div>
            <div className="flex items-center gap-2">
              <Compass className="h-5 w-5 text-[#1E56F0]" />
              <h1 className="font-display text-xl font-extrabold text-[#0B1226]">
                Mapa Interactivo de Huamanga
              </h1>
              <span className="rounded-full bg-[#E6F1FF] px-2.5 py-0.5 text-xs font-bold tabular-nums text-[#1E56F0]">
                {localesFiltrados.length} lugares
              </span>
            </div>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {cargandoUbicacion
                ? 'Ubicando tu posición actual en Huamanga...'
                : tieneUbicacion
                  ? 'Ordenado de más cercano a más lejano según tu ubicación GPS actual.'
                  : 'Referencia actual: Plaza Mayor de Huamanga. Ordenados del más cercano al más lejano.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => activarUbicacionUsuario(false)}
              disabled={cargandoUbicacion}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-xs transition ${
                tieneUbicacion
                  ? 'border-[#1E56F0] bg-[#E6F1FF]/70 text-[#1E56F0] hover:bg-[#E6F1FF]'
                  : 'border-slate-200 bg-white text-[#0B1226] hover:border-[#1E56F0] hover:bg-[#E6F1FF]/60'
              }`}
            >
              {cargandoUbicacion ? (
                <Loader2 className="h-4 w-4 animate-spin text-[#1E56F0]" />
              ) : (
                <LocateFixed className="h-4 w-4 text-[#FF5A0F]" />
              )}
              {cargandoUbicacion
                ? 'Ubicando...'
                : tieneUbicacion
                  ? 'Centrar en mi GPS'
                  : 'Buscar cerca de mí'}
            </button>

            <button
              type="button"
              onClick={() => {
                setLocalSeleccionadoId(null);
                setCentroMapa({
                  lat: PLAZA_ARMAS_HUAMANGA.lat,
                  lng: PLAZA_ARMAS_HUAMANGA.lng,
                });
                setPuntoReferencia({
                  lat: PLAZA_ARMAS_HUAMANGA.lat,
                  lng: PLAZA_ARMAS_HUAMANGA.lng,
                });
                setUbicacionUsuario(null);
                setTieneUbicacion(false);
                setRadioMetros(undefined);
                setAvisoUbicacion(null);
              }}
              className="min-h-[44px] rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
            >
              Centrar Plaza Mayor
            </button>
          </div>
        </div>

        {avisoUbicacion && (
          <div className="mx-auto mt-3 max-w-7xl rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900">
            {avisoUbicacion}
          </div>
        )}

        {/* Filtros Compactos */}
        <div className="mx-auto mt-4 flex max-w-7xl flex-wrap items-center gap-3">
          <div className="relative min-w-[200px] flex-1" suppressHydrationWarning>
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              type="text"
              name="busqueda_mapa"
              autoComplete="off"
              spellCheck={false}
              placeholder="Buscar en el mapa..."
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2 pl-9 pr-3 text-xs text-[#0B1226] outline-none focus:border-[#1E56F0]"
              suppressHydrationWarning
            />
          </div>

          <select
            aria-label="Filtrar por categoría"
            value={categoriaSeleccionada}
            onChange={(e) => setCategoriaSeleccionada(e.target.value)}
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0B1226] outline-none focus:border-[#1E56F0]"
          >
            <option value="">Todas las categorías</option>
            {CATEGORIAS_LOCAL.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por presupuesto"
            value={rangoSeleccionado ?? ''}
            onChange={(e) =>
              setRangoSeleccionado(
                e.target.value
                  ? (Number(e.target.value) as RangoPresupuesto)
                  : undefined
              )
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0B1226] outline-none focus:border-[#1E56F0]"
          >
            <option value="">Cualquier presupuesto</option>
            {RANGOS_PRESUPUESTO.map((r) => (
              <option key={r.valor} value={r.valor}>
                {r.simbolo} {r.etiqueta} ({r.descripcion})
              </option>
            ))}
          </select>

          <select
            aria-label="Filtrar por radio de distancia"
            value={radioMetros ?? ''}
            onChange={(e) =>
              setRadioMetros(e.target.value ? Number(e.target.value) : undefined)
            }
            className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-[#0B1226] outline-none focus:border-[#1E56F0]"
          >
            <option value="">Cualquier distancia (todos)</option>
            {OPCIONES_RADIO_METROS.map((op) => (
              <option key={op.valor} value={op.valor}>
                Cerca (hasta {op.etiqueta})
              </option>
            ))}
          </select>

          {(busqueda || categoriaSeleccionada || rangoSeleccionado || radioMetros) && (
            <button
              type="button"
              onClick={() => {
                setBusqueda('');
                setCategoriaSeleccionada('');
                setRangoSeleccionado(undefined);
                setRadioMetros(undefined);
              }}
              className="text-xs font-semibold text-rose-600 hover:underline"
            >
              Limpiar filtros
            </button>
          )}

          {/* Alternador Móvil Mapa / Lista */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1 lg:hidden">
            <button
              type="button"
              onClick={() => setVistaMovil('mapa')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                vistaMovil === 'mapa'
                  ? 'bg-white text-[#1E56F0] shadow-xs'
                  : 'text-[#64748B]'
              }`}
            >
              <MapIcon className="h-3.5 w-3.5" />
              Mapa
            </button>
            <button
              type="button"
              onClick={() => setVistaMovil('lista')}
              className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-semibold ${
                vistaMovil === 'lista'
                  ? 'bg-white text-[#1E56F0] shadow-xs'
                  : 'text-[#64748B]'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              Lista ({localesFiltrados.length})
            </button>
          </div>
        </div>
      </div>

      {/* Contenido Principal: Mapa Amplio + Panel Lateral */}
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:px-6">
        <div className="grid gap-6 lg:grid-cols-12">
          {/* Panel Lateral de Negocios (4 Cols en Desktop) */}
          <div
            className={`${
              vistaMovil === 'lista' ? 'flex' : 'hidden'
            } flex-col rounded-2xl border border-slate-200 bg-white shadow-xs lg:col-span-4 lg:flex lg:max-h-[620px]`}
          >
            <div className="border-b border-slate-100 p-4">
              <h2 className="font-display text-sm font-bold tabular-nums text-[#0B1226]">
                {tieneUbicacion
                  ? `Cerca de ti y alrededores (${localesFiltrados.length})`
                  : `Lugares en Huamanga (${localesFiltrados.length})`}
              </h2>
              <p className="text-[11px] text-[#64748B]">
                Ordenados del más cercano al más lejano. Toca uno para verlo en el mapa.
              </p>
            </div>

            <div className="max-h-[500px] flex-1 space-y-2.5 overflow-y-auto p-3">
              {localesFiltrados.length === 0 ? (
                <div className="space-y-3 p-8 text-center text-xs text-[#64748B]">
                  <p>No se encontraron locales con los filtros o el radio seleccionado.</p>
                  {radioMetros && (
                    <button
                      type="button"
                      onClick={() => setRadioMetros(undefined)}
                      className="rounded-lg bg-[#E6F1FF] px-3 py-1.5 font-semibold text-[#1E56F0] hover:bg-[#D5E5FF]"
                    >
                      Mostrar todo Huamanga
                    </button>
                  )}
                </div>
              ) : (
                localesFiltrados.map((local) => {
                  const seleccionado = localSeleccionadoId === local.id;
                  const simbolo = formatearRangoSimbolo(local.rango);
                  return (
                    <div
                      key={local.id}
                      onClick={() => {
                        setLocalSeleccionadoId(local.id);
                        setCentroMapa({ lat: local.lat, lng: local.lng });
                        setVistaMovil('mapa');
                      }}
                      className={`cursor-pointer rounded-xl border p-3.5 text-left transition ${
                        seleccionado
                          ? 'border-[#1E56F0] bg-[#E6F1FF]/50 shadow-xs'
                          : 'border-slate-100 bg-[#F8FAFC] hover:border-slate-300 hover:bg-white'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-md bg-blue-50 px-2 py-0.5 text-[10px] font-bold text-[#1E56F0]">
                          {local.categoria}
                        </span>
                        <span className="text-xs font-extrabold tabular-nums text-[#0B1226]">
                          {formatearMoneda(local.precio_ref)}
                        </span>
                      </div>
                      <h3 className="mt-1.5 font-display text-sm font-bold text-[#0B1226]">
                        {local.nombre}
                      </h3>
                      <p className="mt-0.5 flex items-center gap-1 text-[11px] text-[#64748B]">
                        <MapPin className="h-3 w-3 shrink-0 text-[#1E56F0]" />
                        {local.direccion}
                      </p>
                      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                        <span className="font-semibold text-slate-700 tabular-nums">
                          {simbolo}
                          {local.distancia_metros !== null
                            ? ` · ${formatearDistancia(local.distancia_metros)}`
                            : ''}
                        </span>
                        <Link
                          href={`/local/${local.slug}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-semibold text-[#1E56F0] hover:underline"
                        >
                          Ver ficha →
                        </Link>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Mapa Interactivo Principal (8 Cols en Desktop) */}
          <div
            className={`${
              vistaMovil === 'mapa' ? 'block' : 'hidden'
            } lg:col-span-8 lg:block`}
          >
            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <MapaLocales
                locales={localesFiltrados}
                centroLat={centroMapa.lat}
                centroLng={centroMapa.lng}
                usuarioLat={ubicacionUsuario?.lat}
                usuarioLng={ubicacionUsuario?.lng}
                tieneUbicacionUsuario={tieneUbicacion}
                radioMetros={radioMetros}
                localSeleccionadoId={localSeleccionadoId}
                alSeleccionarLocal={(id) => {
                  setLocalSeleccionadoId(id);
                  const loc = localesFiltrados.find((l) => l.id === id);
                  if (loc) {
                    setCentroMapa({ lat: loc.lat, lng: loc.lng });
                  }
                }}
              />
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
