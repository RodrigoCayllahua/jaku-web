'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import {
  AlertCircle,
  CalendarCheck,
  CheckCircle2,
  LayoutGrid,
  Loader2,
  MessageCircle,
  Users,
  X,
} from 'lucide-react';
import { QrVisual } from '@/compartido/componentes/QrVisual';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type {
  CodigoQrJaku,
  DisponibilidadLocalPublica,
  MesaPublicaResumen,
  ReservaLocal,
} from '@/compartido/tipos';
import { guardarReservaEnBilletera } from '@/compartido/utilidades/billeteraCliente';

interface PropiedadesBloqueReserva {
  localId: string;
  localSlug?: string;
  nombreLocal: string;
  telefono: string | null;
  disponibilidad?: DisponibilidadLocalPublica;
}

function obtenerFechaHoraSugerida(): string {
  const d = new Date(Date.now() + 60 * 60 * 1000);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(
    d.getDate()
  )}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function BloqueReservaLocal({
  localId,
  localSlug = '',
  nombreLocal,
  telefono,
  disponibilidad,
}: PropiedadesBloqueReserva) {
  const { perfil } = useSesionJaku();
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [tel, setTel] = useState('');
  const [personas, setPersonas] = useState(2);
  const [fechaHora, setFechaHora] = useState('');
  const [mesaIdElegida, setMesaIdElegida] = useState<string | null>(null);
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mesasLocales, setMesasLocales] = useState<MesaPublicaResumen[]>(
    disponibilidad?.mesas ?? []
  );
  const [resultado, setResultado] = useState<{
    reserva: ReservaLocal;
    qr: CodigoQrJaku;
  } | null>(null);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setModalAbierto(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const telefonoWhatsapp = telefono ? telefono.replace(/\D/g, '') : '';
  const urlWhatsapp = telefonoWhatsapp
    ? `https://wa.me/${
        telefonoWhatsapp.startsWith('51')
          ? telefonoWhatsapp
          : `51${telefonoWhatsapp}`
      }?text=${encodeURIComponent(
        `Hola ${nombreLocal}, los encontré en JAKU y quisiera hacer una consulta.`
      )}`
    : null;

  const usaMesas = disponibilidad?.usaMesas ?? false;
  if (!usaMesas && !urlWhatsapp) {
    return null;
  }

  const mesasActuales =
    mesasLocales.length > 0 ? mesasLocales : disponibilidad?.mesas ?? [];
  const mesasLibresLista = mesasActuales.filter((m) => m.estado === 'libre');
  const localLleno = disponibilidad?.localLleno ?? false;
  const aceptaReservas = disponibilidad?.aceptaReservas ?? true;
  const mesasLibresCount =
    mesasActuales.length > 0
      ? localLleno
        ? 0
        : mesasLibresLista.length
      : disponibilidad?.mesasLibres ?? 0;
  const totalMesas =
    mesasActuales.length > 0
      ? mesasActuales.length
      : disponibilidad?.totalMesas ?? 0;

  const abrirModal = (mesaPreseleccionada?: string) => {
    setError(null);
    setResultado(null);
    setNombre(perfil?.nombre ?? '');
    setTel(perfil?.telefono ?? '');
    setPersonas(2);
    setFechaHora(obtenerFechaHoraSugerida());
    setMesaIdElegida(mesaPreseleccionada ?? null);
    setNotas('');
    setModalAbierto(true);
  };

  const enviarReserva = async () => {
    setError(null);
    if (nombre.trim().length < 2) {
      setError('Ingresa tu nombre completo.');
      return;
    }
    if (tel.trim().length < 6) {
      setError('Ingresa un teléfono o WhatsApp de contacto.');
      return;
    }
    if (!fechaHora) {
      setError('Selecciona fecha y hora.');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(`/api/v1/locales/${localId}/reservas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          cliente_nombre: nombre.trim(),
          cliente_telefono: tel.trim(),
          personas,
          fecha_hora: fechaHora,
          mesa_id: mesaIdElegida,
          notas: notas.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        reserva?: ReservaLocal;
        qr?: CodigoQrJaku;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.reserva || !data.qr) {
        setError(data.error?.mensaje ?? 'No se pudo registrar la reserva.');
        return;
      }

      if (data.reserva.mesa_id && data.reserva.estado === 'confirmada') {
        setMesasLocales((prev) =>
          (prev.length > 0 ? prev : mesasActuales).map((m) =>
            m.id === data.reserva?.mesa_id ? { ...m, estado: 'reservada' } : m
          )
        );
      }

      guardarReservaEnBilletera({
        id: data.reserva.id,
        localId,
        localNombre: nombreLocal,
        localSlug,
        mesaNumero: data.reserva.mesa_numero,
        personas: data.reserva.personas,
        fechaHora: data.reserva.fecha_hora,
        codigoQr: data.qr.codigo,
        estado: data.reserva.estado,
        creado: data.reserva.creado,
      });

      setResultado({ reserva: data.reserva, qr: data.qr });
    } catch {
      setError('Error de conexión al registrar tu reserva.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <>
      <section className="rounded-2xl border border-[#D5E5FF] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                {usaMesas ? 'Mesas y Reservas JAKU' : 'Contacto directo'}
              </span>

              {usaMesas && totalMesas > 0 && (
                <span
                  className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-bold ${
                    localLleno
                      ? 'bg-[#FFF3EF] text-[#C2410C]'
                      : mesasLibresCount > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {localLleno
                    ? 'Local lleno ahora (reservas pausadas)'
                    : mesasLibresCount > 0
                      ? `${mesasLibresCount} de ${totalMesas} mesas libres ahora`
                      : 'Sin mesas libres ahora (puedes agendar más tarde)'}
                </span>
              )}
            </div>

            <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B1226]">
              {usaMesas
                ? 'Elige mesa disponible y recibe tu QR de reserva'
                : `Comunícate con ${nombreLocal}`}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              {disponibilidad?.mensajeEstado
                ? disponibilidad.mensajeEstado
                : usaMesas
                  ? 'Ves en tiempo real qué mesas están libres, ocupadas o reservadas antes de confirmar.'
                  : 'Puedes consultar disponibilidad o detalles antes de visitar el local.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {usaMesas && (
              <button
                type="button"
                disabled={localLleno || !aceptaReservas}
                onClick={() => abrirModal()}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#1948CC] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                {localLleno ? 'Sin mesas disponibles' : 'Ver mesas y reservar'}
              </button>
            )}

            {urlWhatsapp && (
              <a
                href={urlWhatsapp}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 py-2.5 text-xs font-semibold text-[#0B1226] transition hover:border-emerald-500 hover:text-emerald-700"
              >
                <MessageCircle className="h-4 w-4 text-emerald-600" aria-hidden="true" />
                Consultar por WhatsApp
              </a>
            )}
          </div>
        </div>

        {/* Vista previa rápida de mesas en vivo */}
        {usaMesas && mesasActuales.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-3.5">
            <div className="mb-2 flex items-center justify-between text-[11px] font-semibold text-[#64748B]">
              <span className="inline-flex items-center gap-1">
                <LayoutGrid className="h-3.5 w-3.5 text-[#1E56F0]" />
                Estado en vivo de mesas ({mesasLibresCount} libres)
              </span>
              {aceptaReservas && !localLleno && mesasLibresCount > 0 && (
                <span className="text-[#1E56F0]">
                  Toca una mesa libre para reservarla
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {mesasActuales.map((mesa) => {
                const esLibre = mesa.estado === 'libre' && !localLleno;
                const esReservada = mesa.estado === 'reservada';
                return (
                  <button
                    key={mesa.id}
                    type="button"
                    disabled={!esLibre || !aceptaReservas}
                    onClick={() => abrirModal(mesa.id)}
                    className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition ${
                      esLibre
                        ? 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-emerald-500 hover:bg-emerald-100'
                        : esReservada
                          ? 'cursor-not-allowed border-blue-200 bg-[#E6F1FF]/60 text-[#1E56F0] opacity-80'
                          : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-500 opacity-75'
                    }`}
                  >
                    <span
                      className={`h-2 w-2 rounded-full ${
                        esLibre
                          ? 'bg-emerald-500'
                          : esReservada
                            ? 'bg-[#1E56F0]'
                            : 'bg-[#FF5A0F]'
                      }`}
                    />
                    <span>{mesa.numero}</span>
                    <span className="text-[11px] font-normal opacity-80">
                      ({mesa.capacidad}p ·{' '}
                      {esLibre
                        ? 'Libre'
                        : esReservada
                          ? 'Reservada'
                          : 'Ocupada'}
                      )
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {modalAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[92vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white shadow-2xl">
            <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div>
                <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                  {resultado ? 'Reserva registrada en JAKU' : `Reservar en ${nombreLocal}`}
                </h3>
                <p className="text-xs text-[#64748B]">
                  {resultado
                    ? 'Presenta este QR cuando llegues al establecimiento'
                    : 'Revisa las mesas libres y genera tu pase QR'}
                </p>
              </div>
              <button
                type="button"
                aria-label="Cerrar reserva"
                onClick={() => setModalAbierto(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {resultado ? (
              <div className="space-y-4 p-5">
                <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-semibold text-emerald-800">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>
                    {resultado.reserva.mesa_numero
                      ? `Reserva confirmada (${resultado.reserva.mesa_numero}). Se guardó automáticamente en tus Reservas.`
                      : 'Reserva registrada y guardada en tus Reservas JAKU.'}
                  </span>
                </div>

                <QrVisual
                  valor={resultado.qr.codigo}
                  codigoCorto={resultado.qr.codigo}
                  titulo={`Reserva · ${resultado.reserva.personas} ${
                    resultado.reserva.personas === 1 ? 'persona' : 'personas'
                  }${
                    resultado.reserva.mesa_numero
                      ? ` · ${resultado.reserva.mesa_numero}`
                      : ''
                  }`}
                  subtitulo={`${resultado.reserva.cliente_nombre} · ${new Date(
                    resultado.reserva.fecha_hora
                  ).toLocaleString('es-PE', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}`}
                  nombreArchivo={`reserva-${resultado.qr.codigo}`}
                />

                <div className="flex flex-col gap-2 sm:flex-row">
                  <Link
                    href="/cuenta/favoritos#mis-reservas"
                    onClick={() => setModalAbierto(false)}
                    className="flex flex-1 items-center justify-center rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] py-2.5 text-xs font-bold text-[#1E56F0] hover:bg-[#E6F1FF]"
                  >
                    Ver en Mis Reservas
                  </Link>
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="flex-1 rounded-xl bg-[#1E56F0] py-2.5 text-sm font-bold text-white transition hover:bg-[#1948CC]"
                  >
                    Listo
                  </button>
                </div>
              </div>
            ) : (
              <div className="space-y-3.5 p-5">
                {/* Selector visual de mesa libre dentro del modal */}
                {mesasActuales.length > 0 && (
                  <div>
                    <div className="mb-1.5 flex items-center justify-between">
                      <label className="text-xs font-bold text-[#0B1226]">
                        Elige mesa disponible ({mesasLibresCount} libres ahora)
                      </label>
                      {mesaIdElegida && (
                        <button
                          type="button"
                          onClick={() => setMesaIdElegida(null)}
                          className="text-[11px] font-semibold text-[#1E56F0] hover:underline"
                        >
                          Asignación automática
                        </button>
                      )}
                    </div>

                    {mesasLibresLista.length === 0 ? (
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                        Todas las mesas están ocupadas en este momento. Puedes
                        reservar para una hora más tarde hoy o mañana.
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-1.5">
                        {mesasActuales.map((mesa) => {
                          const libre = mesa.estado === 'libre' && !localLleno;
                          const elegida = mesaIdElegida === mesa.id;
                          return (
                            <button
                              key={mesa.id}
                              type="button"
                              disabled={!libre}
                              onClick={() =>
                                setMesaIdElegida(elegida ? null : mesa.id)
                              }
                              className={`flex items-center justify-between rounded-xl border px-2.5 py-2 text-left text-xs transition ${
                                elegida
                                  ? 'border-[#1E56F0] bg-[#E6F1FF] font-bold text-[#1E56F0]'
                                  : libre
                                    ? 'border-emerald-200 bg-emerald-50/60 text-[#0B1226] hover:border-emerald-400'
                                    : 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
                              }`}
                            >
                              <span className="truncate font-semibold">
                                {mesa.numero}
                              </span>
                              <span className="shrink-0 text-[10px]">
                                {mesa.capacidad}p ·{' '}
                                {libre
                                  ? elegida
                                    ? 'Elegida'
                                    : 'Libre'
                                  : mesa.estado === 'reservada'
                                    ? 'Reserv.'
                                    : 'Ocupada'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                  </div>
                )}

                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Tu nombre completo *
                  </label>
                  <input
                    type="text"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                    placeholder="Ej. María Mendoza"
                    suppressHydrationWarning
                    autoComplete="off"
                    spellCheck={false}
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1226]">
                      Celular / WhatsApp *
                    </label>
                    <input
                      type="tel"
                      value={tel}
                      onChange={(e) => setTel(e.target.value)}
                      placeholder="Ej. 966123456"
                      suppressHydrationWarning
                      autoComplete="off"
                      spellCheck={false}
                      className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[#0B1226]">
                      Personas
                    </label>
                    <div className="mt-1 flex items-center gap-2 rounded-xl border border-slate-300 px-3 py-1.5">
                      <Users className="h-4 w-4 text-[#1E56F0]" />
                      <input
                        type="number"
                        min={1}
                        max={20}
                        value={personas}
                        onChange={(e) =>
                          setPersonas(
                            Math.max(1, Math.min(20, Number(e.target.value) || 1))
                          )
                        }
                        suppressHydrationWarning
                        className="w-full text-sm font-semibold text-[#0B1226] outline-none"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Fecha y hora estimada *
                  </label>
                  <input
                    type="datetime-local"
                    value={fechaHora}
                    onChange={(e) => setFechaHora(e.target.value)}
                    suppressHydrationWarning
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Notas opcionales
                  </label>
                  <textarea
                    rows={2}
                    value={notas}
                    onChange={(e) => setNotas(e.target.value)}
                    placeholder="Ej. Mesa cerca a la ventana, cumpleaños, etc."
                    suppressHydrationWarning
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>

                <div className="flex items-start gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-[11px] leading-relaxed text-[#475569]">
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1E56F0]" />
                  <span>
                    <strong>Compromiso de reserva:</strong> tu mesa se guarda
                    hasta 15 min después de la hora elegida. Si no podrás ir,
                    cancela con al menos 30 min de anticipación desde{' '}
                    <strong>Mis Reservas</strong> para liberar el espacio.
                  </span>
                </div>

                {error && (
                  <p className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700">
                    {error}
                  </p>
                )}

                <div className="flex gap-2.5 pt-1">
                  <button
                    type="button"
                    onClick={() => setModalAbierto(false)}
                    className="flex-1 rounded-xl border border-slate-200 py-2.5 text-sm font-semibold text-[#475569] hover:bg-slate-50"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    disabled={enviando}
                    onClick={() => void enviarReserva()}
                    className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] py-2.5 text-sm font-bold text-white transition hover:bg-[#1948CC] disabled:opacity-60"
                  >
                    {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
                    Confirmar y generar QR
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
}
