'use client';

import {
  List,
  Loader2,
  Map as MapIcon,
  LocateFixed,
  Search,
  SlidersHorizontal,
  X,
} from 'lucide-react';
import {
  CATEGORIAS_LOCAL,
  OPCIONES_RADIO_METROS,
  RANGOS_PRESUPUESTO,
} from '@/compartido/constantes/huamanga';
import type { OrdenCatalogo, RangoPresupuesto } from '@/compartido/tipos';

export type ModoVistaExplorar = 'lista' | 'mapa';

interface PropiedadesFiltrosExplorar {
  busquedaTexto: string;
  rangoSeleccionado?: RangoPresupuesto;
  precioMaxTexto: string;
  categoriaSeleccionada: string;
  ordenSeleccionado: OrdenCatalogo;
  cercaniaActiva: boolean;
  ubicacionDenegada: boolean;
  cargandoUbicacion: boolean;
  radioMetros?: number;
  modoVista: ModoVistaExplorar;
  alCambiarBusqueda: (valor: string) => void;
  alCambiarRango: (rango?: RangoPresupuesto) => void;
  alCambiarPrecioMax: (valor: string) => void;
  alCambiarCategoria: (categoria: string) => void;
  alCambiarOrden: (orden: OrdenCatalogo) => void;
  alActivarCercania: () => void;
  alCambiarRadio: (radio?: number) => void;
  alCambiarModoVista: (modo: ModoVistaExplorar) => void;
  alLimpiarFiltros: () => void;
}

