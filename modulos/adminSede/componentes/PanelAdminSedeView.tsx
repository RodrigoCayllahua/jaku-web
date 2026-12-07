'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  BadgeCheck,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  Clock,
  Compass,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  LayoutGrid,
  List,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  Receipt,
  Search,
  ShieldCheck,
  Store,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { Logo } from '@/compartido/componentes/Logo';
import type { EstadoLocal, PerfilAdmin } from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import {
  limpiarTokenAdmin,
  obtenerHeadersAuthAdmin,
} from '@/modulos/admin/clienteAuth';
import { FormularioLocalAdmin } from '@/modulos/admin/componentes/FormularioLocalAdmin';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';
import type { SedeInfo } from '@/modulos/adminSede/servicio';

type PestanaAdminSede = 'dashboard' | 'negocios' | 'personal' | 'auditoria';

const ETIQUETAS_PESTANA_SEDE: Record<PestanaAdminSede, string> = {
  dashboard: 'Dashboard Sede',
  negocios: 'Negocios de la Sede',
  personal: 'Personal Autorizado',
  auditoria: 'Auditoría y Seguridad',
};

interface PropiedadesPanelAdminSedeView {
  perfil: PerfilAdmin;
  sede: SedeInfo;
  locales: LocalAdminConMetricas[];
  estadisticas: {
    totalLocales: number;
    verificados: number;
    borradores: number;
    visitasTotales: number;
  };
}

