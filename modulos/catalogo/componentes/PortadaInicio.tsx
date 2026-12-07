'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Compass,
  Coffee,
  Flame,
  IceCreamCone,
  Landmark,
  MapPin,
  Search,
  Utensils,
  Wine,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import type { LocalBusqueda } from '@/compartido/tipos';
import { TarjetaLocal } from '@/modulos/catalogo/componentes/TarjetaLocal';
import { MapaLocales } from '@/modulos/mapa/componentes/MapaLocales';

interface PropiedadesPortadaInicio {
  localesDestacados: LocalBusqueda[];
  conteosPorCategoria: Record<string, number>;
}

const CATEGORIAS_PORTADA = [
  { nombre: 'Restaurante', descripcion: 'Criolla y regional', icono: Utensils },
  { nombre: 'Pollería', descripcion: 'Brasa y parrillas', icono: Flame },
  { nombre: 'Cevichería', descripcion: 'Platos marinos', icono: Compass },
  { nombre: 'Chifa', descripcion: 'Chaufas y combinados', icono: Utensils },
  { nombre: 'Café', descripcion: 'Especialidad y postres', icono: Coffee },
  { nombre: 'Heladería', descripcion: 'Artesanales', icono: IceCreamCone },
  { nombre: 'Bar', descripcion: 'Coctelería y peñas', icono: Wine },
  { nombre: 'Mirador', descripcion: 'Vistas panorámicas', icono: Landmark },
];

