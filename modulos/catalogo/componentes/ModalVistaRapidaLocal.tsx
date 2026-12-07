'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Clock,
  Flame,
  Loader2,
  MapPin,
  Sparkles,
  Tag,
  Utensils,
  X,
} from 'lucide-react';
import type { LocalBusqueda, LocalDetalle } from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import { obtenerConfigCatalogoCategoria } from '@/compartido/utilidades/modulosNegocio';

interface PropiedadesModalVistaRapidaLocal {
  local: LocalBusqueda;
  alCerrar: () => void;
}

interface SlideVistaRapida {
  id: string;
  etiqueta: string;
  esOferta: boolean;
  esTop: boolean;
  titulo: string;
  descripcion: string | null;
  precio: number | null;
  precioRegular: number | null;
  horaInicio?: string | null;
  horaFin?: string | null;
  imagenUrl: string | null;
  mediaTipo: 'imagen' | 'video';
}

export function ModalVistaRapidaLocal({
  local,
  alCerrar,
}: PropiedadesModalVistaRapidaLocal) {
  const [detalle, setDetalle] = useState<LocalDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [indice, setIndice] = useState(0);
  const touchStartXRef = useRef<number | null>(null);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        alCerrar();
      } else if (e.key === 'ArrowRight') {
        setIndice((prev) => prev + 1);
      } else if (e.key === 'ArrowLeft') {
        setIndice((prev) => Math.max(0, prev - 1));
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [alCerrar]);

  useEffect(() => {
    let activo = true;
    const controlador = new AbortController();

    const cargar = async () => {
      try {
        const res = await fetch(`/api/v1/locales/${local.slug}`, {
          signal: controlador.signal,
        });
        if (!res.ok) return;
        const data = (await res.json()) as { local?: LocalDetalle };
        if (activo && data.local) {
          setDetalle(data.local);
        }
      } catch {
        // Fallback usa datos básicos de TarjetaLocal
      } finally {
        if (activo) setCargando(false);
      }
    };

    void cargar();
    return () => {
      activo = false;
      controlador.abort();
    };
  }, [local.slug]);

  const slides: SlideVistaRapida[] = useMemo(() => {
    const lista: SlideVistaRapida[] = [];
    const configCat = obtenerConfigCatalogoCategoria(local.categoria);

    if (detalle) {
      for (const reel of detalle.reels ?? []) {
        lista.push({
          id: `reel-${reel.id}`,
          etiqueta:
            reel.tipo === 'oferta' || reel.precio_oferta !== null
              ? 'Oferta QR'
              : reel.tipo === 'top'
                ? 'Destacado'
                : 'Reel',
          esOferta: reel.tipo === 'oferta' || reel.precio_oferta !== null,
          esTop: reel.tipo === 'top',
          titulo: reel.titulo,
          descripcion: reel.descripcion,
          precio: reel.precio_oferta,
          precioRegular: reel.precio_regular,
          horaInicio: reel.hora_inicio ?? null,
          horaFin: reel.hora_fin ?? null,
          imagenUrl: reel.media_url,
          mediaTipo: reel.media_tipo,
        });
      }

      const productosOrdenados = [...(detalle.productos ?? [])]
        .filter((p) => p.disponible)
        .sort((a, b) => Number(b.es_top) - Number(a.es_top));

      for (const prod of productosOrdenados) {
        lista.push({
          id: `prod-${prod.id}`,
          etiqueta: configCat.etiquetasSingular[prod.tipo],
          esOferta: false,
          esTop: prod.es_top,
          titulo: prod.nombre,
          descripcion: prod.descripcion,
          precio: prod.precio,
          precioRegular: null,
          imagenUrl: prod.imagen_url || local.foto_principal,
          mediaTipo: 'imagen',
        });
      }
    }

    if (lista.length === 0) {
      lista.push({
        id: `base-${local.id}`,
        etiqueta: local.categoria,
        esOferta: false,
        esTop: false,
        titulo: local.nombre,
        descripcion:
          local.descripcion ||
          `Visita ${local.nombre} en ${local.direccion} y descubre su carta completa.`,
        precio: local.precio_ref,
        precioRegular: null,
        imagenUrl: local.foto_principal,
        mediaTipo: 'imagen',
      });
    }

    return lista;
  }, [detalle, local]);

  const indiceSeguro =
    slides.length > 0 ? Math.min(indice, slides.length - 1) : 0;
  const slideActual = slides[indiceSeguro];

  const irSiguiente = () => {
    setIndice((prev) => (prev + 1 >= slides.length ? 0 : prev + 1));
  };

  const irAnterior = () => {
    setIndice((prev) => (prev - 1 < 0 ? slides.length - 1 : prev - 1));
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Vista rápida de ${local.nombre}`}
      onClick={alCerrar}
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-3 backdrop-blur-xs sm:p-4"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        onTouchStart={(e) => {
          touchStartXRef.current = e.touches[0]?.clientX ?? null;
        }}
        onTouchEnd={(e) => {
          const inicio = touchStartXRef.current;
          const fin = e.changedTouches[0]?.clientX;
          if (inicio !== null && fin !== undefined) {
            const diff = inicio - fin;
            if (diff > 45) irSiguiente();
            if (diff < -45) irAnterior();
          }
          touchStartXRef.current = null;
        }}
        className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-3xl border border-[#D5E5FF]/30 bg-[#0B1226] text-white shadow-2xl"
      >
        {/* Cabecera compacta */}
        <div className="flex items-center justify-between gap-2 border-b border-white/10 bg-[#0B1226]/95 px-4 py-3">
          <div className="min-w-0">
            <span className="text-[10px] font-bold uppercase tracking-wider text-[#9DBDFF]">
              Vista rápida · {local.categoria}
            </span>
            <h3 className="truncate font-display text-sm font-extrabold text-white">
              {local.nombre}
            </h3>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar vista rápida"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/25"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Barra de progreso tipo Reels */}
        {slides.length > 1 && (
          <div className="flex gap-1 bg-[#0B1226] px-4 pt-2">
            {slides.slice(0, 12).map((s, idx) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Ir al elemento ${idx + 1}`}
                onClick={() => setIndice(idx)}
                className={`h-1 flex-1 rounded-full transition ${
                  idx === indiceSeguro ? 'bg-[#FF5A0F]' : 'bg-white/20'
                }`}
              />
            ))}
          </div>
        )}

        {/* Tarjeta visual tipo Reel */}
        <div className="relative aspect-[4/5] w-full bg-slate-900">
          {cargando ? (
            <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-xs text-[#9DBDFF]">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF5A0F]" />
              <span>Cargando platillos y promos...</span>
            </div>
          ) : slideActual ? (
            <>
              {slideActual.imagenUrl ? (
                slideActual.mediaTipo === 'video' ? (
                  <video
                    src={slideActual.imagenUrl}
                    autoPlay
                    muted
                    loop
                    playsInline
                    className="h-full w-full object-cover"
                  />
                ) : (
                  <Image
                    src={slideActual.imagenUrl}
                    alt={slideActual.titulo}
                    fill
                    sizes="384px"
                    className="object-cover"
                  />
                )
              ) : (
                <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#132145] to-[#0B1226] text-[#9DBDFF]">
                  <Utensils className="h-10 w-10 opacity-75" />
                </div>
              )}

              <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1226] via-[#0B1226]/45 to-transparent" />

              {/* Controles laterales */}
              {slides.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={irAnterior}
                    aria-label="Anterior"
                    className="absolute left-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition hover:bg-black/80"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    onClick={irSiguiente}
                    aria-label="Siguiente"
                    className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white backdrop-blur-xs transition hover:bg-black/80"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </>
              )}

              {/* Contenido superpuesto compacto */}
              <div className="absolute inset-x-4 bottom-4 space-y-1.5">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider ${
                      slideActual.esOferta
                        ? 'bg-[#FF5A0F] text-white'
                        : 'bg-[#1E56F0] text-white'
                    }`}
                  >
                    {slideActual.esOferta ? (
                      <Tag className="h-2.5 w-2.5" />
                    ) : (
                      <Sparkles className="h-2.5 w-2.5" />
                    )}
                    {slideActual.etiqueta}
                  </span>
                  {slideActual.esTop && (
                    <span className="inline-flex items-center gap-0.5 rounded-md bg-amber-400 px-2 py-0.5 text-[10px] font-bold text-[#0B1226]">
                      <Flame className="h-2.5 w-2.5" />
                      Estrella
                    </span>
                  )}
                  {slideActual.horaInicio && slideActual.horaFin && (
                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500 px-2 py-0.5 text-[10px] font-bold text-white">
                      <Clock className="h-2.5 w-2.5" />
                      {slideActual.horaInicio}-{slideActual.horaFin}
                    </span>
                  )}
                  <span className="ml-auto text-[11px] font-medium tabular-nums text-slate-300">
                    {indiceSeguro + 1} / {slides.length}
                  </span>
                </div>

                <div className="flex items-baseline justify-between gap-2">
                  <h4 className="font-display text-lg font-extrabold leading-tight text-white">
                    {slideActual.titulo}
                  </h4>
                  {slideActual.precio !== null && (
                    <span className="shrink-0 font-display text-lg font-extrabold tabular-nums text-[#FF5A0F]">
                      {formatearMoneda(slideActual.precio)}
                    </span>
                  )}
                </div>

                {slideActual.precioRegular !== null && (
                  <p className="text-[11px] text-slate-300 line-through">
                    Antes {formatearMoneda(slideActual.precioRegular)}
                  </p>
                )}

                {slideActual.descripcion && (
                  <p className="line-clamp-3 text-xs leading-relaxed text-slate-200">
                    {slideActual.descripcion}
                  </p>
                )}
              </div>
            </>
          ) : null}
        </div>

        {/* Pie con acción directa */}
        <div className="flex items-center justify-between gap-2 bg-white px-4 py-3 text-[#0B1226]">
          <p className="flex min-w-0 items-center gap-1 text-[11px] text-[#64748B]">
            <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E56F0]" />
            <span className="truncate">{local.direccion}</span>
          </p>
          <Link
            href={`/local/${local.slug}`}
            className="inline-flex shrink-0 items-center gap-1 rounded-xl bg-[#1E56F0] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#1640B8]"
          >
            Entrar al local
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>
    </div>
  );
}
