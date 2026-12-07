'use client';

import { useState } from 'react';
import Image from 'next/image';
import Link from 'next/link';
import {
  ArrowRight,
  BadgeCheck,
  Clock,
  Coffee,
  Compass,
  MapPin,
  Play,
  Utensils,
  Wine,
} from 'lucide-react';
import type { LocalBusqueda } from '@/compartido/tipos';
import {
  formatearDistancia,
  formatearMoneda,
  formatearRangoSimbolo,
} from '@/compartido/utilidades/formato';
import {
  evaluarEstadoHorarioHoy,
  formatearHoraCorta,
} from '@/compartido/utilidades/horario';
import { ModalVistaRapidaLocal } from '@/modulos/catalogo/componentes/ModalVistaRapidaLocal';
import { BotonFavorito } from '@/modulos/cuentas/componentes/BotonFavorito';

interface PropiedadesTarjetaLocal {
  local: LocalBusqueda;
}

function IconoCategoriaFallback({ categoria }: { categoria: string }) {
  const lower = categoria.toLowerCase();
  if (lower.includes('café') || lower.includes('helad')) {
    return <Coffee className="h-8 w-8 text-[#1E56F0]/75" aria-hidden="true" />;
  }
  if (lower.includes('bar') || lower.includes('discoteca') || lower.includes('karaoke')) {
    return <Wine className="h-8 w-8 text-[#1E56F0]/75" aria-hidden="true" />;
  }
  if (lower.includes('mirador') || lower.includes('museo') || lower.includes('iglesia')) {
    return <Compass className="h-8 w-8 text-[#1E56F0]/75" aria-hidden="true" />;
  }
  return <Utensils className="h-8 w-8 text-[#1E56F0]/75" aria-hidden="true" />;
}

export function TarjetaLocal({ local }: PropiedadesTarjetaLocal) {
  const [vistaRapidaAbierta, setVistaRapidaAbierta] = useState(false);

  const estadoHorario = evaluarEstadoHorarioHoy(local.horarios);
  const distancia = formatearDistancia(local.distancia_metros);
  const simboloRango = formatearRangoSimbolo(local.rango);
  const primerHorario = local.horarios[0];
  const rangoHorarioEstatico = primerHorario
    ? `${formatearHoraCorta(primerHorario.abre)} - ${formatearHoraCorta(primerHorario.cierra)}`
    : 'Consultar horario';

  return (
    <>
      <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm transition duration-200 hover:-translate-y-0.5 hover:border-[#9DBDFF] hover:shadow-md">
        <div className="absolute right-3 top-3 z-10">
          <BotonFavorito localId={local.id} variante="icono" />
        </div>

        <Link
          href={`/local/${local.slug}`}
          className="flex flex-1 flex-col focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1E56F0]"
        >
          <div className="relative h-48 w-full overflow-hidden bg-[#E6F1FF]">
            {local.foto_principal ? (
              <Image
                src={local.foto_principal}
                alt={local.nombre}
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                className="object-cover transition duration-300 group-hover:scale-105"
              />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#F4F8FF] via-[#E6F1FF] to-[#D8E8FF] px-4 text-center">
                <div className="mb-2 flex h-14 w-14 items-center justify-center rounded-2xl bg-white/90 shadow-sm">
                  <IconoCategoriaFallback categoria={local.categoria} />
                </div>
                <span className="text-xs font-medium text-[#1E56F0]/80">
                  {local.categoria} en Huamanga
                </span>
              </div>
            )}

            <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-[#0B1226]/70 via-[#0B1226]/25 to-transparent" />

            <div className="absolute inset-x-3 bottom-3 flex items-end justify-between gap-2">
              <span className="rounded-lg bg-[#1E56F0] px-2.5 py-1 text-xs font-bold tabular-nums text-white shadow-sm">
                {formatearMoneda(local.precio_ref)} / persona
              </span>
              {estadoHorario ? (
                <span
                  className={`rounded-lg px-2.5 py-1 text-xs font-semibold shadow-sm ${
                    estadoHorario.abiertoAhora
                      ? 'bg-emerald-600 text-white'
                      : 'bg-[#0B1226]/85 text-white'
                  }`}
                >
                  {estadoHorario.abiertoAhora ? 'Abierto ahora' : 'Cerrado'}
                </span>
              ) : (
                <span className="rounded-lg bg-[#0B1226]/75 px-2.5 py-1 text-xs font-semibold text-white shadow-sm">
                  Ver horario
                </span>
              )}
            </div>
          </div>

          <div className="flex flex-1 flex-col justify-between p-5 pb-3">
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
                <span className="font-semibold text-[#1E56F0]">
                  {local.categoria} · {simboloRango}
                </span>
                {local.estado === 'verificado' && (
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    Verificado
                  </span>
                )}
              </div>

              <h3 className="mt-1.5 line-clamp-1 font-display text-lg font-bold text-[#0B1226] transition-colors group-hover:text-[#1E56F0]">
                {local.nombre}
              </h3>

              <p className="mt-1.5 flex items-start gap-1.5 text-sm text-[#475569]">
                <MapPin
                  className="mt-0.5 h-4 w-4 shrink-0 text-[#64748B]"
                  aria-hidden="true"
                />
                <span className="line-clamp-1">{local.direccion}</span>
              </p>

              <div className="mt-3 flex items-center gap-2 text-xs tabular-nums text-[#64748B]">
                <Clock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  {estadoHorario
                    ? estadoHorario.abre && estadoHorario.cierra
                      ? `${estadoHorario.abre} - ${estadoHorario.cierra}`
                      : 'Consultar horario'
                    : rangoHorarioEstatico}
                </span>
                {distancia && (
                  <>
                    <span aria-hidden="true">·</span>
                    <span className="font-semibold text-[#E25A38]">
                      a {distancia}
                    </span>
                  </>
                )}
              </div>
            </div>
          </div>
        </Link>

        <div className="flex items-center justify-between gap-2 border-t border-slate-100 px-5 py-3 text-xs">
          <button
            type="button"
            onClick={() => setVistaRapidaAbierta(true)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#D5E5FF] bg-[#F8FAFC] px-2.5 py-1.5 font-semibold text-[#0B1226] transition hover:border-[#FF5A0F]/40 hover:bg-[#FFF3EF] hover:text-[#C2410C]"
          >
            <Play className="h-3 w-3 fill-current text-[#FF5A0F]" aria-hidden="true" />
            Vista rápida
          </button>

          <Link
            href={`/local/${local.slug}`}
            className="inline-flex items-center gap-1 font-semibold text-[#1E56F0] hover:underline"
          >
            Ver detalles
            <ArrowRight
              className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5"
              aria-hidden="true"
            />
          </Link>
        </div>
      </article>

      {vistaRapidaAbierta && (
        <ModalVistaRapidaLocal
          local={local}
          alCerrar={() => setVistaRapidaAbierta(false)}
        />
      )}
    </>
  );
}
