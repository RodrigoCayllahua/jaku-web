'use client';

import { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  DollarSign,
  Flame,
  Loader2,
  Minus,
  Plus,
  QrCode,
  Receipt,
  ScanLine,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { EscanerQrModal } from '@/compartido/componentes/EscanerQrModal';
import type {
  CajaDiariaLocal,
  CodigoQrJaku,
  MesaLocal,
  MetodoPagoVenta,
  ProductoLocal,
  VentaLocal,
} from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';

interface PropiedadesSeccionVentasYCaja {
  productos: ProductoLocal[];
  mesas: MesaLocal[];
  usaMesas: boolean;
  ventasIniciales: VentaLocal[];
  cajasIniciales: CajaDiariaLocal[];
  obtenerHeadersAuth: (extra?: Record<string, string>) => Record<string, string>;
  onActualizado: () => Promise<void>;
}

interface ItemCarritoPos {
  producto_id: string | null;
  nombre: string;
  precio_unitario: number;
  cantidad: number;
}

export function SeccionVentasYCaja({
  productos,
  mesas,
  usaMesas,
  ventasIniciales,
  cajasIniciales,
  obtenerHeadersAuth,
  onActualizado,
}: PropiedadesSeccionVentasYCaja) {
  const [ventas, setVentas] = useState<VentaLocal[]>(ventasIniciales);
  const [cajas, setCajas] = useState<CajaDiariaLocal[]>(cajasIniciales);

  // Caja abierta
  const [montoInicialInput, setMontoInicialInput] = useState('100');
  const [montoCierreInput, setMontoCierreInput] = useState('');
  const [modalCajaAbierto, setModalCajaAbierto] = useState<'abrir' | 'cerrar' | null>(null);

  // POS Rápido
  const [busquedaProd, setBusquedaProd] = useState('');
  const [carrito, setCarrito] = useState<ItemCarritoPos[]>([]);
  const [itemManualNombre, setItemManualNombre] = useState('');
  const [itemManualPrecio, setItemManualPrecio] = useState('');
  const [mesaIdSel, setMesaIdSel] = useState('');
  const [clienteNombre, setClienteNombre] = useState('');
  const [metodoPago, setMetodoPago] = useState<MetodoPagoVenta>('efectivo');
  const [descuentoManual, setDescuentoManual] = useState('0');
  const [qrAplicado, setQrAplicado] = useState<CodigoQrJaku | null>(null);
  const [itemDescontado, setItemDescontado] = useState<{
    id: string | null;
    nombre: string;
    descuento: number;
  } | null>(null);
  const [dialogoItemDescuento, setDialogoItemDescuento] =
    useState<CodigoQrJaku | null>(null);
  const [escanerAbierto, setEscanerAbierto] = useState(false);

  // Historial filtro
  const [filtroOrigen, setFiltroOrigen] = useState<'todos' | 'jaku_qr' | 'mostrador'>('todos');

  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  const cajaActiva = useMemo(
    () => cajas.find((c) => c.estado === 'abierta') ?? null,
    [cajas]
  );

  const productosActivos = useMemo(() => {
    const q = busquedaProd.trim().toLowerCase();
    return productos
      .filter((p) => p.disponible)
      .filter((p) => (q === '' ? true : p.nombre.toLowerCase().includes(q)));
  }, [productos, busquedaProd]);

  const subtotal = useMemo(
    () =>
      carrito.reduce((acc, it) => acc + it.cantidad * it.precio_unitario, 0),
    [carrito]
  );

  const descuentoQr = useMemo(() => {
    if (!qrAplicado) return 0;
    if (
      qrAplicado.tipo_descuento === 'total_porcentaje' &&
      qrAplicado.descuento_porcentaje
    ) {
      return (
        Math.round(((subtotal * qrAplicado.descuento_porcentaje) / 100) * 100) /
        100
      );
    }
    if (qrAplicado.tipo_descuento === 'item_especifico') {
      if (itemDescontado) {
        return itemDescontado.descuento;
      }
      const itemEncontrado = carrito.find(
        (it) =>
          (qrAplicado.producto_id && it.producto_id === qrAplicado.producto_id) ||
          (qrAplicado.producto_nombre &&
            it.nombre
              .toLowerCase()
              .includes(qrAplicado.producto_nombre.toLowerCase()))
      );
      if (itemEncontrado) {
        if (
          qrAplicado.precio_regular !== null &&
          qrAplicado.precio_oferta !== null &&
          qrAplicado.precio_regular > qrAplicado.precio_oferta
        ) {
          return (
            Math.round(
              (qrAplicado.precio_regular - qrAplicado.precio_oferta) * 100
            ) / 100
          );
        }
        if (qrAplicado.descuento_monto) return qrAplicado.descuento_monto;
        if (qrAplicado.descuento_porcentaje) {
          return (
            Math.round(
              ((itemEncontrado.precio_unitario *
                qrAplicado.descuento_porcentaje) /
                100) *
                100
            ) / 100
          );
        }
      }
      return qrAplicado.descuento_monto ?? 0;
    }
    return qrAplicado.descuento_monto ?? 0;
  }, [qrAplicado, subtotal, itemDescontado, carrito]);

  const descuentoExtra = Math.max(0, Number(descuentoManual) || 0);
  const descuentoTotal = Math.min(subtotal, descuentoQr + descuentoExtra);
  const totalPagar = Math.max(0, subtotal - descuentoTotal);

  const ventasValidas = useMemo(
    () => ventas.filter((v) => v.estado === 'completada'),
    [ventas]
  );

  const ventasCajaActiva = useMemo(() => {
    if (!cajaActiva) return [];
    return ventasValidas.filter((v) => v.caja_id === cajaActiva.id);
  }, [ventasValidas, cajaActiva]);

  const totalVendido = useMemo(
    () => ventasValidas.reduce((acc, v) => acc + v.total, 0),
    [ventasValidas]
  );

  const ventasJakuCount = useMemo(
    () => ventasValidas.filter((v) => v.origen === 'jaku_qr').length,
    [ventasValidas]
  );

  const ventasFiltradas = useMemo(() => {
    if (filtroOrigen === 'todos') return ventas;
    return ventas.filter((v) => v.origen === filtroOrigen);
  }, [ventas, filtroOrigen]);

  const agregarAlCarrito = (prod: ProductoLocal) => {
    setCarrito((prev) => {
      const idx = prev.findIndex((i) => i.producto_id === prod.id);
      if (idx >= 0) {
        return prev.map((it, k) =>
          k === idx ? { ...it, cantidad: it.cantidad + 1 } : it
        );
      }
      return [
        ...prev,
        {
          producto_id: prod.id,
          nombre: prod.nombre,
          precio_unitario: prod.precio,
          cantidad: 1,
        },
      ];
    });
  };

  const agregarItemManual = () => {
    const nombre = itemManualNombre.trim();
    const precio = Number(itemManualPrecio);
    if (!nombre || !Number.isFinite(precio) || precio < 0) return;
    setCarrito((prev) => [
      ...prev,
      { producto_id: null, nombre, precio_unitario: precio, cantidad: 1 },
    ]);
    setItemManualNombre('');
    setItemManualPrecio('');
  };

  const cambiarCantidad = (idx: number, delta: number) => {
    setCarrito((prev) =>
      prev
        .map((it, i) =>
          i === idx ? { ...it, cantidad: it.cantidad + delta } : it
        )
        .filter((it) => it.cantidad > 0)
    );
  };

  const manejarQrEnPos = async (codigo: string) => {
    setEscanerAbierto(false);
    setError(null);
    const res = await fetch('/api/v1/negocio/qr', {
      method: 'POST',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ codigo, accion: 'verificar' }),
    });
    const data = (await res.json()) as {
      qr?: CodigoQrJaku;
      error?: { mensaje?: string };
    };
    if (!res.ok || !data.qr) {
      setError(data.error?.mensaje ?? 'Código QR no válido.');
      return;
    }
    setQrAplicado(data.qr);
    if (!clienteNombre.trim() && data.qr.cliente_nombre) {
      setClienteNombre(data.qr.cliente_nombre);
    }

    if (
      data.qr.tipo_descuento === 'item_especifico' ||
      data.qr.producto_nombre
    ) {
      setDialogoItemDescuento(data.qr);
    } else if (
      data.qr.tipo_descuento === 'total_porcentaje' &&
      data.qr.descuento_porcentaje
    ) {
      setMensaje(
        `QR ${data.qr.codigo} adjuntado: ${data.qr.descuento_porcentaje}% de descuento directo en el ticket.`
      );
    } else {
      setMensaje(
        `QR ${data.qr.codigo} adjuntado (${
          data.qr.descuento_monto
            ? `descuento automático ${formatearMoneda(data.qr.descuento_monto)}`
            : 'cliente identificado por JAKU'
        }).`
      );
    }
  };

  const registrarVenta = async () => {
    if (carrito.length === 0) {
      setError('Agrega al menos un ítem de la carta al ticket.');
      return;
    }
    setProcesando(true);
    setError(null);
    setMensaje(null);

    try {
      const res = await fetch('/api/v1/negocio/ventas', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          accion: 'venta',
          items: carrito,
          descuento_extra: descuentoExtra,
          metodo_pago: metodoPago,
          origen: qrAplicado ? 'jaku_qr' : 'mostrador',
          codigo_qr: qrAplicado?.codigo ?? null,
          mesa_id: mesaIdSel || null,
          cliente_nombre: clienteNombre.trim() || null,
          item_descontado_id:
            itemDescontado?.id || qrAplicado?.producto_id || null,
          item_descontado_nombre:
            itemDescontado?.nombre || qrAplicado?.producto_nombre || null,
        }),
      });
      const data = (await res.json()) as {
        venta?: VentaLocal;
        ventas?: VentaLocal[];
        cajas?: CajaDiariaLocal[];
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.venta) {
        setError(data.error?.mensaje ?? 'No se pudo registrar la venta.');
        return;
      }
      if (data.ventas) setVentas(data.ventas);
      if (data.cajas) setCajas(data.cajas);

      setCarrito([]);
      setQrAplicado(null);
      setItemDescontado(null);
      setDescuentoManual('0');
      setClienteNombre('');
      setMesaIdSel('');
      setMensaje(
        `Ticket ${data.venta.numero_ticket} registrado por ${formatearMoneda(
          data.venta.total
        )}.`
      );
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const ejecutarAccionCaja = async (accion: 'abrir_caja' | 'cerrar_caja') => {
    setProcesando(true);
    setError(null);
    setMensaje(null);
    try {
      const res = await fetch('/api/v1/negocio/ventas', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(
          accion === 'abrir_caja'
            ? { accion, monto_inicial: Number(montoInicialInput) || 0 }
            : {
                accion,
                monto_cierre_reportado: montoCierreInput.trim()
                  ? Number(montoCierreInput)
                  : undefined,
              }
        ),
      });
      const data = (await res.json()) as {
        ventas?: VentaLocal[];
        cajas?: CajaDiariaLocal[];
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo actualizar la caja.');
        return;
      }
      if (data.cajas) setCajas(data.cajas);
      if (data.ventas) setVentas(data.ventas);
      setModalCajaAbierto(null);
      setMensaje(
        accion === 'abrir_caja'
          ? 'Caja diaria abierta correctamente.'
          : 'Caja diaria cerrada y registrada.'
      );
      await onActualizado();
    } finally {
      setProcesando(false);
    }
  };

  const anularVenta = async (ventaId: string) => {
    setError(null);
    const res = await fetch('/api/v1/negocio/ventas', {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ ventaId }),
    });
    const data = (await res.json()) as { ventas?: VentaLocal[] };
    if (res.ok && data.ventas) {
      setVentas(data.ventas);
      setMensaje('Ticket anulado en el historial y auditoría.');
      await onActualizado();
    }
  };

  return (
    <div className="space-y-6">
      {/* CAJA DIARIA + KPIS */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            Sistema propio de ventas JAKU
          </span>
          <h2 className="mt-0.5 font-display text-lg font-extrabold text-[#0B1226]">
            POS Rápido, Canje de QR con Descuento y Caja
          </h2>
          <p className="text-xs text-[#64748B]">
            {cajaActiva ? (
              <>
                Caja abierta desde{' '}
                {new Date(cajaActiva.abierta_en).toLocaleTimeString('es-PE', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}{' '}
                · Inicial: {formatearMoneda(cajaActiva.monto_inicial)} · Ventas en
                turno:{' '}
                <strong className="text-[#0B1226]">
                  {formatearMoneda(
                    ventasCajaActiva.reduce((a, v) => a + v.total, 0)
                  )}
                </strong>
              </>
            ) : (
              'Caja aún cerrada hoy. Abre tu caja para llevar el arqueo por método de pago.'
            )}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {cajaActiva ? (
            <button
              type="button"
              onClick={() => {
                setMontoCierreInput('');
                setModalCajaAbierto('cerrar');
              }}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-xs font-bold text-[#0B1226] hover:border-[#FF5A0F]"
            >
              <DollarSign className="h-4 w-4 text-[#FF5A0F]" />
              Cerrar caja
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setModalCajaAbierto('abrir')}
              className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-emerald-600 px-4 text-xs font-bold text-white hover:bg-emerald-700"
            >
              <DollarSign className="h-4 w-4" />
              Abrir caja del día
            </button>
          )}
        </div>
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

      {/* KPIS */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Total vendido</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {formatearMoneda(totalVendido)}
          </p>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <p className="text-xs font-medium text-[#64748B]">Tickets emitidos</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {ventasValidas.length}
          </p>
        </div>
        <div className="rounded-2xl border border-[#FF5A0F]/30 bg-[#FFF3EF]/70 p-4">
          <p className="text-xs font-semibold text-[#C2410C]">
            Ventas con QR Jaku
          </p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {ventasJakuCount}
          </p>
        </div>
        <div className="rounded-2xl border border-[#D5E5FF] bg-[#E6F1FF]/60 p-4">
          <p className="text-xs font-semibold text-[#1E56F0]">Ticket promedio</p>
          <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
            {formatearMoneda(
              ventasValidas.length > 0 ? totalVendido / ventasValidas.length : 0
            )}
          </p>
        </div>
      </div>

      {/* POS RÁPIDO EN 2 COLUMNAS */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Selector de productos de su propia carta */}
        <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-display text-base font-extrabold text-[#0B1226]">
              Carta / Productos rápidos
            </h3>
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-[#64748B]" />
              <input
                type="search"
                value={busquedaProd}
                onChange={(e) => setBusquedaProd(e.target.value)}
                placeholder="Buscar platillo o producto..."
                suppressHydrationWarning
                autoComplete="off"
                spellCheck={false}
                className="min-h-[36px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-8 pr-3 text-xs outline-none focus:border-[#1E56F0]"
              />
            </div>
          </div>

          {productosActivos.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
              No hay productos activos con esa búsqueda. También puedes agregar un
              concepto rápido abajo.
            </div>
          ) : (
            <div className="grid gap-2.5 sm:grid-cols-2">
              {productosActivos.map((prod) => (
                <button
                  key={prod.id}
                  type="button"
                  onClick={() => agregarAlCarrito(prod)}
                  className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-left transition hover:border-[#1E56F0] hover:bg-[#E6F1FF]/50"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1">
                      {prod.es_top && (
                        <Flame className="h-3 w-3 shrink-0 text-[#FF5A0F]" />
                      )}
                      <p className="truncate font-display text-sm font-bold text-[#0B1226]">
                        {prod.nombre}
                      </p>
                    </div>
                    <p className="text-[11px] capitalize text-[#64748B]">
                      {prod.tipo}
                    </p>
                  </div>
                  <span className="shrink-0 font-display text-sm font-extrabold tabular-nums text-[#1E56F0]">
                    {formatearMoneda(prod.precio)}
                  </span>
                </button>
              ))}
            </div>
          )}

          {/* Ítem libre rápido */}
          <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3">
            <p className="text-[11px] font-bold uppercase tracking-wider text-[#64748B]">
              Concepto o consumo adicional rápido
            </p>
            <div className="mt-2 flex flex-wrap gap-2">
              <input
                type="text"
                value={itemManualNombre}
                onChange={(e) => setItemManualNombre(e.target.value)}
                placeholder="Ej. Bebida extra / Delivery"
                suppressHydrationWarning
                autoComplete="off"
                spellCheck={false}
                className="min-h-[36px] flex-1 rounded-lg border border-slate-300 bg-white px-2.5 text-xs"
              />
              <input
                type="number"
                min={0}
                step="0.5"
                value={itemManualPrecio}
                onChange={(e) => setItemManualPrecio(e.target.value)}
                placeholder="S/ 0.00"
                suppressHydrationWarning
                className="min-h-[36px] w-24 rounded-lg border border-slate-300 bg-white px-2.5 text-xs tabular-nums"
              />
              <button
                type="button"
                onClick={agregarItemManual}
                className="inline-flex min-h-[36px] items-center gap-1 rounded-lg bg-[#0B1226] px-3 text-xs font-bold text-white"
              >
                <Plus className="h-3.5 w-3.5" />
                Añadir
              </button>
            </div>
          </div>
        </div>

        {/* Ticket actual + QR de descuento */}
        <div className="flex flex-col justify-between space-y-4 rounded-2xl border border-[#D5E5FF] bg-white p-5 lg:col-span-5">
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#0B1226]">
                <ShoppingBag className="h-4 w-4 text-[#1E56F0]" />
                Ticket actual
              </h3>
              <button
                type="button"
                onClick={() => setEscanerAbierto(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5A0F] px-3 py-1.5 text-xs font-bold text-white transition hover:bg-[#e14d09]"
              >
                <ScanLine className="h-3.5 w-3.5" />
                Canjear QR Promo
              </button>
            </div>

            {qrAplicado && (
              <div className="flex flex-col gap-2 rounded-xl border border-[#FF5A0F]/40 bg-[#FFF3EF] p-3 text-xs">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <QrCode className="h-4 w-4 shrink-0 text-[#FF5A0F]" />
                    <div>
                      <p className="font-bold text-[#0B1226]">
                        {qrAplicado.codigo} · {qrAplicado.cliente_nombre}
                      </p>
                      <p className="text-[11px] text-[#C2410C]">
                        {qrAplicado.tipo_descuento === 'total_porcentaje' &&
                        qrAplicado.descuento_porcentaje
                          ? `Descuento ${qrAplicado.descuento_porcentaje}% al total: -${formatearMoneda(
                              descuentoQr
                            )}`
                          : itemDescontado
                            ? `Descuento en ítem: "${itemDescontado.nombre}" (-${formatearMoneda(
                                descuentoQr
                              )})`
                            : descuentoQr > 0
                              ? `Descuento aplicado: -${formatearMoneda(
                                  descuentoQr
                                )}`
                              : qrAplicado.titulo_promo ?? 'Beneficio JAKU'}
                      </p>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setQrAplicado(null);
                      setItemDescontado(null);
                    }}
                    className="rounded p-1 text-[#C2410C] hover:bg-white"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>

                {(qrAplicado.tipo_descuento === 'item_especifico' ||
                  qrAplicado.producto_nombre) && (
                  <div className="flex items-center justify-between border-t border-orange-200/60 pt-2 text-[11px]">
                    <span className="text-[#64748B]">
                      {itemDescontado
                        ? `Aplicado a: ${itemDescontado.nombre}`
                        : 'Pendiente elegir ítem a descontar'}
                    </span>
                    <button
                      type="button"
                      onClick={() => setDialogoItemDescuento(qrAplicado)}
                      className="font-bold text-[#1E56F0] hover:underline"
                    >
                      {itemDescontado ? 'Cambiar ítem' : 'Elegir ítem'}
                    </button>
                  </div>
                )}
              </div>
            )}

            {carrito.length === 0 ? (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-6 text-center text-xs text-[#64748B]">
                Toca los productos de la izquierda para armar el pedido.
              </div>
            ) : (
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {carrito.map((item, idx) => (
                  <div
                    key={`${item.nombre}-${idx}`}
                    className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-bold text-[#0B1226]">
                        {item.nombre}
                      </p>
                      <p className="text-[11px] tabular-nums text-[#64748B]">
                        {formatearMoneda(item.precio_unitario)} c/u
                      </p>
                    </div>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(idx, -1)}
                        className="rounded border border-slate-300 bg-white p-1"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <span className="w-5 text-center font-bold tabular-nums">
                        {item.cantidad}
                      </span>
                      <button
                        type="button"
                        onClick={() => cambiarCantidad(idx, 1)}
                        className="rounded border border-slate-300 bg-white p-1"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                    <span className="w-16 text-right font-extrabold tabular-nums text-[#0B1226]">
                      {formatearMoneda(item.cantidad * item.precio_unitario)}
                    </span>
                  </div>
                ))}
              </div>
            )}

            <div className="grid gap-2.5 sm:grid-cols-2">
              {usaMesas && (
                <div>
                  <label className="block text-[11px] font-bold text-[#64748B]">
                    Mesa (opcional)
                  </label>
                  <select
                    value={mesaIdSel}
                    onChange={(e) => setMesaIdSel(e.target.value)}
                    className="mt-1 min-h-[36px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs font-semibold text-[#0B1226]"
                  >
                    <option value="">Mostrador / Para llevar</option>
                    {mesas.map((m) => (
                      <option key={m.id} value={m.id}>
                        {m.numero} ({m.estado})
                      </option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label className="block text-[11px] font-bold text-[#64748B]">
                  Cliente (opcional)
                </label>
                <input
                  type="text"
                  value={clienteNombre}
                  onChange={(e) => setClienteNombre(e.target.value)}
                  placeholder="Nombre del cliente"
                  suppressHydrationWarning
                  autoComplete="off"
                  className="mt-1 min-h-[36px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs text-[#0B1226]"
                />
              </div>
            </div>

            <div className="grid gap-2.5 sm:grid-cols-2">
              <div>
                <label className="block text-[11px] font-bold text-[#64748B]">
                  Método de pago
                </label>
                <div className="mt-1 grid grid-cols-2 gap-1.5">
                  {(['efectivo', 'yape', 'plin', 'tarjeta'] as MetodoPagoVenta[]).map(
                    (mp) => (
                      <button
                        key={mp}
                        type="button"
                        onClick={() => setMetodoPago(mp)}
                        className={`rounded-lg border py-1.5 text-[11px] font-bold capitalize transition ${
                          metodoPago === mp
                            ? 'border-[#1E56F0] bg-[#E6F1FF] text-[#1E56F0]'
                            : 'border-slate-200 bg-white text-[#475569]'
                        }`}
                      >
                        {mp}
                      </button>
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-bold text-[#64748B]">
                  Descuento extra (S/)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={descuentoManual}
                  onChange={(e) => setDescuentoManual(e.target.value)}
                  suppressHydrationWarning
                  className="mt-1 min-h-[36px] w-full rounded-xl border border-slate-300 bg-white px-2.5 text-xs tabular-nums text-[#0B1226]"
                />
              </div>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-200 pt-3">
            <div className="space-y-1 text-xs">
              <div className="flex justify-between text-[#64748B]">
                <span>Subtotal</span>
                <span className="tabular-nums">{formatearMoneda(subtotal)}</span>
              </div>
              {descuentoTotal > 0 && (
                <div className="flex justify-between font-bold text-[#FF5A0F]">
                  <span>Descuento aplicado</span>
                  <span className="tabular-nums">
                    -{formatearMoneda(descuentoTotal)}
                  </span>
                </div>
              )}
              <div className="flex justify-between pt-1 font-display text-lg font-extrabold text-[#0B1226]">
                <span>Total a cobrar</span>
                <span className="tabular-nums text-[#1E56F0]">
                  {formatearMoneda(totalPagar)}
                </span>
              </div>
            </div>

            <button
              type="button"
              disabled={carrito.length === 0 || procesando}
              onClick={() => void registrarVenta()}
              className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-4 text-sm font-bold text-white transition hover:bg-[#1948CC] disabled:opacity-50"
            >
              {procesando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <CreditCard className="h-4 w-4" />
              )}
              Cobrar y registrar venta
            </button>
          </div>
        </div>
      </div>

      {/* HISTORIAL DE VENTAS */}
      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="flex items-center gap-1.5 font-display text-base font-extrabold text-[#0B1226]">
            <Receipt className="h-4 w-4 text-[#1E56F0]" />
            Historial de ventas ({ventas.length})
          </h3>

          <div className="flex gap-1.5">
            {(
              [
                ['todos', 'Todas'],
                ['jaku_qr', 'Clientes Jaku QR'],
                ['mostrador', 'Mostrador'],
              ] as const
            ).map(([val, lbl]) => (
              <button
                key={val}
                type="button"
                onClick={() => setFiltroOrigen(val)}
                className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                  filtroOrigen === val
                    ? 'bg-[#1E56F0] text-white'
                    : 'bg-slate-100 text-[#475569]'
                }`}
              >
                {lbl}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 bg-slate-50 font-semibold text-[#64748B]">
              <tr>
                <th className="px-3 py-2.5">Ticket</th>
                <th className="px-3 py-2.5">Detalle / Mesa</th>
                <th className="px-3 py-2.5">Origen</th>
                <th className="px-3 py-2.5">Pago</th>
                <th className="px-3 py-2.5 text-right">Total</th>
                <th className="px-3 py-2.5 text-right">Acción</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {ventasFiltradas.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-[#64748B]"
                  >
                    Aún no hay ventas registradas en esta vista.
                  </td>
                </tr>
              ) : (
                ventasFiltradas.map((v) => (
                  <tr
                    key={v.id}
                    className={
                      v.estado === 'anulada' ? 'bg-rose-50/40 opacity-60' : ''
                    }
                  >
                    <td className="px-3 py-2.5">
                      <p className="font-mono font-bold text-[#0B1226]">
                        {v.numero_ticket}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {new Date(v.creado).toLocaleString('es-PE', {
                          day: '2-digit',
                          month: 'short',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      <p className="font-semibold text-[#0B1226]">
                        {v.items
                          .map((i) => `${i.cantidad}x ${i.nombre}`)
                          .join(', ')}
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        {v.mesa_numero ? `${v.mesa_numero} · ` : ''}
                        {v.cliente_nombre ? `${v.cliente_nombre} · ` : ''}
                        Atendió: {v.vendedor_nombre}
                      </p>
                    </td>
                    <td className="px-3 py-2.5">
                      {v.origen === 'jaku_qr' ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF3EF] px-2 py-0.5 text-[11px] font-bold text-[#C2410C]">
                          <QrCode className="h-3 w-3" />
                          Jaku QR {v.codigo_qr ? `(${v.codigo_qr})` : ''}
                        </span>
                      ) : (
                        <span className="text-[11px] font-medium text-[#64748B]">
                          Mostrador
                        </span>
                      )}
                    </td>
                    <td className="px-3 py-2.5 capitalize font-semibold text-[#0B1226]">
                      {v.metodo_pago}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      <p className="font-extrabold tabular-nums text-[#0B1226]">
                        {formatearMoneda(v.total)}
                      </p>
                      {v.descuento > 0 && (
                        <p className="text-[10px] text-[#FF5A0F]">
                          Desc. -{formatearMoneda(v.descuento)}
                        </p>
                      )}
                    </td>
                    <td className="px-3 py-2.5 text-right">
                      {v.estado === 'anulada' ? (
                        <span className="text-[11px] font-bold text-rose-600">
                          Anulada
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void anularVenta(v.id)}
                          aria-label={`Anular ${v.numero_ticket}`}
                          className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL APERTURA / CIERRE DE CAJA */}
      {modalCajaAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-sm rounded-2xl border border-slate-200 bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between">
              <h3 className="font-display text-lg font-extrabold text-[#0B1226]">
                {modalCajaAbierto === 'abrir'
                  ? 'Abrir caja diaria'
                  : 'Cerrar caja diaria'}
              </h3>
              <button
                type="button"
                onClick={() => setModalCajaAbierto(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {modalCajaAbierto === 'abrir' ? (
                <div>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Monto inicial de caja (S/)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={montoInicialInput}
                    onChange={(e) => setMontoInicialInput(e.target.value)}
                    suppressHydrationWarning
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              ) : (
                <div>
                  <p className="mb-2 text-xs text-[#64748B]">
                    Ventas registradas en esta caja:{' '}
                    <strong className="text-[#0B1226]">
                      {formatearMoneda(
                        ventasCajaActiva.reduce((a, v) => a + v.total, 0)
                      )}
                    </strong>
                  </p>
                  <label className="block text-xs font-bold text-[#0B1226]">
                    Monto contado en caja al cerrar (opcional, S/)
                  </label>
                  <input
                    type="number"
                    min={0}
                    step="0.5"
                    value={montoCierreInput}
                    onChange={(e) => setMontoCierreInput(e.target.value)}
                    placeholder="Ej. 450.00"
                    suppressHydrationWarning
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums"
                  />
                </div>
              )}

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setModalCajaAbierto(null)}
                  className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-bold text-[#475569]"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  disabled={procesando}
                  onClick={() =>
                    void ejecutarAccionCaja(
                      modalCajaAbierto === 'abrir' ? 'abrir_caja' : 'cerrar_caja'
                    )
                  }
                  className="flex-1 rounded-xl bg-[#1E56F0] py-2 text-xs font-bold text-white disabled:opacity-50"
                >
                  {modalCajaAbierto === 'abrir' ? 'Abrir caja' : 'Confirmar cierre'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* DIÁLOGO INTERACTIVO: OFERTA APLICA A UN ÍTEM */}
      {dialogoItemDescuento && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/75 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl bg-white p-5 shadow-2xl">
            <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-3">
              <div>
                <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[10px] font-extrabold text-emerald-800 uppercase tracking-wide">
                  Oferta por ítem
                </span>
                <h3 className="mt-1 font-display text-base font-extrabold text-[#0B1226]">
                  {dialogoItemDescuento.titulo_promo ?? 'Descuento en ítem'}
                </h3>
                <p className="text-xs text-[#64748B]">
                  Cliente: <strong>{dialogoItemDescuento.cliente_nombre}</strong> · Código: {dialogoItemDescuento.codigo}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDialogoItemDescuento(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-1">
              <p className="text-xs font-bold text-[#0B1226]">
                ¿A qué ítem del ticket deseas aplicar este descuento?
              </p>
              <p className="text-[11px] text-[#64748B]">
                {dialogoItemDescuento.producto_nombre
                  ? `Esta oferta aplica a: "${dialogoItemDescuento.producto_nombre}". Puedes aplicarla al ítem exacto del ticket, a otro ítem o al total.`
                  : 'Selecciona cuál de los ítems de la cuenta recibirá el descuento acordado.'}
              </p>
            </div>

            {/* Ítems del ticket actual */}
            {carrito.length > 0 ? (
              <div className="max-h-48 space-y-1.5 overflow-y-auto pr-1">
                {carrito.map((item, idx) => {
                  const esItemCoincidente =
                    (dialogoItemDescuento.producto_id &&
                      item.producto_id === dialogoItemDescuento.producto_id) ||
                    (dialogoItemDescuento.producto_nombre &&
                      item.nombre
                        .toLowerCase()
                        .includes(
                          dialogoItemDescuento.producto_nombre.toLowerCase()
                        ));
                  const calcDesc =
                    dialogoItemDescuento.precio_regular !== null &&
                    dialogoItemDescuento.precio_oferta !== null &&
                    dialogoItemDescuento.precio_regular >
                      dialogoItemDescuento.precio_oferta
                      ? dialogoItemDescuento.precio_regular -
                        dialogoItemDescuento.precio_oferta
                      : dialogoItemDescuento.descuento_porcentaje
                        ? Math.round(
                            ((item.precio_unitario *
                              dialogoItemDescuento.descuento_porcentaje) /
                              100) *
                              100
                          ) / 100
                        : dialogoItemDescuento.descuento_monto ?? 0;

                  return (
                    <button
                      key={`${item.nombre}-${idx}`}
                      type="button"
                      onClick={() => {
                        setItemDescontado({
                          id: item.producto_id,
                          nombre: item.nombre,
                          descuento: calcDesc,
                        });
                        setDialogoItemDescuento(null);
                        setMensaje(
                          `Descuento aplicado al ítem "${item.nombre}" (${formatearMoneda(
                            calcDesc
                          )}).`
                        );
                      }}
                      className={`flex w-full items-center justify-between rounded-xl border p-2.5 text-left text-xs transition ${
                        esItemCoincidente
                          ? 'border-[#1E56F0] bg-[#E6F1FF]/60 hover:bg-[#E6F1FF]'
                          : 'border-slate-200 bg-[#F8FAFC] hover:border-slate-300'
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[#0B1226]">
                            {item.nombre}
                          </span>
                          {esItemCoincidente && (
                            <span className="rounded bg-[#1E56F0] px-1.5 py-0.5 text-[10px] font-bold text-white">
                              Ítem de la oferta
                            </span>
                          )}
                        </div>
                        <p className="text-[11px] text-[#64748B]">
                          Precio en ticket {formatearMoneda(item.precio_unitario)}
                        </p>
                      </div>
                      <div className="text-right">
                        <span className="font-extrabold text-[#FF5A0F]">
                          -{formatearMoneda(calcDesc)}
                        </span>
                        <span className="block text-[10px] font-semibold text-[#1E56F0]">
                          Aplicar aquí →
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 bg-[#F8FAFC] p-3 text-center text-xs text-[#64748B]">
                Aún no hay ítems cargados en el ticket actual.
              </div>
            )}

            {/* Opción rápida: Si el ítem no está en el carrito, añadirlo en 1 clic */}
            {dialogoItemDescuento.producto_nombre && (
              <div className="rounded-xl border border-[#D5E5FF] bg-[#E6F1FF]/40 p-3">
                <p className="text-xs font-semibold text-[#0B1226]">
                  ¿El cliente solicitó {dialogoItemDescuento.producto_nombre}?
                </p>
                <button
                  type="button"
                  onClick={() => {
                    const precioNormal =
                      dialogoItemDescuento.precio_regular ??
                      (dialogoItemDescuento.precio_oferta
                        ? dialogoItemDescuento.precio_oferta + 5
                        : 15);
                    const desc =
                      dialogoItemDescuento.precio_regular &&
                      dialogoItemDescuento.precio_oferta
                        ? dialogoItemDescuento.precio_regular -
                          dialogoItemDescuento.precio_oferta
                        : dialogoItemDescuento.descuento_monto ?? 5;

                    setCarrito((prev) => [
                      ...prev,
                      {
                        producto_id: dialogoItemDescuento.producto_id ?? null,
                        nombre: dialogoItemDescuento.producto_nombre!,
                        precio_unitario: precioNormal,
                        cantidad: 1,
                      },
                    ]);
                    setItemDescontado({
                      id: dialogoItemDescuento.producto_id ?? null,
                      nombre: dialogoItemDescuento.producto_nombre!,
                      descuento: desc,
                    });
                    setDialogoItemDescuento(null);
                    setMensaje(
                      `Se agregó "${dialogoItemDescuento.producto_nombre}" al ticket con descuento JAKU.`
                    );
                  }}
                  className="mt-2 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] py-2 text-xs font-bold text-white hover:bg-[#1640B8]"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Añadir &ldquo;{dialogoItemDescuento.producto_nombre}&rdquo; al ticket y aplicar oferta
                </button>
              </div>
            )}

            {/* Opciones de cierre */}
            <div className="flex gap-2 border-t border-slate-100 pt-1">
              <button
                type="button"
                onClick={() => {
                  setItemDescontado(null);
                  setDialogoItemDescuento(null);
                }}
                className="flex-1 rounded-xl border border-slate-200 py-2 text-xs font-semibold text-[#475569] hover:bg-slate-50"
              >
                Aplicar al total
              </button>
              <button
                type="button"
                onClick={() => {
                  setQrAplicado(null);
                  setItemDescontado(null);
                  setDialogoItemDescuento(null);
                }}
                className="rounded-xl border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
              >
                Descartar QR
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ESCÁNER QR EN POS */}
      <EscanerQrModal
        abierto={escanerAbierto}
        titulo="Aplicar QR de promoción o reserva al ticket"
        subtitulo="Escanea el QR del cliente o ingresa su código para descontar automáticamente."
        onCerrar={() => setEscanerAbierto(false)}
        onCodigoDetectado={manejarQrEnPos}
      />
    </div>
  );
}