export function PanelAdminSedeView({
  perfil,
  sede,
  locales: localesIniciales,
  estadisticas,
}: PropiedadesPanelAdminSedeView) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const historialInternoRef = useRef(0);

  const [modoVista, setModoVista] = useState<'cuadricula' | 'lista'>('cuadricula');

  const [locales, setLocales] = useState<LocalAdminConMetricas[]>(localesIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | EstadoLocal>('todos');

  const tabParam = searchParams.get('tab');
  const pestanaActiva: PestanaAdminSede =
    tabParam === 'negocios' || tabParam === 'personal' || tabParam === 'auditoria'
      ? tabParam
      : 'dashboard';

  const vistaParam = searchParams.get('vista');
  const editIdParam = searchParams.get('id');
  const supervisarIdParam = searchParams.get('supervisar');

  const mostrandoFormulario =
    pestanaActiva === 'negocios' &&
    (vistaParam === 'crear' || (vistaParam === 'editar' && Boolean(editIdParam)));

  const localEditando = useMemo(() => {
    if (pestanaActiva !== 'negocios' || vistaParam !== 'editar' || !editIdParam) {
      return null;
    }
    return locales.find((l) => l.id === editIdParam) ?? null;
  }, [pestanaActiva, vistaParam, editIdParam, locales]);

  const localSupervisado = useMemo(() => {
    if (!supervisarIdParam) return null;
    return locales.find((l) => l.id === supervisarIdParam) ?? null;
  }, [supervisarIdParam, locales]);

  const construirUrlSede = useCallback(
    (params: {
      tab?: PestanaAdminSede;
      vista?: 'crear' | 'editar' | null;
      id?: string | null;
      supervisar?: string | null;
    }) => {
      const sp = new URLSearchParams();
      if (params.tab && params.tab !== 'dashboard') {
        sp.set('tab', params.tab);
      }
      if (params.vista) {
        sp.set('vista', params.vista);
      }
      if (params.id) {
        sp.set('id', params.id);
      }
      if (params.supervisar) {
        sp.set('supervisar', params.supervisar);
      }
      const qs = sp.toString();
      return qs ? `${pathname}?${qs}` : pathname;
    },
    [pathname]
  );

  const navegarConHistorial = useCallback(
    (url: string) => {
      historialInternoRef.current += 1;
      router.push(url, { scroll: false });
    },
    [router]
  );

  const volverEnPanel = useCallback(
    (fallbackUrl: string) => {
      if (historialInternoRef.current > 0) {
        historialInternoRef.current -= 1;
        router.back();
        return;
      }
      router.push(fallbackUrl, { scroll: false });
    },
    [router]
  );

  useEffect(() => {
    if (!localSupervisado) return;
    const manejarKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        volverEnPanel(construirUrlSede({ tab: 'negocios' }));
      }
    };
    window.addEventListener('keydown', manejarKeyDown);
    return () => window.removeEventListener('keydown', manejarKeyDown);
  }, [localSupervisado, volverEnPanel, construirUrlSede]);

  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const localesFiltrados = useMemo(() => {
    const termino = busqueda.trim().toLowerCase();
    return locales.filter((local) => {
      const coincideEstado =
        filtroEstado === 'todos' || local.estado === filtroEstado;
      const coincideTexto =
        termino === '' ||
        local.nombre.toLowerCase().includes(termino) ||
        local.categoria.toLowerCase().includes(termino) ||
        local.direccion.toLowerCase().includes(termino);
      return coincideEstado && coincideTexto;
    });
  }, [locales, busqueda, filtroEstado]);

  const manejarCerrarSesion = async () => {
    limpiarTokenAdmin();
    try {
      await fetch('/api/v1/cuenta/logout', { method: 'POST', credentials: 'include' });
    } catch {
      // Ignorar error de red
    }
    router.replace('/acceso');
    router.refresh();
  };

  const cambiarEstadoRapido = async (
    local: LocalAdminConMetricas,
    nuevoEstado: EstadoLocal
  ) => {
    setProcesandoId(local.id);
    setErrorAccion(null);
    try {
      const res = await fetch(`/api/v1/admin/locales/${local.id}`, {
        method: 'PATCH',
        headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
        credentials: 'include',
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      const data = (await res.json()) as {
        local?: LocalAdminConMetricas;
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setErrorAccion(data.error?.mensaje ?? 'No se pudo actualizar el estado del negocio.');
        return;
      }
      if (data.local) {
        setLocales((prev) =>
          prev.map((item) => (item.id === local.id ? data.local! : item))
        );
      }
    } catch {
      setErrorAccion('Error de conexión al actualizar el negocio.');
    } finally {
      setProcesandoId(null);
    }
  };

  const eliminarLocal = async (local: LocalAdminConMetricas) => {
    setProcesandoId(local.id);
    setErrorAccion(null);
    try {
      const res = await fetch(`/api/v1/admin/locales/${local.id}`, {
        method: 'DELETE',
        headers: obtenerHeadersAuthAdmin(),
        credentials: 'include',
      });
      if (!res.ok) {
        const data = (await res.json().catch(() => ({}))) as { error?: { mensaje?: string } };
        setErrorAccion(data.error?.mensaje ?? 'No se pudo eliminar el negocio.');
        return;
      }
      setLocales((prev) => prev.filter((item) => item.id !== local.id));
      setConfirmandoEliminarId(null);
      if (localSupervisado?.id === local.id) {
        volverEnPanel(construirUrlSede({ tab: 'negocios' }));
      }
    } catch {
      setErrorAccion('Error de conexión al eliminar el negocio.');
    } finally {
      setProcesandoId(null);
    }
  };

  const estadisticasOperativas = useMemo(() => {
    return locales.reduce(
      (acc, l) => {
        acc.fotosSubidas += l.metricas.fotosSubidas ?? l.fotos.length;
        acc.productos += l.metricas.productosCount ?? 0;
        acc.promos += l.metricas.reelsCount ?? 0;
        acc.qrGenerados += l.metricas.qrGenerados ?? 0;
        acc.qrCanjeados += l.metricas.qrCanjeados ?? 0;
        acc.reservas += l.metricas.reservasTotal ?? 0;
        acc.reservasLlegaron += l.metricas.reservasLlegaron ?? 0;
        acc.ventas += l.metricas.ventasCount ?? 0;
        acc.ventasJaku += l.metricas.ventasJakuCount ?? 0;
        acc.ingresos += l.metricas.ingresosTotales ?? 0;
        return acc;
      },
      {
        fotosSubidas: 0,
        productos: 0,
        promos: 0,
        qrGenerados: 0,
        qrCanjeados: 0,
        reservas: 0,
        reservasLlegaron: 0,
        ventas: 0,
        ventasJaku: 0,
        ingresos: 0,
      }
    );
  }, [locales]);

  const formatearPresupuestoLimpio = (rango: number, precio: number) => {
    const etiqueta =
      rango === 1 ? 'Económico' : rango === 2 ? 'Intermedio' : 'Especial';
    return `${etiqueta} · ${formatearMoneda(precio)}`;
  };

  return (
    <div className="flex min-h-screen flex-col bg-[#F8FAFC]">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo variant="claro" imgClassName="h-8 w-auto object-contain sm:h-9" />
            <div className="border-l border-slate-200 pl-3">
              <div className="flex items-center gap-2">
                <h1 className="font-display text-sm font-bold text-[#0B1226] sm:text-base">
                  Panel Admin Sede · {sede.nombre}
                </h1>
                <span className="rounded-full bg-[#E6F1FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1E56F0]">
                  Sede Activa
                </span>
              </div>
              <p className="text-xs text-[#64748B]">
                Usuario: {perfil.nombre} ({perfil.rol})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <Link
              href="/explorar"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3.5 py-2 text-xs font-semibold text-[#0B1226] transition hover:bg-slate-50"
            >
              <Compass className="h-4 w-4 text-[#1E56F0]" />
              Ver JAKU Público
            </Link>
            <button
              type="button"
              onClick={() => void manejarCerrarSesion()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-4 w-4" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </header>

      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex gap-6 overflow-x-auto">
            {[
              { id: 'dashboard' as const, etiqueta: 'Dashboard Sede', icono: TrendingUp },
              { id: 'negocios' as const, etiqueta: 'Negocios de la Sede', icono: Store },
              { id: 'personal' as const, etiqueta: 'Personal Autorizado', icono: Users },
              { id: 'auditoria' as const, etiqueta: 'Auditoría y Seguridad', icono: ShieldCheck },
            ].map((tab) => {
              const Icono = tab.icono;
              const activo = pestanaActiva === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id !== pestanaActiva || mostrandoFormulario) {
                      navegarConHistorial(construirUrlSede({ tab: tab.id }));
                    }
                  }}
                  className={`inline-flex items-center gap-2 border-b-2 px-1 py-3.5 text-xs font-semibold transition ${
                    activo
                      ? 'border-[#1E56F0] text-[#1E56F0]'
                      : 'border-transparent text-[#64748B] hover:text-[#0B1226]'
                  }`}
                >
                  <Icono className="h-4 w-4" />
                  {tab.etiqueta}
                </button>
              );
            })}
          </nav>
        </div>
      </div>

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
        {(pestanaActiva !== 'dashboard' || mostrandoFormulario) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <BackButton
                fallbackHref="/admin-sede"
                label="Volver"
                onClick={() =>
                  volverEnPanel(
                    mostrandoFormulario
                      ? construirUrlSede({ tab: 'negocios' })
                      : construirUrlSede({ tab: 'dashboard' })
                  )
                }
              />
              <nav
                aria-label="Ruta de navegación"
                className="flex flex-wrap items-center gap-1.5 text-xs text-[#64748B]"
              >
                <button
                  type="button"
                  onClick={() =>
                    navegarConHistorial(construirUrlSede({ tab: 'dashboard' }))
                  }
                  className="font-semibold text-[#1E56F0] hover:underline"
                >
                  Panel Sede
                </button>
                <span aria-hidden="true">&gt;</span>
                {mostrandoFormulario ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        navegarConHistorial(construirUrlSede({ tab: 'negocios' }))
                      }
                      className="font-semibold text-[#1E56F0] hover:underline"
                    >
                      Negocios de la Sede
                    </button>
                    <span aria-hidden="true">&gt;</span>
                    <span className="font-semibold text-[#0B1226]">
                      {localEditando
                        ? `Editar: ${localEditando.nombre}`
                        : 'Registrar negocio'}
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-[#0B1226]">
                    {ETIQUETAS_PESTANA_SEDE[pestanaActiva]}
                  </span>
                )}
              </nav>
            </div>
          </div>
        )}

        {errorAccion && (
          <div className="mb-4 flex items-center justify-between rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-800">
            <span>{errorAccion}</span>
            <button
              type="button"
              onClick={() => setErrorAccion(null)}
              className="rounded-lg p-1 text-rose-600 hover:bg-rose-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}
        {/* ========================================================================= */}
        {/* PESTAÑA 1: DASHBOARD SEDE */}
        {/* ========================================================================= */}
        {pestanaActiva === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Total Negocios Sede
                  </span>
                  <Store className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {locales.length}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Establecimientos registrados</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Negocios Verificados
                  </span>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {locales.filter((l) => l.estado === 'verificado').length}
                </p>
                <p className="mt-1 text-xs text-emerald-600 font-medium">Publicados en el catálogo</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Borradores / Pendientes
                  </span>
                  <Clock className="h-5 w-5 text-amber-600" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {locales.filter((l) => l.estado === 'borrador').length}
                </p>
                <p className="mt-1 text-xs text-amber-600 font-medium">En revisión de sede</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Visitas Totales
                  </span>
                  <TrendingUp className="h-5 w-5 text-[#FF5A0F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {estadisticas.visitasTotales}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Interacciones en la sede</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Clientes QR Jaku
                  </span>
                  <QrCode className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {estadisticasOperativas.qrCanjeados}{' '}
                  <span className="text-sm font-semibold text-[#64748B]">
                    / {estadisticasOperativas.qrGenerados} emitidos
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  QRs de promo canjeados en sede
                </p>
              </div>

              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Reservas de Mesa
                  </span>
                  <CalendarCheck2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {estadisticasOperativas.reservas}{' '}
                  <span className="text-sm font-semibold text-emerald-700">
                    ({estadisticasOperativas.reservasLlegaron} llegaron)
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Confirmadas con QR en puerta
                </p>
              </div>

              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Ventas POS Sede
                  </span>
                  <Receipt className="h-5 w-5 text-[#FF5A0F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {formatearMoneda(estadisticasOperativas.ingresos)}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {estadisticasOperativas.ventas} ventas ({estadisticasOperativas.ventasJaku} por QR)
                </p>
              </div>

              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Fotos y Carta Sede
                  </span>
                  <Camera className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {estadisticasOperativas.fotosSubidas} fotos
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {estadisticasOperativas.productos} platos/servicios · {estadisticasOperativas.promos} promos
                </p>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
              <h2 className="font-display text-lg font-bold text-[#0B1226]">Información Operativa de la Sede</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-3 text-sm">
                <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
                  <p className="text-xs font-bold text-[#64748B]">Ciudad y Zona</p>
                  <p className="mt-1 font-semibold text-[#0B1226]">{sede.ciudad} — {sede.zona}</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
                  <p className="text-xs font-bold text-[#64748B]">Estado Operativo</p>
                  <p className="mt-1 font-semibold text-emerald-600">Sede Operativa y Sincronizada</p>
                </div>
                <div className="rounded-xl bg-[#F8FAFC] p-4 border border-slate-100">
                  <p className="text-xs font-bold text-[#64748B]">Administrador Asignado</p>
                  <p className="mt-1 font-semibold text-[#0B1226]">{perfil.nombre}</p>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 2: NEGOCIOS DE LA SEDE (CON VISTA CUADRÍCULA Y LISTA) */}
        {/* ========================================================================= */}
        {pestanaActiva === 'negocios' && (
          <div className="space-y-4">
            {mostrandoFormulario ? (
              <FormularioLocalAdmin
                localInicial={localEditando}
                alCancelar={() => {
                  volverEnPanel(construirUrlSede({ tab: 'negocios' }));
                }}
                alGuardarExito={(localGuardado) => {
                  setLocales((prev) => {
                    const existe = prev.some((l) => l.id === localGuardado.id);
                    if (existe) {
                      return prev.map((l) =>
                        l.id === localGuardado.id ? localGuardado : l
                      );
                    }
                    return [localGuardado, ...prev];
                  });
                  volverEnPanel(construirUrlSede({ tab: 'negocios' }));
                }}
              />
            ) : (
              <>
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 flex-wrap gap-2">
                    <div className="relative min-w-[220px] flex-1">
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        placeholder="Buscar por nombre, categoría o dirección..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        autoComplete="off"
                        spellCheck={false}
                        suppressHydrationWarning
                        className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#1E56F0]"
                      />
                    </div>

                    <select
                      value={filtroEstado}
                      onChange={(e) =>
                        setFiltroEstado(e.target.value as 'todos' | EstadoLocal)
                      }
                      className="rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-800"
                    >
                      <option value="todos">Todos los estados ({locales.length})</option>
                      <option value="verificado">Verificados</option>
                      <option value="borrador">Borradores</option>
                      <option value="oculto">Ocultos</option>
                    </select>

                    {/* Alternador de Vista: Cuadrícula o Lista */}
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => setModoVista('cuadricula')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          modoVista === 'cuadricula'
                            ? 'bg-white text-[#1E56F0] shadow-xs'
                            : 'text-[#64748B] hover:text-[#0B1226]'
                        }`}
                        title="Vista Cuadrícula"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Cuadrícula
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoVista('lista')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          modoVista === 'lista'
                            ? 'bg-white text-[#1E56F0] shadow-xs'
                            : 'text-[#64748B] hover:text-[#0B1226]'
                        }`}
                        title="Vista Lista"
                      >
                        <List className="h-3.5 w-3.5" />
                        Lista
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      navegarConHistorial(
                        construirUrlSede({ tab: 'negocios', vista: 'crear' })
                      );
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1640B8]"
                  >
                    <Plus className="h-4 w-4" />
                    Registrar negocio en sede
                  </button>
                </div>

                {/* VISTA 1: CUADRÍCULA */}
                {modoVista === 'cuadricula' ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {localesFiltrados.length === 0 ? (
                      <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-[#64748B]">
                        No hay locales en la sede que coincidan con la búsqueda.
                      </div>
                    ) : (
                      localesFiltrados.map((local) => (
                        <div
                          key={local.id}
                          className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-xs transition hover:shadow-sm"
                        >
                          <div>
                            <div className="flex items-start justify-between">
                              <span className="rounded-lg bg-[#E6F1FF] px-2.5 py-1 text-xs font-bold text-[#1E56F0]">
                                {local.categoria}
                              </span>
                              <span
                                className={`rounded-full px-2.5 py-0.5 text-[10px] font-bold uppercase ${
                                  local.estado === 'verificado'
                                    ? 'bg-emerald-50 text-emerald-700'
                                    : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {local.estado}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navegarConHistorial(
                                  construirUrlSede({
                                    tab: 'negocios',
                                    supervisar: local.id,
                                  })
                                )
                              }
                              className="mt-3 text-left font-display text-base font-bold text-[#0B1226] hover:text-[#1E56F0] hover:underline"
                            >
                              {local.nombre}
                            </button>
                            <p className="mt-1 text-xs text-[#64748B] flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-[#1E56F0]" />
                              {local.direccion}
                            </p>
                            <p className="mt-2 text-xs font-medium text-slate-700">
                              {formatearPresupuestoLimpio(local.rango, local.precio_ref)}
                            </p>
                          </div>

                          <div className="mt-5 border-t border-slate-100 pt-3">
                            <div className="flex items-center justify-between text-xs text-[#64748B]">
                              <span>Vistas: <strong className="text-[#0B1226]">{local.metricas.vistas}</strong></span>
                              <span>Llegar: <strong>{local.metricas.comoLlegar}</strong></span>
                            </div>
                            <div className="mt-2 rounded-xl bg-[#F8FAFC] px-2.5 py-2 text-[11px] text-[#475569] space-y-0.5 border border-slate-100 mb-3">
                              <div className="flex items-center justify-between">
                                <span>
                                  Fotos{' '}
                                  <strong className="text-[#0B1226]">
                                    {local.metricas.fotosSubidas ?? local.fotos.length}/8
                                  </strong>{' '}
                                  · Carta {local.metricas.productosCount ?? 0} (
                                  {local.metricas.topsCount ?? 0}★)
                                </span>
                                <span>Promos {local.metricas.reelsCount ?? 0}</span>
                              </div>
                              <div className="flex items-center justify-between">
                                <span>
                                  QR:{' '}
                                  <strong className="text-[#1E56F0]">
                                    {local.metricas.qrCanjeados ?? 0}/
                                    {local.metricas.qrGenerados ?? 0}
                                  </strong>{' '}
                                  · Res: {local.metricas.reservasTotal ?? 0}
                                </span>
                                <span>
                                  Ventas:{' '}
                                  <strong className="text-[#0B1226]">
                                    {local.metricas.ventasCount ?? 0}
                                  </strong>{' '}
                                  (Jaku: {local.metricas.ventasJakuCount ?? 0})
                                </span>
                              </div>
                            </div>

                            <div className="flex items-center justify-between gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  navegarConHistorial(
                                    construirUrlSede({
                                      tab: 'negocios',
                                      supervisar: local.id,
                                    })
                                  )
                                }
                                className="inline-flex flex-1 items-center justify-center gap-1 rounded-xl bg-slate-100 py-2 text-xs font-semibold text-[#0B1226] hover:bg-slate-200"
                              >
                                Supervisar
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  void cambiarEstadoRapido(
                                    local,
                                    local.estado === 'verificado' ? 'oculto' : 'verificado'
                                  )
                                }
                                title={local.estado === 'verificado' ? 'Ocultar' : 'Verificar'}
                                className="rounded-xl border border-slate-200 p-2 text-[#0B1226] hover:bg-slate-50"
                              >
                                {local.estado === 'verificado' ? (
                                  <EyeOff className="h-3.5 w-3.5" />
                                ) : (
                                  <Eye className="h-3.5 w-3.5 text-emerald-600" />
                                )}
                              </button>

                              <button
                                type="button"
                                onClick={() => {
                                  navegarConHistorial(
                                    construirUrlSede({
                                      tab: 'negocios',
                                      vista: 'editar',
                                      id: local.id,
                                    })
                                  );
                                }}
                                title="Editar"
                                className="rounded-xl border border-slate-200 p-2 text-blue-600 hover:bg-blue-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>

                              {confirmandoEliminarId === local.id ? (
                                <div className="flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={procesandoId === local.id}
                                    onClick={() => void eliminarLocal(local)}
                                    className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                  >
                                    Confirmar
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmandoEliminarId(null)}
                                    className="rounded-lg border border-slate-200 bg-white px-1.5 py-1 text-[11px] font-medium text-slate-600 hover:bg-slate-100"
                                  >
                                    Cancelar
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmandoEliminarId(local.id)}
                                  title="Eliminar"
                                  className="rounded-xl border border-slate-200 p-2 text-rose-600 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                ) : (
                  /* VISTA 2: LISTA (TABLA EJECUTIVA) */
                  <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                    <div className="overflow-x-auto">
                      <table className="w-full text-left text-sm">
                        <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                          <tr>
                            <th className="px-4 py-3">Establecimiento</th>
                            <th className="px-4 py-3">Presupuesto</th>
                            <th className="px-4 py-3">Estado</th>
                            <th className="px-4 py-3">Interacciones</th>
                            <th className="px-4 py-3 text-right">Supervisión y Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {localesFiltrados.length === 0 ? (
                            <tr>
                              <td
                                colSpan={5}
                                className="px-4 py-10 text-center text-sm text-slate-500"
                              >
                                No hay locales en la sede que coincidan con la búsqueda.
                              </td>
                            </tr>
                          ) : (
                            localesFiltrados.map((local) => (
                              <tr key={local.id} className="hover:bg-slate-50/70">
                                <td className="px-4 py-3">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      navegarConHistorial(
                                        construirUrlSede({
                                          tab: 'negocios',
                                          supervisar: local.id,
                                        })
                                      )
                                    }
                                    className="text-left font-bold text-[#0B1226] hover:text-[#1E56F0] hover:underline"
                                  >
                                    {local.nombre}
                                  </button>
                                  <p className="text-xs text-[#64748B]">
                                    {local.categoria} · {local.direccion}
                                  </p>
                                </td>
                                <td className="px-4 py-3 text-xs font-medium text-slate-700">
                                  {formatearPresupuestoLimpio(local.rango, local.precio_ref)}
                                </td>
                                <td className="px-4 py-3">
                                  <span
                                    className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                      local.estado === 'verificado'
                                        ? 'bg-emerald-50 text-emerald-700'
                                        : 'bg-amber-50 text-amber-700'
                                    }`}
                                  >
                                    {local.estado === 'verificado' && (
                                      <BadgeCheck className="h-3.5 w-3.5" />
                                    )}
                                    {local.estado}
                                  </span>
                                </td>
                                <td className="px-4 py-3 text-xs text-[#64748B]">
                                  <div>
                                    Vistas: <strong className="text-[#0B1226]">{local.metricas.vistas}</strong> · Llegar: {local.metricas.comoLlegar}
                                  </div>
                                  <div className="mt-0.5 text-[11px] text-[#475569]">
                                    Fotos {local.metricas.fotosSubidas ?? local.fotos.length}/8 · Carta {local.metricas.productosCount ?? 0} ({local.metricas.topsCount ?? 0}★) · Promos {local.metricas.reelsCount ?? 0}
                                  </div>
                                  <div className="mt-0.5 text-[11px] font-medium text-[#1E56F0]">
                                    QR: {local.metricas.qrCanjeados ?? 0}/{local.metricas.qrGenerados ?? 0} · Reservas: {local.metricas.reservasTotal ?? 0} · Ventas: {local.metricas.ventasCount ?? 0} (Jaku: {local.metricas.ventasJakuCount ?? 0})
                                  </div>
                                </td>
                                <td className="px-4 py-3">
                                  <div className="flex justify-end items-center gap-1.5">
                                    <button
                                      type="button"
                                      onClick={() =>
                                        navegarConHistorial(
                                          construirUrlSede({
                                            tab: 'negocios',
                                            supervisar: local.id,
                                          })
                                        )
                                      }
                                      title="Supervisar este negocio"
                                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                                    >
                                      Supervisar
                                    </button>

                                    {local.estado !== 'verificado' ? (
                                      <button
                                        type="button"
                                        disabled={procesandoId === local.id}
                                        onClick={() =>
                                          void cambiarEstadoRapido(local, 'verificado')
                                        }
                                        title="Publicar en catálogo"
                                        className="rounded-lg border border-emerald-200 bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                                      >
                                        <Eye className="h-4 w-4" />
                                      </button>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={procesandoId === local.id}
                                        onClick={() =>
                                          void cambiarEstadoRapido(local, 'oculto')
                                        }
                                        title="Ocultar del catálogo"
                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-slate-600 hover:bg-slate-100"
                                      >
                                        <EyeOff className="h-4 w-4" />
                                      </button>
                                    )}

                                    <button
                                      type="button"
                                      onClick={() => {
                                        navegarConHistorial(
                                          construirUrlSede({
                                            tab: 'negocios',
                                            vista: 'editar',
                                            id: local.id,
                                          })
                                        );
                                      }}
                                      title="Editar datos"
                                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-blue-600 hover:bg-blue-50"
                                    >
                                      <Edit3 className="h-4 w-4" />
                                    </button>

                                    {confirmandoEliminarId === local.id ? (
                                      <div className="flex items-center gap-1">
                                        <button
                                          type="button"
                                          disabled={procesandoId === local.id}
                                          onClick={() => void eliminarLocal(local)}
                                          className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
                                        >
                                          Confirmar
                                        </button>
                                        <button
                                          type="button"
                                          disabled={procesandoId === local.id}
                                          onClick={() =>
                                            setConfirmandoEliminarId(null)
                                          }
                                          className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-medium text-slate-600 hover:bg-slate-100"
                                        >
                                          Cancelar
                                        </button>
                                      </div>
                                    ) : (
                                      <button
                                        type="button"
                                        disabled={procesandoId === local.id}
                                        onClick={() =>
                                          setConfirmandoEliminarId(local.id)
                                        }
                                        title="Eliminar de la sede"
                                        className="rounded-lg border border-slate-200 bg-white p-1.5 text-rose-600 hover:bg-rose-50"
                                      >
                                        <Trash2 className="h-4 w-4" />
                                      </button>
                                    )}
                                  </div>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 3: PERSONAL AUTORIZADO DE LA SEDE */}
        {/* ========================================================================= */}
        {pestanaActiva === 'personal' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#0B1226]">Personal Autorizado de la Sede</h2>
            <p className="mt-1 text-xs text-[#64748B]">Gestión de operadores y editores autorizados en la jurisdicción.</p>
            <div className="mt-6 rounded-xl border border-dashed border-slate-200 p-8 text-center text-sm text-[#64748B]">
              No hay personal adicional registrado en esta sede. El Super Admin puede asignar administradores adicionales.
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 4: AUDITORÍA Y SEGURIDAD */}
        {/* ========================================================================= */}
        {pestanaActiva === 'auditoria' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#0B1226]">Auditoría y Seguridad de Sede</h2>
            <p className="mt-1 text-xs text-[#64748B]">Registro inmutable de actividades en la sede Huamanga Centro.</p>
            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#0B1226]">Acceso administrativo registrado</p>
                  <p className="text-[#64748B]">Sesión iniciada correctamente por {perfil.nombre}</p>
                </div>
                <span className="font-mono text-[11px] text-[#64748B]">Hace unos momentos</span>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* ========================================================================= */}
      {/* MODAL DE SUPERVISIÓN DE NEGOCIO (ADMIN SEDE) */}
      {/* ========================================================================= */}
      {localSupervisado && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-[#D5E5FF] bg-white p-6 shadow-xl sm:p-7">
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-lg bg-[#E6F1FF] px-2.5 py-0.5 text-xs font-bold text-[#1E56F0]">
                    {localSupervisado.categoria}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                      localSupervisado.estado === 'verificado'
                        ? 'bg-emerald-50 text-emerald-700'
                        : 'bg-amber-50 text-amber-700'
                    }`}
                  >
                    {localSupervisado.estado}
                  </span>
                </div>
                <h2 className="mt-2 font-display text-2xl font-extrabold text-[#0B1226]">
                  {localSupervisado.nombre}
                </h2>
                <p className="text-xs text-[#64748B] flex items-center gap-1 mt-1">
                  <MapPin className="h-3.5 w-3.5 text-[#1E56F0]" />
                  {localSupervisado.direccion}
                </p>
              </div>

              <button
                type="button"
                aria-label="Cerrar supervisión"
                onClick={() =>
                  volverEnPanel(construirUrlSede({ tab: 'negocios' }))
                }
                className="rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1226]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="mt-6 grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl bg-[#F8FAFC] p-3.5 border border-slate-100">
                <p className="font-bold text-[#64748B]">Presupuesto</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {formatearPresupuestoLimpio(localSupervisado.rango, localSupervisado.precio_ref)}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3.5 border border-slate-100">
                <p className="font-bold text-[#64748B]">Teléfono</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {localSupervisado.telefono || 'No registrado'}
                </p>
              </div>
              <div className="rounded-xl bg-[#F8FAFC] p-3.5 border border-slate-100">
                <p className="font-bold text-[#64748B]">Interacciones Sede</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {localSupervisado.metricas.vistas} vistas · {localSupervisado.metricas.comoLlegar} cómo llegar
                </p>
              </div>
            </div>

            <div className="mt-3 grid gap-3 sm:grid-cols-3 text-xs">
              <div className="rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] p-3.5">
                <p className="font-bold text-[#1E56F0]">Galería & Carta</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {localSupervisado.metricas.fotosSubidas ?? localSupervisado.fotos.length}/8 fotos ·{' '}
                  {localSupervisado.metricas.productosCount ?? 0} ítems ({localSupervisado.metricas.topsCount ?? 0}★)
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  {localSupervisado.metricas.reelsCount ?? 0} promos / reels activos
                </p>
              </div>
              <div className="rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] p-3.5">
                <p className="font-bold text-[#1E56F0]">Clientes Jaku (QR & Reservas)</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {localSupervisado.metricas.qrCanjeados ?? 0} de{' '}
                  {localSupervisado.metricas.qrGenerados ?? 0} QRs canjeados
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  {localSupervisado.metricas.reservasTotal ?? 0} reservas (
                  {localSupervisado.metricas.reservasLlegaron ?? 0} llegaron)
                </p>
              </div>
              <div className="rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] p-3.5">
                <p className="font-bold text-[#1E56F0]">Sistema POS & Ventas</p>
                <p className="mt-1 font-semibold text-[#0B1226]">
                  {formatearMoneda(localSupervisado.metricas.ingresosTotales ?? 0)}
                </p>
                <p className="mt-0.5 text-[11px] text-[#64748B]">
                  {localSupervisado.metricas.ventasCount ?? 0} tickets (
                  {localSupervisado.metricas.ventasJakuCount ?? 0} por QR Jaku)
                </p>
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-xs">
              <p className="font-bold text-[#64748B]">Descripción del local</p>
              <p className="mt-1 leading-relaxed text-[#0B1226]">
                {localSupervisado.descripcion || 'Sin descripción registrada.'}
              </p>
            </div>

            <div className="mt-6 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
              <div className="flex flex-wrap items-center gap-3">
                <Link
                  href={`/local/${localSupervisado.slug}`}
                  target="_blank"
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E56F0] hover:underline"
                >
                  <ExternalLink className="h-4 w-4" />
                  Ver ficha pública en JAKU
                </Link>
                <button
                  type="button"
                  onClick={() => {
                    const nuevo = localSupervisado.estado === 'verificado' ? 'oculto' : 'verificado';
                    void cambiarEstadoRapido(localSupervisado, nuevo);
                  }}
                  className="inline-flex items-center gap-1 text-xs font-semibold text-[#64748B] hover:text-[#0B1226]"
                >
                  {localSupervisado.estado === 'verificado' ? (
                    <>
                      <EyeOff className="h-3.5 w-3.5 text-slate-500" />
                      Ocultar negocio
                    </>
                  ) : (
                    <>
                      <Eye className="h-3.5 w-3.5 text-emerald-600" />
                      Verificar negocio
                    </>
                  )}
                </button>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <BackButton
                  fallbackHref="/admin-sede?tab=negocios"
                  label="Volver"
                  onClick={() =>
                    volverEnPanel(construirUrlSede({ tab: 'negocios' }))
                  }
                />
                <button
                  type="button"
                  onClick={() => {
                    const target = localSupervisado;
                    navegarConHistorial(
                      construirUrlSede({
                        tab: 'negocios',
                        vista: 'editar',
                        id: target.id,
                      })
                    );
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#1E56F0] hover:bg-[#E6F1FF]/60"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar datos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = localSupervisado;
                    volverEnPanel(construirUrlSede({ tab: 'negocios' }));
                    setConfirmandoEliminarId(target.id);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
                <button
                  type="button"
                  onClick={() =>
                    volverEnPanel(construirUrlSede({ tab: 'negocios' }))
                  }
                  className="min-h-[44px] rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8]"
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
