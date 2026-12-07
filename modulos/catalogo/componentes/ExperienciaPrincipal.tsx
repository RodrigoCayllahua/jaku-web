'use client';

import { useCallback, useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  Coffee,
  Flame,
  IceCreamCone,
  Landmark,
  List,
  Loader2,
  LocateFixed,
  Map as MapIcon,
  MapPin,
  Search,
  SearchX,
  Store,
  Utensils,
  Wallet,
  Wine,
  X,
} from 'lucide-react';
import {
  CATEGORIAS_LOCAL,
  LIMITE_PAGINA_CATALOGO,
  OPCIONES_RADIO_METROS,
  PLAZA_ARMAS_HUAMANGA,
  RADIO_DEFECTO_METROS,
  RANGOS_PRESUPUESTO,
} from '@/compartido/constantes/huamanga';
import type {
  LocalBusqueda,
  OrdenCatalogo,
  RangoPresupuesto,
  RespuestaPaginadaLocales,
} from '@/compartido/tipos';
import { TarjetaLocal } from '@/modulos/catalogo/componentes/TarjetaLocal';
import { MapaLocales } from '@/modulos/mapa/componentes/MapaLocales';

interface PropiedadesExperienciaPrincipal {
  localesIniciales: LocalBusqueda[];
  hayMasInicial: boolean;
  conteosPorCategoria: Record<string, number>;
  modoMapaInicial?: boolean;
}

const EJEMPLOS_PRESUPUESTO = [
  { etiqueta: 'Quiero gastar S/ 15', monto: '15' },
  { etiqueta: 'Comer con S/ 30', monto: '30' },
  { etiqueta: 'Salir con S/ 60', monto: '60' },
] as const;

const CATEGORIAS_DESTACADAS = [
  { nombre: 'Restaurante', subtitulo: 'Comida tradicional y criolla', icono: Utensils },
  { nombre: 'Pollería', subtitulo: 'Brasa y parrillas en grupo', icono: Flame },
  { nombre: 'Cevichería', subtitulo: 'Ceviches y platos marinos', icono: Compass },
  { nombre: 'Chifa', subtitulo: 'Chaufas y combinados', icono: Utensils },
  { nombre: 'Café', subtitulo: 'Cafés de especialidad y postres', icono: Coffee },
  { nombre: 'Heladería', subtitulo: 'Helados y sabores artesanales', icono: IceCreamCone },
  { nombre: 'Bar', subtitulo: 'Bares, peñas y coctelería', icono: Wine },
  { nombre: 'Mirador', subtitulo: 'Vistas y paseos en Huamanga', icono: Landmark },
] as const;

