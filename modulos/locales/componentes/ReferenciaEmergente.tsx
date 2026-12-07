'use client';

import { useEffect, useRef, useState } from 'react';
import { Signpost, X } from 'lucide-react';

export function ReferenciaEmergente({
  referencia,
}: {
  referencia?: string | null;
}) {
  const [abierto, setAbierto] = useState(false);
  const contenedorRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!abierto) return;
    const onDown = (e: MouseEvent) => {
      if (
        contenedorRef.current &&
        !contenedorRef.current.contains(e.target as Node)
      ) {
        setAbierto(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setAbierto(false);
    };
    document.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      window.removeEventListener('keydown', onKey);
    };
  }, [abierto]);

  if (!referencia || referencia.trim() === '') return null;

  return (
    <div
      ref={contenedorRef}
      className="relative mt-1.5 inline-block"
      onMouseEnter={() => setAbierto(true)}
      onMouseLeave={() => setAbierto(false)}
    >
      <button
        type="button"
        onClick={() => setAbierto((v) => !v)}
        aria-expanded={abierto}
        className="inline-flex items-center gap-1 rounded-lg border border-[#D5E5FF] bg-[#E6F1FF]/70 px-2 py-0.5 text-[11px] font-semibold text-[#1E56F0] transition hover:bg-[#E6F1FF]"
      >
        <Signpost className="h-3 w-3" aria-hidden="true" />
        Ver referencia / esquina
      </button>

      {abierto && (
        <div
          role="tooltip"
          className="absolute left-0 top-full z-30 mt-1.5 w-64 rounded-xl border border-[#D5E5FF] bg-white p-3 text-xs shadow-xl sm:w-72"
        >
          <div className="flex items-start justify-between gap-2">
            <span className="inline-flex items-center gap-1 font-bold text-[#1E56F0]">
              <Signpost className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              Referencia de llegada
            </span>
            <button
              type="button"
              onClick={() => setAbierto(false)}
              aria-label="Cerrar referencia"
              className="rounded p-0.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          </div>
          <p className="mt-1 leading-relaxed text-[#0B1226]">{referencia}</p>
        </div>
      )}
    </div>
  );
}
