'use client';

import { useEffect, useState } from 'react';
import Image from 'next/image';
import QRCode from 'qrcode';
import { Check, Copy, Download, QrCode } from 'lucide-react';

interface PropiedadesQrVisual {
  valor: string;
  codigoCorto?: string | null;
  titulo?: string;
  subtitulo?: string;
  tamano?: number;
  nombreArchivo?: string;
}

export function QrVisual({
  valor,
  codigoCorto,
  titulo,
  subtitulo,
  tamano = 210,
  nombreArchivo,
}: PropiedadesQrVisual) {
  const [dataUrl, setDataUrl] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);

  useEffect(() => {
    let cancelado = false;
    QRCode.toDataURL(valor, {
      width: tamano * 2,
      margin: 2,
      color: {
        dark: '#0B1226',
        light: '#FFFFFF',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (!cancelado) {
          setDataUrl(url);
        }
      })
      .catch(() => {
        if (!cancelado) {
          setDataUrl(null);
        }
      });

    return () => {
      cancelado = true;
    };
  }, [valor, tamano]);

  const copiarCodigo = async () => {
    const texto = codigoCorto || valor;
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 1800);
    } catch {
      // Ignorar si clipboard no está disponible
    }
  };

  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-4 text-center shadow-xs">
      {titulo && (
        <p className="font-display text-sm font-extrabold text-[#0B1226]">
          {titulo}
        </p>
      )}
      {subtitulo && (
        <p className="mt-0.5 text-xs text-[#64748B]">{subtitulo}</p>
      )}

      <div
        className="mt-3 flex items-center justify-center overflow-hidden rounded-xl border border-[#D5E5FF] bg-white p-2"
        style={{ width: tamano + 16, height: tamano + 16 }}
      >
        {dataUrl ? (
          <Image
            src={dataUrl}
            alt={titulo || codigoCorto || 'Código QR JAKU'}
            width={tamano}
            height={tamano}
            unoptimized
            className="h-auto w-full rounded-lg"
          />
        ) : (
          <div className="flex flex-col items-center gap-1.5 text-xs text-slate-400">
            <QrCode className="h-8 w-8 animate-pulse text-[#1E56F0]" />
            <span>Generando QR...</span>
          </div>
        )}
      </div>

      {codigoCorto && (
        <div className="mt-3 inline-flex items-center gap-2 rounded-xl border border-[#D5E5FF] bg-[#E6F1FF]/70 px-3 py-1.5">
          <span className="font-mono text-sm font-extrabold tracking-wider text-[#0B1226]">
            {codigoCorto}
          </span>
          <button
            type="button"
            onClick={copiarCodigo}
            aria-label="Copiar código"
            className="rounded-lg p-1 text-[#1E56F0] transition hover:bg-white"
          >
            {copiado ? (
              <Check className="h-3.5 w-3.5 text-emerald-600" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
          </button>
        </div>
      )}

      {dataUrl && (
        <a
          href={dataUrl}
          download={`${nombreArchivo || codigoCorto || 'jaku-qr'}.png`}
          className="mt-3 inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-1.5 text-xs font-semibold text-[#0B1226] transition hover:border-[#1E56F0] hover:text-[#1E56F0]"
        >
          <Download className="h-3.5 w-3.5" aria-hidden="true" />
          Descargar QR (PNG)
        </a>
      )}
    </div>
  );
}