export function FiltrosExplorar({
  busquedaTexto,
  rangoSeleccionado,
  precioMaxTexto,
  categoriaSeleccionada,
  ordenSeleccionado,
  cercaniaActiva,
  ubicacionDenegada,
  cargandoUbicacion,
  radioMetros,
  modoVista,
  alCambiarBusqueda,
  alCambiarRango,
  alCambiarPrecioMax,
  alCambiarCategoria,
  alCambiarOrden,
  alActivarCercania,
  alCambiarRadio,
  alCambiarModoVista,
  alLimpiarFiltros,
}: PropiedadesFiltrosExplorar) {
  const hayFiltrosActivos =
    Boolean(busquedaTexto.trim()) ||
    Boolean(rangoSeleccionado) ||
    Boolean(precioMaxTexto) ||
    Boolean(categoriaSeleccionada) ||
    cercaniaActiva;

  return (
    <section className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-[#475569]">
          <SlidersHorizontal className="h-3.5 w-3.5 text-[#1E56F0]" />
          Presupuesto por persona y filtros
        </div>

        <div className="flex items-center rounded-xl bg-[#E6F1FF]/70 p-1">
          <button
            type="button"
            onClick={() => alCambiarModoVista('lista')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              modoVista === 'lista'
                ? 'bg-white text-[#0B1226] shadow-sm'
                : 'text-[#475569] hover:text-[#0B1226]'
            }`}
          >
            <List className="h-3.5 w-3.5" />
            Lista
          </button>
          <button
            type="button"
            onClick={() => alCambiarModoVista('mapa')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
              modoVista === 'mapa'
                ? 'bg-white text-[#0B1226] shadow-sm'
                : 'text-[#475569] hover:text-[#0B1226]'
            }`}
          >
            <MapIcon className="h-3.5 w-3.5" />
            Mapa
          </button>
        </div>
      </div>

      <div className="relative" suppressHydrationWarning>
        <Search className="pointer-events-none absolute left-3.5 top-3 h-4 w-4 text-[#64748B]" />
        <input
          type="search"
          name="q"
          autoComplete="off"
          spellCheck={false}
          aria-label="Buscar negocio, comida o actividad"
          placeholder="Buscar negocio, comida o actividad (ej. ceviche, café, mirador)..."
          value={busquedaTexto}
          onChange={(e) => alCambiarBusqueda(e.target.value)}
          className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] py-2.5 pl-10 pr-4 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
          suppressHydrationWarning
        />
      </div>

      <div className="flex flex-wrap gap-2">
        {RANGOS_PRESUPUESTO.map((rango) => {
          const activo = rangoSeleccionado === rango.valor;
          return (
            <button
              key={rango.valor}
              type="button"
              onClick={() =>
                alCambiarRango(activo ? undefined : rango.valor)
              }
              className={`rounded-xl border px-3.5 py-2 text-left text-xs transition ${
                activo
                  ? 'border-[#1E56F0] bg-[#1E56F0] text-white shadow-sm'
                  : 'border-slate-200 bg-[#F8FAFC] text-[#0B1226] hover:border-[#9DBDFF] hover:bg-[#E6F1FF]/60'
              }`}
            >
              <span className="font-bold">{rango.simbolo}</span>{' '}
              <span className="font-semibold">{rango.etiqueta}</span>{' '}
              <span className={activo ? 'text-blue-100' : 'text-[#64748B]'}>
                ({rango.descripcion})
              </span>
            </button>
          );
        })}
      </div>

      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label
            htmlFor="filtro-monto-max"
            className="mb-1 block text-xs font-medium text-[#475569]"
          >
            Monto máximo por persona (S/)
          </label>
          <input
            id="filtro-monto-max"
            type="number"
            min={1}
            step={1}
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            suppressHydrationWarning
            placeholder="Ej. 25"
            value={precioMaxTexto}
            onChange={(e) => alCambiarPrecioMax(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm tabular-nums text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:ring-2 focus:ring-[#E6F1FF]"
          />
        </div>

        <div>
          <label
            htmlFor="filtro-categoria"
            className="mb-1 block text-xs font-medium text-[#475569]"
          >
            Categoría
          </label>
          <select
            id="filtro-categoria"
            value={categoriaSeleccionada}
            onChange={(e) => alCambiarCategoria(e.target.value)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:ring-2 focus:ring-[#E6F1FF]"
          >
            <option value="">Todas las categorías</option>
            {CATEGORIAS_LOCAL.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="filtro-orden"
            className="mb-1 block text-xs font-medium text-[#475569]"
          >
            Ordenar por
          </label>
          <select
            id="filtro-orden"
            value={ordenSeleccionado}
            onChange={(e) => alCambiarOrden(e.target.value as OrdenCatalogo)}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:ring-2 focus:ring-[#E6F1FF]"
          >
            <option value="recientes">Recomendados</option>
            <option value="cercania">Más cercanos primero</option>
            <option value="precio_asc">Menor precio</option>
            <option value="precio_desc">Mayor precio</option>
          </select>
        </div>

        <div>
          <span className="mb-1 block text-xs font-medium text-[#475569]">
            Cercanía y radio
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={alActivarCercania}
              disabled={cargandoUbicacion}
              className={`inline-flex flex-1 items-center justify-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition ${
                cercaniaActiva
                  ? 'border-[#FF5A0F] bg-[#FF5A0F] text-white shadow-sm'
                  : 'border-slate-200 bg-[#F8FAFC] text-[#0B1226] hover:border-[#FF5A0F] hover:bg-[#FFF3EF]'
              }`}
            >
              {cargandoUbicacion ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <LocateFixed className="h-3.5 w-3.5" />
              )}
              Más cercanos
            </button>

            {cercaniaActiva && (
              <select
                aria-label="Radio de búsqueda"
                value={radioMetros ?? ''}
                onChange={(e) =>
                  alCambiarRadio(
                    e.target.value ? Number(e.target.value) : undefined
                  )
                }
                className="rounded-xl border border-slate-200 bg-white px-2.5 py-2 text-xs font-medium text-[#0B1226] outline-none focus:border-[#1E56F0]"
              >
                <option value="">Todo</option>
                {OPCIONES_RADIO_METROS.map((opcion) => (
                  <option key={opcion.valor} value={opcion.valor}>
                    {opcion.etiqueta}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </div>

      {ubicacionDenegada && (
        <p className="rounded-xl border border-[#FFD4C7] bg-[#FFF5F2] px-3.5 py-2.5 text-xs text-[#9A3412]">
          No se obtuvo permiso de ubicación en tu navegador. Mostrando lugares
          ordenados desde la Plaza Mayor de Huamanga.
        </p>
      )}

      {hayFiltrosActivos && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={alLimpiarFiltros}
            className="inline-flex items-center gap-1 text-xs font-semibold text-[#475569] hover:text-[#1E56F0]"
          >
            <X className="h-3.5 w-3.5" />
            Limpiar filtros
          </button>
        </div>
      )}
    </section>
  );
}
