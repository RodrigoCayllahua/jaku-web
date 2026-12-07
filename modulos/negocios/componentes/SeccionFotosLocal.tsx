'use client';

import { useState, type ChangeEvent } from 'react';
import Image from 'next/image';
import {
  ArrowLeft,
  ArrowRight,
  Camera,
  CheckCircle2,
  Loader2,
  Star,
  Trash2,
  Upload,
} from 'lucide-react';
import { MAX_FOTOS_LOCAL } from '@/compartido/constantes/huamanga';
import type { Foto } from '@/compartido/tipos';

interface PropiedadesSeccionFotosLocal {
  fotosIniciales: Foto[];
  puedeEditar: boolean;
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
  onActualizado: () => Promise<void>;
}

export function SeccionFotosLocal({
  fotosIniciales,
  puedeEditar,
  obtenerHeadersAuth,
  onActualizado,
}: PropiedadesSeccionFotosLocal) {
  const [fotos, setFotos] = useState<Foto[]>(fotosIniciales);
  const [subiendo, setSubiendo] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const persistirFotos = async (listaNueva: Foto[], textoExito: string) => {
    setGuardando(true);
    setError(null);
    setMensaje(null);
    try {
      const res = await fetch('/api/v1/negocio/fotos', {
        method: 'PATCH',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          fotos: listaNueva.slice(0, MAX_FOTOS_LOCAL).map((f, idx) => ({
            url: f.url,
            orden: idx,
          })),
        }),
      });
      const data = (await res.json()) as {
        fotos?: Foto[];
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo guardar la galería.');
        return;
      }
      if (data.fotos) {
        setFotos(data.fotos);
      } else {
        setFotos(listaNueva);
      }
      setMensaje(textoExito);
      await onActualizado();
    } catch {
      setError('Error de conexión al guardar la galería.');
    } finally {
      setGuardando(false);
    }
  };

  const manejarSubida = async (e: ChangeEvent<HTMLInputElement>) => {
    const archivos = Array.from(e.target.files ?? []);
    e.target.value = '';
    if (archivos.length === 0) return;

    const cupoDisponible = MAX_FOTOS_LOCAL - fotos.length;
    if (cupoDisponible <= 0) {
      setError(`Ya alcanzaste el máximo de ${MAX_FOTOS_LOCAL} fotos por local.`);
      return;
    }

    const seleccionados = archivos.slice(0, cupoDisponible);
    setSubiendo(true);
    setError(null);
    setMensaje(null);

    try {
      const nuevas: Foto[] = [...fotos];
      for (const archivo of seleccionados) {
        const fd = new FormData();
        fd.append('archivo', archivo);
        fd.append('tipo', 'producto');

        const res = await fetch('/api/v1/negocio/upload', {
          method: 'POST',
          credentials: 'include',
          headers: obtenerHeadersAuth(),
          body: fd,
        });
        const data = (await res.json()) as {
          url?: string;
          error?: { mensaje?: string };
        };
        if (!res.ok || !data.url) {
          throw new Error(data.error?.mensaje ?? `Error al subir ${archivo.name}.`);
        }
        nuevas.push({
          id: `temp-${Date.now()}-${nuevas.length}`,
          local_id: '',
          url: data.url,
          orden: nuevas.length,
        });
      }

      await persistirFotos(
        nuevas,
        `Galería actualizada (${nuevas.length}/${MAX_FOTOS_LOCAL} fotos).`
      );
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'No se pudieron subir las imágenes.'
      );
    } finally {
      setSubiendo(false);
    }
  };

  const hacerPortada = (idx: number) => {
    if (idx === 0) return;
    const copia = [...fotos];
    const [elegida] = copia.splice(idx, 1);
    if (!elegida) return;
    const reordenada = [elegida, ...copia].map((f, i) => ({ ...f, orden: i }));
    void persistirFotos(reordenada, 'Se actualizó la foto de portada principal.');
  };

  const moverFoto = (idx: number, delta: -1 | 1) => {
    const destino = idx + delta;
    if (destino < 0 || destino >= fotos.length) return;
    const copia = [...fotos];
    const temp = copia[idx];
    copia[idx] = copia[destino];
    copia[destino] = temp;
    const reordenada = copia.map((f, i) => ({ ...f, orden: i }));
    void persistirFotos(reordenada, 'Orden de galería actualizado.');
  };

  const eliminarFoto = (idx: number) => {
    const restantes = fotos
      .filter((_, i) => i !== idx)
      .map((f, i) => ({ ...f, orden: i }));
    void persistirFotos(
      restantes,
      `Foto eliminada (${restantes.length}/${MAX_FOTOS_LOCAL} fotos).`
    );
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <div className="flex items-center gap-2">
            <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              <Camera className="h-3.5 w-3.5" aria-hidden="true" />
              Galería del establecimiento
            </span>
            <span className="rounded-full bg-[#E6F1FF] px-2.5 py-0.5 text-xs font-extrabold tabular-nums text-[#1E56F0]">
              {fotos.length} / {MAX_FOTOS_LOCAL} fotos
            </span>
          </div>
          <h2 className="mt-1 font-display text-lg font-extrabold text-[#0B1226]">
            Fotos reales de tu local
          </h2>
          <p className="mt-0.5 text-xs text-[#64748B]">
            La primera foto aparece como portada en el mapa, explorar y tarjetas.
            Sube hasta {MAX_FOTOS_LOCAL} fotos en formato JPG, PNG o WEBP.
          </p>
        </div>

        {puedeEditar && (
          <label
            className={`inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl px-4 text-xs font-bold text-white transition ${
              fotos.length >= MAX_FOTOS_LOCAL || subiendo || guardando
                ? 'cursor-not-allowed bg-slate-300'
                : 'bg-[#1E56F0] hover:bg-[#1948CC]'
            }`}
          >
            {subiendo || guardando ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Upload className="h-4 w-4" />
            )}
            {subiendo
              ? 'Subiendo...'
              : guardando
                ? 'Guardando...'
                : `Subir fotos (${MAX_FOTOS_LOCAL - fotos.length} disponibles)`}
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              disabled={fotos.length >= MAX_FOTOS_LOCAL || subiendo || guardando}
              onChange={(e) => void manejarSubida(e)}
              className="sr-only"
            />
          </label>
        )}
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

      {fotos.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
          <Camera className="mx-auto h-10 w-10 text-[#1E56F0]" />
          <h3 className="mt-3 font-display text-base font-bold text-[#0B1226]">
            Tu galería aún no tiene fotos
          </h3>
          <p className="mx-auto mt-1 max-w-md text-xs text-[#64748B]">
            Los clientes deciden dónde ir mirando el ambiente, fachada y mesas
            del local. Sube tu primera foto para destacar en el mapa de Huamanga.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {fotos.map((foto, idx) => (
            <div
              key={`${foto.id}-${idx}`}
              className={`overflow-hidden rounded-2xl border bg-white shadow-xs ${
                idx === 0 ? 'border-[#1E56F0] ring-2 ring-[#1E56F0]/15' : 'border-slate-200'
              }`}
            >
              <div className="relative aspect-[4/3] w-full bg-slate-100">
                <Image
                  src={foto.url}
                  alt={`Foto ${idx + 1} del local`}
                  fill
                  unoptimized={foto.url.startsWith('data:')}
                  sizes="(max-width: 768px) 100vw, 25vw"
                  className="object-cover"
                />
                {idx === 0 && (
                  <span className="absolute left-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-[#1E56F0] px-2.5 py-0.5 text-[10px] font-bold text-white shadow-xs">
                    <Star className="h-3 w-3 fill-current" />
                    Portada principal
                  </span>
                )}
              </div>

              {puedeEditar && (
                <div className="flex items-center justify-between gap-1.5 p-2.5">
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={idx === 0 || guardando}
                      onClick={() => moverFoto(idx, -1)}
                      aria-label="Mover a la izquierda"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === fotos.length - 1 || guardando}
                      onClick={() => moverFoto(idx, 1)}
                      aria-label="Mover a la derecha"
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-50 disabled:opacity-40"
                    >
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {idx > 0 && (
                    <button
                      type="button"
                      disabled={guardando}
                      onClick={() => hacerPortada(idx)}
                      className="rounded-lg border border-[#D5E5FF] bg-[#E6F1FF]/60 px-2 py-1 text-[11px] font-bold text-[#1E56F0] hover:bg-[#E6F1FF]"
                    >
                      Hacer portada
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={guardando}
                    onClick={() => eliminarFoto(idx)}
                    aria-label="Eliminar foto"
                    className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50 disabled:opacity-40"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
