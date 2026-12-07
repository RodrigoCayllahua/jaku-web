'use client';

import { useMemo, useState } from 'react';
import { BadgeCheck, Loader2, MessageSquarePlus, Star } from 'lucide-react';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { ResenaLocal } from '@/compartido/tipos';

interface PropiedadesSeccionResenasLocal {
  localId: string;
  nombreLocal: string;
  resenasIniciales: ResenaLocal[];
}

export function SeccionResenasLocal({
  localId,
  nombreLocal,
  resenasIniciales,
}: PropiedadesSeccionResenasLocal) {
  const { perfil } = useSesionJaku();
  const [resenas, setResenas] = useState<ResenaLocal[]>(resenasIniciales);
  const [abiertoForm, setAbiertoForm] = useState(false);

  const [autorNombre, setAutorNombre] = useState('');
  const [calificacion, setCalificacion] = useState(5);
  const [comentario, setComentario] = useState('');
  const [codigoQr, setCodigoQr] = useState('');
  const [enviando, setEnviando] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [okMsg, setOkMsg] = useState<string | null>(null);

  const promedio = useMemo(() => {
    if (resenas.length === 0) return null;
    const suma = resenas.reduce((acc, r) => acc + r.calificacion, 0);
    return (suma / resenas.length).toFixed(1);
  }, [resenas]);

  const abrirFormulario = () => {
    setErrorMsg(null);
    setOkMsg(null);
    if (!autorNombre && perfil?.nombre) {
      setAutorNombre(perfil.nombre);
    }
    setAbiertoForm((v) => !v);
  };

  const enviarResena = async () => {
    setErrorMsg(null);
    setOkMsg(null);

    if (autorNombre.trim().length < 2) {
      setErrorMsg('Ingresa tu nombre para publicar tu opinión.');
      return;
    }
    if (comentario.trim().length < 6) {
      setErrorMsg('Escribe un comentario breve (mínimo 6 caracteres).');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch(`/api/v1/locales/${localId}/resenas`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          autor_nombre: autorNombre.trim(),
          calificacion,
          comentario: comentario.trim(),
          codigo_qr: codigoQr.trim() || null,
        }),
      });
      const data = (await res.json()) as {
        resena?: ResenaLocal;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.resena) {
        setErrorMsg(data.error?.mensaje ?? 'No se pudo publicar tu reseña.');
        return;
      }

      setResenas((prev) => [data.resena!, ...prev]);
      setComentario('');
      setCodigoQr('');
      setAbiertoForm(false);
      setOkMsg(
        data.resena.verificado_jaku
          ? '¡Gracias! Tu reseña quedó publicada con insignia de visita verificada Jaku.'
          : '¡Gracias por compartir tu experiencia!'
      );
    } catch {
      setErrorMsg('Error de red al enviar tu reseña.');
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" />
            Reseñas de clientes
          </span>
          <div className="mt-1 flex flex-wrap items-center gap-2.5">
            <h2 className="font-display text-xl font-bold text-[#0B1226]">
              Opiniones sobre {nombreLocal}
            </h2>
            {promedio && (
              <span className="inline-flex items-center gap-1 rounded-lg bg-amber-50 px-2.5 py-0.5 text-xs font-extrabold text-amber-800 border border-amber-200">
                <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-500" />
                {promedio} ({resenas.length})
              </span>
            )}
          </div>
        </div>

        <button
          type="button"
          onClick={abrirFormulario}
          className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] px-3.5 py-2 text-xs font-bold text-[#1E56F0] transition hover:bg-[#E6F1FF]"
        >
          <MessageSquarePlus className="h-4 w-4" aria-hidden="true" />
          {abiertoForm ? 'Ocultar formulario' : 'Escribir reseña'}
        </button>
      </div>

      {okMsg && (
        <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
          {okMsg}
        </div>
      )}

      {abiertoForm && (
        <div className="mt-4 space-y-3 rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-4">
          {errorMsg && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {errorMsg}
            </div>
          )}

          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                Tu nombre
              </label>
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                suppressHydrationWarning
                value={autorNombre}
                onChange={(e) => setAutorNombre(e.target.value)}
                placeholder="Ej. Andrea Quispe"
                className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                Tu calificación
              </label>
              <div className="flex h-[40px] items-center gap-1 rounded-xl border border-slate-200 bg-white px-3">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    aria-label={`${n} estrellas`}
                    onClick={() => setCalificacion(n)}
                    className="p-0.5 transition hover:scale-110"
                  >
                    <Star
                      className={`h-5 w-5 ${
                        n <= calificacion
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  </button>
                ))}
                <span className="ml-2 text-xs font-bold text-[#0B1226]">
                  {calificacion}/5
                </span>
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              ¿Qué tal fue tu experiencia?
            </label>
            <textarea
              rows={2}
              value={comentario}
              onChange={(e) => setComentario(e.target.value)}
              placeholder="Ej. Muy buena atención, platos bien servidos y ambiente agradable..."
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-sm"
            />
          </div>

          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                Código QR de tu visita Jaku (opcional — valida tu reseña)
              </label>
              <input
                type="text"
                autoComplete="off"
                spellCheck={false}
                suppressHydrationWarning
                value={codigoQr}
                onChange={(e) => setCodigoQr(e.target.value)}
                placeholder="Ej. JK-P7X92K"
                className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs font-mono uppercase"
              />
            </div>

            <button
              type="button"
              disabled={enviando}
              onClick={() => void enviarResena()}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#1640B8] disabled:opacity-60"
            >
              {enviando && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              Publicar reseña
            </button>
          </div>
        </div>
      )}

      {resenas.length === 0 ? (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] px-5 py-6 text-center">
          <p className="text-sm font-semibold text-[#0B1226]">
            Sé el primero en opinar sobre {nombreLocal}
          </p>
          <p className="mt-1 text-xs text-[#64748B]">
            Comparte tu calificación para ayudar a otros visitantes de Huamanga.
          </p>
        </div>
      ) : (
        <div className="mt-4 grid gap-3 sm:grid-cols-2">
          {resenas.slice(0, 8).map((item) => (
            <div
              key={item.id}
              className="rounded-xl border border-slate-200/80 bg-[#F8FAFC] p-3.5"
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-display text-sm font-bold text-[#0B1226]">
                    {item.autor_nombre}
                  </p>
                  {item.verificado_jaku && (
                    <span className="mt-0.5 inline-flex items-center gap-1 text-[10px] font-bold text-emerald-700">
                      <BadgeCheck className="h-3 w-3" />
                      Visita verificada Jaku QR
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-0.5 text-amber-500">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <Star
                      key={n}
                      className={`h-3.5 w-3.5 ${
                        n <= item.calificacion
                          ? 'fill-amber-400 text-amber-500'
                          : 'text-slate-300'
                      }`}
                    />
                  ))}
                </div>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                {item.comentario}
              </p>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
