'use client';

import { useState } from 'react';
import {
  CheckCircle2,
  Clock,
  Loader2,
  LogIn,
  LogOut as LogOutIcon,
  Users,
} from 'lucide-react';
import type {
  AsistenciaTrabajadorLocal,
  TrabajadorLocal,
} from '@/compartido/tipos';

interface PropiedadesSeccionAsistenciaEquipo {
  trabajadores: TrabajadorLocal[];
  asistenciaInicial: AsistenciaTrabajadorLocal[];
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
  onActualizado: () => Promise<void>;
}

export function SeccionAsistenciaEquipo({
  trabajadores,
  asistenciaInicial,
  obtenerHeadersAuth,
  onActualizado,
}: PropiedadesSeccionAsistenciaEquipo) {
  const [asistencia, setAsistencia] =
    useState<AsistenciaTrabajadorLocal[]>(asistenciaInicial);
  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const marcar = async (trabajadorId: string, accion: 'entrada' | 'salida') => {
    setProcesandoId(trabajadorId);
    setError(null);
    setMensaje(null);
    try {
      const res = await fetch('/api/v1/negocio/asistencia', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({ trabajador_id: trabajadorId, accion }),
      });
      const data = (await res.json()) as {
        asistencia?: AsistenciaTrabajadorLocal[];
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.asistencia) {
        setError(data.error?.mensaje ?? 'No se pudo registrar la asistencia.');
        return;
      }
      setAsistencia(data.asistencia);
      setMensaje(
        accion === 'entrada'
          ? 'Entrada de turno registrada.'
          : 'Salida de turno registrada.'
      );
      await onActualizado();
    } finally {
      setProcesandoId(null);
    }
  };

  const activos = trabajadores.filter((t) => t.activo);

  return (
    <div className="space-y-6">
      <div className="rounded-2xl border border-slate-200 bg-white p-5">
        <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
          Control de horarios y turnos
        </span>
        <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#0B1226]">
          Asistencia de personal
        </h2>
        <p className="text-xs text-[#64748B]">
          Registra la hora de ingreso y salida de cada trabajador vinculado a tu
          negocio.
        </p>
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

      {activos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
          <Users className="mx-auto h-9 w-9 text-[#1E56F0]" />
          <p className="mt-2 font-display text-base font-bold text-[#0B1226]">
            No hay trabajadores activos registrados aún
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Agrega a tu equipo en la pestaña Trabajadores para controlar sus turnos
            de entrada y salida.
          </p>
        </div>
      ) : (
        <div className="grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {activos.map((trab) => {
            const enTurno = asistencia.find(
              (a) => a.trabajador_id === trab.id && a.estado === 'en_turno'
            );
            const ocupado = procesandoId === trab.id;
            return (
              <div
                key={trab.id}
                className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-4"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <h3 className="font-display text-base font-extrabold text-[#0B1226]">
                        {trab.nombre}
                      </h3>
                      <p className="text-xs text-[#64748B]">
                        {trab.cargo}
                        {trab.dni ? ` · DNI ${trab.dni}` : ''}
                      </p>
                    </div>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                        enTurno
                          ? 'bg-emerald-100 text-emerald-800'
                          : 'bg-slate-100 text-slate-600'
                      }`}
                    >
                      {enTurno ? 'En turno' : 'Fuera de turno'}
                    </span>
                  </div>

                  {enTurno && (
                    <p className="mt-2 flex items-center gap-1 text-xs font-medium text-emerald-700">
                      <Clock className="h-3.5 w-3.5" />
                      Ingresó a las{' '}
                      {new Date(enTurno.hora_entrada).toLocaleTimeString('es-PE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </p>
                  )}
                </div>

                <div className="mt-4">
                  {enTurno ? (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void marcar(trab.id, 'salida')}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#FF5A0F] text-xs font-bold text-white hover:bg-[#e14d09] disabled:opacity-60"
                    >
                      {ocupado ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <LogOutIcon className="h-3.5 w-3.5" />
                      )}
                      Marcar salida
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={ocupado}
                      onClick={() => void marcar(trab.id, 'entrada')}
                      className="inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] text-xs font-bold text-white hover:bg-[#1948CC] disabled:opacity-60"
                    >
                      {ocupado ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <LogIn className="h-3.5 w-3.5" />
                      )}
                      Marcar entrada
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* HISTORIAL DE ASISTENCIAS */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-100 px-5 py-3.5">
          <h3 className="font-display text-sm font-extrabold text-[#0B1226]">
            Historial de entradas y salidas ({asistencia.length})
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-[#64748B]">
              <tr>
                <th className="px-4 py-2.5">Fecha</th>
                <th className="px-4 py-2.5">Trabajador</th>
                <th className="px-4 py-2.5">Entrada</th>
                <th className="px-4 py-2.5">Salida</th>
                <th className="px-4 py-2.5">Estado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {asistencia.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-4 py-8 text-center text-[#64748B]">
                    Aún no hay marcaciones registradas.
                  </td>
                </tr>
              ) : (
                asistencia.map((reg) => (
                  <tr key={reg.id}>
                    <td className="px-4 py-2.5 tabular-nums text-[#475569]">
                      {reg.fecha}
                    </td>
                    <td className="px-4 py-2.5 font-semibold text-[#0B1226]">
                      {reg.trabajador_nombre}
                      {reg.trabajador_dni ? ` (${reg.trabajador_dni})` : ''}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#0B1226]">
                      {new Date(reg.hora_entrada).toLocaleTimeString('es-PE', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </td>
                    <td className="px-4 py-2.5 tabular-nums text-[#475569]">
                      {reg.hora_salida
                        ? new Date(reg.hora_salida).toLocaleTimeString('es-PE', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : '—'}
                    </td>
                    <td className="px-4 py-2.5">
                      <span
                        className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${
                          reg.estado === 'en_turno'
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {reg.estado === 'en_turno' ? 'En turno' : 'Finalizado'}
                      </span>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
