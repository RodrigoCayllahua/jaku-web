'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Image from 'next/image';
import {
  ChevronLeft,
  ChevronRight,
  Clock,
  Film,
  Flame,
  Loader2,
  Play,
  QrCode,
  Sparkles,
  Tag,
  Utensils,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { QrVisual } from '@/compartido/componentes/QrVisual';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type {
  CodigoQrJaku,
  ProductoLocal,
  ReelLocal,
  TipoProductoLocal,
} from '@/compartido/tipos';
import { guardarQrPromoEnBilletera } from '@/compartido/utilidades/billeteraCliente';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import { evaluarVigenciaHorarioReel } from '@/compartido/utilidades/horario';
import { obtenerConfigCatalogoCategoria } from '@/compartido/utilidades/modulosNegocio';

interface PropiedadesSeccionReelsYCatalogo {
  localId: string;
  localSlug?: string;
  nombreLocal: string;
  categoria?: string;
  productos: ProductoLocal[];
  reels: ReelLocal[];
  mesaActual?: string | null;
  tituloVitrina?: string | null;
  subtituloVitrina?: string | null;
}

export function SeccionReelsYCatalogo({
  localId,
  localSlug = '',
  nombreLocal,
  categoria = 'Restaurante',
  productos,
  reels,
  mesaActual,
  tituloVitrina,
  subtituloVitrina,
}: PropiedadesSeccionReelsYCatalogo) {
  const configCat = useMemo(
    () => obtenerConfigCatalogoCategoria(categoria),
    [categoria]
  );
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

  // Carrusel auto-deslizante inteligente (1 fijo, 2-3 bucle suave, 4+ ritmo tranquilo + manual)
  const reelsStripRef = useRef<HTMLDivElement | null>(null);
  const [indiceCarrusel, setIndiceCarrusel] = useState(0);
  const [pausadoAuto, setPausadoAuto] = useState(false);

  const desplazarCarruselA = (nuevoIdx: number) => {
    setIndiceCarrusel(nuevoIdx);
    const contenedor = reelsStripRef.current;
    if (!contenedor) return;
    const hijo = contenedor.children[nuevoIdx] as HTMLElement | undefined;
    if (hijo) {
      contenedor.scrollTo({
        left: Math.max(0, hijo.offsetLeft - 8),
        behavior: 'smooth',
      });
    }
  };

  useEffect(() => {
    if (reels.length <= 1 || pausadoAuto || reelActivoIdx !== null || reelParaQr) {
      return;
    }
    const intervaloMs = reels.length <= 3 ? 4200 : 5800;
    const idTimer = setInterval(() => {
      setIndiceCarrusel((prev) => {
        const siguiente = prev + 1 >= reels.length ? 0 : prev + 1;
        const contenedor = reelsStripRef.current;
        const hijo = contenedor?.children[siguiente] as HTMLElement | undefined;
        if (contenedor && hijo) {
          contenedor.scrollTo({
            left: Math.max(0, hijo.offsetLeft - 8),
            behavior: 'smooth',
          });
        }
        return siguiente;
      });
    }, intervaloMs);
    return () => clearInterval(idTimer);
  }, [reels.length, pausadoAuto, reelActivoIdx, reelParaQr]);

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

  const tieneOfertasActivas = useMemo(
    () => reels.some((r) => r.tipo === 'oferta' || r.precio_oferta !== null),
    [reels]
  );

  const etiquetaSuperiorVitrina = tieneOfertasActivas
    ? `Ofertas de ${nombreLocal}`
    : `Reels de ${nombreLocal}`;

  const tituloPublicoVitrina =
    tituloVitrina && tituloVitrina.trim() !== ''
      ? tituloVitrina.trim()
      : tieneOfertasActivas
        ? `Ofertas de ${nombreLocal}`
        : `Reels y novedades de ${nombreLocal}`;

  const subtituloPublicoVitrina =
    subtituloVitrina && subtituloVitrina.trim() !== ''
      ? subtituloVitrina.trim()
      : tieneOfertasActivas
        ? 'Promociones activas para generar tu QR de descuento y canjear en tienda'
        : 'Videos cortos y momentos destacados del local';

  const tops = useMemo(() => productos.filter((p) => p.es_top), [productos]);

  const tiposDisponibles = useMemo(() => {
    const presentes = new Set<TipoProductoLocal>();
    productos.forEach((p) => presentes.add(p.tipo));
    const ordenados = configCat.tiposPermitidos.filter((t) => presentes.has(t));
    for (const extra of presentes) {
      if (!ordenados.includes(extra)) ordenados.push(extra);
    }
    return ordenados;
  }, [productos, configCat]);

  const productosVisibles = useMemo(() => {
    if (filtroCat === 'todos') return productos;
    if (filtroCat === 'tops') return tops;
    return productos.filter((p) => p.tipo === filtroCat);
  }, [productos, tops, filtroCat]);

  const reelAbierto =
    reelActivoIdx !== null ? reels[reelActivoIdx] ?? null : null;

  const abrirModalQr = async (reel: ReelLocal) => {
    setReelActivoIdx(null);
    setErrorQr(null);
    setQrGenerado(null);

    const nombre = (perfil?.nombre ?? '').trim();
    const tel = (perfil?.telefono ?? '').trim();

    setClienteNombre(nombre);
    setClienteTelefono(tel);
    setReelParaQr(reel);

    // Si ya tiene sesión con nombre y celular completos, generar en 1 solo paso automático
    if (nombre.length >= 2 && tel.length >= 6) {
      setGenerandoQr(true);
      try {
        const res = await fetch(`/api/v1/locales/${localId}/qr-promo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reel_id: reel.id,
            cliente_nombre: nombre,
            cliente_telefono: tel,
          }),
        });
        const data = (await res.json()) as {
          qr?: CodigoQrJaku;
          error?: { mensaje?: string };
        };
        if (res.ok && data.qr) {
          guardarQrPromoEnBilletera({
            id: data.qr.id,
            localId,
            localNombre: nombreLocal,
            localSlug,
            tituloPromo: data.qr.titulo_promo ?? reel.titulo,
            tipoDescuento:
              data.qr.tipo_descuento ?? reel.tipo_descuento ?? 'item_especifico',
            descuentoPorcentaje:
              data.qr.descuento_porcentaje ?? reel.descuento_porcentaje ?? null,
            productoId: data.qr.producto_id ?? reel.producto_id ?? null,
            productoNombre:
              data.qr.producto_nombre ?? reel.producto_nombre ?? null,
            precioOferta: data.qr.precio_oferta,
            precioRegular: data.qr.precio_regular,
            descuentoMonto: data.qr.descuento_monto,
            codigoQr: data.qr.codigo,
            clienteNombre: data.qr.cliente_nombre,
            horaInicio: data.qr.hora_inicio ?? reel.hora_inicio ?? null,
            horaFin: data.qr.hora_fin ?? reel.hora_fin ?? null,
            expiraEn: data.qr.expira_en,
            estado: data.qr.estado,
            creado: data.qr.creado,
          });
          setQrGenerado(data.qr);
          return;
        }
      } catch {
        // En caso de fallo de red, se mantiene en el modal
      } finally {
        setGenerandoQr(false);
      }
    }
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

      // Si el usuario está autenticado y completó su celular, guardarlo en su cuenta
      if (
        perfil &&
        clienteTelefono.trim() &&
        perfil.telefono !== clienteTelefono.trim()
      ) {
        void fetch('/api/v1/cuenta/sesion', {
          method: 'PATCH',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ telefono: clienteTelefono.trim() }),
        }).catch(() => {});
      }

      guardarQrPromoEnBilletera({
        id: data.qr.id,
        localId,
        localNombre: nombreLocal,
        localSlug,
        tituloPromo: data.qr.titulo_promo ?? reelParaQr.titulo,
        tipoDescuento:
          data.qr.tipo_descuento ?? reelParaQr.tipo_descuento ?? 'item_especifico',
        descuentoPorcentaje:
          data.qr.descuento_porcentaje ?? reelParaQr.descuento_porcentaje ?? null,
        productoId: data.qr.producto_id ?? reelParaQr.producto_id ?? null,
        productoNombre:
          data.qr.producto_nombre ?? reelParaQr.producto_nombre ?? null,
        precioOferta: data.qr.precio_oferta,
        precioRegular: data.qr.precio_regular,
        descuentoMonto: data.qr.descuento_monto,
        codigoQr: data.qr.codigo,
        clienteNombre: data.qr.cliente_nombre,
        horaInicio: data.qr.hora_inicio ?? reelParaQr.hora_inicio ?? null,
        horaFin: data.qr.hora_fin ?? reelParaQr.hora_fin ?? null,
        expiraEn: data.qr.expira_en,
        estado: data.qr.estado,
        creado: data.qr.creado,
      });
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
              {tieneOfertasActivas ? (
                <Tag className="h-3.5 w-3.5" aria-hidden="true" />
              ) : (
                <Film className="h-3.5 w-3.5" aria-hidden="true" />
              )}
              {etiquetaSuperiorVitrina}
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
              {tituloPublicoVitrina}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {subtituloPublicoVitrina}
            </p>
          </div>
          {reels.length > 0 && (
            <div className="flex items-center gap-2">
              <span className="text-xs font-medium tabular-nums text-[#64748B]">
                {reels.length}{' '}
                {reels.length === 1
                  ? 'publicación activa'
                  : 'publicaciones activas'}
              </span>
              {reels.length > 1 && (
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="Deslizar a la izquierda"
                    onClick={() =>
                      desplazarCarruselA(
                        indiceCarrusel - 1 < 0
                          ? reels.length - 1
                          : indiceCarrusel - 1
                      )
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1226] hover:bg-slate-50"
                  >
                    <ChevronLeft className="h-4 w-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Deslizar a la derecha"
                    onClick={() =>
                      desplazarCarruselA(
                        indiceCarrusel + 1 >= reels.length
                          ? 0
                          : indiceCarrusel + 1
                      )
                    }
                    className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-[#0B1226] hover:bg-slate-50"
                  >
                    <ChevronRight className="h-4 w-4" />
                  </button>
                </div>
              )}
            </div>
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
          <div
            onMouseEnter={() => setPausadoAuto(true)}
            onMouseLeave={() => setPausadoAuto(false)}
            onTouchStart={() => setPausadoAuto(true)}
          >
            <div
              ref={reelsStripRef}
              className="mt-4 flex snap-x snap-mandatory gap-3.5 overflow-x-auto pb-2 scroll-smooth"
            >
              {reels.map((reel, idx) => {
                const esPromoCanjeable =
                  reel.tipo === 'oferta' || reel.precio_oferta !== null;
                const destacado = reels.length > 1 && idx === indiceCarrusel;
                const vigencia = evaluarVigenciaHorarioReel(reel);
                return (
                  <div
                    key={reel.id}
                    className={`flex w-44 shrink-0 snap-start flex-col overflow-hidden rounded-2xl border bg-[#0B1226] shadow-sm transition sm:w-48 ${
                      destacado
                        ? 'border-[#FF5A0F] ring-2 ring-[#FF5A0F]/20'
                        : 'border-slate-200'
                    }`}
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

                      {vigencia.textoHorario && (
                        <div
                          className={`absolute left-2 top-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[10px] font-bold shadow-xs ${
                            vigencia.enHorarioAhora
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-400 text-[#0B1226]'
                          }`}
                        >
                          <Clock className="h-2.5 w-2.5" />
                          {reel.hora_inicio}-{reel.hora_fin}
                        </div>
                      )}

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
                        {reel.tipo_descuento === 'total_porcentaje' &&
                          reel.descuento_porcentaje && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#FF5A0F] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                              {reel.descuento_porcentaje}% al total
                            </span>
                          )}
                        {reel.tipo_descuento === 'item_especifico' &&
                          reel.producto_nombre && (
                            <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                              En: {reel.producto_nombre}
                            </span>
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

            {reels.length > 1 && (
              <div className="mt-2 flex items-center justify-center gap-1.5">
                {reels.map((r, idx) => (
                  <button
                    key={r.id}
                    type="button"
                    aria-label={`Ir a ${r.titulo}`}
                    onClick={() => desplazarCarruselA(idx)}
                    className={`h-1.5 rounded-full transition-all ${
                      idx === indiceCarrusel
                        ? 'w-5 bg-[#FF5A0F]'
                        : 'w-1.5 bg-slate-300 hover:bg-slate-400'
                    }`}
                  />
                ))}
              </div>
            )}
          </div>
        )}
      </section>

      {/* CATÁLOGO ADAPTADO A LA CATEGORÍA DEL NEGOCIO */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              <Utensils className="h-3.5 w-3.5" aria-hidden="true" />
              {configCat.tituloPublico}
            </span>
            <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
              Qué ofrece {nombreLocal}
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              {configCat.subtituloPublico}
            </p>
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
                  {configCat.etiquetasPlural[tipo]}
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
              Carta o catálogo aún no registrado
            </p>
            <p className="mt-1 text-xs text-[#64748B]">
              El establecimiento todavía no ha publicado su lista detallada.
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
                          {configCat.etiquetasSingular[item.tipo]}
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
                  {qrGenerado.hora_inicio && qrGenerado.hora_fin && (
                    <p className="mt-1 font-semibold text-amber-800">
                      Válido únicamente de {qrGenerado.hora_inicio} a{' '}
                      {qrGenerado.hora_fin}.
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

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link
                    href="/cuenta/favoritos#mis-qrs"
                    onClick={() => setReelParaQr(null)}
                    className="flex flex-1 items-center justify-center rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] py-2.5 text-xs font-bold text-[#1E56F0] hover:bg-[#E6F1FF]"
                  >
                    Ver en Mis QR guardados
                  </Link>
                  <button
                    type="button"
                    onClick={() => setReelParaQr(null)}
                    className="flex-1 rounded-xl bg-[#1E56F0] py-2.5 text-sm font-bold text-white transition hover:bg-[#1948CC]"
                  >
                    Listo
                  </button>
                </div>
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
