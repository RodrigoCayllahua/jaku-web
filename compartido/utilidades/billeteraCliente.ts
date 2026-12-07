'use client';

import { useSyncExternalStore } from 'react';
import type {
  CodigoQrJaku,
  EstadoReservaLocal,
  TipoDescuentoOferta,
} from '@/compartido/tipos';
import { evaluarQrVencido } from '@/compartido/utilidades/horario';

export interface ReservaGuardadaCliente {
  id: string;
  localId: string;
  localNombre: string;
  localSlug: string;
  mesaNumero: string | null;
  personas: number;
  fechaHora: string;
  codigoQr: string;
  estado: EstadoReservaLocal;
  creado: string;
}

export interface QrPromoGuardadoCliente {
  id: string;
  localId: string;
  localNombre: string;
  localSlug: string;
  tituloPromo: string;
  tipoDescuento?: TipoDescuentoOferta | null;
  descuentoPorcentaje?: number | null;
  productoId?: string | null;
  productoNombre?: string | null;
  precioOferta: number | null;
  precioRegular: number | null;
  descuentoMonto: number | null;
  codigoQr: string;
  clienteNombre: string;
  horaInicio: string | null;
  horaFin: string | null;
  expiraEn: string;
  estado: CodigoQrJaku['estado'];
  creado: string;
}

interface SnapshotBilletera {
  reservas: ReservaGuardadaCliente[];
  qrsPromo: QrPromoGuardadoCliente[];
}

const KEY_RESERVAS = 'jaku_mis_reservas_v1';
const KEY_QRS = 'jaku_mis_qrs_promo_v1';
const EVENTO_BILLETERA = 'jaku-billetera-actualizada';

const SNAPSHOT_SERVIDOR: SnapshotBilletera = { reservas: [], qrsPromo: [] };
let cacheRawReservas = '';
let cacheRawQrs = '';
let cacheSnapshot: SnapshotBilletera = SNAPSHOT_SERVIDOR;

function leerListaLocal<T>(clave: string): { raw: string; lista: T[] } {
  if (typeof window === 'undefined') {
    return { raw: '', lista: [] };
  }
  try {
    const raw = window.localStorage.getItem(clave) ?? '';
    if (!raw) return { raw: '', lista: [] };
    const parsed = JSON.parse(raw) as unknown;
    return { raw, lista: Array.isArray(parsed) ? (parsed as T[]) : [] };
  } catch {
    return { raw: '', lista: [] };
  }
}

function obtenerSnapshotCliente(): SnapshotBilletera {
  if (typeof window === 'undefined') return SNAPSHOT_SERVIDOR;
  const r = leerListaLocal<ReservaGuardadaCliente>(KEY_RESERVAS);
  const q = leerListaLocal<QrPromoGuardadoCliente>(KEY_QRS);

  // Auto-purga de QRs vencidos hace más de 24 horas
  const qrsLimpios = q.lista.filter((item) => {
    const ev = evaluarQrVencido(item);
    return !ev.debeEliminarse24h;
  });

  if (qrsLimpios.length !== q.lista.length) {
    try {
      window.localStorage.setItem(KEY_QRS, JSON.stringify(qrsLimpios));
    } catch {
      // Ignorar si storage está restringido
    }
  }

  if (r.raw === cacheRawReservas && q.raw === cacheRawQrs) {
    return cacheSnapshot;
  }
  cacheRawReservas = r.raw;
  cacheRawQrs = q.raw;
  cacheSnapshot = { reservas: r.lista, qrsPromo: qrsLimpios };
  return cacheSnapshot;
}

function obtenerSnapshotServidor(): SnapshotBilletera {
  return SNAPSHOT_SERVIDOR;
}

function emitirCambioBilletera() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENTO_BILLETERA));
  }
}

function suscribirBilletera(callback: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY_RESERVAS || e.key === KEY_QRS) {
      callback();
    }
  };
  window.addEventListener(EVENTO_BILLETERA, callback);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(EVENTO_BILLETERA, callback);
    window.removeEventListener('storage', onStorage);
  };
}

export function useBilleteraCliente(): SnapshotBilletera {
  return useSyncExternalStore(
    suscribirBilletera,
    obtenerSnapshotCliente,
    obtenerSnapshotServidor
  );
}

export function guardarReservaEnBilletera(item: ReservaGuardadaCliente): void {
  if (typeof window === 'undefined') return;
  const actuales = leerListaLocal<ReservaGuardadaCliente>(KEY_RESERVAS).lista;
  const filtradas = actuales.filter((r) => r.codigoQr !== item.codigoQr);
  window.localStorage.setItem(
    KEY_RESERVAS,
    JSON.stringify([item, ...filtradas].slice(0, 30))
  );
  emitirCambioBilletera();
}

export function actualizarEstadoReservaEnBilletera(
  localId: string,
  codigoQr: string,
  estado: EstadoReservaLocal,
  mesaNumero?: string | null
): void {
  if (typeof window === 'undefined') return;
  const actuales = leerListaLocal<ReservaGuardadaCliente>(KEY_RESERVAS).lista;
  const actualizadas = actuales.map((r) =>
    r.localId === localId && r.codigoQr === codigoQr
      ? {
          ...r,
          estado,
          mesaNumero: mesaNumero !== undefined ? mesaNumero : r.mesaNumero,
        }
      : r
  );
  window.localStorage.setItem(KEY_RESERVAS, JSON.stringify(actualizadas));
  emitirCambioBilletera();
}

export function guardarQrPromoEnBilletera(item: QrPromoGuardadoCliente): void {
  if (typeof window === 'undefined') return;
  const actuales = leerListaLocal<QrPromoGuardadoCliente>(KEY_QRS).lista;
  const filtradas = actuales.filter((q) => q.codigoQr !== item.codigoQr);
  window.localStorage.setItem(
    KEY_QRS,
    JSON.stringify([item, ...filtradas].slice(0, 30))
  );
  emitirCambioBilletera();
}

export function eliminarQrPromoDeBilletera(codigoQr: string): void {
  if (typeof window === 'undefined') return;
  const actuales = leerListaLocal<QrPromoGuardadoCliente>(KEY_QRS).lista;
  const filtradas = actuales.filter((q) => q.codigoQr !== codigoQr);
  window.localStorage.setItem(KEY_QRS, JSON.stringify(filtradas));
  emitirCambioBilletera();
}

export function limpiarQrsVencidosBilletera(): number {
  if (typeof window === 'undefined') return 0;
  const actuales = leerListaLocal<QrPromoGuardadoCliente>(KEY_QRS).lista;
  const filtradas = actuales.filter((q) => {
    const ev = evaluarQrVencido(q);
    return !ev.vencido;
  });
  const eliminados = actuales.length - filtradas.length;
  if (eliminados > 0) {
    window.localStorage.setItem(KEY_QRS, JSON.stringify(filtradas));
    emitirCambioBilletera();
  }
  return eliminados;
}
