'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import {
  BadgeCheck,
  Building2,
  CalendarCheck2,
  Camera,
  CheckCircle2,
  ClipboardList,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  List,
  Loader2,
  LogOut,
  MapPin,
  Plus,
  QrCode,
  Receipt,
  Search,
  Store,
  Trash2,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { BackButton } from '@/compartido/componentes/BackButton';
import { Logo } from '@/compartido/componentes/Logo';
import type {
  CuentaSistemaResumen,
  EstadoLocal,
  PerfilAdmin,
  SedeOperativa,
} from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import {
  limpiarTokenAdmin,
  obtenerHeadersAuthAdmin,
} from '@/modulos/admin/clienteAuth';
import { FormularioLocalAdmin } from '@/modulos/admin/componentes/FormularioLocalAdmin';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';

interface PropiedadesPanelAdminView {
  perfilAdmin: PerfilAdmin;
  localesIniciales: LocalAdminConMetricas[];
  modoDemo?: boolean;
  alCerrarSesion?: () => void;
}

type PestanaAdmin =
  | 'dashboard'
  | 'sedes'
  | 'negocios'
  | 'administradores'
  | 'auditoria';

const ETIQUETAS_PESTANA_ADMIN: Record<PestanaAdmin, string> = {
  dashboard: 'Dashboard Global',
  sedes: 'Sedes Operativas',
  negocios: 'Supervisión de Negocios',
  administradores: 'Administradores y Cuentas',
  auditoria: 'Auditoría Global',
};

interface SedeOperativaConConteo extends SedeOperativa {
  negociosCount: number;
}

