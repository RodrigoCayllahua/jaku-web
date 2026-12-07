'use client';

import { useEffect, useState } from 'react';
import {
  CalendarCheck,
  CheckCircle2,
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
  ReservaLocal,
} from '@/compartido/tipos';

interface PropiedadesBloqueReserva {
  localId: string;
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
  const [notas, setNotas] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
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

  const abrirModal = () => {
    setError(null);
    setResultado(null);
    setNombre(perfil?.nombre ?? '');
    setTel(perfil?.telefono ?? '');
    setPersonas(2);
    setFechaHora(obtenerFechaHoraSugerida());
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
      setResultado({ reserva: data.reserva, qr: data.qr });
    } catch {
      setError('Error de conexión al registrar tu reserva.');
    } finally {
      setEnviando(false);
    }
  };

  const localLleno = disponibilidad?.localLleno ?? false;
  const aceptaReservas = disponibilidad?.aceptaReservas ?? true;
  const mesasLibres = disponibilidad?.mesasLibres ?? 0;
  const totalMesas = disponibilidad?.totalMesas ?? 0;

  return (
    <>
      <section className="rounded-2xl border border-[#D5E5FF] bg-white p-5 shadow-sm">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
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
                      : mesasLibres > 0
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-amber-100 text-amber-800'
                  }`}
                >
                  {localLleno
                    ? 'Local lleno ahora (reservas pausadas)'
                    : `${mesasLibres} de ${totalMesas} mesas libres ahora`}
                </span>
              )}
            </div>

            <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B1226]">
              {usaMesas
                ? 'Agenda tu mesa directo en JAKU y recibe tu QR'
                : `Comunícate con ${nombreLocal}`}
            </h2>
            <p className="mt-0.5 text-xs text-[#475569]">
              {disponibilidad?.mensajeEstado
                ? disponibilidad.mensajeEstado
                : usaMesas
                  ? 'Al llegar, muestra tu código QR en recepción para confirmar tu mesa al instante.'
                  : 'Puedes consultar disponibilidad o detalles antes de visitar el local.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {usaMesas && (
              <button
                type="button"
                disabled={localLleno || !aceptaReservas}
                onClick={abrirModal}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-4 py-2.5 text-sm font-bold text-white shadow-sm transition hover:bg-[#1948CC] disabled:cursor-not-allowed disabled:bg-slate-300"
              >
                <CalendarCheck className="h-4 w-4" aria-hidden="true" />
                {localLleno ? 'Sin mesas disponibles' : 'Reservar mesa'}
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
                    : 'Completa tus datos y genera tu pase QR de reserva'}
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
                  Tu solicitud fue enviada al local. Guarda o descarga tu QR.
                </div>

                <QrVisual
                  valor={resultado.qr.codigo}
                  codigoCorto={resultado.qr.codigo}
                  titulo={`Reserva · ${resultado.reserva.personas} ${
                    resultado.reserva.personas === 1 ? 'persona' : 'personas'
                  }`}
                  subtitulo={`${resultado.reserva.cliente_nombre} · ${new Date(
                    resultado.reserva.fecha_hora
                  ).toLocaleString('es-PE', {
                    dateStyle: 'medium',
                    timeStyle: 'short',
                  })}`}
                  nombreArchivo={`reserva-${resultado.qr.codigo}`}
                />

                <button
                  type="button"
                  onClick={() => setModalAbierto(false)}
                  className="w-full rounded-xl bg-[#1E56F0] py-2.5 text-sm font-bold text-white transition hover:bg-[#1948CC]"
                >
                  Listo
                </button>
              </div>
            ) : (
              <div className="space-y-3.5 p-5">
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
                          setPersonas(Math.max(1, Math.min(20, Number(e.target.value) || 1)))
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
