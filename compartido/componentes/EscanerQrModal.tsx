'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import jsQR from 'jsqr';
import { Camera, CameraOff, Keyboard, QrCode, X } from 'lucide-react';

interface PropiedadesEscanerQrModal {
  abierto: boolean;
  titulo?: string;
  subtitulo?: string;
  onCerrar: () => void;
  onCodigoDetectado: (codigo: string) => void | Promise<void>;
}

export function EscanerQrModal({
  abierto,
  titulo = 'Escanear QR de cliente JAKU',
  subtitulo = 'Apunta la cámara al QR de promoción o reserva, o escribe el código corto (ej. JK-P48K2M).',
  onCerrar,
  onCodigoDetectado,
}: PropiedadesEscanerQrModal) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const procesadoRef = useRef(false);

  const [camaraActiva, setCamaraActiva] = useState(false);
  const [errorCamara, setErrorCamara] = useState<string | null>(null);
  const [codigoManual, setCodigoManual] = useState('');

  const detenerCamara = useCallback(() => {
    if (rafRef.current !== null) {
      cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCamaraActiva(false);
  }, []);

  const manejarDeteccion = useCallback(
    async (valorCrudo: string) => {
      if (procesadoRef.current) return;
      const limpio = valorCrudo.trim();
      if (!limpio) return;
      procesadoRef.current = true;
      detenerCamara();
      await onCodigoDetectado(limpio);
    },
    [detenerCamara, onCodigoDetectado]
  );

  const iniciarCamara = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      setErrorCamara(
        'Tu navegador o dispositivo no permite abrir la cámara aquí. Usa el ingreso manual abajo.'
      );
      return;
    }
    setErrorCamara(null);
    procesadoRef.current = false;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: { ideal: 'environment' } },
        audio: false,
      });
      streamRef.current = stream;

      const video = videoRef.current;
      if (!video) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      video.srcObject = stream;
      await video.play();
      setCamaraActiva(true);

      const escanearCuadro = () => {
        if (!videoRef.current || !canvasRef.current || procesadoRef.current) {
          return;
        }
        const vid = videoRef.current;
        if (vid.readyState >= vid.HAVE_ENOUGH_DATA && vid.videoWidth > 0) {
          const canvas = canvasRef.current;
          canvas.width = vid.videoWidth;
          canvas.height = vid.videoHeight;
          const ctx = canvas.getContext('2d', { willReadFrequently: true });
          if (ctx) {
            ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const resultado = jsQR(imgData.data, imgData.width, imgData.height, {
              inversionAttempts: 'dontInvert',
            });
            if (resultado?.data) {
              void manejarDeteccion(resultado.data);
              return;
            }
          }
        }
        rafRef.current = requestAnimationFrame(escanearCuadro);
      };

      rafRef.current = requestAnimationFrame(escanearCuadro);
    } catch {
      setErrorCamara(
        'No se pudo acceder a la cámara. Concede permiso o ingresa el código manualmente.'
      );
      detenerCamara();
    }
  }, [detenerCamara, manejarDeteccion]);

  useEffect(() => {
    if (!abierto) {
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        detenerCamara();
        onCerrar();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      detenerCamara();
    };
  }, [abierto, detenerCamara, onCerrar]);

  if (!abierto) return null;

  const enviarManual = () => {
    const val = codigoManual.trim();
    if (!val) return;
    procesadoRef.current = false;
    void manejarDeteccion(val);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl">
        <div className="flex items-start justify-between gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#1E56F0]">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="font-display text-base font-extrabold text-[#0B1226]">
                {titulo}
              </h3>
              <p className="text-xs text-[#64748B]">{subtitulo}</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Cerrar escáner"
            onClick={() => {
              detenerCamara();
              onCerrar();
            }}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="space-y-4 p-5">
          <div className="overflow-hidden rounded-xl border border-slate-200 bg-[#0B1226]">
            <div className="relative aspect-video w-full">
              <video
                ref={videoRef}
                muted
                playsInline
                className={`h-full w-full object-cover ${
                  camaraActiva ? 'block' : 'hidden'
                }`}
              />
              <canvas ref={canvasRef} className="hidden" />

              {!camaraActiva && (
                <div className="flex h-full flex-col items-center justify-center px-4 text-center text-white">
                  <Camera className="h-8 w-8 text-[#9DBDFF]" aria-hidden="true" />
                  <p className="mt-2 text-xs font-medium text-slate-200">
                    Escanea el QR con la cámara trasera del celular o webcam
                  </p>
                  <button
                    type="button"
                    onClick={() => void iniciarCamara()}
                    className="mt-3 inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#1948CC]"
                  >
                    <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                    Activar cámara
                  </button>
                </div>
              )}

              {camaraActiva && (
                <button
                  type="button"
                  onClick={detenerCamara}
                  className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 rounded-lg bg-black/70 px-2.5 py-1 text-[11px] font-semibold text-white hover:bg-black"
                >
                  <CameraOff className="h-3.5 w-3.5" />
                  Apagar cámara
                </button>
              )}
            </div>
          </div>

          {errorCamara && (
            <p className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800">
              {errorCamara}
            </p>
          )}

          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
            <label className="flex items-center gap-1.5 text-xs font-bold text-[#0B1226]">
              <Keyboard className="h-3.5 w-3.5 text-[#1E56F0]" aria-hidden="true" />
              O ingresa el código manualmente
            </label>
            <div className="mt-2 flex gap-2">
              <input
                type="text"
                value={codigoManual}
                onChange={(e) => setCodigoManual(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    enviarManual();
                  }
                }}
                placeholder="Ej. JK-P48K2M o JK-R91X3A"
                suppressHydrationWarning
                autoComplete="off"
                spellCheck={false}
                className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 font-mono text-sm font-semibold uppercase text-[#0B1226] outline-none focus:border-[#1E56F0]"
              />
              <button
                type="button"
                onClick={enviarManual}
                disabled={!codigoManual.trim()}
                className="rounded-xl bg-[#FF5A0F] px-4 py-2 text-xs font-bold text-white transition hover:bg-[#e14d09] disabled:opacity-50"
              >
                Validar
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
