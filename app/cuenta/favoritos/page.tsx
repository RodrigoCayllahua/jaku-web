'use client';

import { useEffect, useMemo, useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  AlertTriangle,
  CalendarCheck,
  Check,
  Clock,
  Compass,
  ExternalLink,
  Heart,
  Loader2,
  MapPin,
  QrCode,
  Sparkles,
  Tag,
  Ticket,
  Trash2,
  X,
} from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { EncabezadoPrincipal } from '@/compartido/componentes/EncabezadoPrincipal';
import { PiePagina } from '@/compartido/componentes/PiePagina';
import { QrVisual } from '@/compartido/componentes/QrVisual';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type {
  CodigoQrJaku,
  EstadoReservaLocal,
  LocalBusqueda,
  ReelLocal,
} from '@/compartido/tipos';
import {
  actualizarEstadoReservaEnBilletera,
  eliminarQrPromoDeBilletera,
  guardarQrPromoEnBilletera,
  limpiarQrsVencidosBilletera,
  useBilleteraCliente,
  type QrPromoGuardadoCliente,
  type ReservaGuardadaCliente,
} from '@/compartido/utilidades/billeteraCliente';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import {
  evaluarQrVencido,
  evaluarVigenciaHorarioReel,
} from '@/compartido/utilidades/horario';
import { TarjetaLocal } from '@/modulos/catalogo/componentes/TarjetaLocal';

interface OfertaNegocioPublica {
  reel: ReelLocal;
  local: LocalBusqueda;
  enHorarioAhora: boolean;
  textoHorario: string | null;
}

const ETIQUETA_ESTADO_RESERVA: Record<
  EstadoReservaLocal,
  { texto: string; clase: string }