export function ExperienciaPrincipal({
  localesIniciales,
  hayMasInicial,
  conteosPorCategoria,
  modoMapaInicial = false,
}: PropiedadesExperienciaPrincipal) {
  const [locales, setLocales] = useState<LocalBusqueda[]>(localesIniciales);
  const [pagina, setPagina] = useState(1);
  const [hayMas, setHayMas] = useState(hayMasInicial);
  const [cargando, setCargando] = useState(false);
  const [cargandoMas, setCargandoMas] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [busquedaTexto, setBusquedaTexto] = useState('');
  const [rango, setRango] = useState<RangoPresupuesto | undefined>(undefined);
  const [precioMaxTexto, setPrecioMaxTexto] = useState('');
  const [categoria, setCategoria] = useState('');
  const [orden, setOrden] = useState<OrdenCatalogo>('recientes');
  const [modoVista, setModoVista] = useState<'lista' | 'mapa'>(modoMapaInicial ? 'mapa' : 'lista');

  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null
  );
  const [tieneUbicacionUsuario, setTieneUbicacionUsuario] = useState(false);
  const [ubicacionDenegada, setUbicacionDenegada] = useState(false);
  const [cargandoUbicacion, setCargandoUbicacion] = useState(false);
  const [radioMetros, setRadioMetros] = useState<number | undefined>(undefined);
  const [localSeleccionadoId, setLocalSeleccionadoId] = useState<string | null>(null);

  const esPrimerRender = useRef(true);
  const controladorActivoRef = useRef<AbortController | null>(null);

  const totalLocalesIniciales = localesIniciales.length;

  const consultarLocales = useCallback(
    async (
      paginaObjetivo: number,
      agregarAlFinal: boolean,
      overrides?: {
        q?: string;
        rango?: RangoPresupuesto | undefined;
        precioMaxTexto?: string;
        categoria?: string;
        orden?: OrdenCatalogo;
        coords?: { lat: number; lng: number } | null;
        radioMetros?: number | undefined;
      }
    ) => {
      controladorActivoRef.current?.abort();
      const controlador = new AbortController();
      controladorActivoRef.current = controlador;

      if (agregarAlFinal) {
        setCargandoMas(true);
      } else {
        setCargando(true);
      }
      setErrorMsg(null);

      try {
        const params = new URLSearchParams();
        const qFinal = overrides?.q !== undefined ? overrides.q : busquedaTexto;
        const rangoFinal =
          overrides && 'rango' in overrides ? overrides.rango : rango;
        const precioTextoFinal =
          overrides?.precioMaxTexto !== undefined
            ? overrides.precioMaxTexto
            : precioMaxTexto;
        const categoriaFinal =
          overrides?.categoria !== undefined ? overrides.categoria : categoria;
        const ordenFinal = overrides?.orden ?? orden;
        const coordsFinal =
          overrides && 'coords' in overrides ? overrides.coords : coords;
        const radioFinal =
          overrides && 'radioMetros' in overrides
            ? overrides.radioMetros
            : radioMetros;

        if (qFinal.trim() !== '') {
          params.set('q', qFinal.trim());
        }
        const precioNum = Number(precioTextoFinal);
        if (
          precioTextoFinal.trim() !== '' &&
          Number.isFinite(precioNum) &&
          precioNum > 0
        ) {
          params.set('precio_max', String(precioNum));
        }
        if (rangoFinal) {
          params.set('rango', String(rangoFinal));
        }
        if (categoriaFinal) {
          params.set('categoria', categoriaFinal);
        }
        if (coordsFinal) {
          params.set('lat', String(coordsFinal.lat));
          params.set('lng', String(coordsFinal.lng));
        }
        if (radioFinal) {
          params.set('radio', String(radioFinal));
        }
        params.set('orden', ordenFinal);
        params.set('pagina', String(paginaObjetivo));
        params.set('limite', String(LIMITE_PAGINA_CATALOGO));

        const respuesta = await fetch(`/api/v1/locales?${params.toString()}`, {
          signal: controlador.signal,
        });
        if (!respuesta.ok) {
          throw new Error('No pudimos cargar los lugares en este momento.');
        }

        const datos = (await respuesta.json()) as RespuestaPaginadaLocales;

        setLocales((prev) =>
          agregarAlFinal ? [...prev, ...datos.locales] : datos.locales
        );
        setPagina(datos.pagina);
        setHayMas(datos.hayMas);
      } catch (error) {
        if (error instanceof DOMException && error.name === 'AbortError') {
          return;
        }
        setErrorMsg(
          error instanceof Error
            ? error.message
            : 'Ocurrió un error al consultar lugares.'
        );
      } finally {
        if (controladorActivoRef.current === controlador) {
          setCargando(false);
          setCargandoMas(false);
        }
      }
    },
    [busquedaTexto, categoria, coords, orden, precioMaxTexto, radioMetros, rango]
  );

  useEffect(() => {
    if (esPrimerRender.current) {
      esPrimerRender.current = false;
      return;
    }

    const temporizador = setTimeout(() => {
      void consultarLocales(1, false);
    }, 220);

    return () => clearTimeout(temporizador);
  }, [
    busquedaTexto,
    rango,
    precioMaxTexto,
    categoria,
    orden,
    coords,
    radioMetros,
    consultarLocales,
  ]);

  const desplazarA = (id: string) => {
    const el = document.getElementById(id);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const activarCercania = (irAMapa = false) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      setUbicacionDenegada(true);
      setTieneUbicacionUsuario(false);
      setCoords({
        lat: PLAZA_ARMAS_HUAMANGA.lat,
        lng: PLAZA_ARMAS_HUAMANGA.lng,
      });
      setOrden('cercania');
      setRadioMetros((prev) => prev ?? RADIO_DEFECTO_METROS);
      if (irAMapa) desplazarA('mapa');
      return;
    }

    setCargandoUbicacion(true);
    setUbicacionDenegada(false);

    navigator.geolocation.getCurrentPosition(
      (posicion) => {
        setCargandoUbicacion(false);
        setTieneUbicacionUsuario(true);
        setCoords({
          lat: posicion.coords.latitude,
          lng: posicion.coords.longitude,
        });
        setOrden('cercania');
        setRadioMetros((prev) => prev ?? RADIO_DEFECTO_METROS);
        if (irAMapa) desplazarA('mapa');
      },
      () => {
        setCargandoUbicacion(false);
        setUbicacionDenegada(true);
        setTieneUbicacionUsuario(false);
        setCoords({
          lat: PLAZA_ARMAS_HUAMANGA.lat,
          lng: PLAZA_ARMAS_HUAMANGA.lng,
        });
        setOrden('cercania');
        setRadioMetros((prev) => prev ?? RADIO_DEFECTO_METROS);
        if (irAMapa) desplazarA('mapa');
      },
      {
        enableHighAccuracy: true,
        timeout: 8000,
        maximumAge: 60000,
      }
    );
  };

  const limpiarFiltros = () => {
    setBusquedaTexto('');
    setRango(undefined);
    setPrecioMaxTexto('');
    setCategoria('');
    setOrden('recientes');
    setCoords(null);
    setTieneUbicacionUsuario(false);
    setUbicacionDenegada(false);
    setRadioMetros(undefined);
  };

  const manejarSubmitHero = (evento: FormEvent) => {
    evento.preventDefault();
    void consultarLocales(1, false);
    desplazarA('lugares');
  };

  const hayFiltrosActivos =
    Boolean(busquedaTexto.trim()) ||
    Boolean(rango) ||
    Boolean(precioMaxTexto) ||
    Boolean(categoria) ||
    Boolean(coords);

  const resumenFiltros = useMemo(() => {
    const partes: string[] = [];
    if (busquedaTexto.trim()) partes.push(`"${busquedaTexto.trim()}"`);
    if (categoria) partes.push(categoria);
    if (precioMaxTexto.trim()) {
      partes.push(`hasta S/ ${precioMaxTexto.trim()} por persona`);
    } else if (rango) {
      const def = RANGOS_PRESUPUESTO.find((r) => r.valor === rango);
      if (def) partes.push(`${def.etiqueta} (${def.descripcion})`);
    }
    if (coords) {
      partes.push(
        tieneUbicacionUsuario ? 'cerca de tu ubicación' : 'cerca de Huamanga'
      );
    }
    return partes.join(' · ');
  }, [
    busquedaTexto,
    categoria,
    coords,
    precioMaxTexto,
    rango,
    tieneUbicacionUsuario,
  ]);

  return (
    <div className="bg-[#F8FAFC]">
      {/* 1. HERO PRINCIPAL */}
      <section className="border-b border-[#D5E5FF] bg-gradient-to-b from-[#E6F1FF] via-[#F2F7FF] to-[#F8FAFC]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 lg:py-14">
          <div className="grid items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                <MapPin className="h-3.5 w-3.5 text-[#FF5A0F]" aria-hidden="true" />
                Huamanga, Ayacucho · Descubre sin registrarte
              </p>

              <h1 className="mt-3 max-w-2xl font-display text-[clamp(2.25rem,4vw,3.5rem)] font-extrabold leading-[1.08] tracking-tight text-[#0B1226] text-balance">
                ¿Qué hacemos hoy en Huamanga?
              </h1>

              <p className="mt-4 max-w-xl text-base leading-relaxed text-[#475569] sm:text-lg">
                Encuentra lugares increíbles según tu presupuesto, descubre
                nuevos negocios y disfruta más de Ayacucho.
              </p>

              {/* Buscador principal funcional */}
              <form
                onSubmit={manejarSubmitHero}
                className="mt-7 rounded-2xl border border-[#D5E5FF] bg-white p-3.5 shadow-sm sm:p-4"
              >
                <div className="grid gap-3 sm:grid-cols-12">
                  <div className="relative sm:col-span-6">
                    <label htmlFor="hero-q" className="sr-only">
                      Buscar negocio, comida o actividad
                    </label>
                    <Search
                      className="pointer-events-none absolute left-3 top-3 h-4 w-4 text-[#64748B]"
                      aria-hidden="true"
                    />
                    <input
                      id="hero-q"
                      type="search"
                      value={busquedaTexto}
                      onChange={(e) => setBusquedaTexto(e.target.value)}
                      placeholder="Nombre, comida o actividad..."
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                    />
                  </div>

                  <div className="sm:col-span-3">
                    <label htmlFor="hero-presupuesto" className="sr-only">
                      Cuánto deseas gastar por persona en soles
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-3 text-xs font-bold text-[#64748B]">
                        S/
                      </span>
                      <input
                        id="hero-presupuesto"
                        type="number"
                        min={1}
                        step={1}
                        inputMode="numeric"
                        value={precioMaxTexto}
                        onChange={(e) => {
                          setPrecioMaxTexto(e.target.value);
                          if (e.target.value.trim() !== '') {
                            setRango(undefined);
                          }
                        }}
                        placeholder="Presupuesto"
                        className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 text-sm tabular-nums text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                      />
                    </div>
                  </div>

                  <div className="sm:col-span-3">
                    <label htmlFor="hero-categoria" className="sr-only">
                      Categoría
                    </label>
                    <select
                      id="hero-categoria"
                      value={categoria}
                      onChange={(e) => setCategoria(e.target.value)}
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                    >
                      <option value="">Categoría</option>
                      {CATEGORIAS_LOCAL.map((cat) => (
                        <option key={cat} value={cat}>
                          {cat}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => activarCercania(false)}
                    disabled={cargandoUbicacion}
                    className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition ${
                      coords
                        ? 'border-[#FF5A0F] bg-[#FFF3EF] text-[#C2410C]'
                        : 'border-slate-200 bg-white text-[#475569] hover:border-[#FF5A0F] hover:text-[#0B1226]'
                    }`}
                  >
                    {cargandoUbicacion ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#FF5A0F]" />
                    ) : (
                      <LocateFixed className="h-3.5 w-3.5 text-[#FF5A0F]" />
                    )}
                    {coords ? 'Lugares cercanos activos' : 'Buscar cerca de mí'}
                  </button>

                  <button
                    type="submit"
                    className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] sm:w-auto"
                  >
                    Explorar lugares
                    <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </button>
                </div>
              </form>
            </div>

            {/* Imagen Hero Huamanga */}
            <div className="lg:col-span-5">
              <div className="relative h-64 overflow-hidden rounded-2xl border border-[#D5E5FF] bg-[#0B1226] shadow-sm sm:h-80 lg:h-full lg:min-h-[340px]">
                <Image
                  src="/images/hero-huamanga-jaku.jpg"
                  alt="Terraza y portales de la Plaza Mayor de Huamanga en Ayacucho"
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 480px"
                  className="object-cover"
                />
                <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1226]/85 via-[#0B1226]/20 to-transparent" />
                <div className="absolute inset-x-5 bottom-5 flex items-end justify-between gap-4 text-white">
                  <div>
                    <p className="text-xs font-medium text-[#9DBDFF]">
                      Catálogo verificado en Ayacucho
                    </p>
                    <p className="mt-0.5 font-display text-lg font-bold leading-snug">
                      Tu plan ideal en Huamanga, según tu presupuesto y cercanía
                    </p>
                  </div>
                  <div className="shrink-0 rounded-xl bg-white/15 px-3 py-2 text-right backdrop-blur-sm">
                    <span className="block font-display text-xl font-extrabold tabular-nums">
                      {totalLocalesIniciales}
                    </span>
                    <span className="text-[11px] text-slate-200">
                      lugares activos
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 2. DESCUBRIMIENTO POR PRESUPUESTO */}
      <section
        id="presupuesto"
        className="mx-auto max-w-6xl px-4 py-12 sm:px-6"
      >
        <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1226] sm:text-3xl">
              Elige según cuánto quieres gastar
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              Todos los montos representan un precio referencial{' '}
              <strong className="font-semibold text-[#0B1226]">
                por persona
              </strong>
              , no el total de una reserva o grupo.
            </p>
          </div>

          <div className="flex items-center gap-2 text-xs text-[#64748B]">
            <Wallet className="h-4 w-4 text-[#1E56F0]" aria-hidden="true" />
            <span>Filtra al instante en soles (S/)</span>
          </div>
        </div>

        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {RANGOS_PRESUPUESTO.map((item) => {
            const activo = rango === item.valor && precioMaxTexto.trim() === '';
            return (
              <button
                key={item.valor}
                type="button"
                onClick={() => {
                  setPrecioMaxTexto('');
                  setRango(activo ? undefined : item.valor);
                  desplazarA('lugares');
                }}
                className={`flex items-center justify-between rounded-2xl border p-5 text-left transition ${
                  activo
                    ? 'border-[#1E56F0] bg-[#1E56F0] text-white shadow-sm'
                    : 'border-slate-200 bg-white text-[#0B1226] hover:border-[#9DBDFF] hover:bg-[#E6F1FF]/40'
                }`}
              >
                <div>
                  <span
                    className={`text-xs font-bold uppercase tracking-wide ${
                      activo ? 'text-[#9DBDFF]' : 'text-[#1E56F0]'
                    }`}
                  >
                    {item.simbolo} · Presupuesto por persona
                  </span>
                  <h3 className="mt-1 font-display text-xl font-bold">
                    {item.etiqueta}
                  </h3>
                  <p
                    className={`mt-0.5 text-sm ${
                      activo ? 'text-blue-100' : 'text-[#475569]'
                    }`}
                  >
                    {item.descripcion}
                  </p>
                </div>
                <ArrowRight
                  className={`h-5 w-5 shrink-0 ${
                    activo ? 'text-white' : 'text-[#1E56F0]'
                  }`}
                  aria-hidden="true"
                />
              </button>
            );
          })}
        </div>

        <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-[#475569]">
              Ejemplos rápidos:
            </span>
            {EJEMPLOS_PRESUPUESTO.map((ej) => {
              const activo = precioMaxTexto === ej.monto;
              return (
                <button
                  key={ej.monto}
                  type="button"
                  onClick={() => {
                    setRango(undefined);
                    setPrecioMaxTexto(activo ? '' : ej.monto);
                    desplazarA('lugares');
                  }}
                  className={`rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                    activo
                      ? 'border-[#1E56F0] bg-[#E6F1FF] text-[#1E56F0]'
                      : 'border-slate-200 bg-[#F8FAFC] text-[#0B1226] hover:border-[#9DBDFF]'
                  }`}
                >
                  {ej.etiqueta}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <label
              htmlFor="monto-personalizado"
              className="whitespace-nowrap text-xs font-semibold text-[#475569]"
            >
              Monto exacto (S/):
            </label>
            <input
              id="monto-personalizado"
              type="number"
              min={1}
              step={1}
              inputMode="numeric"
              placeholder="Ej. 25"
              value={precioMaxTexto}
              onChange={(e) => {
                setPrecioMaxTexto(e.target.value);
                if (e.target.value.trim() !== '') {
                  setRango(undefined);
                }
              }}
              className="w-28 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-sm font-semibold tabular-nums text-[#0B1226] outline-none focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
            />
          </div>
        </div>
      </section>

      {/* 3. CATEGORÍAS PRINCIPALES */}
      <section
        id="categorias"
        className="border-y border-slate-200/80 bg-white py-12"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1226] sm:text-3xl">
                Categorías en Huamanga
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Selecciona el tipo de lugar o comida que te provoca hoy.
              </p>
            </div>
            {categoria && (
              <button
                type="button"
                onClick={() => setCategoria('')}
                className="inline-flex items-center gap-1 self-start text-xs font-semibold text-[#1E56F0] hover:underline sm:self-auto"
              >
                <X className="h-3.5 w-3.5" />
                Ver todas las categorías
              </button>
            )}
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3.5 sm:grid-cols-4">
            {CATEGORIAS_DESTACADAS.map((item) => {
              const Icono = item.icono;
              const activa = categoria === item.nombre;
              const cantidad = conteosPorCategoria[item.nombre] ?? 0;

              return (
                <button
                  key={item.nombre}
                  type="button"
                  onClick={() => {
                    setCategoria(activa ? '' : item.nombre);
                    desplazarA('lugares');
                  }}
                  className={`group flex flex-col justify-between rounded-2xl border p-4 text-left transition ${
                    activa
                      ? 'border-[#1E56F0] bg-[#E6F1FF]/70 shadow-sm'
                      : 'border-slate-200 bg-[#F8FAFC] hover:border-[#9DBDFF] hover:bg-white'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-xl transition ${
                        activa
                          ? 'bg-[#1E56F0] text-white'
                          : 'bg-white text-[#1E56F0] shadow-sm group-hover:bg-[#1E56F0] group-hover:text-white'
                      }`}
                    >
                      <Icono className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <span className="text-xs font-semibold tabular-nums text-[#64748B]">
                      {cantidad} {cantidad === 1 ? 'lugar' : 'lugares'}
                    </span>
                  </div>

                  <div className="mt-4">
                    <h3 className="font-display text-base font-bold text-[#0B1226]">
                      {item.nombre}
                    </h3>
                    <p className="mt-0.5 line-clamp-1 text-xs text-[#64748B]">
                      {item.subtitulo}
                    </p>
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* 4. LUGARES DESTACADOS / RESULTADOS */}
      <section id="lugares" className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1226] sm:text-3xl">
              {hayFiltrosActivos
                ? 'Lugares que coinciden contigo'
                : 'Lugares destacados en Huamanga'}
            </h2>
            <p className="mt-1 text-sm text-[#475569]">
              {resumenFiltros
                ? `Filtros activos: ${resumenFiltros}`
                : 'Negocios verificados con precios referenciales por persona y horarios reales.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <select
              aria-label="Ordenar lugares"
              value={orden}
              onChange={(e) => {
                const val = e.target.value as OrdenCatalogo;
                if (val === 'cercania' && !coords) {
                  activarCercania(false);
                } else {
                  setOrden(val);
                }
              }}
              className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1226] outline-none focus:border-[#1E56F0]"
            >
              <option value="recientes">Recomendados</option>
              <option value="cercania">Más cercanos primero</option>
              <option value="precio_asc">Menor precio</option>
              <option value="precio_desc">Mayor precio</option>
            </select>

            <div className="flex items-center rounded-xl bg-[#E6F1FF]/80 p-1">
              <button
                type="button"
                onClick={() => setModoVista('lista')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  modoVista === 'lista'
                    ? 'bg-white text-[#0B1226] shadow-sm'
                    : 'text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                <List className="h-3.5 w-3.5" />
                Lista
              </button>
              <button
                type="button"
                onClick={() => setModoVista('mapa')}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  modoVista === 'mapa'
                    ? 'bg-white text-[#0B1226] shadow-sm'
                    : 'text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                <MapIcon className="h-3.5 w-3.5" />
                Mapa
              </button>
            </div>

            {hayFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="inline-flex min-h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#475569] hover:border-[#1E56F0] hover:text-[#1E56F0]"
              >
                <X className="h-3.5 w-3.5" />
                Limpiar
              </button>
            )}
          </div>
        </div>

        {errorMsg && (
          <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
            {errorMsg}
          </div>
        )}

        <div className="mt-6">
          {cargando ? (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {Array.from({ length: 6 }).map((_, idx) => (
                <div
                  key={idx}
                  className="h-80 animate-pulse rounded-2xl border border-slate-200 bg-white p-4"
                >
                  <div className="h-44 rounded-xl bg-[#E6F1FF]" />
                  <div className="mt-4 h-4 w-2/3 rounded bg-slate-200" />
                  <div className="mt-2 h-3 w-1/2 rounded bg-slate-200" />
                </div>
              ))}
            </div>
          ) : locales.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-14 text-center">
              <SearchX className="mb-3 h-10 w-10 text-[#64748B]" />
              <h3 className="font-display text-lg font-bold text-[#0B1226]">
                No encontramos lugares con ese filtro
              </h3>
              <p className="mt-1 max-w-md text-sm text-[#475569]">
                Prueba subiendo tu presupuesto por persona, cambiando la
                categoría o viendo todos los lugares disponibles en Huamanga.
              </p>
              <button
                type="button"
                onClick={limpiarFiltros}
                className="mt-4 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1640B8]"
              >
                Mostrar todos los lugares
              </button>
            </div>
          ) : modoVista === 'mapa' ? (
            <MapaLocales
              locales={locales}
              centroLat={coords?.lat ?? PLAZA_ARMAS_HUAMANGA.lat}
              centroLng={coords?.lng ?? PLAZA_ARMAS_HUAMANGA.lng}
              tieneUbicacionUsuario={tieneUbicacionUsuario}
              radioMetros={radioMetros}
              localSeleccionadoId={localSeleccionadoId}
              alSeleccionarLocal={setLocalSeleccionadoId}
            />
          ) : (
            <>
              <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {locales.map((local) => (
                  <TarjetaLocal key={local.id} local={local} />
                ))}
              </div>

              {hayMas && (
                <div className="mt-8 flex justify-center">
                  <button
                    type="button"
                    disabled={cargandoMas}
                    onClick={() => void consultarLocales(pagina + 1, true)}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-[#0B1226] shadow-sm transition hover:bg-[#E6F1FF]/50 disabled:opacity-60"
                  >
                    {cargandoMas && (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    )}
                    Cargar más lugares
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </section>

      {/* 5. MAPA INTERACTIVO */}
      <section
        id="mapa"
        className="border-y border-slate-200/80 bg-white py-12"
      >
        <div className="mx-auto max-w-6xl px-4 sm:px-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1226] sm:text-3xl">
                Explora Huamanga en el mapa
              </h2>
              <p className="mt-1 text-sm text-[#475569]">
                Toca cualquier marcador para ver su precio por persona y abrir
                la ficha del local.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => activarCercania(true)}
                disabled={cargandoUbicacion}
                className={`inline-flex min-h-[40px] items-center gap-2 rounded-xl border px-4 py-2 text-xs font-semibold transition ${
                  tieneUbicacionUsuario
                    ? 'border-[#FF5A0F] bg-[#FF5A0F] text-white shadow-sm'
                    : 'border-slate-200 bg-[#F8FAFC] text-[#0B1226] hover:border-[#FF5A0F]'
                }`}
              >
                {cargandoUbicacion ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <LocateFixed className="h-3.5 w-3.5" />
                )}
                {tieneUbicacionUsuario
                  ? 'Ubicación activa'
                  : 'Usar mi ubicación'}
              </button>

              {coords && (
                <select
                  aria-label="Radio en el mapa"
                  value={radioMetros ?? ''}
                  onChange={(e) =>
                    setRadioMetros(
                      e.target.value ? Number(e.target.value) : undefined
                    )
                  }
                  className="min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1226] outline-none focus:border-[#1E56F0]"
                >
                  <option value="">Todo Huamanga</option>
                  {OPCIONES_RADIO_METROS.map((op) => (
                    <option key={op.valor} value={op.valor}>
                      Radio {op.etiqueta}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {!tieneUbicacionUsuario && (
            <p className="mt-4 rounded-xl border border-[#D5E5FF] bg-[#E6F1FF]/60 px-4 py-2.5 text-xs font-medium text-[#1E56F0]">
              {ubicacionDenegada
                ? 'No se concedió permiso de ubicación en tu navegador. El mapa toma como referencia la Plaza Mayor de Huamanga.'
                : 'Mostrando la Plaza Mayor de Huamanga como punto de referencia. Activa tu ubicación si deseas medir la distancia exacta desde donde estás.'}
            </p>
          )}

          <div className="mt-5">
            <MapaLocales
              locales={locales}
              centroLat={coords?.lat ?? PLAZA_ARMAS_HUAMANGA.lat}
              centroLng={coords?.lng ?? PLAZA_ARMAS_HUAMANGA.lng}
              tieneUbicacionUsuario={tieneUbicacionUsuario}
              radioMetros={radioMetros}
              localSeleccionadoId={localSeleccionadoId}
              alSeleccionarLocal={setLocalSeleccionadoId}
            />
          </div>
        </div>
      </section>

      {/* 6. CÓMO FUNCIONA JAKU */}
      <section
        id="como-funciona"
        className="mx-auto max-w-6xl px-4 py-14 sm:px-6"
      >
        <div className="max-w-2xl">
          <h2 className="font-display text-2xl font-bold tracking-tight text-[#0B1226] sm:text-3xl">
            ¿Cómo funciona JAKU?
          </h2>
          <p className="mt-1 text-sm text-[#475569]">
            En tres pasos decides adónde salir en Huamanga sin pasarte de tu
            presupuesto.
          </p>
        </div>

        <div className="mt-8 grid gap-6 md:grid-cols-3">
          {[
            {
              paso: '01',
              titulo: 'Elige cuánto quieres gastar',
              detalle:
                'Selecciona un rango económico, intermedio o especial, o escribe el monto exacto por persona que tienes disponible.',
            },
            {
              paso: '02',
              titulo: 'Descubre lugares que se ajustan a tu presupuesto',
              detalle:
                'Explora restaurantes, cafés, bares y atractivos en lista o en el mapa interactivo según su cercanía en Huamanga.',
            },
            {
              paso: '03',
              titulo: 'Revisa los detalles y decide dónde ir',
              detalle:
                'Consulta horarios reales de atención, dirección exacta, fotos, ruta en el mapa y comparte el plan con tus amigos.',
            },
          ].map((item) => (
            <div
              key={item.paso}
              className="rounded-2xl border border-slate-200 bg-white p-6"
            >
              <span className="font-display text-2xl font-extrabold tabular-nums text-[#1E56F0]">
                {item.paso}
              </span>
              <h3 className="mt-3 font-display text-lg font-bold text-[#0B1226]">
                {item.titulo}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-[#475569]">
                {item.detalle}
              </p>
            </div>
          ))}
        </div>
      </section>

      {/* 7. LLAMADO A LA COMUNIDAD */}
      <section className="mx-auto max-w-6xl px-4 pb-16 sm:px-6">
        <div className="flex flex-col justify-between gap-6 rounded-2xl border border-[#D5E5FF] bg-[#E6F1FF] p-8 md:flex-row md:items-center md:p-10">
          <div className="max-w-xl">
            <span className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              <Store className="h-4 w-4 text-[#FF5A0F]" aria-hidden="true" />
              Comunidad de negocios locales
            </span>
            <h2 className="mt-2 font-display text-2xl font-extrabold tracking-tight text-[#0B1226] sm:text-3xl">
              ¿Tienes un negocio en Huamanga?
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-[#475569] sm:text-base">
              Registra tu establecimiento en JAKU y permite que más personas lo
              descubran según su presupuesto y cercanía.
            </p>
          </div>

          <div className="shrink-0">
            <Link
              href="/registrar-negocio"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-6 py-3 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8]"
            >
              Registrar mi negocio
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