export function PanelAdminView({
  perfilAdmin,
  localesIniciales,
  alCerrarSesion,
}: PropiedadesPanelAdminView) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const historialInternoRef = useRef(0);

  const [modoVistaNegocios, setModoVistaNegocios] = useState<'lista' | 'cuadricula'>('lista');

  const [locales, setLocales] =
    useState<LocalAdminConMetricas[]>(localesIniciales);
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState<'todos' | EstadoLocal>(
    'todos'
  );

  const tabParam = searchParams.get('tab');
  const pestanaActiva: PestanaAdmin =
    tabParam === 'sedes' ||
    tabParam === 'negocios' ||
    tabParam === 'administradores' ||
    tabParam === 'auditoria'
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

  const construirUrlAdmin = useCallback(
    (params: {
      tab?: PestanaAdmin;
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

  const [procesandoId, setProcesandoId] = useState<string | null>(null);
  const [confirmandoEliminarId, setConfirmandoEliminarId] = useState<
    string | null
  >(null);
  const [localAccesoModal, setLocalAccesoModal] =
    useState<LocalAdminConMetricas | null>(null);
  const [accesoNombre, setAccesoNombre] = useState('');
  const [accesoEmail, setAccesoEmail] = useState('');
  const [accesoPassword, setAccesoPassword] = useState('');
  const [guardandoAcceso, setGuardandoAcceso] = useState(false);
  const [accesoMsg, setAccesoMsg] = useState<string | null>(null);
  const [accesoError, setAccesoError] = useState<string | null>(null);

  // Estado de Sedes Operativas (persistentes)
  const [sedesBase, setSedesBase] = useState<SedeOperativa[]>([
    {
      id: 'sede-huamanga-01',
      nombre: 'Huamanga Centro y Alrededores',
      ciudad: 'Ayacucho',
      zona: 'Distrito de Ayacucho, San Juan Bautista, Carmen Alto y Jesús Nazareno',
      adminEmail: 'sede.huamanga@jaku.pe',
      estado: 'activa',
      creado: '2026-01-01T00:00:00.000Z',
    },
  ]);
  const [modalSedeAbierto, setModalSedeAbierto] = useState(false);
  const [nuevaSedeNombre, setNuevaSedeNombre] = useState('');
  const [nuevaSedeCiudad, setNuevaSedeCiudad] = useState('');
  const [nuevaSedeZona, setNuevaSedeZona] = useState('');
  const [nuevaSedeEmail, setNuevaSedeEmail] = useState('');
  const [nuevaSedeAdminNombre, setNuevaSedeAdminNombre] = useState('');
  const [nuevaSedeAdminPass, setNuevaSedeAdminPass] = useState('');
  const [guardandoSede, setGuardandoSede] = useState(false);
  const [errorSede, setErrorSede] = useState<string | null>(null);
  const [msgSede, setMsgSede] = useState<string | null>(null);

  // Estado de Administradores y Cuentas
  const [cuentas, setCuentas] = useState<CuentaSistemaResumen[]>([]);
  const [cargandoCuentas, setCargandoCuentas] = useState(true);
  const [busquedaCuentas, setBusquedaCuentas] = useState('');
  const [filtroRolCuenta, setFiltroRolCuenta] = useState<
    'todos' | 'admin_sede' | 'propietario' | 'superadmin'
  >('todos');
  const [modalCuentaAbierto, setModalCuentaAbierto] = useState(false);
  const [cuentaEditando, setCuentaEditando] =
    useState<CuentaSistemaResumen | null>(null);
  const [cuentaNombre, setCuentaNombre] = useState('');
  const [cuentaEmail, setCuentaEmail] = useState('');
  const [cuentaRol, setCuentaRol] = useState<'admin_sede' | 'superadmin'>('admin_sede');
  const [cuentaSedeId, setCuentaSedeId] = useState('sede-huamanga-01');
  const [cuentaEstado, setCuentaEstado] = useState<'activo' | 'suspendido'>('activo');
  const [cuentaPassword, setCuentaPassword] = useState('');
  const [guardandoCuenta, setGuardandoCuenta] = useState(false);
  const [errorCuenta, setErrorCuenta] = useState<string | null>(null);
  const [msgCuentaGlobal, setMsgCuentaGlobal] = useState<string | null>(null);

  const sedes: SedeOperativaConConteo[] = useMemo(
    () =>
      sedesBase.map((s) => ({
        ...s,
        negociosCount: s.id === 'sede-huamanga-01' ? locales.length : 0,
      })),
    [sedesBase, locales.length]
  );

  const cargarSedesYCuentas = useCallback(async () => {
    setCargandoCuentas(true);
    try {
      const [resSedes, resCuentas] = await Promise.all([
        fetch('/api/v1/admin/sedes', {
          credentials: 'include',
          headers: obtenerHeadersAuthAdmin(),
        }),
        fetch('/api/v1/admin/cuentas', {
          credentials: 'include',
          headers: obtenerHeadersAuthAdmin(),
        }),
      ]);
      if (resSedes.ok) {
        const dataSedes = (await resSedes.json()) as { sedes?: SedeOperativa[] };
        if (dataSedes.sedes && dataSedes.sedes.length > 0) {
          setSedesBase(dataSedes.sedes);
        }
      }
      if (resCuentas.ok) {
        const dataCuentas = (await resCuentas.json()) as {
          cuentas?: CuentaSistemaResumen[];
        };
        if (dataCuentas.cuentas) {
          setCuentas(dataCuentas.cuentas);
        }
      }
    } finally {
      setCargandoCuentas(false);
    }
  }, []);

  useEffect(() => {
    let activo = true;
    const inicializar = async () => {
      try {
        const [resSedes, resCuentas] = await Promise.all([
          fetch('/api/v1/admin/sedes', {
            credentials: 'include',
            headers: obtenerHeadersAuthAdmin(),
          }),
          fetch('/api/v1/admin/cuentas', {
            credentials: 'include',
            headers: obtenerHeadersAuthAdmin(),
          }),
        ]);
        if (!activo) return;
        if (resSedes.ok) {
          const dataSedes = (await resSedes.json()) as { sedes?: SedeOperativa[] };
          if (dataSedes.sedes && dataSedes.sedes.length > 0) {
            setSedesBase(dataSedes.sedes);
          }
        }
        if (resCuentas.ok) {
          const dataCuentas = (await resCuentas.json()) as {
            cuentas?: CuentaSistemaResumen[];
          };
          if (dataCuentas.cuentas) {
            setCuentas(dataCuentas.cuentas);
          }
        }
      } finally {
        if (activo) {
          setCargandoCuentas(false);
        }
      }
    };
    void inicializar();
    return () => {
      activo = false;
    };
  }, []);

  useEffect(() => {
    const manejarEscape = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      if (localAccesoModal) {
        setLocalAccesoModal(null);
        return;
      }
      if (modalSedeAbierto) {
        setModalSedeAbierto(false);
        return;
      }
      if (modalCuentaAbierto) {
        setModalCuentaAbierto(false);
        return;
      }
      if (localSupervisado) {
        volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
      }
    };
    window.addEventListener('keydown', manejarEscape);
    return () => window.removeEventListener('keydown', manejarEscape);
  }, [
    localAccesoModal,
    modalSedeAbierto,
    modalCuentaAbierto,
    localSupervisado,
    volverEnPanel,
    construirUrlAdmin,
  ]);

  // Métricas ejecutivas y de atribución Jaku
  const totalLocales = locales.length;
  const verificados = locales.filter((l) => l.estado === 'verificado').length;
  const borradores = locales.filter((l) => l.estado === 'borrador').length;
  const totalVistas = locales.reduce((acc, l) => acc + l.metricas.vistas, 0);
  const totalQrsGenerados = locales.reduce(
    (acc, l) => acc + (l.metricas.qrGenerados ?? 0),
    0
  );
  const totalQrsCanjeados = locales.reduce(
    (acc, l) => acc + (l.metricas.qrCanjeados ?? 0),
    0
  );
  const totalReservas = locales.reduce(
    (acc, l) => acc + (l.metricas.reservasTotal ?? 0),
    0
  );
  const totalReservasLlegaron = locales.reduce(
    (acc, l) => acc + (l.metricas.reservasLlegaron ?? 0),
    0
  );
  const totalVentas = locales.reduce(
    (acc, l) => acc + (l.metricas.ventasCount ?? 0),
    0
  );
  const totalVentasJaku = locales.reduce(
    (acc, l) => acc + (l.metricas.ventasJakuCount ?? 0),
    0
  );
  const ingresosTotalesPlataforma = locales.reduce(
    (acc, l) => acc + (l.metricas.ingresosTotales ?? 0),
    0
  );
  const totalFotosSubidas = locales.reduce(
    (acc, l) => acc + (l.metricas.fotosSubidas ?? l.fotos.length),
    0
  );
  const totalProductosCarta = locales.reduce(
    (acc, l) => acc + (l.metricas.productosCount ?? 0),
    0
  );
  const totalPromos = locales.reduce(
    (acc, l) => acc + (l.metricas.reelsCount ?? 0),
    0
  );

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

  const cerrarSesion = async () => {
    limpiarTokenAdmin();
    await fetch('/api/v1/admin/logout', {
      method: 'POST',
      credentials: 'include',
    });
    if (alCerrarSesion) {
      alCerrarSesion();
      return;
    }
    router.replace('/acceso');
    router.refresh();
  };

  const cambiarEstadoRapido = async (
    local: LocalAdminConMetricas,
    nuevoEstado: EstadoLocal
  ) => {
    setProcesandoId(local.id);
    try {
      const res = await fetch(`/api/v1/admin/locales/${local.id}`, {
        method: 'PATCH',
        headers: obtenerHeadersAuthAdmin({
          'Content-Type': 'application/json',
        }),
        credentials: 'include',
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (res.status === 401 || res.status === 403) {
        limpiarTokenAdmin();
        alCerrarSesion?.();
        return;
      }
      const data = (await res.json()) as { local?: LocalAdminConMetricas };
      if (res.ok && data.local) {
        setLocales((prev) =>
          prev.map((item) => (item.id === local.id ? data.local! : item))
        );
      }
    } finally {
      setProcesandoId(null);
    }
  };

  const eliminarLocal = async (local: LocalAdminConMetricas) => {
    setProcesandoId(local.id);
    try {
      const res = await fetch(`/api/v1/admin/locales/${local.id}`, {
        method: 'DELETE',
        headers: obtenerHeadersAuthAdmin(),
        credentials: 'include',
      });
      if (res.ok) {
        setLocales((prev) => prev.filter((item) => item.id !== local.id));
        setConfirmandoEliminarId(null);
        if (localSupervisado?.id === local.id) {
          volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
        }
      }
    } finally {
      setProcesandoId(null);
    }
  };

  const abrirModalAcceso = (local: LocalAdminConMetricas) => {
    setLocalAccesoModal(local);
    setAccesoNombre(`Encargado ${local.nombre}`);
    setAccesoEmail(`contacto@${local.slug}.pe`);
    setAccesoPassword('');
    setAccesoMsg(null);
    setAccesoError(null);
  };

  const guardarAccesoIndependiente = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!localAccesoModal) return;
    setGuardandoAcceso(true);
    setAccesoError(null);
    setAccesoMsg(null);

    try {
      const res = await fetch('/api/v1/admin/negocios/acceso', {
        method: 'POST',
        headers: obtenerHeadersAuthAdmin({
          'Content-Type': 'application/json',
        }),
        credentials: 'include',
        body: JSON.stringify({
          local_id: localAccesoModal.id,
          nombre: accesoNombre.trim(),
          email: accesoEmail.trim(),
          password: accesoPassword,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        error?: { mensaje?: string };
      };

      if (!res.ok || !data.ok) {
        setAccesoError(
          data.error?.mensaje ?? 'No se pudo asignar el acceso independiente.'
        );
        return;
      }

      setAccesoMsg(
        'Credenciales independientes generadas con éxito para este negocio.'
      );
      void cargarSedesYCuentas();
      setTimeout(() => {
        setLocalAccesoModal(null);
      }, 1200);
    } catch {
      setAccesoError('Ocurrió un error al guardar el acceso.');
    } finally {
      setGuardandoAcceso(false);
    }
  };

  const manejarCrearNuevaSede = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nuevaSedeNombre.trim() || !nuevaSedeCiudad.trim()) return;
    setGuardandoSede(true);
    setErrorSede(null);
    setMsgSede(null);

    try {
      const res = await fetch('/api/v1/admin/sedes', {
        method: 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          nombre: nuevaSedeNombre.trim(),
          ciudad: nuevaSedeCiudad.trim(),
          zona: nuevaSedeZona.trim() || 'Cobertura Distrital',
          adminEmail: nuevaSedeEmail.trim(),
          adminNombre: nuevaSedeAdminNombre.trim() || undefined,
          adminPassword: nuevaSedeAdminPass.trim() || undefined,
        }),
      });
      const data = (await res.json()) as {
        sede?: SedeOperativa;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.sede) {
        setErrorSede(data.error?.mensaje ?? 'No se pudo crear la sede.');
        return;
      }

      setMsgSede(`Sede "${data.sede.nombre}" creada y guardada correctamente.`);
      await cargarSedesYCuentas();
      setTimeout(() => {
        setModalSedeAbierto(false);
        setMsgSede(null);
        setNuevaSedeNombre('');
        setNuevaSedeCiudad('');
        setNuevaSedeZona('');
        setNuevaSedeEmail('');
        setNuevaSedeAdminNombre('');
        setNuevaSedeAdminPass('');
      }, 1000);
    } catch {
      setErrorSede('Error de conexión al guardar la sede.');
    } finally {
      setGuardandoSede(false);
    }
  };

  const alternarEstadoSede = async (sede: SedeOperativaConConteo) => {
    const nuevoEstado = sede.estado === 'activa' ? 'suspendida' : 'activa';
    const res = await fetch(`/api/v1/admin/sedes/${sede.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ estado: nuevoEstado }),
    });
    if (res.ok) {
      await cargarSedesYCuentas();
    }
  };

  const abrirModalNuevaCuenta = () => {
    setCuentaEditando(null);
    setCuentaNombre('');
    setCuentaEmail('');
    setCuentaRol('admin_sede');
    setCuentaSedeId(sedes[0]?.id ?? 'sede-huamanga-01');
    setCuentaEstado('activo');
    setCuentaPassword('');
    setErrorCuenta(null);
    setModalCuentaAbierto(true);
  };

  const abrirModalEditarCuenta = (c: CuentaSistemaResumen) => {
    setCuentaEditando(c);
    setCuentaNombre(c.nombre);
    setCuentaEmail(c.email);
    setCuentaRol(
      c.rol === 'superadmin' || c.rol === 'admin' ? 'superadmin' : 'admin_sede'
    );
    setCuentaSedeId(c.sedeId ?? sedes[0]?.id ?? 'sede-huamanga-01');
    setCuentaEstado(c.estado);
    setCuentaPassword('');
    setErrorCuenta(null);
    setModalCuentaAbierto(true);
  };

  const guardarCuentaSistema = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorCuenta(null);
    setGuardandoCuenta(true);
    try {
      if (cuentaEditando) {
        const payload: Record<string, unknown> = {
          nombre: cuentaNombre.trim(),
          estado: cuentaEstado,
          ...(cuentaPassword.trim() ? { password: cuentaPassword } : {}),
        };
        if (cuentaEditando.rol !== 'propietario') {
          payload.rol = cuentaRol;
          payload.sedeId = cuentaRol === 'admin_sede' ? cuentaSedeId : null;
        }
        const res = await fetch(`/api/v1/admin/cuentas/${cuentaEditando.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
          body: JSON.stringify(payload),
        });
        const data = (await res.json()) as { error?: { mensaje?: string } };
        if (!res.ok) {
          setErrorCuenta(data.error?.mensaje ?? 'No se pudo actualizar la cuenta.');
          return;
        }
        setMsgCuentaGlobal(`Cuenta ${cuentaEditando.email} actualizada.`);
      } else {
        const res = await fetch('/api/v1/admin/cuentas', {
          method: 'POST',
          credentials: 'include',
          headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            nombre: cuentaNombre.trim(),
            email: cuentaEmail.trim(),
            password: cuentaPassword,
            rol: cuentaRol,
            sedeId: cuentaRol === 'admin_sede' ? cuentaSedeId : null,
          }),
        });
        const data = (await res.json()) as { error?: { mensaje?: string } };
        if (!res.ok) {
          setErrorCuenta(data.error?.mensaje ?? 'No se pudo crear la cuenta.');
          return;
        }
        setMsgCuentaGlobal(`Cuenta ${cuentaEmail.trim()} creada correctamente.`);
      }
      setModalCuentaAbierto(false);
      await cargarSedesYCuentas();
    } catch {
      setErrorCuenta('Error de conexión al guardar la cuenta.');
    } finally {
      setGuardandoCuenta(false);
    }
  };

  const alternarEstadoCuentaRapido = async (c: CuentaSistemaResumen) => {
    const nuevoEstado = c.estado === 'activo' ? 'suspendido' : 'activo';
    const res = await fetch(`/api/v1/admin/cuentas/${c.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuthAdmin({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ estado: nuevoEstado }),
    });
    if (res.ok) {
      setMsgCuentaGlobal(
        `${c.email} fue marcado como ${nuevoEstado}.`
      );
      await cargarSedesYCuentas();
    }
  };

  const cuentasFiltradas = useMemo(() => {
    const q = busquedaCuentas.trim().toLowerCase();
    return cuentas.filter((c) => {
      const okRol =
        filtroRolCuenta === 'todos' ||
        (filtroRolCuenta === 'superadmin'
          ? c.rol === 'superadmin' || c.rol === 'admin'
          : c.rol === filtroRolCuenta);
      const okQ =
        q === '' ||
        c.nombre.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        (c.localNombre ?? '').toLowerCase().includes(q) ||
        (c.sedeNombre ?? '').toLowerCase().includes(q);
      return okRol && okQ;
    });
  }, [cuentas, busquedaCuentas, filtroRolCuenta]);

  const formatearPresupuestoLimpio = (rango: number, precio: number) => {
    const etiqueta =
      rango === 1 ? 'Económico' : rango === 2 ? 'Intermedio' : 'Especial';
    return `${etiqueta} · ${formatearMoneda(precio)}`;
  };

  return (
    <main className="min-h-screen bg-[#F8FAFC] pb-16">
      {/* Encabezado Superior del Super Admin */}
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 shadow-xs backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <Logo variant="claro" imgClassName="h-8 w-auto object-contain sm:h-9" />
            <div className="border-l border-slate-200 pl-3">
              <div className="flex items-center gap-2">
                <span className="font-display text-sm font-extrabold text-[#0B1226] sm:text-base">
                  Panel Super Admin
                </span>
                <span className="rounded-full bg-[#E6F1FF] px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-[#1E56F0]">
                  Global
                </span>
              </div>
              <p className="text-xs text-[#64748B]">
                Conectado como {perfilAdmin.nombre} ({perfilAdmin.rol})
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2.5">
            <Link
              href="/explorar"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#0B1226] transition hover:bg-slate-50"
            >
              <ExternalLink className="h-3.5 w-3.5 text-[#1E56F0]" />
              Catálogo público
            </Link>
            <button
              type="button"
              onClick={cerrarSesion}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 transition hover:bg-rose-100"
            >
              <LogOut className="h-3.5 w-3.5" />
              Salir
            </button>
          </div>
        </div>
      </header>

      {/* Navegación Modular por Pestañas del Super Admin */}
      <div className="border-b border-slate-200 bg-white">
        <div className="mx-auto max-w-7xl px-4 sm:px-6">
          <nav className="flex gap-6 overflow-x-auto" aria-label="Módulos Super Admin">
            {[
              { id: 'dashboard' as const, etiqueta: 'Dashboard Global', icono: LayoutDashboard },
              { id: 'sedes' as const, etiqueta: 'Sedes Operativas', icono: Building2 },
              { id: 'negocios' as const, etiqueta: 'Supervisión de Negocios', icono: Store },
              { id: 'administradores' as const, etiqueta: 'Administradores y Cuentas', icono: Users },
              { id: 'auditoria' as const, etiqueta: 'Auditoría Global', icono: ClipboardList },
            ].map((tab) => {
              const Icono = tab.icono;
              const activo = pestanaActiva === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    if (tab.id !== pestanaActiva || mostrandoFormulario) {
                      navegarConHistorial(construirUrlAdmin({ tab: tab.id }));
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

      <div className="mx-auto max-w-7xl px-4 pt-6 sm:px-6">
        {(pestanaActiva !== 'dashboard' || mostrandoFormulario) && (
          <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3 shadow-xs">
            <div className="flex flex-wrap items-center gap-3">
              <BackButton
                fallbackHref="/admin"
                label="Volver"
                onClick={() =>
                  volverEnPanel(
                    mostrandoFormulario
                      ? construirUrlAdmin({ tab: 'negocios' })
                      : construirUrlAdmin({ tab: 'dashboard' })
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
                    navegarConHistorial(construirUrlAdmin({ tab: 'dashboard' }))
                  }
                  className="font-semibold text-[#1E56F0] hover:underline"
                >
                  Panel
                </button>
                <span aria-hidden="true">&gt;</span>
                {mostrandoFormulario ? (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        navegarConHistorial(construirUrlAdmin({ tab: 'negocios' }))
                      }
                      className="font-semibold text-[#1E56F0] hover:underline"
                    >
                      Supervisión de Negocios
                    </button>
                    <span aria-hidden="true">&gt;</span>
                    <span className="font-semibold text-[#0B1226]">
                      {localEditando
                        ? `Editar: ${localEditando.nombre}`
                        : 'Nuevo negocio'}
                    </span>
                  </>
                ) : (
                  <span className="font-semibold text-[#0B1226]">
                    {ETIQUETAS_PESTANA_ADMIN[pestanaActiva]}
                  </span>
                )}
              </nav>
            </div>
          </div>
        )}
        {/* ========================================================================= */}
        {/* PESTAÑA 1: DASHBOARD GLOBAL */}
        {/* ========================================================================= */}
        {pestanaActiva === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Sedes Activas
                  </span>
                  <Building2 className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {sedes.length}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Sedes regionales operativas</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Negocios en Plataforma
                  </span>
                  <Store className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {totalLocales}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Locales registrados</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Locales Verificados
                  </span>
                  <CheckCircle2 className="h-5 w-5 text-emerald-600" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {verificados}
                </p>
                <p className="mt-1 text-xs text-emerald-600 font-medium">Publicados en el catálogo</p>
              </div>

              <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#64748B]">
                    Interacciones Totales
                  </span>
                  <TrendingUp className="h-5 w-5 text-[#FF5A0F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {totalVistas}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">Vistas y consultas</p>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Clientes por QR Jaku
                  </span>
                  <QrCode className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {totalQrsCanjeados}{' '}
                  <span className="text-sm font-semibold text-[#64748B]">
                    / {totalQrsGenerados} emitidos
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  QRs de promo canjeados en local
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
                  {totalReservas}{' '}
                  <span className="text-sm font-semibold text-emerald-700">
                    ({totalReservasLlegaron} llegaron)
                  </span>
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  Asistencia verificada con QR
                </p>
              </div>

              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Ventas POS Registradas
                  </span>
                  <Receipt className="h-5 w-5 text-[#FF5A0F]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {formatearMoneda(ingresosTotalesPlataforma)}
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {totalVentas} tickets ({totalVentasJaku} por QR Jaku)
                </p>
              </div>

              <div className="rounded-2xl border border-[#D5E5FF] bg-[#F8FAFC] p-5 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#1E56F0]">
                    Galería y Oferta Digital
                  </span>
                  <Camera className="h-5 w-5 text-[#1E56F0]" />
                </div>
                <p className="mt-3 font-display text-2xl font-extrabold text-[#0B1226]">
                  {totalFotosSubidas} fotos
                </p>
                <p className="mt-1 text-xs text-[#64748B]">
                  {totalProductosCarta} platos/servicios · {totalPromos} promos
                </p>
              </div>
            </div>

            <div className="grid gap-6 lg:grid-cols-12">
              <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-8">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-lg font-bold text-[#0B1226]">
                      Red de Sedes Operativas JAKU
                    </h2>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Monitoreo descentralizado de sedes regionales.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      navegarConHistorial(construirUrlAdmin({ tab: 'sedes' }))
                    }
                    className="text-xs font-semibold text-[#1E56F0] hover:underline"
                  >
                    Gestionar sedes →
                  </button>
                </div>

                <div className="mt-5 space-y-3">
                  {sedes.map((s) => (
                    <div
                      key={s.id}
                      className="flex flex-col gap-3 rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-sm sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex items-center gap-3">
                        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-[#E6F1FF] text-[#1E56F0] font-bold">
                          {s.ciudad.slice(0, 3).toUpperCase()}
                        </div>
                        <div>
                          <p className="font-bold text-[#0B1226]">{s.nombre}</p>
                          <p className="text-xs text-[#64748B]">
                            {s.ciudad} · {s.zona} · {s.negociosCount} negocios supervisados
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3">
                        <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-bold text-emerald-700">
                          {s.estado}
                        </span>
                        {s.id === 'sede-huamanga-01' ? (
                          <Link
                            href="/admin-sede"
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                          >
                            Ver panel sede
                          </Link>
                        ) : (
                          <button
                            type="button"
                            onClick={() =>
                              navegarConHistorial(construirUrlAdmin({ tab: 'negocios' }))
                            }
                            className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                          >
                            Ver negocios
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-6 shadow-xs lg:col-span-4">
                <div>
                  <h3 className="font-display text-base font-bold text-[#0B1226]">
                    Supervisión Ejecutiva
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[#64748B]">
                    El Super Admin supervisa establecimientos, aprueba solicitudes y
                    asigna credenciales a propietarios independientes sin necesidad de
                    manipular directamente las recetas o platos del local.
                  </p>
                </div>

                <div className="mt-6 flex flex-col gap-2.5">
                  <button
                    type="button"
                    onClick={() =>
                      navegarConHistorial(construirUrlAdmin({ tab: 'negocios' }))
                    }
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1640B8]"
                  >
                    Abrir supervisión de negocios
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      navegarConHistorial(construirUrlAdmin({ tab: 'sedes' }))
                    }
                    className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                  >
                    + Crear nueva sede
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 2: SEDES OPERATIVAS */}
        {/* ========================================================================= */}
        {pestanaActiva === 'sedes' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1226]">
                  Sedes Operativas de JAKU
                </h2>
                <p className="text-xs text-[#64748B]">
                  Administración descentralizada por provincias y ciudades.
                </p>
              </div>

              <button
                type="button"
                onClick={() => setModalSedeAbierto(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2.5 text-xs font-semibold text-white shadow-xs hover:bg-[#1640B8]"
              >
                <Plus className="h-4 w-4" />
                Nueva Sede Operativa
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              {sedes.map((s) => (
                <div
                  key={s.id}
                  className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="rounded-lg bg-[#E6F1FF] px-2.5 py-1 text-xs font-bold text-[#1E56F0]">
                        {s.ciudad}
                      </span>
                      <span className="rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-bold text-emerald-700">
                        {s.estado}
                      </span>
                    </div>
                    <h3 className="mt-3 font-display text-lg font-bold text-[#0B1226]">
                      {s.nombre}
                    </h3>
                    <p className="mt-1 text-xs text-[#64748B]">
                      Zona: {s.zona}
                    </p>
                    <p className="mt-0.5 text-xs text-[#64748B]">
                      Administrador asignado: <strong>{s.adminEmail}</strong>
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between border-t border-slate-100 pt-4">
                    <span className="text-xs font-semibold tabular-nums text-[#0B1226]">
                      {s.negociosCount} negocios en jurisdicción
                    </span>
                    <div className="flex items-center gap-2">
                      {s.id !== 'sede-huamanga-01' && (
                        <button
                          type="button"
                          onClick={() => void alternarEstadoSede(s)}
                          className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
                        >
                          {s.estado === 'activa' ? 'Suspender' : 'Activar'}
                        </button>
                      )}
                      {s.id === 'sede-huamanga-01' ? (
                        <Link
                          href="/admin-sede"
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#0B1226] hover:bg-slate-200"
                        >
                          <ExternalLink className="h-3 w-3" />
                          Supervisar sede
                        </Link>
                      ) : (
                        <button
                          type="button"
                          onClick={() =>
                            navegarConHistorial(construirUrlAdmin({ tab: 'negocios' }))
                          }
                          className="inline-flex items-center gap-1 rounded-xl bg-slate-100 px-3 py-1.5 text-xs font-semibold text-[#0B1226] hover:bg-slate-200"
                        >
                          Ver negocios
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 3: SUPERVISIÓN DE NEGOCIOS */}
        {/* ========================================================================= */}
        {pestanaActiva === 'negocios' && (
          <div className="space-y-5">
            {mostrandoFormulario ? (
              <FormularioLocalAdmin
                localInicial={localEditando}
                alCancelar={() => {
                  volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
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
                  volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
                }}
              />
            ) : (
              <>
                <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-xs sm:flex-row sm:items-center sm:justify-between">
                  <div className="flex flex-1 flex-wrap gap-2">
                    <div className="relative min-w-[220px] flex-1" suppressHydrationWarning>
                      <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                      <input
                        type="text"
                        autoComplete="off"
                        spellCheck={false}
                        placeholder="Buscar por nombre, categoría o dirección..."
                        value={busqueda}
                        onChange={(e) => setBusqueda(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#1E56F0]"
                        suppressHydrationWarning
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
                      <option value="verificado">Verificados ({verificados})</option>
                      <option value="borrador">Borradores ({borradores})</option>
                      <option value="oculto">Ocultos</option>
                    </select>

                    {/* Alternador de Vista (Cuadrícula o Lista) */}
                    <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                      <button
                        type="button"
                        onClick={() => setModoVistaNegocios('lista')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          modoVistaNegocios === 'lista'
                            ? 'bg-white text-[#1E56F0] shadow-xs'
                            : 'text-[#64748B] hover:text-[#0B1226]'
                        }`}
                        title="Vista Lista"
                      >
                        <List className="h-3.5 w-3.5" />
                        Lista
                      </button>
                      <button
                        type="button"
                        onClick={() => setModoVistaNegocios('cuadricula')}
                        className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold transition ${
                          modoVistaNegocios === 'cuadricula'
                            ? 'bg-white text-[#1E56F0] shadow-xs'
                            : 'text-[#64748B] hover:text-[#0B1226]'
                        }`}
                        title="Vista Cuadrícula"
                      >
                        <LayoutGrid className="h-3.5 w-3.5" />
                        Cuadrícula
                      </button>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      navegarConHistorial(
                        construirUrlAdmin({ tab: 'negocios', vista: 'crear' })
                      )
                    }
                    className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2.5 text-sm font-semibold text-white shadow-xs hover:bg-[#1640B8]"
                  >
                    <Plus className="h-4 w-4" />
                    Registrar nuevo negocio
                  </button>
                </div>

                {/* VISTA 1: CUADRÍCULA (TARJETAS) */}
                {modoVistaNegocios === 'cuadricula' ? (
                  <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {localesFiltrados.length === 0 ? (
                      <div className="col-span-full rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-[#64748B]">
                        No hay locales que coincidan con la búsqueda.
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
                                    : local.estado === 'borrador'
                                      ? 'bg-amber-50 text-amber-700'
                                      : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {local.estado}
                              </span>
                            </div>

                            <button
                              type="button"
                              onClick={() =>
                                navegarConHistorial(
                                  construirUrlAdmin({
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
                                    construirUrlAdmin({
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
                                onClick={() => void cambiarEstadoRapido(local, local.estado === 'verificado' ? 'oculto' : 'verificado')}
                                title={local.estado === 'verificado' ? 'Ocultar' : 'Publicar'}
                                className="rounded-xl border border-slate-200 p-2 text-[#0B1226] hover:bg-slate-50"
                              >
                                {local.estado === 'verificado' ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-emerald-600" />}
                              </button>

                              <button
                                type="button"
                                onClick={() => abrirModalAcceso(local)}
                                title="Credenciales de negocio"
                                className="rounded-xl border border-slate-200 p-2 text-amber-600 hover:bg-amber-50"
                              >
                                <KeyRound className="h-3.5 w-3.5" />
                              </button>

                              <button
                                type="button"
                                onClick={() =>
                                  navegarConHistorial(
                                    construirUrlAdmin({
                                      tab: 'negocios',
                                      vista: 'editar',
                                      id: local.id,
                                    })
                                  )
                                }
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
                                No hay locales que coincidan con la búsqueda.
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
                                        construirUrlAdmin({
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
                                        : local.estado === 'borrador'
                                          ? 'bg-amber-50 text-amber-700'
                                          : 'bg-slate-100 text-slate-600'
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
                                          construirUrlAdmin({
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
                                          void cambiarEstadoRapido(
                                            local,
                                            'verificado'
                                          )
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
                                      onClick={() => abrirModalAcceso(local)}
                                      title="Asignar o restablecer credenciales de propietario"
                                      className="rounded-lg border border-slate-200 bg-white p-1.5 text-amber-600 hover:bg-amber-50"
                                    >
                                      <KeyRound className="h-4 w-4" />
                                    </button>

                                    <button
                                      type="button"
                                      onClick={() =>
                                        navegarConHistorial(
                                          construirUrlAdmin({
                                            tab: 'negocios',
                                            vista: 'editar',
                                            id: local.id,
                                          })
                                        )
                                      }
                                      title="Editar datos básicos"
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
                                        title="Eliminar establecimiento"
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
        {/* PESTAÑA 4: ADMINISTRADORES Y CUENTAS */}
        {/* ========================================================================= */}
        {pestanaActiva === 'administradores' && (
          <div className="space-y-5">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="font-display text-xl font-bold text-[#0B1226]">
                  Administradores y Cuentas de Negocios
                </h2>
                <p className="text-xs text-[#64748B]">
                  Crea administradores de sede, asigna jurisdicciones, cambia contraseñas o suspende accesos.
                </p>
              </div>
              <button
                type="button"
                onClick={abrirModalNuevaCuenta}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2.5 text-xs font-semibold text-white hover:bg-[#1640B8]"
              >
                <Plus className="h-4 w-4" />
                Nuevo Admin de Sede
              </button>
            </div>

            {msgCuentaGlobal && (
              <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-semibold text-emerald-800">
                <span>{msgCuentaGlobal}</span>
                <button
                  type="button"
                  onClick={() => setMsgCuentaGlobal(null)}
                  className="rounded-lg p-1 text-emerald-700 hover:bg-emerald-100"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            <div className="flex flex-col gap-3 rounded-2xl border border-slate-200 bg-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="relative min-w-[220px] flex-1" suppressHydrationWarning>
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  autoComplete="off"
                  spellCheck={false}
                  placeholder="Buscar por nombre, correo, sede o negocio..."
                  value={busquedaCuentas}
                  onChange={(e) => setBusquedaCuentas(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 py-2 pl-9 pr-3 text-sm text-slate-900 outline-none focus:border-[#1E56F0]"
                  suppressHydrationWarning
                />
              </div>

              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'todos' as const, label: `Todas (${cuentas.length})` },
                  {
                    id: 'superadmin' as const,
                    label: 'Super Admin',
                  },
                  {
                    id: 'admin_sede' as const,
                    label: 'Admin de Sede',
                  },
                  {
                    id: 'propietario' as const,
                    label: 'Propietarios',
                  },
                ].map((f) => (
                  <button
                    key={f.id}
                    type="button"
                    onClick={() => setFiltroRolCuenta(f.id)}
                    className={`rounded-xl px-3 py-1.5 text-xs font-semibold tabular-nums transition ${
                      filtroRolCuenta === f.id
                        ? 'bg-[#1E56F0] text-white'
                        : 'bg-slate-100 text-[#475569] hover:text-[#0B1226]'
                    }`}
                  >
                    {f.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
                    <tr>
                      <th className="px-4 py-3">Usuario</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3">Alcance / Negocio</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {cargandoCuentas ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-xs text-slate-500"
                        >
                          Cargando cuentas administrativas y propietarios...
                        </td>
                      </tr>
                    ) : cuentasFiltradas.length === 0 ? (
                      <tr>
                        <td
                          colSpan={5}
                          className="px-4 py-10 text-center text-xs text-slate-500"
                        >
                          No hay cuentas que coincidan con el filtro.
                        </td>
                      </tr>
                    ) : (
                      cuentasFiltradas.map((c) => {
                        const etiquetaRol =
                          c.rol === 'superadmin' || c.rol === 'admin'
                            ? 'Super Admin'
                            : c.rol === 'admin_sede'
                              ? 'Admin Sede'
                              : 'Propietario';
                        return (
                          <tr key={c.id} className="hover:bg-slate-50/70">
                            <td className="px-4 py-3">
                              <p className="font-semibold text-[#0B1226]">{c.nombre}</p>
                              <p className="text-xs text-[#64748B]">{c.email}</p>
                            </td>
                            <td className="px-4 py-3">
                              <span
                                className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                  c.rol === 'superadmin' || c.rol === 'admin'
                                    ? 'bg-blue-50 text-[#1E56F0]'
                                    : c.rol === 'admin_sede'
                                      ? 'bg-emerald-50 text-emerald-700'
                                      : 'bg-amber-50 text-amber-700'
                                }`}
                              >
                                {etiquetaRol}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-xs text-[#475569]">
                              {c.rol === 'superadmin' || c.rol === 'admin'
                                ? 'Control global de JAKU'
                                : c.rol === 'admin_sede'
                                  ? c.sedeNombre ?? 'Sede sin asignar'
                                  : c.localNombre ?? 'Negocio vinculado'}
                            </td>
                            <td className="px-4 py-3 text-xs font-semibold">
                              <span
                                className={
                                  c.estado === 'activo'
                                    ? 'text-emerald-700'
                                    : 'text-rose-600'
                                }
                              >
                                {c.estado === 'activo' ? 'Activo' : 'Suspendido'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right">
                              <div className="flex justify-end gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => abrirModalEditarCuenta(c)}
                                  className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#1E56F0] hover:bg-blue-50"
                                >
                                  Editar / Clave
                                </button>
                                {c.id !== perfilAdmin.id && (
                                  <button
                                    type="button"
                                    onClick={() => void alternarEstadoCuentaRapido(c)}
                                    className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                                  >
                                    {c.estado === 'activo' ? 'Suspender' : 'Activar'}
                                  </button>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================================= */}
        {/* PESTAÑA 5: AUDITORÍA GLOBAL */}
        {/* ========================================================================= */}
        {pestanaActiva === 'auditoria' && (
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-xs">
            <h2 className="font-display text-lg font-bold text-[#0B1226]">
              Registro de Auditoría Global (Append-Only)
            </h2>
            <p className="mt-0.5 text-xs text-[#64748B]">
              Trazabilidad inmutable de accesos y acciones críticas en JAKU.
            </p>

            <div className="mt-6 space-y-3">
              <div className="flex items-center justify-between rounded-xl border border-slate-100 bg-[#F8FAFC] p-4 text-xs">
                <div>
                  <p className="font-semibold text-[#0B1226]">
                    Acceso de Super Admin verificado
                  </p>
                  <p className="text-[#64748B]">
                    Sesión iniciada correctamente por {perfilAdmin.nombre} ({perfilAdmin.rol})
                  </p>
                </div>
                <span className="font-mono text-[11px] text-[#64748B]">
                  Registro UTC reciente
                </span>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ========================================================================= */}
      {/* MODAL PARA CREAR O EDITAR CUENTA DE ADMIN SEDE / PROPIETARIO */}
      {/* ========================================================================= */}
      {modalCuentaAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#D5E5FF] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
                  Super Admin · Cuentas y Roles
                </span>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
                  {cuentaEditando ? 'Editar cuenta' : 'Nuevo Admin de Sede'}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  {cuentaEditando
                    ? cuentaEditando.email
                    : 'Crea credenciales de acceso inmediato para una sede operativa.'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalCuentaAbierto(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B1226]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorCuenta && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs text-rose-700">
                {errorCuenta}
              </div>
            )}

            <form onSubmit={(e) => void guardarCuentaSistema(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Nombre completo
                </label>
                <input
                  type="text"
                  required
                  value={cuentaNombre}
                  onChange={(e) => setCuentaNombre(e.target.value)}
                  placeholder="Ej. Carlos Quispe"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              {!cuentaEditando && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Correo electrónico
                  </label>
                  <input
                    type="email"
                    required
                    value={cuentaEmail}
                    onChange={(e) => setCuentaEmail(e.target.value)}
                    placeholder="admin.huanta@jaku.pe"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>
              )}

              {(!cuentaEditando || cuentaEditando.rol !== 'propietario') && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Rol administrativo
                    </label>
                    <select
                      value={cuentaRol}
                      onChange={(e) =>
                        setCuentaRol(e.target.value as 'admin_sede' | 'superadmin')
                      }
                      className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1226]"
                    >
                      <option value="admin_sede">Administrador de Sede</option>
                      <option value="superadmin">Super Admin (Global)</option>
                    </select>
                  </div>

                  {cuentaRol === 'admin_sede' && (
                    <div>
                      <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                        Sede asignada
                      </label>
                      <select
                        value={cuentaSedeId}
                        onChange={(e) => setCuentaSedeId(e.target.value)}
                        className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1226]"
                      >
                        {sedes.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.nombre} ({s.ciudad})
                          </option>
                        ))}
                      </select>
                    </div>
                  )}
                </>
              )}

              {cuentaEditando && (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Estado de la cuenta
                  </label>
                  <select
                    value={cuentaEstado}
                    onChange={(e) =>
                      setCuentaEstado(e.target.value as 'activo' | 'suspendido')
                    }
                    className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-[#0B1226]"
                  >
                    <option value="activo">Activo</option>
                    <option value="suspendido">Suspendido</option>
                  </select>
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  {cuentaEditando
                    ? 'Nueva contraseña (opcional, mín. 8 caracteres)'
                    : 'Contraseña inicial (mín. 8 caracteres)'}
                </label>
                <input
                  type="password"
                  required={!cuentaEditando}
                  minLength={8}
                  value={cuentaPassword}
                  onChange={(e) => setCuentaPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-3">
                <button
                  type="button"
                  onClick={() => setModalCuentaAbierto(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#64748B]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoCuenta}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8] disabled:opacity-60"
                >
                  {guardandoCuenta && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  {cuentaEditando ? 'Guardar cambios' : 'Crear cuenta'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL PARA CREAR NUEVA SEDE OPERATIVA (SUPER ADMIN) */}
      {/* ========================================================================= */}
      {modalSedeAbierto && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-3xl border border-[#D5E5FF] bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
                  Super Admin · Gestión Regional
                </span>
                <h2 className="mt-1 font-display text-xl font-bold text-[#0B1226]">
                  Nueva Sede Operativa
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Crea una nueva jurisdicción de JAKU y opcionalmente genera su acceso de Admin de Sede.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setModalSedeAbierto(false)}
                className="rounded-xl p-1 text-slate-400 hover:bg-slate-100 hover:text-[#0B1226]"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {errorSede && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2 text-xs font-semibold text-rose-700">
                {errorSede}
              </div>
            )}
            {msgSede && (
              <div className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800">
                {msgSede}
              </div>
            )}

            <form onSubmit={(e) => void manejarCrearNuevaSede(e)} className="mt-4 space-y-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Nombre de la sede
                </label>
                <input
                  type="text"
                  required
                  value={nuevaSedeNombre}
                  onChange={(e) => setNuevaSedeNombre(e.target.value)}
                  placeholder="Ej. Sede Huanta Centro y Valle"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Ciudad / Provincia
                </label>
                <input
                  type="text"
                  required
                  value={nuevaSedeCiudad}
                  onChange={(e) => setNuevaSedeCiudad(e.target.value)}
                  placeholder="Ej. Huanta, Ayacucho"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Zona de cobertura
                </label>
                <input
                  type="text"
                  value={nuevaSedeZona}
                  onChange={(e) => setNuevaSedeZona(e.target.value)}
                  placeholder="Ej. Distrito de Huanta, Luricocha e Iguaín"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Correo del Administrador de Sede
                </label>
                <input
                  type="email"
                  required
                  value={nuevaSedeEmail}
                  onChange={(e) => setNuevaSedeEmail(e.target.value)}
                  placeholder="admin.huanta@jaku.pe"
                  className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                />
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Nombre del Admin (opcional)
                  </label>
                  <input
                    type="text"
                    value={nuevaSedeAdminNombre}
                    onChange={(e) => setNuevaSedeAdminNombre(e.target.value)}
                    placeholder="Admin Huanta"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Contraseña inicial (opcional)
                  </label>
                  <input
                    type="password"
                    minLength={8}
                    value={nuevaSedeAdminPass}
                    onChange={(e) => setNuevaSedeAdminPass(e.target.value)}
                    placeholder="Mín. 8 caracteres"
                    className="w-full rounded-xl border border-slate-200 px-3.5 py-2 text-sm text-[#0B1226] outline-none focus:border-[#1E56F0]"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2.5 pt-3 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setModalSedeAbierto(false)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#64748B] hover:bg-slate-50"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoSede}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-[#1640B8] disabled:opacity-60"
                >
                  {guardandoSede && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                  Guardar y Activar Sede
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE SUPERVISIÓN DE NEGOCIO (SUPER ADMIN) */}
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
                  <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold uppercase ${
                    localSupervisado.estado === 'verificado'
                      ? 'bg-emerald-50 text-emerald-700'
                      : 'bg-amber-50 text-amber-700'
                  }`}>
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
                onClick={() => volverEnPanel(construirUrlAdmin({ tab: 'negocios' }))}
                className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl p-1.5 text-slate-400 hover:bg-slate-100 hover:text-[#0B1226]"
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
                <p className="font-bold text-[#64748B]">Interacciones</p>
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
                  {localSupervisado.metricas.reelsCount ?? 0} promos / reels publicados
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
                  fallbackHref="/admin?tab=negocios"
                  label="Volver"
                  onClick={() => volverEnPanel(construirUrlAdmin({ tab: 'negocios' }))}
                />
                <button
                  type="button"
                  onClick={() => {
                    const target = localSupervisado;
                    navegarConHistorial(
                      construirUrlAdmin({
                        tab: 'negocios',
                        vista: 'editar',
                        id: target.id,
                      })
                    );
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-[#1E56F0] hover:bg-[#E6F1FF]/50"
                >
                  <Edit3 className="h-3.5 w-3.5" />
                  Editar datos
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = localSupervisado;
                    volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
                    abrirModalAcceso(target);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-semibold text-amber-700 hover:bg-amber-50"
                >
                  <KeyRound className="h-3.5 w-3.5 text-amber-600" />
                  Asignar dueño
                </button>
                <button
                  type="button"
                  onClick={() => {
                    const target = localSupervisado;
                    volverEnPanel(construirUrlAdmin({ tab: 'negocios' }));
                    setConfirmandoEliminarId(target.id);
                  }}
                  className="inline-flex min-h-[44px] items-center gap-1 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-100"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Eliminar
                </button>
                <button
                  type="button"
                  onClick={() => volverEnPanel(construirUrlAdmin({ tab: 'negocios' }))}
                  className="min-h-[44px] rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8]"
                >
                  Listo
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL DE ASIGNACIÓN DE ACCESO INDEPENDIENTE */}
      {/* ========================================================================= */}
      {localAccesoModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
                  Acceso independiente de negocio
                </span>
                <h2 className="mt-1 text-lg font-bold text-[#0B1226]">
                  {localAccesoModal.nombre}
                </h2>
                <p className="mt-0.5 text-xs text-[#64748B]">
                  Asigna correo y contraseña para que el propietario gestione sus
                  propios platillos, productos tops, reels y equipo en /mi-negocio.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLocalAccesoModal(null)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {accesoError && (
              <div className="mt-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
                {accesoError}
              </div>
            )}
            {accesoMsg && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-800">
                {accesoMsg}
              </div>
            )}

            <form
              onSubmit={(e) => void guardarAccesoIndependiente(e)}
              className="mt-4 space-y-3"
            >
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nombre del propietario o encargado
                </label>
                <input
                  type="text"
                  required
                  value={accesoNombre}
                  onChange={(e) => setAccesoNombre(e.target.value)}
                  placeholder="Ej. Propietario del local"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Correo de acceso
                </label>
                <input
                  type="email"
                  required
                  value={accesoEmail}
                  onChange={(e) => setAccesoEmail(e.target.value)}
                  placeholder="dueno@negocio.pe"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Contraseña independiente (mín. 8 caracteres)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={accesoPassword}
                  onChange={(e) => setAccesoPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setLocalAccesoModal(null)}
                  className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-slate-600"
                >
                  Cerrar
                </button>
                <button
                  type="submit"
                  disabled={guardandoAcceso}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8] disabled:opacity-60"
                >
                  {guardandoAcceso && (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  )}
                  Guardar credenciales
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </main>
  );
}
