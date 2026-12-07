'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  Film,
  Flame,
  Loader2,
  Play,
  QrCode,
  Sparkles,
  Utensils,
  X,
} from 'lucide-react';
import { QrVisual } from '@/compartido/componentes/QrVisual';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type {
  CodigoQrJaku,
  ProductoLocal,
  ReelLocal,
  TipoProductoLocal,
} from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';

interface PropiedadesSeccionReelsYCatalogo {
  localId: string;
  nombreLocal: string;
  productos: ProductoLocal[];
  reels: ReelLocal[];
  mesaActual?: string | null;
}

const ETIQUETA_TIPO: Record<TipoProductoLocal, string> = {
  platillo: 'Platillo',
  servicio: 'Servicio',
  producto: 'Producto',
  bebida: 'Bebida',
  combo: 'Combo',
};

export function SeccionReelsYCatalogo({
  localId,
  nombreLocal,
  productos,
  reels,
  mesaActual,
}: PropiedadesSeccionReelsYCatalogo) {
  const { perfil } = useSesionJaku();
  const [reelActivoIdx, setReelActivoIdx] = useState<number | null>(null);
  const [filtroCat, setFiltroCat] = useState<'todos' | 'tops' | TipoProductoLocal>(
    'todos'
  );

  // Estado modal QR de promoción
  const [reelParaQr, setReelParaQr] = useState<ReelLocal | null>(null);
  const [clienteNombre, setClienteNombre] = useState('');
  const [clienteTelefono, setClienteTelefono] = useState('');
  const [generandoQr, setGenerandoQr] = useState(false);
  const [errorQr, setErrorQr] = useState<string | null>(null);
  const [qrGenerado, setQrGenerado] = useState<CodigoQrJaku | null>(null);

  useEffect(() => {
    if (reelActivoIdx === null && !reelParaQr) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (reelParaQr) {
          setReelParaQr(null);
        } else {
          setReelActivoIdx(null);
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [reelActivoIdx, reelParaQr]);

  const tops = useMemo(() => productos.filter((p) => p.es_top), [productos]);

  const tiposDisponibles = useMemo(() => {
    const set = new Set<TipoProductoLocal>();
    productos.forEach((p) => set.add(p.tipo));
    return Array.from(set);
  }, [productos]);

  const productosVisibles = useMemo(() => {
    if (filtroCat === 'todos') return productos;
    if (filtroCat === 'tops') return tops;
    return productos.filter((p) => p.tipo === filtroCat);
  }, [productos, tops, filtroCat]);

  const reelAbierto =
    reelActivoIdx !== null ? reels[reelActivoIdx] ?? null : null;

  const abrirModalQr = (reel: ReelLocal) => {
    setReelActivoIdx(null);
    setErrorQr(null);
    setQrGenerado(null);
    setClienteNombre(perfil?.nombre ?? '');
    setClienteTelefono(perfil?.telefono ?? '');
    setReelParaQr(reel);
  };

  const generarQrPromo = async () => {
    if (!reelParaQr) return;
    setErrorQr(null);
    if (clienteNombre.trim().length < 2) {
      setErrorQr('Ingresa tu nombre para emitir tu código QR de descuento.');
      return;
    }

    setGenerandoQr(true);
    try {
      const res = await fetch(`/api/v1/locales/${localId}/qr-promo`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reel_id: reelParaQr.id,
          cliente_nombre: clienteNombre.trim(),
          cliente_telefono: clienteTelefono.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        qr?: CodigoQrJaku;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.qr) {
        setErrorQr(data.error?.mensaje ?? 'No se pudo generar el QR de promo.');
        return;
      }
      setQrGenerado(data.qr);
    } catch {
      setErrorQr('Error de red al emitir el QR de promoción.');
    } finally {
      setGenerandoQr(false);
    }
  };

  return (
    <div className="space-y-6">
      {mesaActual && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#1E56F0]/30 bg-[#E6F1FF] px-4 py-3 text-sm text-[#0B1226]">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1E56F0] text-white">
              <QrCode className="h-4 w-4" aria-hidden="true" />
            </div>
            <div>
              <p className="font-display text-sm font-extrabold text-[#0B1226]">
                Estás viendo la carta desde {mesaActual}
              </p>
              <p className="text-xs text-[#1E56F0]">
                Elige tu platillo o café estrella y aprovecha las ofertas con QR
                activo.
              </p>
            </div>
          </div>
          {tops.length > 0 && (
            <button
              type="button"
              onClick={() => setFiltroCat('tops')}
              className="inline-flex items-center gap-1 rounded-xl bg-[#FF5A0F] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#e14d09]"
            >
              <Flame className="h-3.5 w-3.5" aria-hidden="true" />
              Ver Los Tops ({tops.length})
            </button>
          )}
        </div>
      )}

      {/* REELS, OFERTAS Y NOVEDADES */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF5A0F]">
              <Film className="h-3.5 w-3.5" aria-hidden="true" />
              Reels y Ofertas de {nombreLocal}
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
              Promociones y novedades del momento
            </h2>
          </div>
          {reels.length > 0 && (
            <span className="text-xs font-medium tabular-nums text-[#64748B]">
              {reels.length}{' '}
              {reels.length === 1
                ? 'publicación activa'
                : 'publicaciones activas'}
            </span>
          )}
        </div>

        {reels.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-5 py-7 text-center">
            <Sparkles
              className="mx-auto h-7 w-7 text-[#64748B]"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#0B1226]">
              Aún no hay reels ni ofertas publicadas
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              Cuando el negocio publique promociones o videos cortos aparecerán
              aquí.
            </p>
          </div>
        ) : (
          <div className="mt-4 flex gap-3.5 overflow-x-auto pb-2">
            {reels.map((reel, idx) => {
              const esPromoCanjeable =
                reel.tipo === 'oferta' || reel.precio_oferta !== null;
              return (
                <div
                  key={reel.id}
                  className="flex w-44 shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-[#0B1226] shadow-sm sm:w-48"
                >
                  <button
                    type="button"
                    onClick={() => setReelActivoIdx(idx)}
                    className="group relative aspect-[9/13] w-full overflow-hidden text-left"
                  >
                    {reel.media_tipo === 'video' ? (
                      <video
                        src={reel.media_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                      />
                    ) : (
                      <Image
                        src={reel.media_url}
                        alt={reel.titulo}
                        fill
                        sizes="192px"
                        className="object-cover transition duration-300 group-hover:scale-105"
                      />
                    )}

                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1226]/95 via-[#0B1226]/20 to-transparent" />

                    <div className="absolute right-2.5 top-2.5 flex h-8 w-8 items-center justify-center rounded-full bg-white/90 text-[#0B1226] shadow-sm">
                      <Play
                        className="h-3.5 w-3.5 fill-current"
                        aria-hidden="true"
                      />
                    </div>

                    <div className="absolute inset-x-3 bottom-3 text-white">
                      <span className="text-[10px] font-bold uppercase tracking-wider text-[#9DBDFF]">
                        {reel.tipo === 'top'
                          ? 'Destacado Top'
                          : reel.tipo === 'oferta'
                            ? 'Oferta QR'
                            : 'Reel'}
                      </span>
                      <h3 className="mt-0.5 line-clamp-2 font-display text-sm font-bold leading-snug">
                        {reel.titulo}
                      </h3>
                      {reel.precio_oferta !== null && (
                        <p className="mt-1 text-xs font-extrabold tabular-nums text-[#FF5A0F]">
                          {formatearMoneda(reel.precio_oferta)}
                          {reel.precio_regular !== null && (
                            <span className="ml-1.5 font-normal text-slate-300 line-through">
                              {formatearMoneda(reel.precio_regular)}
                            </span>
                          )}
                        </p>
                      )}
                    </div>
                  </button>

                  {esPromoCanjeable && (
                    <div className="bg-white p-2">
                      <button
                        type="button"
                        onClick={() => abrirModalQr(reel)}
                        className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF5A0F] px-2.5 py-2 text-xs font-bold text-white transition hover:bg-[#e14d09]"
                      >
                        <QrCode className="h-3.5 w-3.5" aria-hidden="true" />
                        Obtener QR de promo
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* CATÁLOGO DE PLATILLOS, PRODUCTOS, SERVICIOS Y LOS TOPS */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
              Carta y platos estrella
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
              Qué ofrece {nombreLocal}
            </h2>
          </div>

          {productos.length > 0 && (
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setFiltroCat('todos')}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtroCat === 'todos'
                    ? 'bg-[#1E56F0] text-white'
                    : 'bg-slate-100 text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                Todos ({productos.length})
              </button>
              {tops.length > 0 && (
                <button
                  type="button"
                  onClick={() => setFiltroCat('tops')}
                  className={`inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filtroCat === 'tops'
                      ? 'bg-[#FF5A0F] text-white'
                      : 'bg-[#FFF3EF] text-[#C2410C]'
                  }`}
                >
                  <Flame className="h-3 w-3" aria-hidden="true" />
                  Estrella / Tops ({tops.length})
                </button>
              )}
              {tiposDisponibles.map((tipo) => (
                <button
                  key={tipo}
                  type="button"
                  onClick={() => setFiltroCat(tipo)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                    filtroCat === tipo
                      ? 'bg-[#1E56F0] text-white'
                      : 'bg-slate-100 text-[#475569] hover:text-[#0B1226]'
                  }`}
                >
                  {ETIQUETA_TIPO[tipo]}
                </button>
              ))}
            </div>
          )}
        </div>

        {productos.length === 0 ? (
          <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-5 py-7 text-center">
            <Utensils
              className="mx-auto h-7 w-7 text-[#64748B]"
              aria-hidden="true"
            />
            <p className="mt-2 text-sm font-semibold text-[#0B1226]">
              Carta o servicios aún no registrados
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              El establecimiento todavía no ha publicado su lista detallada de
              platillos, productos o servicios.
            </p>
          </div>
        ) : (
          <div className="mt-5 grid gap-3.5 sm:grid-cols-2">
            {productosVisibles.map((item) => (
              <div
                key={item.id}
                className="flex items-start gap-3.5 rounded-xl border border-slate-200/90 bg-[#F8FAFC] p-3.5"
              >
                {item.imagen_url ? (
                  <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-xl bg-white">
                    <Image
                      src={item.imagen_url}
                      alt={item.nombre}
                      fill
                      sizes="80px"
                      className="object-cover"
                    />
                  </div>
                ) : (
                  <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#1E56F0]">
                    <Utensils className="h-6 w-6" aria-hidden="true" />
                  </div>
                )}

                <div className="min-w-0 flex-1">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="flex items-center gap-1.5 text-[11px] font-semibold">
                        <span className="text-[#1E56F0]">
                          {ETIQUETA_TIPO[item.tipo]}
                        </span>
                        {item.es_top && (
                          <>
                            <span aria-hidden="true" className="text-slate-300">
                              ·
                            </span>
                            <span className="inline-flex items-center gap-0.5 text-[#C2410C]">
                              <Flame className="h-3 w-3" aria-hidden="true" />
                              Estrella
                            </span>
                          </>
                        )}
                      </div>
                      <h3 className="font-display text-base font-bold text-[#0B1226]">
                        {item.nombre}
                      </h3>
                    </div>

                    <span className="shrink-0 font-display text-base font-extrabold tabular-nums text-[#0B1226]">
                      {formatearMoneda(item.precio)}
                    </span>
                  </div>

                  {item.descripcion && (
                    <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#475569]">
                      {item.descripcion}
                    </p>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* VISOR MODAL TIPO REELS */}
      {reelAbierto && reelActivoIdx !== null && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/85 p-4 backdrop-blur-xs"
        >
          <div className="relative flex w-full max-w-sm flex-col overflow-hidden rounded-2xl bg-[#0B1226] text-white shadow-2xl">
            <button
              type="button"
              aria-label="Cerrar visor"
              onClick={() => setReelActivoIdx(null)}
              className="absolute right-3 top-3 z-20 flex h-9 w-9 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80"
            >
              <X className="h-4 w-4" />
            </button>

            {reelActivoIdx > 0 && (
              <button
                type="button"
                aria-label="Reel anterior"
                onClick={() => setReelActivoIdx(reelActivoIdx - 1)}
                className="absolute left-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>
            )}

            {reelActivoIdx < reels.length - 1 && (
              <button
                type="button"
                aria-label="Siguiente reel"
                onClick={() => setReelActivoIdx(reelActivoIdx + 1)}
                className="absolute right-2 top-1/2 z-20 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full bg-black/50 text-white hover:bg-black/80"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            )}

            <div className="relative aspect-[9/15] w-full bg-black">
              {reelAbierto.media_tipo === 'video' ? (
                <video
                  src={reelAbierto.media_url}
                  controls
                  autoPlay
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <Image
                  src={reelAbierto.media_url}
                  alt={reelAbierto.titulo}
                  fill
                  sizes="384px"
                  className="object-cover"
                />
              )}

              <div className="pointer-events-none absolute inset-x-0 bottom-0 h-52 bg-gradient-to-t from-[#0B1226] via-[#0B1226]/80 to-transparent" />

              <div className="absolute inset-x-4 bottom-4 space-y-2">
                <span className="text-xs font-bold uppercase tracking-wider text-[#9DBDFF]">
                  {nombreLocal} · {reelAbierto.tipo}
                </span>
                <h3 className="font-display text-xl font-extrabold">
                  {reelAbierto.titulo}
                </h3>
                {reelAbierto.descripcion && (
                  <p className="text-xs leading-relaxed text-slate-200">
                    {reelAbierto.descripcion}
                  </p>
                )}
                {reelAbierto.precio_oferta !== null && (
                  <p className="pt-1 font-display text-lg font-extrabold tabular-nums text-[#FF5A0F]">
                    {formatearMoneda(reelAbierto.precio_oferta)}
                    {reelAbierto.precio_regular !== null && (
                      <span className="ml-2 text-xs font-normal text-slate-400 line-through">
                        Antes {formatearMoneda(reelAbierto.precio_regular)}
                      </span>
                    )}
                  </p>
                )}

                {(reelAbierto.tipo === 'oferta' ||
                  reelAbierto.precio_oferta !== null) && (
                  <button
                    type="button"
                    onClick={() => abrirModalQr(reelAbierto)}
                    className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-[#FF5A0F] px-4 py-2.5 text-sm font-bold text-white shadow-md transition hover:bg-[#e14d09]"
                  >
                    <QrCode className="h-4 w-4" aria-hidden="true" />
                    Obtener QR de descuento
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL PARA OBTENER QR ÚNICO DE PROMOCIÓN */}
      {reelParaQr && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF5A0F]">
                  Cupón QR único JAKU
                </span>
                <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                  {reelParaQr.titulo}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar modal QR"
                onClick={() => setReelParaQr(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {qrGenerado ? (
              <div className="space-y-4 p-5">
                <div className="rounded-xl border border-[#D5E5FF] bg-[#E6F1FF]/60 px-3.5 py-2.5 text-xs text-[#0B1226]">
                  {qrGenerado.descuento_monto && qrGenerado.descuento_monto > 0 ? (
                    <p>
                      Ahorro automático al escanear en caja:{' '}
                      <strong className="text-[#FF5A0F]">
                        {formatearMoneda(qrGenerado.descuento_monto)} de descuento
                      </strong>
                    </p>
                  ) : (
                    <p>
                      Muestra este QR único al pagar en <strong>{nombreLocal}</strong>{' '}
                      para validar tu beneficio JAKU.
                    </p>
                  )}
                </div>

                <QrVisual
                  valor={qrGenerado.codigo}
                  codigoCorto={qrGenerado.codigo}
                  titulo={qrGenerado.titulo_promo ?? reelParaQr.titulo}
                  subtitulo={`A nombre de ${qrGenerado.cliente_nombre}`}
                  nombreArchivo={`promo-${qrGenerado.codigo}`}
                />

                <button
                  type="button"
                  onClick={() => setReelParaQr(null)}
                  className="w-full rounded-xl bg-[#1E56F0] py-2.5 text-sm font-bold text-white transition hover:bg-[#1948CC]"
                >
                  Listo, guardar y cerrar
                </button>
              </div>
            ) : (
              <div className="space-y-4 p-5">
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 text-xs text-[#475569]">
                  <p className="font-bold text-[#0B1226]">
                    ¿Cómo funciona este QR único?
                  </p>
                  <p className="mt-1">
                    Se genera un código personal de un solo uso. Cuando llegues a{' '}
                    <strong>{nombreLocal}</strong>, el personal lo escanea y el
                    sistema aplica el descuento automáticamente en tu venta.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Tu nombre *
                  </label>
                  <input
                    type="text"
                    value={clienteNombre}
                    onChange={(e) => setClienteNombre(e.target.value)}
                    placeholder="Ej. Carlos Quispe"
                    suppressHydrationWarning
                    autoComplete="off"
                    spellCheck={false}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    WhatsApp o celular (opcional)
                  </label>
                  <input
                    type="tel"
                    value={clienteTelefono}
                    onChange={(e) => setClienteTelefono(e.target.value)}
                    placeholder="Ej. 966123456"
                    suppressHydrationWarning
                    autoComplete="off"
                    spellCheck={false}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>

                {errorQr && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {errorQr}
                  </p>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setReelParaQr(null)}
                    className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-[#475569] hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={generandoQr}
                    onClick={() => void generarQrPromo()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF5A0F] py-2.5 text-sm font-bold text-white transition hover:bg-[#e14d09] disabled:opacity-60"
                  >
                    {generandoQr && <Loader2 className="h-4 w-4 animate-spin" />}
                    Generar mi QR
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
