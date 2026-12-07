'use client';

import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarCheck,
  CheckCircle2,
  ExternalLink,
  Loader2,
  Plus,
  QrCode,
  ScanLine,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { EscanerQrModal } from '@/compartido/componentes/EscanerQrModal';
import { QrVisual } from '@/compartido/componentes/QrVisual';
import type {
  CodigoQrJaku,
  ConfigOperativaLocal,
  EstadoMesaLocal,
  EstadoReservaLocal,
  MesaLocal,
  ReservaLocal,
} from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';

interface PropiedadesSeccionMesasYReservas {
  slugLocal: string;
  nombreLocal: string;
  operativoInicial: { config: ConfigOperativaLocal; mesas: MesaLocal[] };
  reservasIniciales: ReservaLocal[];
  qrsIniciales: CodigoQrJaku[];
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
  onActualizado: () => Promise<void>;
}

const ETIQUETA_ESTADO_MESA: Record<
  EstadoMesaLocal,
  { texto: string; badge: string; borde: string }
> = {
  libre: {
    texto: 'Libre',
    badge: 'bg-emerald-100 text-emerald-800',
    borde: 'border-emerald-200',
  },
  ocupada: {
    texto: 'Ocupada',
    badge: 'bg-[#FFF3EF] text-[#C2410C]',
    borde: 'border-[#FF5A0F]/40',
  },
  reservada: {
    texto: 'Reservada',
    badge: 'bg-[#E6F1FF] text-[#1E56F0]',
    borde: 'border-[#1E56F0]/40',
  },
};

const ETIQUETA_RESERVA: Record<EstadoReservaLocal, { texto: string; clase: string }> = {
  pendiente: { texto: 'Pendiente', clase: 'bg-amber-100 text-amber-800' },
  confirmada: { texto: 'Confirmada', clase: 'bg-[#E6F1FF] text-[#1E56F0]' },
  llego: { texto: 'Llegó (Jaku)', clase: 'bg-emerald-100 text-emerald-800' },
  no_asistio: { texto: 'No asistió', clase: 'bg-slate-200 text-slate-700' },
  cancelada: { texto: 'Cancelada', clase: 'bg-rose-100 text-rose-700' },
};