> = {
  pendiente: { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-800' },
  confirmada: { texto: 'Confirmada', clase: 'bg-[#E6F1FF] text-[#1E56F0]' },
  llego: { texto: 'Validada en local', clase: 'bg-emerald-100 text-emerald-800' },
  no_asistio: { texto: 'No asistió', clase: 'bg-slate-200 text-slate-700' },
  cancelada: { texto: 'Cancelada', clase: 'bg-rose-100 text-rose-700' },
};

const ETIQUETA_ESTADO_QR: Record<
  CodigoQrJaku['estado'],
  { texto: string; clase: string }
> = {
  pendiente: { texto: 'Activo para canjear', clase: 'bg-emerald-100 text-emerald-800' },
  canjeado: { texto: 'Canjeado', clase: 'bg-[#E6F1FF] text-[#1E56F0]' },
  expirado: { texto: 'Vencido', clase: 'bg-slate-200 text-slate-700' },
  cancelado: { texto: 'Cancelado', clase: 'bg-rose-100 text-rose-700' },
};

export default function PaginaFavoritosUsuario() {
  const { perfil, favoritosIds, cargando, obtenerHeadersAuth } = useSesionJaku();
  const { reservas, qrsPromo } = useBilleteraCliente();

  const [locales, setLocales] = useState<LocalBusqueda[]>([]);
  const [cargadoParaUsuario, setCargadoParaUsuario] = useState<string | null>(
    null
  );

  // Estado sincronizado desde servidor para reservas y QRs guardados
  const [syncReservas, setSyncReservas] = useState<
    Record<string, { estado: EstadoReservaLocal; mesaNumero: string | null }>
  >({});
  const [syncQrs, setSyncQrs] = useState<
    Record<
      string,
      {
        estado: CodigoQrJaku['estado'];
        canjeadoEn: string | null;
        expiraEn: string;
      }
    >
  >({});

  // Ofertas públicas de negocios
  const [ofertas, setOfertas] = useState<OfertaNegocioPublica[]>([]);
  const [cargandoOfertas, setCargandoOfertas] = useState(true);
  const [filtroSoloAhora, setFiltroSoloAhora] = useState(false);

  // Modales QR y cancelación
  const [qrReservaModal, setQrReservaModal] =
    useState<ReservaGuardadaCliente | null>(null);
  const [qrPromoModal, setQrPromoModal] =
    useState<QrPromoGuardadoCliente | null>(null);
  const [confirmCancelReserva, setConfirmCancelReserva] =
    useState<ReservaGuardadaCliente | null>(null);
  const [cancelandoId, setCancelandoId] = useState<string | null>(null);
  const [msgCancelacion, setMsgCancelacion] = useState<string | null>(null);

  // Modal para generar QR directo desde la lista de Ofertas
  const [ofertaParaQr, setOfertaParaQr] =
    useState<OfertaNegocioPublica | null>(null);
  const [nombreQr, setNombreQr] = useState('');
  const [telefonoQr, setTelefonoQr] = useState('');
  const [generandoQr, setGenerandoQr] = useState(false);
  const [errorQr, setErrorQr] = useState<string | null>(null);

  useEffect(() => {
    if (cargando || !perfil) return;
    let cancelado = false;
    fetch('/api/v1/cuenta/favoritos', {
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    })
      .then((res) => (res.ok ? res.json() : { locales: [] }))
      .then((data: { locales?: LocalBusqueda[] }) => {
        if (!cancelado) {
          setLocales(Array.isArray(data.locales) ? data.locales : []);
          setCargadoParaUsuario(perfil.id);
        }
      })
      .catch(() => {
        if (!cancelado) setCargadoParaUsuario(perfil.id);
      });
    return () => {
      cancelado = true;
    };
  }, [cargando, perfil, favoritosIds.length, obtenerHeadersAuth]);

  useEffect(() => {
    let cancelado = false;
    fetch('/api/v1/ofertas')
      .then((res) => (res.ok ? res.json() : { ofertas: [] }))
      .then((data: { ofertas?: OfertaNegocioPublica[] }) => {
        if (!cancelado) {
          setOfertas(Array.isArray(data.ofertas) ? data.ofertas : []);
          setCargandoOfertas(false);
        }
      })
      .catch(() => {
        if (!cancelado) setCargandoOfertas(false);
      });
    return () => {
      cancelado = true;
    };
  }, []);

  useEffect(() => {
    if (reservas.length === 0 && qrsPromo.length === 0) return;
    let cancelado = false;
    fetch('/api/v1/cuenta/billetera-sync', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        reservas: reservas.map((r) => ({
          localId: r.localId,
          codigoQr: r.codigoQr,
        })),
        qrsPromo: qrsPromo.map((q) => ({
          localId: q.localId,
          codigoQr: q.codigoQr,
        })),
      }),
    })
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data: {
            reservas?: Record<
              string,
              { estado: EstadoReservaLocal; mesaNumero: string | null }
            >;
            qrsPromo?: Record<
              string,
              {
                estado: CodigoQrJaku['estado'];
                canjeadoEn: string | null;
                expiraEn: string;
              }
            >;
          } | null
        ) => {
          if (!cancelado && data) {
            if (data.reservas) setSyncReservas(data.reservas);
            if (data.qrsPromo) setSyncQrs(data.qrsPromo);
          }
        }
      )
      .catch(() => {
        // Mantiene estado local
      });
    return () => {
      cancelado = true;
    };
  }, [reservas, qrsPromo]);

  const cargandoLista = Boolean(perfil && cargadoParaUsuario !== perfil.id);
  const localesVisibles = locales.filter((l) => favoritosIds.includes(l.id));

  const reservasConEstado = useMemo(
    () =>
      reservas.map((r) => {
        const key = `${r.localId}:${r.codigoQr.toUpperCase()}`;
        const live = syncReservas[key];
        return {
          ...r,
          estado: live?.estado ?? r.estado,
          mesaNumero:
            live?.mesaNumero !== undefined ? live.mesaNumero : r.mesaNumero,
        };
      }),
    [reservas, syncReservas]
  );

  const [generandoDirectoId, setGenerandoDirectoId] = useState<string | null>(null);

  const qrsConEstado = useMemo(
    () =>
      qrsPromo.map((q) => {
        const key = `${q.localId}:${q.codigoQr.toUpperCase()}`;
        const live = syncQrs[key];
        return {
          ...q,
          estado: live?.estado ?? q.estado,
          expiraEn: live?.expiraEn ?? q.expiraEn,
        };
      }),
    [qrsPromo, syncQrs]
  );

  const { qrsActivos, qrsVencidos } = useMemo(() => {
    const activos: Array<{
      item: QrPromoGuardadoCliente;
      evalVenc: ReturnType<typeof evaluarQrVencido>;
    }> = [];
    const vencidos: Array<{
      item: QrPromoGuardadoCliente;
      evalVenc: ReturnType<typeof evaluarQrVencido>;
    }> = [];

    for (const q of qrsConEstado) {
      const evalVenc = evaluarQrVencido({
        horaInicio: q.horaInicio,
        horaFin: q.horaFin,
        expiraEn: q.expiraEn,
        estado: q.estado,
      });

      if (q.estado === 'canjeado') {
        activos.push({ item: q, evalVenc });
      } else if (evalVenc.vencido) {
        vencidos.push({ item: q, evalVenc });
      } else {
        activos.push({ item: q, evalVenc });
      }
    }

    return { qrsActivos: activos, qrsVencidos: vencidos };
  }, [qrsConEstado]);

  const ofertasFiltradas = useMemo(() => {
    if (!filtroSoloAhora) return ofertas;
    return ofertas.filter((o) => o.enHorarioAhora);
  }, [ofertas, filtroSoloAhora]);

  const confirmarCancelarReserva = async (reserva: ReservaGuardadaCliente) => {
    setCancelandoId(reserva.id);
    setMsgCancelacion(null);
    try {
      const res = await fetch(`/api/v1/locales/${reserva.localId}/reservas`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          reserva_id: reserva.id,
          codigo_qr: reserva.codigoQr,
        }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        cancelacionTardia?: boolean;
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setMsgCancelacion(
          data.error?.mensaje ?? 'No se pudo cancelar la reserva.'
        );
        return;
      }

      actualizarEstadoReservaEnBilletera(
        reserva.localId,
        reserva.codigoQr,
        'cancelada'
      );
      setSyncReservas((prev) => ({
        ...prev,
        [`${reserva.localId}:${reserva.codigoQr.toUpperCase()}`]: {
          estado: 'cancelada',
          mesaNumero: reserva.mesaNumero,
        },
      }));
      setConfirmCancelReserva(null);
      setMsgCancelacion(
        data.cancelacionTardia
          ? 'Reserva cancelada (< 30 min antes). Se liberó la mesa para otro cliente.'
          : 'Reserva cancelada correctamente y mesa liberada.'
      );
    } catch {
      setMsgCancelacion('Error de red al cancelar la reserva.');
    } finally {
      setCancelandoId(null);
    }
  };

  const abrirGenerarQrOferta = (item: OfertaNegocioPublica) => {
    setErrorQr(null);
    setNombreQr(perfil?.nombre ?? '');
    setTelefonoQr(perfil?.telefono ?? '');
    setOfertaParaQr(item);
  };

  const solicitarQrOfertaDirecto = async (item: OfertaNegocioPublica) => {
    // Si el usuario ya tiene sesión con nombre y celular completos, emitir en 1 toque
    const nombre = (perfil?.nombre || nombreQr).trim();
    const tel = (perfil?.telefono || telefonoQr).trim();

    if (nombre.length >= 2 && tel.length >= 6) {
      setGenerandoDirectoId(item.reel.id);
      try {
        const res = await fetch(`/api/v1/locales/${item.local.id}/qr-promo`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reel_id: item.reel.id,
            cliente_nombre: nombre,
            cliente_telefono: tel,
          }),
        });
        const data = (await res.json()) as {
          qr?: CodigoQrJaku;
          error?: { mensaje?: string };
        };
        if (res.ok && data.qr) {
          const guardado: QrPromoGuardadoCliente = {
            id: data.qr.id,
            localId: item.local.id,
            localNombre: item.local.nombre,
            localSlug: item.local.slug,
            tituloPromo: data.qr.titulo_promo ?? item.reel.titulo,
            tipoDescuento:
              data.qr.tipo_descuento ?? item.reel.tipo_descuento ?? 'item_especifico',
            descuentoPorcentaje:
              data.qr.descuento_porcentaje ?? item.reel.descuento_porcentaje ?? null,
            productoId: data.qr.producto_id ?? item.reel.producto_id ?? null,
            productoNombre: data.qr.producto_nombre ?? item.reel.producto_nombre ?? null,
            precioOferta: data.qr.precio_oferta,
            precioRegular: data.qr.precio_regular,
            descuentoMonto: data.qr.descuento_monto,
            codigoQr: data.qr.codigo,
            clienteNombre: data.qr.cliente_nombre,
            horaInicio: data.qr.hora_inicio ?? item.reel.hora_inicio ?? null,
            horaFin: data.qr.hora_fin ?? item.reel.hora_fin ?? null,
            expiraEn: data.qr.expira_en,
            estado: data.qr.estado,
            creado: data.qr.creado,
          };
          guardarQrPromoEnBilletera(guardado);
          setQrPromoModal(guardado);
          return;
        }
      } catch {
        // En caso de fallo de red, se abre el modal
      } finally {
        setGenerandoDirectoId(null);
      }
    }

    // Si falta algún dato o no está autenticado, abrir modal con autocompletado
    abrirGenerarQrOferta(item);
  };

  const generarYGuardarQrOferta = async () => {
    if (!ofertaParaQr) return;
    setErrorQr(null);
    if (nombreQr.trim().length < 2) {
      setErrorQr('Ingresa tu nombre para emitir tu código QR.');
      return;
    }

    setGenerandoQr(true);
    try {
      const res = await fetch(
        `/api/v1/locales/${ofertaParaQr.local.id}/qr-promo`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            reel_id: ofertaParaQr.reel.id,
            cliente_nombre: nombreQr.trim(),
            cliente_telefono: telefonoQr.trim() || null,
          }),
        }
      );
      const data = (await res.json()) as {
        qr?: CodigoQrJaku;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.qr) {
        setErrorQr(
          data.error?.mensaje ?? 'No se pudo emitir el QR de esta oferta.'
        );
        return;
      }

      // Si el cliente está autenticado y completó su teléfono, actualizarlo en su perfil para futuras compras
      if (perfil && telefonoQr.trim() && perfil.telefono !== telefonoQr.trim()) {
        void fetch('/api/v1/cuenta/sesion', {
          method: 'PATCH',
          headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({ telefono: telefonoQr.trim() }),
        }).catch(() => {});
      }

      const guardado: QrPromoGuardadoCliente = {
        id: data.qr.id,
        localId: ofertaParaQr.local.id,
        localNombre: ofertaParaQr.local.nombre,
        localSlug: ofertaParaQr.local.slug,
        tituloPromo: data.qr.titulo_promo ?? ofertaParaQr.reel.titulo,
        tipoDescuento:
          data.qr.tipo_descuento ?? ofertaParaQr.reel.tipo_descuento ?? 'item_especifico',
        descuentoPorcentaje:
          data.qr.descuento_porcentaje ?? ofertaParaQr.reel.descuento_porcentaje ?? null,
        productoId: data.qr.producto_id ?? ofertaParaQr.reel.producto_id ?? null,
        productoNombre: data.qr.producto_nombre ?? ofertaParaQr.reel.producto_nombre ?? null,
        precioOferta: data.qr.precio_oferta,
        precioRegular: data.qr.precio_regular,
        descuentoMonto: data.qr.descuento_monto,
        codigoQr: data.qr.codigo,
        clienteNombre: data.qr.cliente_nombre,
        horaInicio: data.qr.hora_inicio ?? ofertaParaQr.reel.hora_inicio ?? null,
        horaFin: data.qr.hora_fin ?? ofertaParaQr.reel.hora_fin ?? null,
        expiraEn: data.qr.expira_en,
        estado: data.qr.estado,
        creado: data.qr.creado,
      };
      guardarQrPromoEnBilletera(guardado);
      setOfertaParaQr(null);
      setQrPromoModal(guardado);
    } catch {
      setErrorQr('Error de conexión al generar el QR.');
    } finally {
      setGenerandoQr(false);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <EncabezadoPrincipal />

      <main className="mx-auto w-full max-w-6xl flex-1 space-y-10 px-4 py-8 sm:px-6 sm:py-10">
        <div>
          <div className="mb-4">
            <BackButton fallbackHref="/" label="Volver" />
          </div>

          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h1 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
                Favoritos, Reservas y Ofertas
              </h1>
              <p className="mt-1 text-sm text-[#475569]">
                Revisa tus lugares favoritos, gestiona tus reservas de mesa,
                guarda tus QR de descuento y descubre ofertas activas por hora.
              </p>
            </div>
            <Link
              href="/explorar"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
            >
              <Compass className="h-4 w-4 text-[#1E56F0]" />
              Explorar más lugares
            </Link>
          </div>

          {/* Atajos rápidos */}
          <div className="mt-5 flex flex-wrap gap-2">
            <a
              href="#mis-favoritos"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
            >
              <Heart className="h-3.5 w-3.5 text-[#FF5A0F]" />
              Mis favoritos ({favoritosIds.length})
            </a>
            <a
              href="#mis-reservas"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
            >
              <CalendarCheck className="h-3.5 w-3.5 text-[#1E56F0]" />
              Mis reservas ({reservasConEstado.length})
            </a>
            <a
              href="#mis-qrs"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
            >
              <QrCode className="h-3.5 w-3.5 text-[#FF5A0F]" />
              Mis QR guardados ({qrsConEstado.length})
            </a>
            <a
              href="#ofertas"
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A0F] px-3.5 py-2 text-xs font-bold text-white shadow-sm hover:bg-[#e14d09]"
            >
              <Tag className="h-3.5 w-3.5" />
              Ver ofertas de negocios ({ofertas.length})
            </a>
          </div>
        </div>

        {/* SECCIÓN 1: MIS FAVORITOS */}
        <section id="mis-favoritos" className="scroll-mt-24 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-extrabold text-[#0B1226]">
              Mis lugares favoritos
            </h2>
          </div>

          {cargando || cargandoLista ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#1E56F0]" />
            </div>
          ) : !perfil ? (
            <div className="flex flex-col items-center justify-between gap-4 rounded-2xl border border-[#D5E5FF] bg-white p-6 sm:flex-row">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-[#FFF3EF] text-[#FF5A0F]">
                  <Heart className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1226]">
                    Inicia sesión para guardar favoritos en la nube
                  </h3>
                  <p className="text-xs text-[#475569]">
                    Tus reservas y QR guardados en este dispositivo igual están
                    disponibles aquí abajo.
                  </p>
                </div>
              </div>
              <div className="flex shrink-0 gap-2.5">
                <Link
                  href="/acceso?modo=registro"
                  className="rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white"
                >
                  Crear cuenta
                </Link>
                <Link
                  href="/acceso"
                  className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-xs font-semibold text-[#0B1226]"
                >
                  Iniciar sesión
                </Link>
              </div>
            </div>
          ) : localesVisibles.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Heart className="mx-auto h-8 w-8 text-[#64748B]" />
              <h3 className="mt-2 font-display text-base font-bold text-[#0B1226]">
                Todavía no tienes favoritos guardados
              </h3>
              <p className="mt-1 text-xs text-[#475569]">
                Toca el corazón en cualquier negocio de Huamanga para guardarlo
                aquí.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {localesVisibles.map((local) => (
                <TarjetaLocal key={local.id} local={local} />
              ))}
            </div>
          )}
        </section>

        {/* SECCIÓN 2: MIS RESERVAS */}
        <section id="mis-reservas" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0B1226]">
                Mis reservas de mesa
              </h2>
              <p className="text-xs text-[#64748B]">
                Muestra tu QR al llegar o cancela con anticipación si cambiaste de
                planes para liberar la mesa.
              </p>
            </div>
          </div>

          {msgCancelacion && (
            <div className="rounded-xl border border-[#D5E5FF] bg-[#E6F1FF] px-4 py-2.5 text-xs font-semibold text-[#0B1226]">
              {msgCancelacion}
            </div>
          )}

          {reservasConEstado.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <CalendarCheck className="mx-auto h-8 w-8 text-[#64748B]" />
              <p className="mt-2 text-sm font-semibold text-[#0B1226]">
                Aún no tienes reservas registradas
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Cuando reserves mesa en un restaurante, café o restobar desde
                JAKU, tu pase QR aparecerá aquí automáticamente.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2">
              {reservasConEstado.map((r) => {
                const badge = ETIQUETA_ESTADO_RESERVA[r.estado];
                const puedeCancelar =
                  r.estado === 'pendiente' || r.estado === 'confirmada';
                return (
                  <div
                    key={r.codigoQr}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span
                            className={`inline-block rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.clase}`}
                          >
                            {badge.texto}
                          </span>
                          <h3 className="mt-1.5 font-display text-base font-extrabold text-[#0B1226]">
                            {r.localNombre}
                          </h3>
                        </div>
                        <span className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs font-bold text-[#0B1226]">
                          {r.codigoQr}
                        </span>
                      </div>

                      <div className="mt-2 space-y-1 text-xs text-[#475569]">
                        <p>
                          <strong>Fecha y hora:</strong>{' '}
                          {new Date(r.fechaHora).toLocaleString('es-PE', {
                            dateStyle: 'medium',
                            timeStyle: 'short',
                          })}
                        </p>
                        <p>
                          <strong>Personas:</strong> {r.personas}
                          {r.mesaNumero ? ` · ${r.mesaNumero}` : ''}
                        </p>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
                      {r.estado !== 'cancelada' && (
                        <button
                          type="button"
                          onClick={() => setQrReservaModal(r)}
                          className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1640B8]"
                        >
                          <QrCode className="h-3.5 w-3.5" />
                          Ver QR
                        </button>
                      )}
                      {puedeCancelar && (
                        <button
                          type="button"
                          onClick={() => setConfirmCancelReserva(r)}
                          className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                        >
                          Cancelar reserva
                        </button>
                      )}
                      {r.localSlug && (
                        <Link
                          href={`/local/${r.localSlug}`}
                          className="ml-auto inline-flex items-center gap-1 text-xs font-semibold text-[#1E56F0] hover:underline"
                        >
                          Ver local
                          <ExternalLink className="h-3 w-3" />
                        </Link>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-xl font-extrabold text-[#0B1226]">
                Mis QR de promociones guardados
              </h2>
              <p className="text-xs text-[#64748B]">
                Tus cupones QR válidos para mostrar en caja cuando visites el
                establecimiento.
              </p>
            </div>
            {qrsVencidos.length > 0 && (
              <button
                type="button"
                onClick={() => limpiarQrsVencidosBilletera()}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 hover:bg-rose-100"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpiar vencidos ({qrsVencidos.length})
              </button>
            )}
          </div>

          {qrsActivos.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center">
              <Ticket className="mx-auto h-8 w-8 text-[#64748B]" />
              <p className="mt-2 text-sm font-semibold text-[#0B1226]">
                No tienes ningún cupón QR activo en este momento
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Elige cualquier oferta de abajo y presiona &ldquo;Obtener y guardar
                QR&rdquo; en 1 toque.
              </p>
            </div>
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {qrsActivos.map(({ item: q }) => {
                const badge = ETIQUETA_ESTADO_QR[q.estado];
                const vig = evaluarVigenciaHorarioReel({
                  hora_inicio: q.horaInicio,
                  hora_fin: q.horaFin,
                  vigencia_hasta: q.expiraEn,
                });
                return (
                  <div
                    key={q.codigoQr}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span
                          className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.clase}`}
                        >
                          {badge.texto}
                        </span>
                        <span className="rounded-lg bg-slate-100 px-2 py-0.5 font-mono text-xs font-bold text-[#0B1226]">
                          {q.codigoQr}
                        </span>
                      </div>

                      <p className="mt-2 text-[11px] font-bold uppercase tracking-wider text-[#1E56F0]">
                        {q.localNombre}
                      </p>
                      <h3 className="mt-0.5 font-display text-base font-bold text-[#0B1226]">
                        {q.tituloPromo}
                      </h3>

                      {/* Tipo de descuento específico o total */}
                      {q.tipoDescuento === 'total_porcentaje' &&
                        q.descuentoPorcentaje && (
                          <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-orange-100 px-2.5 py-1 text-xs font-extrabold text-[#C2410C]">
                            <Sparkles className="h-3 w-3" />
                            {q.descuentoPorcentaje}% de descuento en el total
                          </div>
                        )}

                      {q.tipoDescuento === 'item_especifico' && q.productoNombre && (
                        <div className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-0.5 text-xs font-bold text-emerald-800">
                          Aplica a: {q.productoNombre}
                        </div>
                      )}

                      {q.precioOferta !== null && (
                        <p className="mt-1.5 text-sm font-extrabold tabular-nums text-[#FF5A0F]">
                          {formatearMoneda(q.precioOferta)}
                          {q.precioRegular !== null && (
                            <span className="ml-2 text-xs font-normal text-slate-400 line-through">
                              Antes {formatearMoneda(q.precioRegular)}
                            </span>
                          )}
                        </p>
                      )}

                      {vig.textoHorario && (
                        <p
                          className={`mt-2 inline-flex items-center gap-1 rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                            vig.enHorarioAhora
                              ? 'bg-emerald-50 text-emerald-800'
                              : 'bg-amber-50 text-amber-800'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {vig.textoHorario}
                          {vig.enHorarioAhora ? ' · Activo ahora' : ''}
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between gap-2 border-t border-slate-100 pt-3">
                      <button
                        type="button"
                        onClick={() => setQrPromoModal(q)}
                        className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A0F] px-3.5 py-1.5 text-xs font-bold text-white hover:bg-[#e14d09]"
                      >
                        <QrCode className="h-3.5 w-3.5" />
                        Mostrar QR en caja
                      </button>
                      <button
                        type="button"
                        onClick={() => eliminarQrPromoDeBilletera(q.codigoQr)}
                        title="Quitar de mi lista"
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-rose-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* HISTORIAL DE QR VENCIDOS / TACHADOS (Auto-eliminación a las 24 horas) */}
          {qrsVencidos.length > 0 && (
            <div className="mt-8 space-y-3 rounded-2xl border border-rose-200/80 bg-rose-50/40 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-rose-100 pb-2">
                <div>
                  <h3 className="font-display text-sm font-bold text-[#0B1226]">
                    Historial de QR vencidos (Tachados)
                  </h3>
                  <p className="text-[11px] text-[#64748B]">
                    Estos cupones pasaron del horario de canje o fecha de vigencia.
                    Se eliminarán automáticamente de tu historial 24 horas después
                    de vencer.
                  </p>
                </div>
                <span className="rounded-full bg-rose-100 px-2.5 py-0.5 text-[11px] font-bold text-rose-700">
                  {qrsVencidos.length} vencido{qrsVencidos.length > 1 ? 's' : ''}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {qrsVencidos.map(({ item: q, evalVenc }) => (
                  <div
                    key={q.codigoQr}
                    className="flex flex-col justify-between gap-2.5 rounded-xl border border-dashed border-rose-200 bg-white/80 p-3.5 opacity-65 transition hover:opacity-90"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-800">
                          {evalVenc.motivo ?? 'Vencido fuera de horario'}
                        </span>
                        <span className="font-mono text-xs font-bold text-slate-400 line-through decoration-rose-500">
                          {q.codigoQr}
                        </span>
                      </div>

                      <p className="mt-1 text-[10px] font-bold uppercase text-slate-400 line-through">
                        {q.localNombre}
                      </p>
                      <h4 className="mt-0.5 text-xs font-bold text-slate-600 line-through decoration-rose-500">
                        {q.tituloPromo}
                      </h4>

                      {q.horaInicio && q.horaFin && (
                        <p className="mt-1 text-[11px] text-rose-700">
                          Horario de oferta: {q.horaInicio} - {q.horaFin} (ya
                          finalizó)
                        </p>
                      )}
                    </div>

                    <div className="flex items-center justify-between border-t border-slate-100 pt-2 text-[11px]">
                      <span className="italic text-slate-400">
                        Auto-eliminación en 24h
                      </span>
                      <button
                        type="button"
                        onClick={() => eliminarQrPromoDeBilletera(q.codigoQr)}
                        className="inline-flex items-center gap-1 font-semibold text-rose-600 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Eliminar ahora
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

        {/* SECCIÓN 4: OFERTAS ACTIVAS DE NEGOCIOS EN HUAMANGA */}
        <section id="ofertas" className="scroll-mt-24 space-y-4">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#FF5A0F]">
                <Tag className="h-3.5 w-3.5" />
                Promociones de negocios en Huamanga
              </span>
              <h2 className="mt-1 font-display text-xl font-extrabold text-[#0B1226]">
                Ofertas disponibles y horarios de canje
              </h2>
              <p className="text-xs text-[#64748B]">
                Mira qué locales tienen promociones activas, de qué hora a qué
                hora aplican y guarda tu QR en un toque.
              </p>
            </div>

            <div className="flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white p-1">
              <button
                type="button"
                onClick={() => setFiltroSoloAhora(false)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  !filtroSoloAhora
                    ? 'bg-[#0B1226] text-white'
                    : 'text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                Todas ({ofertas.length})
              </button>
              <button
                type="button"
                onClick={() => setFiltroSoloAhora(true)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  filtroSoloAhora
                    ? 'bg-[#FF5A0F] text-white'
                    : 'text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                Válidas a esta hora
              </button>
            </div>
          </div>

          {cargandoOfertas ? (
            <div className="flex items-center justify-center rounded-2xl border border-slate-200 bg-white p-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#FF5A0F]" />
            </div>
          ) : ofertasFiltradas.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
              <Tag className="mx-auto h-8 w-8 text-[#64748B]" />
              <p className="mt-2 text-sm font-semibold text-[#0B1226]">
                {filtroSoloAhora
                  ? 'No hay ofertas dentro de este horario en este momento'
                  : 'Aún no hay ofertas publicadas'}
              </p>
              <p className="mt-1 text-xs text-[#64748B]">
                Prueba viendo todas las ofertas o explora los negocios de
                Huamanga.
              </p>
            </div>
          ) : (
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {ofertasFiltradas.map((item) => (
                <article
                  key={`${item.local.id}-${item.reel.id}`}
                  className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition hover:border-[#FF5A0F]/60"
                >
                  <div className="relative aspect-[16/10] w-full bg-[#0B1226]">
                    {item.reel.media_tipo === 'video' ? (
                      <video
                        src={item.reel.media_url}
                        muted
                        playsInline
                        preload="metadata"
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <Image
                        src={item.reel.media_url}
                        alt={item.reel.titulo}
                        fill
                        sizes="380px"
                        className="object-cover"
                      />
                    )}
                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0B1226]/90 via-transparent to-transparent" />
                    <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
                      <span className="rounded-lg bg-[#0B1226]/85 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur-xs">
                        {item.local.categoria}
                      </span>
                      {item.textoHorario ? (
                        <span
                          className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                            item.enHorarioAhora
                              ? 'bg-emerald-500 text-white'
                              : 'bg-amber-400 text-[#0B1226]'
                          }`}
                        >
                          <Clock className="h-3 w-3" />
                          {item.textoHorario}
                        </span>
                      ) : (
                        <span className="rounded-lg bg-emerald-600/90 px-2.5 py-1 text-[11px] font-bold text-white">
                          Válido todo el día
                        </span>
                      )}
                    </div>
                    <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2 text-white">
                      <div className="min-w-0">
                        <p className="truncate text-xs font-semibold text-[#9DBDFF]">
                          {item.local.nombre}
                        </p>
                        <h3 className="line-clamp-1 font-display text-base font-extrabold">
                          {item.reel.titulo}
                        </h3>
                      </div>
                      {item.reel.precio_oferta !== null && (
                        <span className="shrink-0 rounded-lg bg-[#FF5A0F] px-2.5 py-1 font-display text-sm font-extrabold tabular-nums text-white">
                          {formatearMoneda(item.reel.precio_oferta)}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div className="space-y-1.5">
                      {item.reel.descripcion && (
                        <p className="line-clamp-2 text-xs text-[#475569]">
                          {item.reel.descripcion}
                        </p>
                      )}
                      {item.reel.precio_regular !== null &&
                        item.reel.precio_oferta !== null && (
                          <p className="text-xs text-[#64748B]">
                            Precio regular:{' '}
                            <span className="line-through">
                              {formatearMoneda(item.reel.precio_regular)}
                            </span>
                          </p>
                        )}
                      <p className="flex items-center gap-1 text-[11px] text-[#64748B]">
                        <MapPin className="h-3.5 w-3.5 shrink-0 text-[#1E56F0]" />
                        <span className="truncate">{item.local.direccion}</span>
                      </p>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={generandoDirectoId === item.reel.id}
                        onClick={() => void solicitarQrOfertaDirecto(item)}
                        className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF5A0F] px-3 py-2 text-xs font-bold text-white transition hover:bg-[#e14d09] disabled:opacity-60"
                      >
                        {generandoDirectoId === item.reel.id ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <QrCode className="h-3.5 w-3.5" />
                        )}
                        {perfil?.nombre && perfil?.telefono
                          ? 'Obtener QR (1 toque)'
                          : 'Obtener y guardar QR'}
                      </button>
                      <Link
                        href={`/local/${item.local.slug}`}
                        className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0] hover:text-[#1E56F0]"
                      >
                        Ver local
                      </Link>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {/* MODAL VER QR RESERVA */}
      {qrReservaModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setQrReservaModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-extrabold text-[#0B1226]">
                QR de Reserva · {qrReservaModal.localNombre}
              </h3>
              <button
                type="button"
                onClick={() => setQrReservaModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <QrVisual
              valor={qrReservaModal.codigoQr}
              codigoCorto={qrReservaModal.codigoQr}
              titulo={`Reserva · ${qrReservaModal.personas} pers.${
                qrReservaModal.mesaNumero
                  ? ` · ${qrReservaModal.mesaNumero}`
                  : ''
              }`}
              subtitulo={new Date(qrReservaModal.fechaHora).toLocaleString(
                'es-PE',
                { dateStyle: 'medium', timeStyle: 'short' }
              )}
              nombreArchivo={`reserva-${qrReservaModal.codigoQr}`}
            />
          </div>
        </div>
      )}

      {/* MODAL VER QR PROMO GUARDADO */}
      {qrPromoModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setQrPromoModal(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="text-[11px] font-bold uppercase text-[#FF5A0F]">
                  {qrPromoModal.localNombre}
                </p>
                <h3 className="font-display text-base font-extrabold text-[#0B1226]">
                  {qrPromoModal.tituloPromo}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrPromoModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {qrPromoModal.tipoDescuento === 'total_porcentaje' &&
              qrPromoModal.descuentoPorcentaje && (
                <p className="mb-2.5 inline-flex items-center gap-1 rounded-xl bg-orange-100 px-3 py-1.5 text-xs font-bold text-[#C2410C]">
                  <Sparkles className="h-3.5 w-3.5" />
                  Beneficio: {qrPromoModal.descuentoPorcentaje}% de descuento al
                  total del consumo
                </p>
              )}

            {qrPromoModal.tipoDescuento === 'item_especifico' &&
              qrPromoModal.productoNombre && (
                <p className="mb-2.5 rounded-xl bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-900">
                  Descuento en ítem: {qrPromoModal.productoNombre}
                </p>
              )}

            {qrPromoModal.horaInicio && qrPromoModal.horaFin && (
              <p className="mb-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-900">
                Horario válido de canje: {qrPromoModal.horaInicio} a{' '}
                {qrPromoModal.horaFin}
              </p>
            )}
            <QrVisual
              valor={qrPromoModal.codigoQr}
              codigoCorto={qrPromoModal.codigoQr}
              titulo={qrPromoModal.tituloPromo}
              subtitulo={`A nombre de ${qrPromoModal.clienteNombre}`}
              nombreArchivo={`promo-${qrPromoModal.codigoQr}`}
            />
          </div>
        </div>
      )}

      {/* MODAL CONFIRMAR CANCELACIÓN DE RESERVA */}
      {confirmCancelReserva && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setConfirmCancelReserva(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-sm space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start gap-3">
              <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <div>
                <h3 className="font-display text-base font-extrabold text-[#0B1226]">
                  ¿Cancelar tu reserva en {confirmCancelReserva.localNombre}?
                </h3>
                <p className="mt-1 text-xs leading-relaxed text-[#475569]">
                  Si cancelas ahora, el código QR ({confirmCancelReserva.codigoQr})
                  quedará anulado y{' '}
                  {confirmCancelReserva.mesaNumero
                    ? `${confirmCancelReserva.mesaNumero} volverá a quedar libre`
                    : 'el espacio volverá a quedar libre'}{' '}
                  para otros clientes.
                </p>
              </div>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmCancelReserva(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-[#475569]"
              >
                Mantener reserva
              </button>
              <button
                type="button"
                disabled={cancelandoId === confirmCancelReserva.id}
                onClick={() => void confirmarCancelarReserva(confirmCancelReserva)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-rose-600 py-2 text-xs font-bold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {cancelandoId === confirmCancelReserva.id && (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                )}
                Sí, cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL GENERAR Y GUARDAR QR DESDE OFERTAS */}
      {ofertaParaQr && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setOfertaParaQr(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl"
          >
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="text-[11px] font-bold uppercase text-[#FF5A0F]">
                  {ofertaParaQr.local.nombre}
                </span>
                <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                  {ofertaParaQr.reel.titulo}
                </h3>
                {ofertaParaQr.textoHorario && (
                  <p className="mt-0.5 text-xs font-semibold text-amber-800">
                    {ofertaParaQr.textoHorario}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setOfertaParaQr(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {perfil && (
              <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                <Check className="h-4 w-4 shrink-0" />
                <span>
                  {perfil.telefono
                    ? 'Tus datos se autocompletaron desde tu cuenta.'
                    : 'Autocompletamos tu nombre. Ingresa tu celular para guardarlo en tu cuenta.'}
                </span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-[#0B1226]">
                Tu nombre *
              </label>
              <input
                type="text"
                value={nombreQr}
                onChange={(e) => setNombreQr(e.target.value)}
                placeholder="Ej. Carlos Quispe"
                suppressHydrationWarning
                autoComplete="off"
                spellCheck={false}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
              />
            </div>

            <div>
              <label className="block text-xs font-bold text-[#0B1226]">
                WhatsApp o celular
              </label>
              <input
                type="tel"
                value={telefonoQr}
                onChange={(e) => setTelefonoQr(e.target.value)}
                placeholder="Ej. 966123456"
                suppressHydrationWarning
                autoComplete="off"
                spellCheck={false}
                className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
              />
            </div>

            {errorQr && (
              <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {errorQr}
              </p>
            )}

            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => setOfertaParaQr(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={generandoQr}
                onClick={() => void generarYGuardarQrOferta()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#FF5A0F] py-2.5 text-sm font-bold text-white hover:bg-[#e14d09] disabled:opacity-60"
              >
                {generandoQr && <Loader2 className="h-4 w-4 animate-spin" />}
                Generar y guardar QR
              </button>
            </div>
          </div>
        </div>
      )}

      <PiePagina />
    </div>
  );
}