export function PortadaInicio({
  localesDestacados,
  conteosPorCategoria,
}: PropiedadesPortadaInicio) {
  const router = useRouter();
  const [consulta, setConsulta] = useState('');
  const [localSeleccionadoId, setLocalSeleccionadoId] = useState<string | null>(null);

  const manejarBusqueda = (e: FormEvent) => {
    e.preventDefault();
    if (consulta.trim()) {
      router.push(`/explorar?q=${encodeURIComponent(consulta.trim())}`);
    } else {
      router.push('/explorar');
    }
  };

  return (
    <div className="space-y-16 pb-20">
      {/* 1. HERO PORTADA */}
      <section className="relative overflow-hidden bg-gradient-to-b from-[#E6F1FF]/60 via-[#F8FAFC] to-[#F8FAFC] px-4 py-16 sm:px-6 sm:py-24">
        <div className="mx-auto max-w-4xl text-center">
          <div className="inline-flex items-center gap-2 rounded-full border border-[#D5E5FF] bg-white px-4 py-1.5 text-xs font-bold text-[#1E56F0] shadow-xs">
            <MapPin className="h-3.5 w-3.5 text-[#FF5A0F]" />
            Descubrimiento local en Huamanga, Ayacucho
          </div>

          <h1 className="mt-6 font-display text-4xl font-extrabold tracking-tight text-[#0B1226] sm:text-5xl md:text-6xl">
            Tu plan ideal según tu <span className="text-[#1E56F0]">presupuesto</span> y cercanía
          </h1>

          <p className="mt-4 text-base leading-relaxed text-[#475569] sm:text-lg">
            Encuentra restaurantes, cafeterías, miradores y actividades en Huamanga con precios referenciales claros en soles y distancias reales.
          </p>

          <form
            onSubmit={manejarBusqueda}
            className="mx-auto mt-8 flex max-w-2xl flex-col gap-2 rounded-2xl border border-slate-200 bg-white p-2 shadow-lg sm:flex-row sm:items-center"
            suppressHydrationWarning
          >
            <div className="relative flex-1" suppressHydrationWarning>
              <Search className="absolute left-4 top-3.5 h-5 w-5 text-slate-400" />
              <input
                type="text"
                name="q"
                autoComplete="off"
                spellCheck={false}
                placeholder="Busca por nombre, plato o actividad (ej. ceviche, café, mirador)..."
                value={consulta}
                onChange={(e) => setConsulta(e.target.value)}
                className="w-full rounded-xl py-3 pl-12 pr-4 text-sm text-[#0B1226] outline-none"
                suppressHydrationWarning
              />
            </div>
            <button
              type="submit"
              className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-6 py-3 text-sm font-semibold text-white shadow-md transition hover:bg-[#1640B8]"
              suppressHydrationWarning
            >
              Buscar ahora
              <ArrowRight className="h-4 w-4" />
            </button>
          </form>

          <div className="mt-6 flex flex-wrap items-center justify-center gap-2 text-xs text-[#64748B]">
            <span className="font-semibold text-[#0B1226]">Búsquedas frecuentes:</span>
            <Link
              href="/explorar?categoria=Restaurante"
              className="rounded-lg bg-white border border-slate-200 px-3 py-1 hover:border-[#1E56F0] hover:text-[#1E56F0]"
            >
              Restaurantes
            </Link>
            <Link
              href="/explorar?categoria=Café"
              className="rounded-lg bg-white border border-slate-200 px-3 py-1 hover:border-[#1E56F0] hover:text-[#1E56F0]"
            >
              Cafés
            </Link>
            <Link
              href="/explorar?rango=1"
              className="rounded-lg bg-white border border-slate-200 px-3 py-1 hover:border-[#1E56F0] hover:text-[#1E56F0]"
            >
              Económico (S/ 20)
            </Link>
            <Link
              href="/mapa"
              className="rounded-lg bg-white border border-slate-200 px-3 py-1 hover:border-[#1E56F0] hover:text-[#1E56F0]"
            >
              Ver en mapa
            </Link>
          </div>
        </div>
      </section>

      {/* 2. ACCESOS VISUALES A CATEGORÍAS */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              Explora por tipo
            </span>
            <h2 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
              ¿Qué te provoca hoy?
            </h2>
          </div>
          <Link
            href="/categorias"
            className="text-xs font-semibold text-[#1E56F0] hover:underline"
          >
            Ver todas las categorías →
          </Link>
        </div>

        <div className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-4 lg:grid-cols-8">
          {CATEGORIAS_PORTADA.map((cat) => {
            const Icono = cat.icono;
            const total = conteosPorCategoria[cat.nombre] ?? 0;
            return (
              <Link
                key={cat.nombre}
                href={`/explorar?categoria=${encodeURIComponent(cat.nombre)}`}
                className="group flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center transition hover:-translate-y-1 hover:border-[#1E56F0] hover:shadow-md"
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#1E56F0] transition group-hover:bg-[#1E56F0] group-hover:text-white">
                  <Icono className="h-6 w-6" />
                </div>
                <h3 className="mt-3 font-display text-sm font-bold text-[#0B1226] group-hover:text-[#1E56F0]">
                  {cat.nombre}
                </h3>
                <span className="mt-0.5 text-[11px] text-[#64748B]">
                  {total} lugares
                </span>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 3. NEGOCIOS DESTACADOS (DATOS REALES) */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex items-end justify-between">
          <div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#FF5A0F]">
              Recomendados en Huamanga
            </span>
            <h2 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
              Lugares destacados para visitar
            </h2>
          </div>
          <Link
            href="/explorar"
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#1E56F0] hover:underline"
          >
            Ver catálogo completo
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {localesDestacados.slice(0, 6).map((local) => (
            <TarjetaLocal key={local.id} local={local} />
          ))}
        </div>
      </section>

      {/* 4. VISTA PREVIA DEL MAPA */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="space-y-4 lg:col-span-5">
              <span className="rounded-full bg-[#E6F1FF] px-3 py-1 text-xs font-bold text-[#1E56F0]">
                Ubicación geográfica
              </span>
              <h2 className="font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
                Descubre los lugares en el mapa interactivo
              </h2>
              <p className="text-sm leading-relaxed text-[#475569]">
                Ubica restaurantes y cafés alrededor de la Plaza Mayor de Huamanga, filtra por cercanía y encuentra exactamente cómo llegar sin perderte.
              </p>
              <div>
                <Link
                  href="/mapa"
                  className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-[#0B1226] px-6 py-3 text-sm font-semibold text-white transition hover:bg-[#1A2647]"
                >
                  <Compass className="h-4 w-4 text-[#FF5A0F]" />
                  Abrir mapa interactivo completo
                </Link>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="overflow-hidden rounded-2xl border border-slate-200 shadow-xs">
                <MapaLocales
                  locales={localesDestacados.slice(0, 5)}
                  tieneUbicacionUsuario={false}
                  localSeleccionadoId={localSeleccionadoId}
                  alSeleccionarLocal={setLocalSeleccionadoId}
                />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 5. INVITACIÓN A EXPLORAR / REGISTRO */}
      <section className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="rounded-3xl bg-gradient-to-r from-[#1E56F0] to-[#1640B8] p-8 text-white shadow-xl sm:p-12 text-center">
          <h2 className="font-display text-2xl font-extrabold sm:text-3xl">
            ¿Tienes un negocio en Huamanga?
          </h2>
          <p className="mx-auto mt-2 max-w-xl text-sm text-blue-100">
            Registra tu establecimiento en JAKU para que miles de clientes locales y visitantes descubran tu carta, precios y promociones.
          </p>
          <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
            <Link
              href="/registrar-negocio"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-white px-6 py-3 text-sm font-semibold text-[#1E56F0] shadow-md transition hover:bg-slate-100"
            >
              Registrar mi negocio
            </Link>
            <Link
              href="/como-funciona"
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Conocer cómo funciona
            </Link>
          </div>
        </div>
      </section>
    </div>
  );
}