export function SeccionMesasYReservas({
  slugLocal,
  nombreLocal,
  operativoInicial,
  reservasIniciales,
  qrsIniciales,
  obtenerHeadersAuth,
  onActualizado,
}: PropiedadesSeccionMesasYReservas) {
  const [config, setConfig] = useState<ConfigOperativaLocal>(operativoInicial.config);
  const [mesas, setMesas] = useState<MesaLocal[]>(operativoInicial.mesas);
  const [reservas, setReservas] = useState<ReservaLocal[]>(reservasIniciales);
  const [qrs, setQrs] = useState<CodigoQrJaku[]>(qrsIniciales);

  const [nuevaMesaNum, setNuevaMesaNum] = useState('');
  const [nuevaMesaCap, setNuevaMesaCap] = useState('4');
  const [nuevaMesaZona, setNuevaMesaZona] = useState('Salón');
  const [cargandoAccion, setCargandoAccion] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const [mesaQrModal, setMesaQrModal] = useState<MesaLocal | null>(null);
  const [escanerAbierto, setEscanerAbierto] = useState(false);
  const [qrValidado, setQrValidado] = useState<CodigoQrJaku | null>(null);
  const [filtroReserva, setFiltroReserva] = useState<'todas' | EstadoReservaLocal>('todas');

  const origin =
    typeof window !== 'undefined' ? window.location.origin : '';

  useEffect(() => {
    if (!mesaQrModal && !qrValidado) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setMesaQrModal(null);
        setQrValidado(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [mesaQrModal, qrValidado]);

  const libres = mesas.filter((m) => m.estado === 'libre').length;
  const ocupadas = mesas.filter((m) => m.estado === 'ocupada').length;
  const reservadas = mesas.filter((m) => m.estado === 'reservada').length;

  const reservasFiltradas = useMemo(() => {
    if (filtroReserva === 'todas') return reservas;
    return reservas.filter((r) => r.estado === filtroReserva);
  }, [reservas, filtroReserva]);

  const toggleLocalLleno = async () => {
    setCargandoAccion(true);
    setError(null);
    setMensaje(null);
    try {
      const res = await fetch('/api/v1/negocio/mesas', {
        method: 'PATCH',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ local_lleno: !config.local_lleno }),
      });
      const data = (await res.json()) as {
        config?: ConfigOperativaLocal;
        mesas?: MesaLocal[];
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo cambiar el estado del local.');
        return;
      }
      if (data.config) setConfig(data.config);
      if (data.mesas) setMesas(data.mesas);
      setMensaje(
        !config.local_lleno
          ? 'Modo "Local lleno" activado: las reservas en la ficha pública están pausadas.'
          : 'Local habilitado nuevamente para recibir reservas.'
      );
      await onActualizado();
    } finally {
      setCargandoAccion(false);
    }
  };

  const cambiarEstadoMesa = async (mesaId: string, estado: EstadoMesaLocal) => {
    setError(null);
    const res = await fetch('/api/v1/negocio/mesas', {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ mesaId, estado }),
    });
    const data = (await res.json()) as {
      config?: ConfigOperativaLocal;
      mesas?: MesaLocal[];
      error?: { mensaje?: string };
    };
    if (!res.ok) {
      setError(data.error?.mensaje ?? 'No se pudo actualizar la mesa.');
      return;
    }
    if (data.mesas) setMesas(data.mesas);
    if (data.config) setConfig(data.config);
    await onActualizado();
  };

  const agregarMesa = async () => {
    if (!nuevaMesaNum.trim()) return;
    setCargandoAccion(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/negocio/mesas', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          numero: nuevaMesaNum.trim(),
          capacidad: Number(nuevaMesaCap) || 4,
          zona: nuevaMesaZona.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        mesas?: MesaLocal[];
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo agregar la mesa.');
        return;
      }
      if (data.mesas) setMesas(data.mesas);
      setNuevaMesaNum('');
      setMensaje('Mesa agregada al tablero.');
      await onActualizado();
    } finally {
      setCargandoAccion(false);
    }
  };

  const eliminarMesa = async (mesaId: string) => {
    setError(null);
    const res = await fetch(`/api/v1/negocio/mesas?id=${encodeURIComponent(mesaId)}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    });
    const data = (await res.json()) as { mesas?: MesaLocal[] };
    if (res.ok && data.mesas) {
      setMesas(data.mesas);
      await onActualizado();
    }
  };

  const actualizarReserva = async (
    reservaId: string,
    estado: EstadoReservaLocal,
    mesa_id?: string | null
  ) => {
    setError(null);
    setMensaje(null);
    const res = await fetch('/api/v1/negocio/reservas', {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ reservaId, estado, mesa_id }),
    });
    const data = (await res.json()) as {
      reservas?: ReservaLocal[];
      mesas?: MesaLocal[];
      error?: { mensaje?: string };
    };
    if (!res.ok) {
      setError(data.error?.mensaje ?? 'No se pudo actualizar la reserva.');
      return;
    }
    if (data.reservas) setReservas(data.reservas);
    if (data.mesas) setMesas(data.mesas);
    setMensaje('Reserva y disponibilidad de mesa actualizadas.');
    await onActualizado();
  };

  const manejarQrDetectado = async (codigo: string) => {
    setEscanerAbierto(false);
    setError(null);
    setMensaje(null);

    const res = await fetch('/api/v1/negocio/qr', {
      method: 'POST',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ codigo, accion: 'verificar' }),
    });
    const data = (await res.json()) as {
      qr?: CodigoQrJaku;
      error?: { mensaje?: string };
    };
    if (!res.ok || !data.qr) {
      setError(data.error?.mensaje ?? 'Código QR no válido para este negocio.');
      return;
    }
    setQrValidado(data.qr);
  };

  const confirmarCanjeQr = async () => {
    if (!qrValidado) return;
    setCargandoAccion(true);
    setError(null);
    try {
      const res = await fetch('/api/v1/negocio/qr', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ codigo: qrValidado.codigo, accion: 'canjear' }),
      });
      const data = (await res.json()) as {
        qr?: CodigoQrJaku;
        qrs?: CodigoQrJaku[];
        mesaAsignada?: MesaLocal | null;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.qr) {
        setError(data.error?.mensaje ?? 'No se pudo canjear el QR.');
        return;
      }
      if (data.qrs) setQrs(data.qrs);
      setMensaje(
        data.qr.tipo === 'reserva'
          ? `¡Check-in confirmado! ${data.qr.cliente_nombre} llegó por JAKU${
              data.mesaAsignada ? ` (${data.mesaAsignada.numero} marcada Ocupada)` : ''
            }.`
          : `QR de promo ${data.qr.codigo} canjeado para ${data.qr.cliente_nombre}.`
      );
      setQrValidado(null);

      // Refrescar reservas y mesas desde resumen
      const [resMesas, resRes] = await Promise.all([
        fetch('/api/v1/negocio/mesas', {
          credentials: 'include',
          headers: obtenerHeadersAuth(),
        }),
        fetch('/api/v1/negocio/reservas', {
          credentials: 'include',
          headers: obtenerHeadersAuth(),
        }),
      ]);
      if (resMesas.ok) {
        const dM = (await resMesas.json()) as { mesas?: MesaLocal[] };
        if (dM.mesas) setMesas(dM.mesas);
      }
      if (resRes.ok) {
        const dR = (await resRes.json()) as { reservas?: ReservaLocal[] };
        if (dR.reservas) setReservas(dR.reservas);
      }
      await onActualizado();
    } finally {
      setCargandoAccion(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* BARRA SUPERIOR DE CONTROL OPERATIVO */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            Control rápido de salón
          </span>
          <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#0B1226]">
            Mesas en vivo, QR de carta y Reservas JAKU
          </h2>
          <p className="text-xs text-[#64748B]">
            Cambia el estado de cada mesa en 1 toque, imprime su QR para la carta
            digital o escanea el QR de llegada del cliente.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            disabled={cargandoAccion}
            onClick={() => void toggleLocalLleno()}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl px-4 py-2 text-xs font-bold transition ${
              config.local_lleno
                ? 'bg-[#FF5A0F] text-white hover:bg-[#e14d09]'
                : 'border border-slate-200 bg-[#F8FAFC] text-[#0B1226] hover:border-[#FF5A0F]'
            }`}
          >
            <AlertTriangle className="h-4 w-4" aria-hidden="true" />
            {config.local_lleno
              ? 'Local lleno (Reservas pausadas)'
              : 'Marcar Local lleno'}
          </button>

          <button
            type="button"
            onClick={() => setEscanerAbierto(true)}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1948CC]"
          >
            <ScanLine className="h-4 w-4" aria-hidden="true" />
            Validar QR (Cámara / Código)
          </button>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
          {error}
        </div>
      )}
      {mensaje && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-semibold text-emerald-800">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {mensaje}
        </div>
      )}

      {/* RESUMEN RÁPIDO DE MESAS Y QRS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50/60 p-4">
          <p className="text-xs font-semibold text-emerald-800">Mesas libres</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-emerald-900">
            {config.local_lleno ? 0 : libres}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FF5A0F]/30 bg-[#FFF3EF]/70 p-4">
          <p className="text-xs font-semibold text-[#C2410C]">Mesas ocupadas</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {ocupadas}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D5E5FF] bg-[#E6F1FF]/70 p-4">
          <p className="text-xs font-semibold text-[#1E56F0]">Reservadas</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {reservadas}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-semibold text-[#64748B]">QRs canjeados</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {qrs.filter((q) => q.estado === 'canjeado').length}
            <span className="ml-1 text-xs font-medium text-[#64748B]">
              / {qrs.length}
            </span>
          </p>
        </div>
      </div>

      {/* TABLERO VISUAL DE MESAS + AGREGAR MESA (SIN <form> ANIDADO) */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <h3 className="font-display text-base font-extrabold text-[#0B1226]">
              Tablero de mesas ({mesas.length})
            </h3>
            <p className="text-xs text-[#64748B]">
              Cambia el estado en 1 clic o imprime el QR físico de cada mesa.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={nuevaMesaNum}
              onChange={(e) => setNuevaMesaNum(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  void agregarMesa();
                }
              }}
              placeholder="Ej. Mesa 5 o Terraza 1"
              suppressHydrationWarning
              autoComplete="off"
              spellCheck={false}
              className="min-h-[38px] rounded-xl border border-slate-300 px-3 text-xs text-[#0B1226] outline-none focus:border-[#1E56F0]"
            />
            <input
              type="number"
              min={1}
              max={30}
              value={nuevaMesaCap}
              onChange={(e) => setNuevaMesaCap(e.target.value)}
              title="Capacidad de personas"
              suppressHydrationWarning
              className="min-h-[38px] w-16 rounded-xl border border-slate-300 px-2 text-center text-xs font-semibold text-[#0B1226] outline-none focus:border-[#1E56F0]"
            />
            <input
              type="text"
              value={nuevaMesaZona}
              onChange={(e) => setNuevaMesaZona(e.target.value)}
              placeholder="Zona"
              suppressHydrationWarning
              autoComplete="off"
              className="min-h-[38px] w-28 rounded-xl border border-slate-300 px-2.5 text-xs text-[#0B1226] outline-none focus:border-[#1E56F0]"
            />
            <button
              type="button"
              disabled={!nuevaMesaNum.trim() || cargandoAccion}
              onClick={() => void agregarMesa()}
              className="inline-flex min-h-[38px] items-center gap-1 rounded-xl bg-[#0B1226] px-3.5 text-xs font-bold text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Agregar mesa
            </button>
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {mesas.map((mesa) => {
            const info = ETIQUETA_ESTADO_MESA[mesa.estado];
            return (
              <div
                key={mesa.id}
                className={`flex flex-col justify-between rounded-2xl border bg-[#F8FAFC] p-4 ${info.borde}`}
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h4 className="font-display text-base font-extrabold text-[#0B1226]">
                        {mesa.numero}
                      </h4>
                      <p className="mt-0.5 flex items-center gap-1 text-xs text-[#64748B]">
                        <Users className="h-3.5 w-3.5" />
                        {mesa.capacidad} pers.
                        {mesa.zona ? ` · ${mesa.zona}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${info.badge}`}
                    >
                      {info.texto}
                    </span>
                  </div>

                  {/* 1-touch status selector */}
                  <div className="mt-3 grid grid-cols-3 gap-1 rounded-xl bg-white p-1 shadow-2xs">
                    {(['libre', 'ocupada', 'reservada'] as EstadoMesaLocal[]).map(
                      (est) => (
                        <button
                          key={est}
                          type="button"
                          onClick={() => void cambiarEstadoMesa(mesa.id, est)}
                          className={`rounded-lg py-1.5 text-[11px] font-bold capitalize transition ${
                            mesa.estado === est
                              ? est === 'libre'
                                ? 'bg-emerald-600 text-white'
                                : est === 'ocupada'
                                  ? 'bg-[#FF5A0F] text-white'
                                  : 'bg-[#1E56F0] text-white'
                              : 'text-[#64748B] hover:bg-slate-100'
                          }`}
                        >
                          {est}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-200/80 pt-2.5">
                  <button
                    type="button"
                    onClick={() => setMesaQrModal(mesa)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-white px-2.5 py-1.5 text-xs font-bold text-[#1E56F0] shadow-2xs ring-1 ring-slate-200 hover:bg-[#E6F1FF]"
                  >
                    <QrCode className="h-3.5 w-3.5" />
                    QR Mesa
                  </button>

                  {mesas.length > 1 && (
                    <button
                      type="button"
                      onClick={() => void eliminarMesa(mesa.id)}
                      aria-label={`Eliminar ${mesa.numero}`}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* RESERVAS RECIBIDAS DESDE JAKU */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#0B1226]">
              <CalendarCheck className="h-4 w-4 text-[#1E56F0]" />
              Reservas de clientes JAKU ({reservas.length})
            </h3>
            <p className="text-xs text-[#64748B]">
              Asigna una mesa para confirmar o marca &ldquo;Llegó&rdquo; al escanear el
              QR del cliente.
            </p>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {(
              [
                ['todas', 'Todas'],
                ['pendiente', 'Pendientes'],
                ['confirmada', 'Confirmadas'],
                ['llego', 'Llegaron'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFiltroReserva(val)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  filtroReserva === val
                    ? 'bg-[#1E56F0] text-white'
                    : 'bg-slate-100 text-[#475569]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        {reservasFiltradas.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-8 text-center text-xs text-[#64748B]">
            No hay reservas registradas en esta vista. Cuando un cliente reserve desde
            tu ficha pública aparecerá aquí con su código QR.
          </div>
        ) : (
          <div className="space-y-3">
            {reservasFiltradas.map((resv) => {
              const badge = ETIQUETA_RESERVA[resv.estado];
              return (
                <div
                  key={resv.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${badge.clase}`}
                      >
                        {badge.texto}
                      </span>
                      {resv.codigo_qr && (
                        <span className="rounded-md bg-white px-2 py-0.5 font-mono text-[11px] font-bold text-[#0B1226] ring-1 ring-slate-200">
                          {resv.codigo_qr}
                        </span>
                      )}
                      {resv.mesa_numero && (
                        <span className="text-xs font-bold text-[#1E56F0]">
                          · {resv.mesa_numero}
                        </span>
                      )}
                    </div>
                    <p className="font-display text-sm font-extrabold text-[#0B1226]">
                      {resv.cliente_nombre} · {resv.personas}{' '}
                      {resv.personas === 1 ? 'persona' : 'personas'}
                    </p>
                    <p className="text-xs text-[#475569]">
                      {new Date(resv.fecha_hora).toLocaleString('es-PE', {
                        dateStyle: 'medium',
                        timeStyle: 'short',
                      })}{' '}
                      · Tel: {resv.cliente_telefono}
                    </p>
                    {resv.notas && (
                      <p className="text-xs italic text-[#64748B]">
                        &ldquo;{resv.notas}&rdquo;
                      </p>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Asignar mesa a ${resv.cliente_nombre}`}
                      value={resv.mesa_id ?? ''}
                      onChange={(e) => {
                        const mesaId = e.target.value || null;
                        void actualizarReserva(
                          resv.id,
                          resv.estado === 'pendiente' ? 'confirmada' : resv.estado,
                          mesaId
                        );
                      }}
                      className="min-h-[34px] rounded-lg border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0B1226]"
                    >
                      <option value="">Asignar mesa...</option>
                      {mesas.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.numero} ({m.capacidad}p · {m.estado})
                        </option>
                      ))}
                    </select>

                    {resv.estado === 'pendiente' && (
                      <button
                        type="button"
                        onClick={() =>
                          void actualizarReserva(resv.id, 'confirmada', resv.mesa_id)
                        }
                        className="rounded-lg bg-[#1E56F0] px-3 py-1.5 text-xs font-bold text-white hover:bg-[#1948CC]"
                      >
                        Confirmar
                      </button>
                    )}

                    {(resv.estado === 'pendiente' || resv.estado === 'confirmada') && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            void actualizarReserva(resv.id, 'llego', resv.mesa_id)
                          }
                          className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-700"
                        >
                          Llegó
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void actualizarReserva(resv.id, 'cancelada', resv.mesa_id)
                          }
                          className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-rose-600 hover:bg-rose-50"
                        >
                          Cancelar
                        </button>
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* MODAL QR IMPRIMIBLE DE MESA */}
      {mesaQrModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="mb-3 flex items-start justify-between gap-2">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E56F0]">
                  QR físico para mesa
                </span>
                <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                  {mesaQrModal.numero} · {nombreLocal}
                </h3>
              </div>
              <button
                type="button"
                aria-label="Cerrar QR de mesa"
                onClick={() => setMesaQrModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <QrVisual
              valor={`${origin}/local/${slugLocal}?mesa=${encodeURIComponent(
                mesaQrModal.numero
              )}`}
              codigoCorto={mesaQrModal.numero}
              titulo={`Carta Digital · ${mesaQrModal.numero}`}
              subtitulo="Escanea para ver platos estrella y promociones"
              nombreArchivo={`qr-${slugLocal}-${mesaQrModal.numero
                .toLowerCase()
                .replace(/\s+/g, '-')}`}
            />

            <div className="mt-4 flex gap-2">
              <a
                href={`/local/${slugLocal}?mesa=${encodeURIComponent(
                  mesaQrModal.numero
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border border-slate-200 py-2 text-xs font-bold text-[#0B1226] hover:border-[#1E56F0]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Probar enlace
              </a>
              <button
                type="button"
                onClick={() => setMesaQrModal(null)}
                className="flex-1 rounded-xl bg-[#1E56F0] py-2 text-xs font-bold text-white"
              >
                Cerrar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ESCÁNER QR MODAL */}
      <EscanerQrModal
        abierto={escanerAbierto}
        onCerrar={() => setEscanerAbierto(false)}
        onCodigoDetectado={manejarQrDetectado}
      />

      {/* MODAL CONFIRMACIÓN DE QR VALIDADO */}
      {qrValidado && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <div>
                <span className="text-[11px] font-bold uppercase tracking-wider text-emerald-700">
                  QR válido encontrado
                </span>
                <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                  {qrValidado.codigo} ·{' '}
                  {qrValidado.tipo === 'reserva' ? 'Reserva JAKU' : 'Cupón Promo'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setQrValidado(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-4 text-xs">
              <p>
                <strong>Cliente:</strong> {qrValidado.cliente_nombre}
                {qrValidado.cliente_telefono ? ` (${qrValidado.cliente_telefono})` : ''}
              </p>
              {qrValidado.titulo_promo && (
                <p>
                  <strong>Detalle:</strong> {qrValidado.titulo_promo}
                </p>
              )}
              {qrValidado.descuento_monto !== null &&
                qrValidado.descuento_monto > 0 && (
                  <p className="font-bold text-[#FF5A0F]">
                    Descuento aplicable: {formatearMoneda(qrValidado.descuento_monto)}
                    {qrValidado.tipo === 'promo' &&
                      ' (También puedes aplicarlo directo al cobrar en Ventas / POS)'}
                  </p>
                )}
            </div>

            <div className="mt-4 flex gap-2.5">
              <button
                type="button"
                onClick={() => setQrValidado(null)}
                className="flex-1 rounded-xl border border-slate-200 py-2.5 text-xs font-bold text-[#475569]"
              >
                Cancelar
              </button>
              <button
                type="button"
                disabled={cargandoAccion}
                onClick={() => void confirmarCanjeQr()}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-600 py-2.5 text-xs font-bold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {cargandoAccion && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                {qrValidado.tipo === 'reserva'
                  ? 'Confirmar llegada y ocupar mesa'
                  : 'Canjear QR ahora'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
