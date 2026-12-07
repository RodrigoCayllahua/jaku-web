'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type FormEvent,
} from 'react';
import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { BackButton } from '@/compartido/componentes/BackButton';
import { Logo } from '@/compartido/componentes/Logo';
import {
  BadgeCheck,
  Building2,
  Camera,
  ClipboardList,
  Clock,
  Edit3,
  ExternalLink,
  Eye,
  EyeOff,
  Film,
  Flame,
  KeyRound,
  LayoutDashboard,
  LayoutGrid,
  Loader2,
  LogOut,
  Plus,
  Receipt,
  Save,
  Search,
  Sparkles,
  Trash2,
  Upload,
  Users,
  Utensils,
  X,
} from 'lucide-react';
import {
  MAX_FOTOS_LOCAL,
  NOMBRES_DIAS_CORTOS,
  ORDEN_DIAS_SEMANA,
  PLAZA_ARMAS_HUAMANGA,
} from '@/compartido/constantes/huamanga';
import { SelectorUbicacion } from '@/modulos/mapa/componentes/SelectorUbicacion';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type {
  AsistenciaTrabajadorLocal,
  AuditoriaLocal,
  CajaDiariaLocal,
  CodigoQrJaku,
  ConfigOperativaLocal,
  DiaSemana,
  MesaLocal,
  ModuloAuditoriaLocal,
  PerfilUsuario,
  ProductoLocal,
  ReelLocal,
  ReservaLocal,
  RolNegocio,
  TipoDescuentoOferta,
  TipoProductoLocal,
  TipoReelLocal,
  TrabajadorLocal,
  VentaLocal,
} from '@/compartido/tipos';
import { formatearMoneda } from '@/compartido/utilidades/formato';
import { formatearHoraCorta } from '@/compartido/utilidades/horario';
import {
  obtenerConfigCatalogoCategoria,
  usaMesasYReservas,
  usaVentasPos,
} from '@/compartido/utilidades/modulosNegocio';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';
import { SeccionAsistenciaEquipo } from '@/modulos/negocios/componentes/SeccionAsistenciaEquipo';
import { SeccionFotosLocal } from '@/modulos/negocios/componentes/SeccionFotosLocal';
import { SeccionMesasYReservas } from '@/modulos/negocios/componentes/SeccionMesasYReservas';
import { SeccionVentasYCaja } from '@/modulos/negocios/componentes/SeccionVentasYCaja';

type SeccionPanel =
  | 'resumen'
  | 'fotos'
  | 'catalogo'
  | 'reels'
  | 'mesas'
  | 'ventas'
  | 'asistencia'
  | 'trabajadores'
  | 'auditoria';

interface ResumenNegocioPayload {
  perfil: PerfilUsuario;
  rolNegocio: RolNegocio;
  local: LocalAdminConMetricas;
  productos: ProductoLocal[];
  reels: ReelLocal[];
  trabajadores: TrabajadorLocal[];
  auditoria: AuditoriaLocal[];
  operativo: {
    config: ConfigOperativaLocal;
    mesas: MesaLocal[];
  };
  reservas: ReservaLocal[];
  qrs: CodigoQrJaku[];
  ventasData: {
    ventas: VentaLocal[];
    cajas: CajaDiariaLocal[];
  };
  asistencia: AsistenciaTrabajadorLocal[];
}

const ETIQUETAS_TIPO_PRODUCTO: Record<TipoProductoLocal, string> = {
  platillo: 'Platillo',
  servicio: 'Servicio',
  producto: 'Producto',
  bebida: 'Bebida',
  combo: 'Combo',
};

const ETIQUETAS_ROL_NEGOCIO: Record<RolNegocio, string> = {
  propietario: 'Propietario',
  gerente: 'Gerente general',
  editor_catalogo: 'Editor de catálogo y reels',
  operador: 'Operador / Atención',
};

export function PanelMiNegocioView() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const historialInternoRef = useRef(0);

  const {
    perfil,
    cargando: cargandoSesion,
    establecerSesion,
    cerrarSesion,
    obtenerHeadersAuth,
  } = useSesionJaku();

  // Login independiente de negocio
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPass, setLoginPass] = useState('');
  const [mostrarPassLogin, setMostrarPassLogin] = useState(false);
  const [autenticando, setAutenticando] = useState(false);
  const [errorLogin, setErrorLogin] = useState<string | null>(null);

  // Estado del workspace sincronizado con URL (?sec=...) para permitir Atrás
  const secParam = searchParams.get('sec');
  const seccion: SeccionPanel =
    secParam === 'fotos' ||
    secParam === 'catalogo' ||
    secParam === 'reels' ||
    secParam === 'mesas' ||
    secParam === 'ventas' ||
    secParam === 'asistencia' ||
    secParam === 'trabajadores' ||
    secParam === 'auditoria'
      ? secParam
      : 'resumen';

  const irASeccion = useCallback(
    (nuevaSeccion: SeccionPanel) => {
      const sp = new URLSearchParams();
      if (nuevaSeccion !== 'resumen') {
        sp.set('sec', nuevaSeccion);
      }
      const qs = sp.toString();
      const url = qs ? `${pathname}?${qs}` : pathname;
      if (nuevaSeccion !== seccion) {
        historialInternoRef.current += 1;
        router.push(url, { scroll: false });
      }
    },
    [pathname, router, seccion]
  );

  const volverEnNegocio = useCallback(() => {
    if (historialInternoRef.current > 0) {
      historialInternoRef.current -= 1;
      router.back();
      return;
    }
    router.push(pathname, { scroll: false });
  }, [pathname, router]);

  const [cargandoDatos, setCargandoDatos] = useState(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [datos, setDatos] = useState<ResumenNegocioPayload | null>(null);

  // Estado de edición de información general
  const [editDesc, setEditDesc] = useState('');
  const [editTel, setEditTel] = useState('');
  const [editDir, setEditDir] = useState('');
  const [editReferencia, setEditReferencia] = useState('');
  const [editLat, setEditLat] = useState<number>(PLAZA_ARMAS_HUAMANGA.lat);
  const [editLng, setEditLng] = useState<number>(PLAZA_ARMAS_HUAMANGA.lng);
  const [editPrecio, setEditPrecio] = useState('');
  const [editHorarios, setEditHorarios] = useState<
    Array<{ dia: DiaSemana; activo: boolean; abre: string; cierra: string }>
  >([]);
  const [guardandoInfo, setGuardandoInfo] = useState(false);
  const [msgInfo, setMsgInfo] = useState<string | null>(null);

  // Textos configurables de vitrina Reels / Ofertas en ficha pública
  const [tituloVitrina, setTituloVitrina] = useState('');
  const [subtituloVitrina, setSubtituloVitrina] = useState('');
  const [guardandoVitrina, setGuardandoVitrina] = useState(false);
  const [msgVitrina, setMsgVitrina] = useState<string | null>(null);

  // Estado Catálogo (Platillos / Servicios / Tops)
  const [filtroTipoProd, setFiltroTipoProd] = useState<'todos' | 'tops' | TipoProductoLocal>('todos');
  const [formProdAbierto, setFormProdAbierto] = useState(false);
  const [prodEditando, setProdEditando] = useState<ProductoLocal | null>(null);
  const [prodNombre, setProdNombre] = useState('');
  const [prodTipo, setProdTipo] = useState<TipoProductoLocal>('platillo');
  const [prodPrecio, setProdPrecio] = useState('');
  const [prodDesc, setProdDesc] = useState('');
  const [prodImagen, setProdImagen] = useState('');
  const [prodTop, setProdTop] = useState(false);
  const [prodDisponible, setProdDisponible] = useState(true);
  const [subiendoImgProd, setSubiendoImgProd] = useState(false);
  const [guardandoProd, setGuardandoProd] = useState(false);
  const [errorProd, setErrorProd] = useState<string | null>(null);
  const [confirmElimProdId, setConfirmElimProdId] = useState<string | null>(null);

  // Estado Reels / Ofertas
  const [formReelAbierto, setFormReelAbierto] = useState(false);
  const [reelEditando, setReelEditando] = useState<ReelLocal | null>(null);
  const [reelTitulo, setReelTitulo] = useState('');
  const [reelDesc, setReelDesc] = useState('');
  const [reelTipo, setReelTipo] = useState<TipoReelLocal>('oferta');
  const [reelTipoDescuento, setReelTipoDescuento] =
    useState<TipoDescuentoOferta>('item_especifico');
  const [reelDescuentoPorcentaje, setReelDescuentoPorcentaje] = useState('');
  const [reelProductoId, setReelProductoId] = useState('');
  const [reelProductoNombre, setReelProductoNombre] = useState('');
  const [reelMediaUrl, setReelMediaUrl] = useState('');
  const [reelMediaTipo, setReelMediaTipo] = useState<'imagen' | 'video'>('imagen');
  const [reelPrecioOferta, setReelPrecioOferta] = useState('');
  const [reelPrecioRegular, setReelPrecioRegular] = useState('');
  const [reelVigencia, setReelVigencia] = useState('');
  const [reelHoraInicio, setReelHoraInicio] = useState('');
  const [reelHoraFin, setReelHoraFin] = useState('');
  const [reelActivo, setReelActivo] = useState(true);
  const [subiendoMediaReel, setSubiendoMediaReel] = useState(false);
  const [guardandoReel, setGuardandoReel] = useState(false);
  const [errorReel, setErrorReel] = useState<string | null>(null);
  const [confirmElimReelId, setConfirmElimReelId] = useState<string | null>(null);

  // Estado Trabajadores
  const [formTrabAbierto, setFormTrabAbierto] = useState(false);
  const [trabEditando, setTrabEditando] = useState<TrabajadorLocal | null>(null);
  const [trabNombre, setTrabNombre] = useState('');
  const [trabDni, setTrabDni] = useState('');
  const [trabEmail, setTrabEmail] = useState('');
  const [trabEmailManual, setTrabEmailManual] = useState(false);
  const [trabCargo, setTrabCargo] = useState('');
  const [trabRol, setTrabRol] = useState<'gerente' | 'editor_catalogo' | 'operador'>('editor_catalogo');
  const [trabPass, setTrabPass] = useState('');
  const [guardandoTrab, setGuardandoTrab] = useState(false);
  const [errorTrab, setErrorTrab] = useState<string | null>(null);
  const [confirmElimTrabId, setConfirmElimTrabId] = useState<string | null>(null);

  // Estado Auditoría
  const [filtroModAud, setFiltroModAud] = useState<'todos' | ModuloAuditoriaLocal>('todos');
  const [busquedaAud, setBusquedaAud] = useState('');

  useEffect(() => {
    if (!formProdAbierto && !formReelAbierto && !formTrabAbierto) return;
    const manejarKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (formProdAbierto) setFormProdAbierto(false);
        if (formReelAbierto) setFormReelAbierto(false);
        if (formTrabAbierto) {
          setFormTrabAbierto(false);
          setTrabEditando(null);
        }
      }
    };
    window.addEventListener('keydown', manejarKeyDown);
    return () => window.removeEventListener('keydown', manejarKeyDown);
  }, [formProdAbierto, formReelAbierto, formTrabAbierto]);

  const hidratarFormularioLocal = useCallback(
    (local: LocalAdminConMetricas, configOp?: ConfigOperativaLocal) => {
      setEditDesc(local.descripcion ?? '');
      setEditTel(local.telefono ?? '');
      setEditDir(local.direccion ?? '');
      setEditReferencia(configOp?.referencia ?? '');
      setTituloVitrina(configOp?.titulo_vitrina ?? '');
      setSubtituloVitrina(configOp?.subtitulo_vitrina ?? '');
      setEditLat(local.lat || PLAZA_ARMAS_HUAMANGA.lat);
      setEditLng(local.lng || PLAZA_ARMAS_HUAMANGA.lng);
      setEditPrecio(String(local.precio_ref));
      setEditHorarios(
        ORDEN_DIAS_SEMANA.map((dia) => {
          const encontrado = local.horarios.find((h) => h.dia === dia);
          return {
            dia,
            activo: Boolean(encontrado),
            abre: encontrado ? formatearHoraCorta(encontrado.abre) : '09:00',
            cierra: encontrado ? formatearHoraCorta(encontrado.cierra) : '22:00',
          };
        })
      );
    },
    []
  );

  const cargarResumen = useCallback(async () => {
    setCargandoDatos(true);
    setErrorCarga(null);
    try {
      const res = await fetch('/api/v1/negocio/resumen', {
        credentials: 'include',
        headers: obtenerHeadersAuth(),
      });
      const json = (await res.json()) as ResumenNegocioPayload & {
        error?: { mensaje?: string };
      };
      if (!res.ok) {
        setErrorCarga(json.error?.mensaje ?? 'No se pudo cargar tu negocio.');
        setDatos(null);
        return;
      }
      setDatos(json);
      hidratarFormularioLocal(json.local, json.operativo?.config);
    } catch {
      setErrorCarga('Error de conexión al cargar tu panel.');
    } finally {
      setCargandoDatos(false);
    }
  }, [hidratarFormularioLocal, obtenerHeadersAuth]);

  useEffect(() => {
    if (cargandoSesion || !perfil?.local_id) return;
    let cancelado = false;
    fetch('/api/v1/negocio/resumen', {
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    })
      .then(async (res) => {
        const json = (await res.json()) as ResumenNegocioPayload & {
          error?: { mensaje?: string };
        };
        if (cancelado) return;
        if (!res.ok) {
          setErrorCarga(json.error?.mensaje ?? 'No se pudo cargar tu negocio.');
          setDatos(null);
          return;
        }
        setErrorCarga(null);
        setDatos(json);
        hidratarFormularioLocal(json.local, json.operativo?.config);
      })
      .catch(() => {
        if (!cancelado) {
          setErrorCarga('Error de conexión al cargar tu panel.');
        }
      });

    return () => {
      cancelado = true;
    };
  }, [cargandoSesion, perfil?.local_id, hidratarFormularioLocal, obtenerHeadersAuth]);

  const manejarLoginNegocio = async (e: FormEvent) => {
    e.preventDefault();
    setErrorLogin(null);
    setAutenticando(true);
    try {
      const res = await fetch('/api/v1/negocio/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: loginEmail.trim(), password: loginPass }),
      });
      const data = (await res.json()) as {
        ok?: boolean;
        accessToken?: string | null;
        perfil?: PerfilUsuario;
        error?: { mensaje?: string };
      };
      if (!res.ok || !data.perfil) {
        setErrorLogin(data.error?.mensaje ?? 'Credenciales incorrectas.');
        return;
      }
      establecerSesion({
        perfil: data.perfil,
        accessToken: data.accessToken ?? null,
      });
    } catch {
      setErrorLogin('Error de conexión. Intenta nuevamente.');
    } finally {
      setAutenticando(false);
    }
  };

  const subirArchivoMedia = async (
    archivo: File,
    tipo: 'producto' | 'reel'
  ): Promise<{ url: string; mediaTipo: 'imagen' | 'video' }> => {
    const fd = new FormData();
    fd.append('archivo', archivo);
    fd.append('tipo', tipo);

    const res = await fetch('/api/v1/negocio/upload', {
      method: 'POST',
      credentials: 'include',
      headers: obtenerHeadersAuth(),
      body: fd,
    });
    const data = (await res.json()) as {
      url?: string;
      mediaTipo?: 'imagen' | 'video';
      error?: { mensaje?: string };
    };
    if (!res.ok || !data.url) {
      throw new Error(data.error?.mensaje ?? 'No se pudo subir el archivo.');
    }
    return { url: data.url, mediaTipo: data.mediaTipo ?? 'imagen' };
  };

  const manejarGuardarInfo = async (e: FormEvent) => {
    e.preventDefault();
    setGuardandoInfo(true);
    setMsgInfo(null);
    try {
      const res = await fetch('/api/v1/negocio/resumen', {
        method: 'PATCH',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          descripcion: editDesc.trim() || null,
          telefono: editTel.trim() || null,
          direccion: editDir.trim(),
          referencia: editReferencia.trim() || null,
          lat: editLat,
          lng: editLng,
          precio_ref: Number(editPrecio),
          horarios: editHorarios
            .filter((h) => h.activo)
            .map((h) => ({ dia: h.dia, abre: h.abre, cierra: h.cierra })),
        }),
      });
      if (res.ok) {
        setMsgInfo('Datos del negocio actualizados.');
        await cargarResumen();
      }
    } finally {
      setGuardandoInfo(false);
    }
  };

  const configCat = useMemo(
    () =>
      obtenerConfigCatalogoCategoria(
        datos?.local.categoria ?? 'Restaurante'
      ),
    [datos?.local.categoria]
  );

  // --- CRUD Catálogo / Platillos / Servicios / Tops ---
  const abrirFormProducto = (item?: ProductoLocal) => {
    setErrorProd(null);
    if (item) {
      setProdEditando(item);
      setProdNombre(item.nombre);
      setProdTipo(item.tipo);
      setProdPrecio(String(item.precio));
      setProdDesc(item.descripcion ?? '');
      setProdImagen(item.imagen_url ?? '');
      setProdTop(item.es_top);
      setProdDisponible(item.disponible);
    } else {
      setProdEditando(null);
      setProdNombre('');
      setProdTipo(configCat.tiposPermitidos[0] ?? 'platillo');
      setProdPrecio('');
      setProdDesc('');
      setProdImagen('');
      setProdTop(false);
      setProdDisponible(true);
    }
    setFormProdAbierto(true);
  };

  const manejarSubidaImagenProd = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendoImgProd(true);
    setErrorProd(null);
    try {
      const res = await subirArchivoMedia(file, 'producto');
      setProdImagen(res.url);
    } catch (err) {
      setErrorProd(err instanceof Error ? err.message : 'Error al subir imagen.');
    } finally {
      setSubiendoImgProd(false);
    }
  };

  const manejarGuardarProducto = async (e: FormEvent) => {
    e.preventDefault();
    setErrorProd(null);
    setGuardandoProd(true);
    try {
      const payload = {
        nombre: prodNombre.trim(),
        tipo: prodTipo,
        precio: Number(prodPrecio),
        descripcion: prodDesc.trim() || null,
        imagen_url: prodImagen.trim() || null,
        es_top: prodTop,
        disponible: prodDisponible,
      };
      const url = prodEditando
        ? `/api/v1/negocio/productos/${prodEditando.id}`
        : '/api/v1/negocio/productos';
      const res = await fetch(url, {
        method: prodEditando ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: { mensaje?: string } };
      if (!res.ok) {
        setErrorProd(data.error?.mensaje ?? 'No se pudo guardar.');
        return;
      }
      setFormProdAbierto(false);
      await cargarResumen();
    } finally {
      setGuardandoProd(false);
    }
  };

  const alternarTopProducto = async (item: ProductoLocal) => {
    await fetch(`/api/v1/negocio/productos/${item.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ es_top: !item.es_top }),
    });
    await cargarResumen();
  };

  const alternarDisponibleProducto = async (item: ProductoLocal) => {
    await fetch(`/api/v1/negocio/productos/${item.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ disponible: !item.disponible }),
    });
    await cargarResumen();
  };

  const eliminarProducto = async (id: string) => {
    await fetch(`/api/v1/negocio/productos/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    });
    setConfirmElimProdId(null);
    await cargarResumen();
  };

  // --- CRUD Reels / Ofertas ---
  const abrirFormReel = (item?: ReelLocal) => {
    setErrorReel(null);
    if (item) {
      setReelEditando(item);
      setReelTitulo(item.titulo);
      setReelDesc(item.descripcion ?? '');
      setReelTipo(item.tipo);
      setReelTipoDescuento(item.tipo_descuento ?? 'item_especifico');
      setReelDescuentoPorcentaje(
        item.descuento_porcentaje ? String(item.descuento_porcentaje) : ''
      );
      setReelProductoId(item.producto_id ?? '');
      setReelProductoNombre(item.producto_nombre ?? '');
      setReelMediaUrl(item.media_url);
      setReelMediaTipo(item.media_tipo);
      setReelPrecioOferta(item.precio_oferta !== null ? String(item.precio_oferta) : '');
      setReelPrecioRegular(item.precio_regular !== null ? String(item.precio_regular) : '');
      setReelVigencia(item.vigencia_hasta ? item.vigencia_hasta.slice(0, 10) : '');
      setReelHoraInicio(item.hora_inicio ?? '');
      setReelHoraFin(item.hora_fin ?? '');
      setReelActivo(item.activo);
    } else {
      setReelEditando(null);
      setReelTitulo('');
      setReelDesc('');
      setReelTipo('oferta');
      setReelTipoDescuento('item_especifico');
      setReelDescuentoPorcentaje('');
      setReelProductoId('');
      setReelProductoNombre('');
      setReelMediaUrl('');
      setReelMediaTipo('imagen');
      setReelPrecioOferta('');
      setReelPrecioRegular('');
      setReelVigencia('');
      setReelHoraInicio('');
      setReelHoraFin('');
      setReelActivo(true);
    }
    setFormReelAbierto(true);
  };

  const manejarSubidaMediaReel = async (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSubiendoMediaReel(true);
    setErrorReel(null);
    try {
      const res = await subirArchivoMedia(file, 'reel');
      setReelMediaUrl(res.url);
      setReelMediaTipo(res.mediaTipo);
    } catch (err) {
      setErrorReel(err instanceof Error ? err.message : 'Error al subir archivo.');
    } finally {
      setSubiendoMediaReel(false);
    }
  };

  const manejarGuardarReel = async (e: FormEvent) => {
    e.preventDefault();
    setErrorReel(null);
    if (!reelMediaUrl.trim()) {
      setErrorReel('Sube una imagen o video vertical para el reel u oferta.');
      return;
    }
    if (
      (reelHoraInicio.trim() && !reelHoraFin.trim()) ||
      (!reelHoraInicio.trim() && reelHoraFin.trim())
    ) {
      setErrorReel(
        'Si defines un horario de oferta, indica tanto la hora de inicio como la hora de fin.'
      );
      return;
    }
    setGuardandoReel(true);
    try {
      const payload = {
        titulo: reelTitulo.trim(),
        descripcion: reelDesc.trim() || null,
        tipo: reelTipo,
        tipo_descuento: reelTipoDescuento,
        descuento_porcentaje:
          reelTipoDescuento === 'total_porcentaje' && reelDescuentoPorcentaje.trim()
            ? Number(reelDescuentoPorcentaje)
            : null,
        producto_id: reelProductoId.trim() || null,
        producto_nombre: reelProductoNombre.trim() || null,
        media_url: reelMediaUrl.trim(),
        media_tipo: reelMediaTipo,
        precio_oferta: reelPrecioOferta.trim() ? Number(reelPrecioOferta) : null,
        precio_regular: reelPrecioRegular.trim() ? Number(reelPrecioRegular) : null,
        vigencia_hasta: reelVigencia.trim() ? `${reelVigencia.trim()}T23:59:59.000Z` : null,
        hora_inicio: reelHoraInicio.trim() || null,
        hora_fin: reelHoraFin.trim() || null,
        activo: reelActivo,
      };
      const url = reelEditando
        ? `/api/v1/negocio/reels/${reelEditando.id}`
        : '/api/v1/negocio/reels';
      const res = await fetch(url, {
        method: reelEditando ? 'PATCH' : 'POST',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const data = (await res.json()) as { error?: { mensaje?: string } };
      if (!res.ok) {
        setErrorReel(data.error?.mensaje ?? 'No se pudo guardar el reel.');
        return;
      }
      setFormReelAbierto(false);
      await cargarResumen();
    } finally {
      setGuardandoReel(false);
    }
  };

  const alternarActivoReel = async (reel: ReelLocal) => {
    await fetch(`/api/v1/negocio/reels/${reel.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ activo: !reel.activo }),
    });
    await cargarResumen();
  };

  const eliminarReel = async (id: string) => {
    await fetch(`/api/v1/negocio/reels/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    });
    setConfirmElimReelId(null);
    await cargarResumen();
  };

  const manejarGuardarTextosVitrina = async (usarAutomatico = false) => {
    setGuardandoVitrina(true);
    setMsgVitrina(null);
    try {
      const res = await fetch('/api/v1/negocio/mesas', {
        method: 'PATCH',
        credentials: 'include',
        headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          titulo_vitrina: usarAutomatico ? null : tituloVitrina.trim() || null,
          subtitulo_vitrina: usarAutomatico
            ? null
            : subtituloVitrina.trim() || null,
        }),
      });
      if (res.ok) {
        if (usarAutomatico) {
          setTituloVitrina('');
          setSubtituloVitrina('');
        }
        setMsgVitrina(
          usarAutomatico
            ? 'Se activó el título automático según tus ofertas activas.'
            : 'Textos personalizados guardados en tu ficha pública.'
        );
        await cargarResumen();
      }
    } finally {
      setGuardandoVitrina(false);
    }
  };

  // --- CRUD Trabajadores ---
  const abrirFormTrabajador = (item?: TrabajadorLocal) => {
    setErrorTrab(null);
    if (item) {
      setTrabEditando(item);
      setTrabNombre(item.nombre);
      setTrabDni(item.dni ?? '');
      setTrabEmail(item.email);
      setTrabEmailManual(true);
      setTrabCargo(item.cargo);
      setTrabRol(
        item.rol_negocio === 'propietario' ? 'gerente' : item.rol_negocio
      );
      setTrabPass('');
    } else {
      setTrabEditando(null);
      setTrabNombre('');
      setTrabDni('');
      setTrabEmail('');
      setTrabEmailManual(false);
      setTrabCargo('');
      setTrabRol('editor_catalogo');
      setTrabPass('');
    }
    setFormTrabAbierto(true);
  };

  const manejarCambioDniTrab = (valor: string) => {
    const soloDigitos = valor.replace(/\D/g, '').slice(0, 8);
    setTrabDni(soloDigitos);
    if (!trabEmailManual) {
      setTrabEmail(soloDigitos ? `${soloDigitos}@jaku.com` : '');
    }
  };

  const manejarGuardarTrabajador = async (e: FormEvent) => {
    e.preventDefault();
    setErrorTrab(null);
    setGuardandoTrab(true);
    try {
      if (trabEditando) {
        const res = await fetch(`/api/v1/negocio/trabajadores/${trabEditando.id}`, {
          method: 'PATCH',
          credentials: 'include',
          headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            nombre: trabNombre.trim(),
            dni: trabDni.trim() || null,
            email: trabEmail.trim(),
            cargo: trabCargo.trim(),
            rol_negocio: trabRol,
            ...(trabPass.trim() ? { password: trabPass } : {}),
          }),
        });
        const data = (await res.json()) as { error?: { mensaje?: string } };
        if (!res.ok) {
          setErrorTrab(data.error?.mensaje ?? 'No se pudo actualizar el trabajador.');
          return;
        }
      } else {
        const emailCalculado =
          trabEmail.trim() || (trabDni.trim() ? `${trabDni.trim()}@jaku.com` : '');
        const res = await fetch('/api/v1/negocio/trabajadores', {
          method: 'POST',
          credentials: 'include',
          headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
          body: JSON.stringify({
            nombre: trabNombre.trim(),
            dni: trabDni.trim() || undefined,
            email: emailCalculado,
            cargo: trabCargo.trim(),
            rol_negocio: trabRol,
            password: trabPass,
            activo: true,
          }),
        });
        const data = (await res.json()) as { error?: { mensaje?: string } };
        if (!res.ok) {
          setErrorTrab(data.error?.mensaje ?? 'No se pudo agregar trabajador.');
          return;
        }
      }

      setFormTrabAbierto(false);
      setTrabEditando(null);
      setTrabNombre('');
      setTrabDni('');
      setTrabEmail('');
      setTrabEmailManual(false);
      setTrabCargo('');
      setTrabPass('');
      await cargarResumen();
    } finally {
      setGuardandoTrab(false);
    }
  };

  const alternarActivoTrabajador = async (t: TrabajadorLocal) => {
    const res = await fetch(`/api/v1/negocio/trabajadores/${t.id}`, {
      method: 'PATCH',
      credentials: 'include',
      headers: obtenerHeadersAuth({ 'Content-Type': 'application/json' }),
      body: JSON.stringify({ activo: !t.activo }),
    });
    if (res.ok) {
      await cargarResumen();
    }
  };

  const eliminarTrabajador = async (id: string) => {
    const res = await fetch(`/api/v1/negocio/trabajadores/${id}`, {
      method: 'DELETE',
      credentials: 'include',
      headers: obtenerHeadersAuth(),
    });
    if (res.ok) {
      setConfirmElimTrabId(null);
      await cargarResumen();
    }
  };

  const productosFiltrados = useMemo(() => {
    const lista = datos?.productos ?? [];
    if (filtroTipoProd === 'todos') return lista;
    if (filtroTipoProd === 'tops') return lista.filter((p) => p.es_top);
    return lista.filter((p) => p.tipo === filtroTipoProd);
  }, [datos?.productos, filtroTipoProd]);

  const auditoriaFiltrada = useMemo(() => {
    const lista = datos?.auditoria ?? [];
    const q = busquedaAud.trim().toLowerCase();
    return lista.filter((a) => {
      const okMod = filtroModAud === 'todos' || a.modulo === filtroModAud;
      const okQ =
        q === '' ||
        a.detalle.toLowerCase().includes(q) ||
        a.usuario_nombre.toLowerCase().includes(q);
      return okMod && okQ;
    });
  }, [datos?.auditoria, filtroModAud, busquedaAud]);

  // --- Pantalla de acceso independiente si aún no hay negocio vinculado ---
  if (!cargandoSesion && !perfil?.local_id) {
    return (
      <div className="mx-auto flex w-full max-w-4xl flex-1 items-center px-4 py-12 sm:px-6">
        <div className="grid w-full gap-8 rounded-2xl border border-[#D5E5FF] bg-white p-6 shadow-sm sm:p-8 md:grid-cols-12">
          <div className="md:col-span-7">
            <div className="mb-4">
              <Logo variant="claro" imgClassName="h-9 w-auto object-contain" />
            </div>
            <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
              Portal Independiente de Negocios
            </span>
            <h1 className="mt-2 font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
              Administra tu negocio en JAKU
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Cada negocio cuenta con acceso independiente por correo y contraseña
              para publicar sus platillos, servicios top, reels de ofertas,
              trabajadores y revisar su propia auditoría.
            </p>

            {errorLogin && (
              <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
                {errorLogin}
              </div>
            )}

            <form onSubmit={manejarLoginNegocio} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="neg-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Correo de propietario o trabajador
                </label>
                <input
                  id="neg-email"
                  type="email"
                  required
                  value={loginEmail}
                  onChange={(e) => setLoginEmail(e.target.value)}
                  placeholder="dueno@minegocio.pe"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm outline-none focus:border-[#1E56F0] focus:bg-white"
                />
              </div>

              <div>
                <label
                  htmlFor="neg-pass"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Contraseña independiente del negocio
                </label>
                <div className="relative">
                  <input
                    id="neg-pass"
                    type={mostrarPassLogin ? 'text' : 'password'}
                    required
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-10 text-sm outline-none focus:border-[#1E56F0] focus:bg-white"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPassLogin((v) => !v)}
                    className="absolute right-2.5 top-2.5 p-1 text-[#64748B]"
                  >
                    {mostrarPassLogin ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={autenticando}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#1640B8] disabled:opacity-60"
              >
                {autenticando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                Ingresar a mi panel de negocio
              </button>
            </form>
          </div>

          <div className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-[#F8FAFC] p-5 md:col-span-5">
            <div>
              <Building2 className="h-7 w-7 text-[#FF5A0F]" />
              <h2 className="mt-3 font-display text-lg font-bold text-[#0B1226]">
                ¿Aún no registras tu negocio?
              </h2>
              <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                Crea la ficha de tu establecimiento en Huamanga junto con tu
                propia contraseña independiente y comienza a subir tus platillos,
                servicios y reels.
              </p>
            </div>
            <div className="mt-6 space-y-2.5">
              <Link
                href="/registrar-negocio"
                className="flex min-h-[44px] w-full items-center justify-center rounded-xl bg-[#0B1226] px-4 text-sm font-semibold text-white transition hover:bg-slate-800"
              >
                Registrar mi negocio
              </Link>
              <BackButton
                fallbackHref="/"
                label="Volver al inicio"
                className="w-full justify-center"
              />
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (cargandoSesion || cargandoDatos || !datos) {
    return (
      <div className="mx-auto flex w-full max-w-5xl flex-1 items-center justify-center px-4 py-16">
        {errorCarga ? (
          <div className="rounded-2xl border border-rose-200 bg-white p-8 text-center">
            <p className="text-sm font-semibold text-rose-700">{errorCarga}</p>
            <button
              type="button"
              onClick={() => void cargarResumen()}
              className="mt-4 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white"
            >
              Reintentar
            </button>
          </div>
        ) : (
          <div className="flex items-center gap-3 text-sm font-medium text-[#475569]">
            <Loader2 className="h-5 w-5 animate-spin text-[#1E56F0]" />
            Cargando espacio independiente de tu negocio...
          </div>
        )}
      </div>
    );
  }

  const esGerencia =
    datos.rolNegocio === 'propietario' || datos.rolNegocio === 'gerente';
  const conMesas = usaMesasYReservas(datos.local.categoria);
  const conPos = usaVentasPos(datos.local.categoria);
  const reservasPendientes = datos.reservas.filter(
    (r) => r.estado === 'pendiente'
  ).length;
  const qrsCanjeados = datos.qrs.filter((q) => q.estado === 'canjeado').length;
  const ventasCompletadas = datos.ventasData.ventas.filter(
    (v) => v.estado === 'completada'
  );

  const itemsMenu: Array<{
    id: SeccionPanel;
    label: string;
    icono: typeof LayoutDashboard;
    badge?: number | string;
    oculto?: boolean;
  }> = [
    { id: 'resumen', label: 'Resumen y ficha', icono: LayoutDashboard },
    {
      id: 'fotos',
      label: 'Galería de fotos',
      icono: Camera,
      badge: `${datos.local.fotos.length}/${MAX_FOTOS_LOCAL}`,
    },
    {
      id: 'catalogo',
      label: 'Carta y Tops',
      icono: Utensils,
      badge: datos.productos.length,
    },
    {
      id: 'reels',
      label: 'Reels y Ofertas QR',
      icono: Film,
      badge: datos.reels.filter((r) => r.activo).length,
    },
    {
      id: 'mesas',
      label: 'Mesas y Reservas',
      icono: LayoutGrid,
      badge:
        reservasPendientes > 0
          ? `${reservasPendientes} pend.`
          : datos.operativo.mesas.length,
      oculto: !conMesas,
    },
    {
      id: 'ventas',
      label: 'Ventas y Caja',
      icono: Receipt,
      badge: ventasCompletadas.length,
      oculto: !conPos,
    },
    {
      id: 'asistencia',
      label: 'Horarios equipo',
      icono: Clock,
      badge: datos.asistencia.filter((a) => a.estado === 'en_turno').length,
    },
    {
      id: 'trabajadores',
      label: 'Trabajadores',
      icono: Users,
      badge: datos.trabajadores.length,
      oculto: !esGerencia,
    },
    {
      id: 'auditoria',
      label: 'Auditoría',
      icono: ClipboardList,
      badge: datos.auditoria.length,
    },
  ];

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-1 flex-col gap-6 px-4 py-6 sm:px-6 lg:flex-row">
      {/* Sidebar workspace (260px) */}
      <aside className="w-full shrink-0 lg:w-64">
        <div className="rounded-2xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex items-center justify-between border-b border-slate-100 pb-3">
            <Logo variant="claro" imgClassName="h-7 w-auto object-contain" />
            <span className="text-[11px] font-bold uppercase tracking-wider text-[#1E56F0]">
              Mi Negocio
            </span>
          </div>
          <div className="border-b border-slate-100 pb-4">
            <div className="flex items-center justify-between gap-2 text-xs text-[#64748B]">
              <span>{datos.local.categoria}</span>
              <span
                className={`font-semibold ${
                  datos.local.estado === 'verificado'
                    ? 'text-emerald-700'
                    : 'text-amber-700'
                }`}
              >
                {datos.local.estado === 'verificado'
                  ? 'Publicado'
                  : 'En revisión'}
              </span>
            </div>
            <h1 className="mt-1 font-display text-lg font-extrabold text-[#0B1226]">
              {datos.local.nombre}
            </h1>
            <p className="mt-1 text-xs text-[#475569]">
              {datos.perfil.nombre} · {ETIQUETAS_ROL_NEGOCIO[datos.rolNegocio]}
            </p>
          </div>

          <nav className="mt-3 flex flex-row gap-1 overflow-x-auto pb-1 lg:flex-col lg:pb-0">
            {itemsMenu
              .filter((m) => !m.oculto)
              .map((item) => {
                const Icono = item.icono;
                const activo = seccion === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => irASeccion(item.id)}
                    className={`flex min-h-[40px] shrink-0 items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                      activo
                        ? 'bg-[#1E56F0] text-white'
                        : 'text-[#475569] hover:bg-[#E6F1FF]/60 hover:text-[#0B1226]'
                    }`}
                  >
                    <span className="flex items-center gap-2 whitespace-nowrap">
                      <Icono className="h-4 w-4" aria-hidden="true" />
                      {item.label}
                    </span>
                    {item.badge !== undefined && (
                      <span
                        className={`tabular-nums text-xs ${
                          activo ? 'text-blue-100' : 'text-[#64748B]'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
          </nav>

          <div className="mt-4 space-y-2 border-t border-slate-100 pt-4">
            {datos.local.estado === 'verificado' && (
              <Link
                href={`/local/${datos.local.slug}`}
                className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] px-3 text-xs font-semibold text-[#1E56F0] hover:bg-[#E6F1FF]"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                Ver ficha pública
              </Link>
            )}
            <button
              type="button"
              onClick={() => void cerrarSesion()}
              className="flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-rose-600 hover:bg-rose-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Cerrar sesión
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="min-w-0 flex-1 space-y-6">
        {/* Top Breadcrumb Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4">
          <div className="flex flex-wrap items-center gap-3">
            <BackButton
              fallbackHref="/"
              label="Volver"
              onClick={seccion !== 'resumen' ? volverEnNegocio : undefined}
            />
            <div className="text-xs text-[#64748B]">
              <span>Mi Negocio</span>
              <span className="mx-1.5">&gt;</span>
              <span className="font-semibold text-[#0B1226]">
                {itemsMenu.find((m) => m.id === seccion)?.label}
              </span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => {
                irASeccion('catalogo');
                abrirFormProducto();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]"
            >
              <Plus className="h-3.5 w-3.5 text-[#1E56F0]" />
              Nuevo platillo / servicio
            </button>
            <button
              type="button"
              onClick={() => {
                irASeccion('reels');
                abrirFormReel();
              }}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-xl bg-[#1E56F0] px-3.5 text-xs font-semibold text-white hover:bg-[#1640B8]"
            >
              <Film className="h-3.5 w-3.5" />
              Publicar Reel / Oferta
            </button>
          </div>
        </div>

        {/* SECCIÓN 1: RESUMEN Y FICHA */}
        {seccion === 'resumen' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                {
                  label: 'Fotos subidas',
                  valor: `${datos.local.fotos.length}/${MAX_FOTOS_LOCAL}`,
                  destacado: false,
                },
                {
                  label: 'Carta / Estrella',
                  valor: `${datos.productos.length} (${
                    datos.productos.filter((p) => p.es_top).length
                  }★)`,
                  destacado: false,
                },
                {
                  label: 'Clientes Jaku QR',
                  valor: qrsCanjeados,
                  destacado: true,
                },
                {
                  label: 'Ventas registradas',
                  valor: ventasCompletadas.length,
                  destacado: false,
                },
                {
                  label: 'Vistas de ficha',
                  valor: datos.local.metricas.vistas,
                  destacado: false,
                },
                {
                  label: 'Clics Cómo llegar',
                  valor: datos.local.metricas.comoLlegar,
                  destacado: false,
                },
                {
                  label: 'Reels / Ofertas activas',
                  valor: datos.reels.filter((r) => r.activo).length,
                  destacado: false,
                },
                {
                  label: conMesas ? 'Mesas libres ahora' : 'Reservas Jaku',
                  valor: conMesas
                    ? datos.operativo.config.local_lleno
                      ? 'Lleno'
                      : `${
                          datos.operativo.mesas.filter((m) => m.estado === 'libre')
                            .length
                        }/${datos.operativo.mesas.length}`
                    : datos.reservas.length,
                  destacado: false,
                },
              ].map((stat) => (
                <div
                  key={stat.label}
                  className={`rounded-2xl border p-4 ${
                    stat.destacado
                      ? 'border-[#FF5A0F]/40 bg-[#FFF3EF]/60'
                      : 'border-slate-200 bg-white'
                  }`}
                >
                  <p className="text-xs font-medium text-[#64748B]">
                    {stat.label}
                  </p>
                  <p className="mt-1 font-display text-2xl font-extrabold tabular-nums text-[#0B1226]">
                    {stat.valor}
                  </p>
                </div>
              ))}
            </div>

            {datos.local.estado !== 'verificado' && (
              <div className="rounded-2xl border border-amber-200 bg-amber-50 px-5 py-4 text-sm text-amber-900">
                Tu negocio está en estado <strong>{datos.local.estado}</strong>.
                Ya puedes cargar tus platillos, servicios top, reels y equipo desde
                este panel; aparecerá en el catálogo público apenas el equipo de
                JAKU verifique tus datos.
              </div>
            )}

            <form
              onSubmit={manejarGuardarInfo}
              className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6"
            >
              <div className="flex items-center justify-between">
                <div>
                  <h2 className="font-display text-lg font-bold text-[#0B1226]">
                    Información general y horarios
                  </h2>
                  <p className="text-xs text-[#64748B]">
                    Mantén actualizado tu precio referencial por persona, descripción
                    y horarios reales.
                  </p>
                </div>
                {datos.local.estado === 'verificado' && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <BadgeCheck className="h-4 w-4" />
                    Verificado
                  </span>
                )}
              </div>

              {msgInfo && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
                  {msgInfo}
                </div>
              )}

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Precio referencial por persona (S/)
                  </label>
                  <input
                    type="number"
                    min={1}
                    step="0.5"
                    disabled={!esGerencia}
                    value={editPrecio}
                    onChange={(e) => setEditPrecio(e.target.value)}
                    className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums disabled:opacity-60"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Teléfono / WhatsApp de reservas
                  </label>
                  <input
                    type="text"
                    disabled={!esGerencia}
                    value={editTel}
                    onChange={(e) => setEditTel(e.target.value)}
                    placeholder="966123456"
                    className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm disabled:opacity-60"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Dirección completa en Huamanga
                </label>
                <input
                  type="text"
                  disabled={!esGerencia}
                  value={editDir}
                  onChange={(e) => setEditDir(e.target.value)}
                  placeholder="Ej: Jr. Bellido 234, Huamanga..."
                  className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <label className="mb-2 block text-xs font-semibold text-[#0B1226]">
                  Ubicación exacta del establecimiento en el mapa
                </label>
                <SelectorUbicacion
                  lat={editLat}
                  lng={editLng}
                  categoria={datos.local.categoria}
                  alCambiar={(nuevaLat, nuevaLng) => {
                    if (esGerencia) {
                      setEditLat(nuevaLat);
                      setEditLng(nuevaLng);
                    }
                  }}
                  alSugerirDireccion={(dir) => {
                    if (esGerencia) {
                      setEditDir(dir);
                    }
                  }}
                  direccionActual={editDir}
                  referenciaActual={editReferencia}
                  alCambiarReferencia={(ref) => {
                    if (esGerencia) {
                      setEditReferencia(ref);
                    }
                  }}
                  alturaClase="h-72"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                  Descripción pública del establecimiento
                </label>
                <textarea
                  rows={3}
                  disabled={!esGerencia}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm disabled:opacity-60"
                />
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[#0B1226]">
                  Horarios de atención semanal
                </p>
                <div className="grid gap-2 sm:grid-cols-2">
                  {editHorarios.map((h) => (
                    <div
                      key={h.dia}
                      className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 py-2 text-xs"
                    >
                      <label className="flex items-center gap-2 font-semibold text-[#0B1226]">
                        <input
                          type="checkbox"
                          disabled={!esGerencia}
                          checked={h.activo}
                          onChange={(e) =>
                            setEditHorarios((prev) =>
                              prev.map((item) =>
                                item.dia === h.dia
                                  ? { ...item, activo: e.target.checked }
                                  : item
                              )
                            )
                          }
                        />
                        {NOMBRES_DIAS_CORTOS[h.dia]}
                      </label>
                      {h.activo ? (
                        <div className="flex items-center gap-1 tabular-nums">
                          <input
                            type="time"
                            disabled={!esGerencia}
                            value={h.abre}
                            onChange={(e) =>
                              setEditHorarios((prev) =>
                                prev.map((item) =>
                                  item.dia === h.dia
                                    ? { ...item, abre: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs"
                          />
                          <span>-</span>
                          <input
                            type="time"
                            disabled={!esGerencia}
                            value={h.cierra}
                            onChange={(e) =>
                              setEditHorarios((prev) =>
                                prev.map((item) =>
                                  item.dia === h.dia
                                    ? { ...item, cierra: e.target.value }
                                    : item
                                )
                              )
                            }
                            className="rounded border border-slate-200 bg-white px-1.5 py-1 text-xs"
                          />
                        </div>
                      ) : (
                        <span className="text-[#64748B]">Cerrado</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              {esGerencia && (
                <button
                  type="submit"
                  disabled={guardandoInfo}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2 text-sm font-semibold text-white hover:bg-[#1640B8] disabled:opacity-60"
                >
                  {guardandoInfo ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Save className="h-4 w-4" />
                  )}
                  Guardar cambios del negocio
                </button>
              )}
            </form>
          </div>
        )}

        {/* SECCIÓN: GALERÍA DE FOTOS DEL ESTABLECIMIENTO */}
        {seccion === 'fotos' && (
          <SeccionFotosLocal
            fotosIniciales={datos.local.fotos}
            puedeEditar={
              datos.rolNegocio === 'propietario' ||
              datos.rolNegocio === 'gerente' ||
              datos.rolNegocio === 'editor_catalogo'
            }
            obtenerHeadersAuth={obtenerHeadersAuth}
            onActualizado={cargarResumen}
          />
        )}

        {/* SECCIÓN 2: CATÁLOGO DE PLATILLOS, SERVICIOS Y TOPS */}
        {seccion === 'catalogo' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: 'todos' as const, label: 'Todos' },
                  { id: 'tops' as const, label: 'Solo Tops' },
                  ...configCat.tiposPermitidos.map((tipo) => ({
                    id: tipo,
                    label: configCat.etiquetasPlural[tipo],
                  })),
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setFiltroTipoProd(tab.id)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      filtroTipoProd === tab.id
                        ? 'bg-[#1E56F0] text-white'
                        : 'bg-slate-100 text-[#475569] hover:text-[#0B1226]'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => abrirFormProducto()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8]"
              >
                <Plus className="h-4 w-4" />
                Agregar a carta
              </button>
            </div>

            {formProdAbierto && (
              <form
                onSubmit={manejarGuardarProducto}
                className="space-y-4 rounded-2xl border border-[#D5E5FF] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-lg font-bold text-[#0B1226]">
                    {prodEditando
                      ? 'Editar ítem de carta'
                      : `Nuevo ítem · ${configCat.tituloPublico}`}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setFormProdAbierto(false)}
                    className="rounded-lg p-1 text-[#64748B] hover:bg-slate-100"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {errorProd && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {errorProd}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Nombre del ítem
                    </label>
                    <input
                      type="text"
                      required
                      value={prodNombre}
                      onChange={(e) => setProdNombre(e.target.value)}
                      placeholder={configCat.ejemploPlaceholder}
                      suppressHydrationWarning
                      autoComplete="off"
                      spellCheck={false}
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Sección en carta ({datos.local.categoria})
                    </label>
                    <select
                      value={prodTipo}
                      onChange={(e) =>
                        setProdTipo(e.target.value as TipoProductoLocal)
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    >
                      {(configCat.tiposPermitidos.includes(prodTipo)
                        ? configCat.tiposPermitidos
                        : [...configCat.tiposPermitidos, prodTipo]
                      ).map((tipoKey) => (
                        <option key={tipoKey} value={tipoKey}>
                          {configCat.etiquetasSingular[tipoKey] ??
                            ETIQUETAS_TIPO_PRODUCTO[tipoKey]}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Precio (S/)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      required
                      value={prodPrecio}
                      onChange={(e) => setProdPrecio(e.target.value)}
                      placeholder="25.00"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Fotografía del ítem (opcional)
                    </label>
                    <div className="flex flex-wrap items-center gap-2">
                      <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]">
                        {subiendoImgProd ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#1E56F0]" />
                        ) : (
                          <Upload className="h-4 w-4 text-[#1E56F0]" />
                        )}
                        Subir foto
                        <input
                          type="file"
                          accept="image/jpeg,image/png,image/webp"
                          onChange={(e) => void manejarSubidaImagenProd(e)}
                          className="sr-only"
                        />
                      </label>
                      {prodImagen && (
                        <span className="truncate text-xs text-emerald-700">
                          Imagen cargada
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Descripción corta
                  </label>
                  <textarea
                    rows={2}
                    value={prodDesc}
                    onChange={(e) => setProdDesc(e.target.value)}
                    placeholder="Ingredientes, duración del servicio o qué incluye..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm"
                  />
                </div>

                <div className="flex flex-wrap gap-6">
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1226]">
                    <input
                      type="checkbox"
                      checked={prodTop}
                      onChange={(e) => setProdTop(e.target.checked)}
                    />
                    Destacar como &ldquo;Top del negocio&rdquo;
                  </label>
                  <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1226]">
                    <input
                      type="checkbox"
                      checked={prodDisponible}
                      onChange={(e) => setProdDisponible(e.target.checked)}
                    />
                    Disponible para clientes
                  </label>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormProdAbierto(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#475569]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoProd}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {guardandoProd && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Guardar ítem
                  </button>
                </div>
              </form>
            )}

            {productosFiltrados.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Utensils className="mx-auto h-9 w-9 text-[#64748B]" />
                <h3 className="mt-3 font-display text-base font-bold text-[#0B1226]">
                  Tu catálogo aún está vacío
                </h3>
                <p className="mt-1 text-sm text-[#475569]">
                  Agrega tus platillos estrella, servicios o productos y marca los
                  Tops para que aparezcan primero en tu ficha pública.
                </p>
                <button
                  type="button"
                  onClick={() => abrirFormProducto()}
                  className="mt-4 inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white"
                >
                  <Plus className="h-4 w-4" />
                  Agregar primer platillo o servicio
                </button>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                {productosFiltrados.map((prod) => (
                  <div
                    key={prod.id}
                    className="flex gap-4 rounded-2xl border border-slate-200 bg-white p-4"
                  >
                    <div className="relative h-24 w-24 shrink-0 overflow-hidden rounded-xl bg-[#E6F1FF]">
                      {prod.imagen_url ? (
                        <Image
                          src={prod.imagen_url}
                          alt={prod.nombre}
                          fill
                          sizes="96px"
                          className="object-cover"
                        />
                      ) : (
                        <div className="flex h-full w-full items-center justify-center text-[#1E56F0]/70">
                          <Utensils className="h-7 w-7" />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <span className="text-[11px] font-semibold text-[#1E56F0]">
                            {configCat.etiquetasSingular[prod.tipo] ??
                              ETIQUETAS_TIPO_PRODUCTO[prod.tipo]}
                            {prod.es_top ? ' · Top del negocio' : ''}
                            {!prod.disponible ? ' · Agotado' : ''}
                          </span>
                          <h3 className="truncate font-display text-base font-bold text-[#0B1226]">
                            {prod.nombre}
                          </h3>
                        </div>
                        <span className="font-display text-base font-extrabold tabular-nums text-[#0B1226]">
                          {formatearMoneda(prod.precio)}
                        </span>
                      </div>

                      {prod.descripcion && (
                        <p className="mt-1 line-clamp-2 text-xs text-[#475569]">
                          {prod.descripcion}
                        </p>
                      )}

                      <div className="mt-3 flex flex-wrap items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => void alternarTopProducto(prod)}
                          className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1 text-[11px] font-semibold ${
                            prod.es_top
                              ? 'border-[#FF5A0F] bg-[#FFF2EC] text-[#C2410C]'
                              : 'border-slate-200 bg-white text-[#475569]'
                          }`}
                        >
                          <Flame className="h-3 w-3" />
                          {prod.es_top ? 'Top activo' : 'Marcar Top'}
                        </button>
                        <button
                          type="button"
                          onClick={() => void alternarDisponibleProducto(prod)}
                          className="rounded-lg border border-slate-200 px-2 py-1 text-[11px] font-semibold text-[#475569] hover:bg-slate-50"
                        >
                          {prod.disponible ? 'Disponible' : 'Pausado'}
                        </button>
                        <button
                          type="button"
                          onClick={() => abrirFormProducto(prod)}
                          aria-label="Editar ítem"
                          className="rounded-lg border border-slate-200 p-1.5 text-[#1E56F0] hover:bg-[#E6F1FF]/50"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmElimProdId === prod.id ? (
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => void eliminarProducto(prod.id)}
                              className="rounded-lg bg-rose-600 px-2 py-1 text-[11px] font-semibold text-white"
                            >
                              Confirmar
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmElimProdId(null)}
                              className="rounded-lg border border-slate-200 px-2 py-1 text-[11px]"
                            >
                              No
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmElimProdId(prod.id)}
                            aria-label="Eliminar ítem"
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECCIÓN 3: REELS Y OFERTAS */}
        {seccion === 'reels' && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0B1226]">
                  Reels, Ofertas y Destacados Visuales
                </h2>
                <p className="text-xs text-[#64748B]">
                  Publica promociones del día, videos cortos o tus platillos top
                  en formato vertical tipo Reels (se deslizan automáticamente en tu ficha).
                </p>
              </div>
              <button
                type="button"
                onClick={() => abrirFormReel()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1640B8]"
              >
                <Plus className="h-4 w-4" />
                Nuevo Reel / Oferta
              </button>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-bold text-[#0B1226]">
                    Textos en tu ficha pública
                  </h3>
                  <p className="text-xs text-[#64748B]">
                    Si lo dejas vacío, Jaku mostrará automáticamente{' '}
                    <span className="font-semibold text-[#0B1226]">
                      &ldquo;Ofertas de {datos.local.nombre}&rdquo;
                    </span>{' '}
                    cuando tengas ofertas activas, o{' '}
                    <span className="font-semibold text-[#0B1226]">
                      &ldquo;Reels de {datos.local.nombre}&rdquo;
                    </span>
                    .
                  </p>
                </div>
                {msgVitrina && (
                  <span className="text-xs font-semibold text-emerald-700">
                    {msgVitrina}
                  </span>
                )}
              </div>

              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Título de la sección (opcional)
                  </label>
                  <input
                    type="text"
                    value={tituloVitrina}
                    onChange={(e) => setTituloVitrina(e.target.value)}
                    placeholder={`Ej. Ofertas especiales de ${datos.local.nombre}`}
                    suppressHydrationWarning
                    autoComplete="off"
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Subtítulo o mensaje corto (opcional)
                  </label>
                  <input
                    type="text"
                    value={subtituloVitrina}
                    onChange={(e) => setSubtituloVitrina(e.target.value)}
                    placeholder="Ej. Descuentos exclusivos presentando tu QR Jaku"
                    suppressHydrationWarning
                    autoComplete="off"
                    spellCheck={false}
                    className="min-h-[40px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                  />
                </div>
              </div>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={guardandoVitrina}
                  onClick={() => void manejarGuardarTextosVitrina(false)}
                  className="inline-flex min-h-[36px] items-center gap-1.5 rounded-xl bg-[#0B1226] px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-800 disabled:opacity-60"
                >
                  {guardandoVitrina ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <Save className="h-3.5 w-3.5" />
                  )}
                  Guardar textos
                </button>
                {(tituloVitrina.trim() !== '' ||
                  subtituloVitrina.trim() !== '') && (
                  <button
                    type="button"
                    disabled={guardandoVitrina}
                    onClick={() => void manejarGuardarTextosVitrina(true)}
                    className="min-h-[36px] rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-semibold text-[#475569] hover:bg-slate-50"
                  >
                    Usar título automático
                  </button>
                )}
              </div>
            </div>

            {formReelAbierto && (
              <form
                onSubmit={manejarGuardarReel}
                className="space-y-4 rounded-2xl border border-[#D5E5FF] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#0B1226]">
                    {reelEditando ? 'Editar Reel / Oferta' : 'Publicar Reel u Oferta'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => setFormReelAbierto(false)}
                    className="rounded-lg p-1 text-[#64748B]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {errorReel && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {errorReel}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Título llamativo
                    </label>
                    <input
                      type="text"
                      required
                      value={reelTitulo}
                      onChange={(e) => setReelTitulo(e.target.value)}
                      placeholder="Ej. 2x1 en Ceviche Clásico / Promo Almuerzo S/ 15"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Categoría visual
                    </label>
                    <select
                      value={reelTipo}
                      onChange={(e) => setReelTipo(e.target.value as TipoReelLocal)}
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    >
                      <option value="oferta">Oferta / Promo</option>
                      <option value="reel">Reel / Video corto</option>
                      <option value="top">Platillo / Servicio Top</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                    Descripción o condiciones
                  </label>
                  <textarea
                    rows={2}
                    value={reelDesc}
                    onChange={(e) => setReelDesc(e.target.value)}
                    placeholder="Incluye bebida, válido de lunes a viernes..."
                    className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm"
                  />
                </div>

                {/* MODALIDAD DE DESCUENTO AL CANJEAR EN CAJA */}
                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5 space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-[#0B1226]">
                      Modalidad del descuento al canjear
                    </label>
                    <p className="text-[11px] text-[#64748B]">
                      Define si el descuento aplica a un ítem en particular de tu carta (ej. 1/8 pollo, café estrella) o al total de la cuenta.
                    </p>
                    <div className="mt-2 grid grid-cols-1 sm:grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setReelTipoDescuento('item_especifico')}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          reelTipoDescuento === 'item_especifico'
                            ? 'border-[#1E56F0] bg-[#E6F1FF] text-[#1E56F0] font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-[#475569]'
                        }`}
                      >
                        <span className="block text-xs font-bold">Ítem / Platillo específico</span>
                        <span className="block text-[11px] text-[#64748B]">Aplica a un plato o producto de tu carta</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setReelTipoDescuento('total_porcentaje')}
                        className={`rounded-xl border p-2.5 text-left transition ${
                          reelTipoDescuento === 'total_porcentaje'
                            ? 'border-[#FF5A0F] bg-[#FFF3EF] text-[#C2410C] font-bold shadow-xs'
                            : 'border-slate-200 bg-white text-[#475569]'
                        }`}
                      >
                        <span className="block text-xs font-bold">% Descuento en total</span>
                        <span className="block text-[11px] text-[#64748B]">Ej. 15% de descuento en el ticket</span>
                      </button>
                    </div>
                  </div>

                  {reelTipoDescuento === 'item_especifico' && (
                    <div className="grid gap-3 sm:grid-cols-2 pt-2 border-t border-slate-200/60">
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#0B1226]">
                          Vincular ítem de tu carta (opcional)
                        </label>
                        <select
                          value={reelProductoId}
                          onChange={(e) => {
                            const selId = e.target.value;
                            setReelProductoId(selId);
                            const encontrado = datos?.productos.find((p) => p.id === selId);
                            if (encontrado) {
                              setReelProductoNombre(encontrado.nombre);
                              if (!reelPrecioRegular) setReelPrecioRegular(String(encontrado.precio));
                            }
                          }}
                          className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                        >
                          <option value="">Seleccionar ítem...</option>
                          {datos?.productos.map((prod) => (
                            <option key={prod.id} value={prod.id}>
                              {prod.nombre} ({formatearMoneda(prod.precio)})
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="mb-1 block text-[11px] font-semibold text-[#0B1226]">
                          Nombre del producto u oferta
                        </label>
                        <input
                          type="text"
                          value={reelProductoNombre}
                          onChange={(e) => setReelProductoNombre(e.target.value)}
                          placeholder="Ej. 1/8 de Pollo / Café Especial"
                          suppressHydrationWarning
                          autoComplete="off"
                          spellCheck={false}
                          className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-xs"
                        />
                      </div>
                    </div>
                  )}

                  {reelTipoDescuento === 'total_porcentaje' && (
                    <div className="pt-2 border-t border-slate-200/60">
                      <label className="mb-1 block text-[11px] font-semibold text-[#0B1226]">
                        Porcentaje de descuento al consumo total (%)
                      </label>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          max={100}
                          value={reelDescuentoPorcentaje}
                          onChange={(e) => setReelDescuentoPorcentaje(e.target.value)}
                          placeholder="Ej. 15"
                          suppressHydrationWarning
                          className="min-h-[38px] w-28 rounded-xl border border-slate-200 bg-white px-3 text-sm font-extrabold tabular-nums text-[#FF5A0F]"
                        />
                        <span className="text-xs text-[#64748B]">
                          Se descontará automáticamente del subtotal en caja.
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Precio oferta (S/)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={reelPrecioOferta}
                      onChange={(e) => setReelPrecioOferta(e.target.value)}
                      placeholder="Opcional"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Precio regular (S/)
                    </label>
                    <input
                      type="number"
                      min={0}
                      step="0.5"
                      value={reelPrecioRegular}
                      onChange={(e) => setReelPrecioRegular(e.target.value)}
                      placeholder="Opcional"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Válido hasta (opcional)
                    </label>
                    <input
                      type="date"
                      value={reelVigencia}
                      onChange={(e) => setReelVigencia(e.target.value)}
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                </div>

                <div className="rounded-xl border border-slate-200 bg-[#F8FAFC] p-3.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-semibold text-[#0B1226]">
                        Horario diario de validez (opcional)
                      </p>
                      <p className="text-[11px] text-[#64748B]">
                        Ideal para Happy Hour, promos de almuerzo o descuentos
                        nocturnos en licorerías y restobares (ej. 19:00 a 23:00).
                      </p>
                    </div>
                    {(reelHoraInicio || reelHoraFin) && (
                      <button
                        type="button"
                        onClick={() => {
                          setReelHoraInicio('');
                          setReelHoraFin('');
                        }}
                        className="text-[11px] font-semibold text-[#1E56F0] hover:underline"
                      >
                        Aplicar todo el día
                      </button>
                    )}
                  </div>
                  <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Hora inicio
                      </label>
                      <input
                        type="time"
                        value={reelHoraInicio}
                        onChange={(e) => setReelHoraInicio(e.target.value)}
                        className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[#475569]">
                        Hora fin
                      </label>
                      <input
                        type="time"
                        value={reelHoraFin}
                        onChange={(e) => setReelHoraFin(e.target.value)}
                        className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-white px-3 text-sm"
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[#0B1226]">
                    Imagen o video vertical (JPG, PNG, WEBP, MP4 o WEBM)
                  </label>
                  <div className="flex flex-wrap items-center gap-3">
                    <label className="inline-flex min-h-[42px] cursor-pointer items-center gap-2 rounded-xl border border-slate-200 bg-[#F8FAFC] px-4 text-xs font-semibold text-[#0B1226] hover:border-[#1E56F0]">
                      {subiendoMediaReel ? (
                        <Loader2 className="h-4 w-4 animate-spin text-[#1E56F0]" />
                      ) : (
                        <Upload className="h-4 w-4 text-[#1E56F0]" />
                      )}
                      Subir imagen o video
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp,video/mp4,video/webm"
                        onChange={(e) => void manejarSubidaMediaReel(e)}
                        className="sr-only"
                      />
                    </label>
                    {reelMediaUrl && (
                      <span className="text-xs font-medium text-emerald-700">
                        Archivo {reelMediaTipo} listo
                      </span>
                    )}
                  </div>
                </div>

                <label className="flex items-center gap-2 text-xs font-semibold text-[#0B1226]">
                  <input
                    type="checkbox"
                    checked={reelActivo}
                    onChange={(e) => setReelActivo(e.target.checked)}
                  />
                  Mostrar públicamente en la ficha de mi negocio
                </label>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => setFormReelAbierto(false)}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold text-[#475569]"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoReel}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {guardandoReel && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    Publicar
                  </button>
                </div>
              </form>
            )}

            {datos.reels.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-12 text-center">
                <Sparkles className="mx-auto h-9 w-9 text-[#FF5A0F]" />
                <h3 className="mt-3 font-display text-base font-bold text-[#0B1226]">
                  Sin reels ni ofertas publicadas
                </h3>
                <p className="mt-1 text-sm text-[#475569]">
                  Atrae más clientes publicando ofertas por tiempo limitado o videos
                  cortos de tus platillos más pedidos.
                </p>
              </div>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                {datos.reels.map((reel) => (
                  <div
                    key={reel.id}
                    className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white"
                  >
                    <div className="relative aspect-[9/13] w-full bg-[#0B1226]">
                      {reel.media_tipo === 'video' ? (
                        <video
                          src={reel.media_url}
                          controls
                          muted
                          playsInline
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <Image
                          src={reel.media_url}
                          alt={reel.titulo}
                          fill
                          sizes="320px"
                          className="object-cover"
                        />
                      )}
                      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-[#0B1226]/90 to-transparent" />
                      <div className="absolute inset-x-3 bottom-3 text-white">
                        <span className="text-[11px] font-semibold uppercase tracking-wide text-[#9DBDFF]">
                          {reel.tipo} · {reel.activo ? 'Activo' : 'Pausado'}
                          {reel.hora_inicio && reel.hora_fin
                            ? ` · ${reel.hora_inicio}-${reel.hora_fin}`
                            : ''}
                        </span>
                        <h3 className="line-clamp-1 font-display text-base font-bold">
                          {reel.titulo}
                        </h3>
                        {reel.precio_oferta !== null && (
                          <p className="text-xs font-bold tabular-nums text-[#FF5A0F]">
                            {formatearMoneda(reel.precio_oferta)}
                            {reel.precio_regular !== null && (
                              <span className="ml-2 text-slate-300 line-through">
                                {formatearMoneda(reel.precio_regular)}
                              </span>
                            )}
                          </p>
                        )}
                        {reel.tipo_descuento === 'total_porcentaje' && reel.descuento_porcentaje && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-[#FF5A0F] px-1.5 py-0.5 text-[10px] font-extrabold text-white">
                            {reel.descuento_porcentaje}% al total
                          </span>
                        )}
                        {reel.tipo_descuento === 'item_especifico' && reel.producto_nombre && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-600 px-1.5 py-0.5 text-[10px] font-bold text-white">
                            Ítem: {reel.producto_nombre}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center justify-between gap-2 p-3">
                      <button
                        type="button"
                        onClick={() => void alternarActivoReel(reel)}
                        className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0B1226] hover:bg-slate-50"
                      >
                        {reel.activo ? 'Pausar' : 'Activar'}
                      </button>

                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => abrirFormReel(reel)}
                          className="rounded-lg border border-slate-200 p-1.5 text-[#1E56F0]"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmElimReelId === reel.id ? (
                          <button
                            type="button"
                            onClick={() => void eliminarReel(reel.id)}
                            className="rounded-lg bg-rose-600 px-2 py-1 text-xs font-semibold text-white"
                          >
                            Eliminar
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmElimReelId(reel.id)}
                            className="rounded-lg border border-slate-200 p-1.5 text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* SECCIÓN 4: TRABAJADORES DEL NEGOCIO */}
        {seccion === 'trabajadores' && esGerencia && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div>
                <h2 className="font-display text-base font-bold text-[#0B1226]">
                  Equipo y trabajadores con acceso independiente
                </h2>
                <p className="text-xs text-[#64748B]">
                  Registra a tu personal con su DNI de 8 dígitos (se genera{' '}
                  <span className="font-medium text-[#0B1226]">DNI@jaku.com</span>)
                  o personaliza su correo cuando lo necesites.
                </p>
              </div>
              <button
                type="button"
                onClick={() => abrirFormTrabajador()}
                className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white"
              >
                <Plus className="h-4 w-4" />
                Agregar trabajador
              </button>
            </div>

            {formTrabAbierto && (
              <form
                onSubmit={manejarGuardarTrabajador}
                className="space-y-4 rounded-2xl border border-[#D5E5FF] bg-white p-6"
              >
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-lg font-bold text-[#0B1226]">
                    {trabEditando
                      ? `Editar trabajador: ${trabEditando.nombre}`
                      : 'Registrar trabajador por DNI'}
                  </h3>
                  <button
                    type="button"
                    onClick={() => {
                      setFormTrabAbierto(false);
                      setTrabEditando(null);
                    }}
                    className="rounded-lg p-1 text-[#64748B]"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                {errorTrab && (
                  <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-2.5 text-sm text-rose-700">
                    {errorTrab}
                  </div>
                )}

                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Nombre completo
                    </label>
                    <input
                      type="text"
                      required
                      value={trabNombre}
                      onChange={(e) => setTrabNombre(e.target.value)}
                      placeholder="Ej. Luis Mendoza"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      DNI (8 dígitos){trabEditando ? ' — opcional' : ''}
                    </label>
                    <input
                      type="text"
                      inputMode="numeric"
                      pattern="\d{8}"
                      maxLength={8}
                      required={!trabEditando && !trabEmail.trim()}
                      value={trabDni}
                      onChange={(e) => manejarCambioDniTrab(e.target.value)}
                      placeholder="Ej. 71234567"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Correo de acceso
                    </label>
                    <input
                      type="email"
                      required
                      value={trabEmail}
                      onChange={(e) => {
                        setTrabEmailManual(true);
                        setTrabEmail(e.target.value);
                      }}
                      placeholder="71234567@jaku.com"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                    <p className="mt-1 text-[11px] text-[#64748B]">
                      Por defecto se genera <span className="font-medium">DNI@jaku.com</span>; puedes cambiarlo ahora o editarlo después.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Cargo
                    </label>
                    <input
                      type="text"
                      required
                      value={trabCargo}
                      onChange={(e) => setTrabCargo(e.target.value)}
                      placeholder="Ej. Cocinero / Cajero / Redes"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      {trabEditando
                        ? 'Nueva contraseña (dejar vacío para mantener)'
                        : 'Contraseña inicial (mín. 8 caracteres)'}
                    </label>
                    <input
                      type="password"
                      required={!trabEditando}
                      minLength={8}
                      value={trabPass}
                      onChange={(e) => setTrabPass(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
                      Permisos dentro de este negocio
                    </label>
                    <select
                      value={trabRol}
                      onChange={(e) =>
                        setTrabRol(
                          e.target.value as 'gerente' | 'editor_catalogo' | 'operador'
                        )
                      }
                      className="min-h-[42px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3 text-sm"
                    >
                      <option value="editor_catalogo">
                        Editor de catálogo y reels
                      </option>
                      <option value="operador">
                        Operador (ofertas y disponibilidad)
                      </option>
                      <option value="gerente">
                        Gerente (todo el local y trabajadores)
                      </option>
                    </select>
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setFormTrabAbierto(false);
                      setTrabEditando(null);
                    }}
                    className="rounded-xl border border-slate-200 px-4 py-2 text-xs font-semibold"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardandoTrab}
                    className="inline-flex items-center gap-1.5 rounded-xl bg-[#1E56F0] px-5 py-2 text-xs font-semibold text-white disabled:opacity-60"
                  >
                    {guardandoTrab && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    {trabEditando ? 'Guardar cambios' : 'Crear acceso de trabajador'}
                  </button>
                </div>
              </form>
            )}

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Trabajador</th>
                      <th className="px-4 py-3">Cargo</th>
                      <th className="px-4 py-3">Rol</th>
                      <th className="px-4 py-3">Estado</th>
                      <th className="px-4 py-3 text-right">Acciones</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {datos.trabajadores.map((t) => (
                      <tr key={t.id} className="hover:bg-slate-50/70">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-[#0B1226]">{t.nombre}</p>
                          <p className="text-xs text-[#64748B]">
                            {t.dni ? <span className="tabular-nums">DNI {t.dni} · </span> : null}
                            {t.email}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs text-[#475569]">{t.cargo}</td>
                        <td className="px-4 py-3 text-xs font-semibold text-[#1E56F0]">
                          {ETIQUETAS_ROL_NEGOCIO[t.rol_negocio]}
                        </td>
                        <td className="px-4 py-3 text-xs font-semibold">
                          <span
                            className={
                              t.activo ? 'text-emerald-700' : 'text-rose-600'
                            }
                          >
                            {t.activo ? 'Activo' : 'Suspendido'}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right">
                          {t.rol_negocio !== 'propietario' && (
                            <div className="flex justify-end gap-1.5">
                              <button
                                type="button"
                                onClick={() => abrirFormTrabajador(t)}
                                title="Editar trabajador o cambiar correo"
                                className="rounded-lg border border-slate-200 p-1.5 text-[#1E56F0] hover:bg-blue-50"
                              >
                                <Edit3 className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => void alternarActivoTrabajador(t)}
                                className="rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-[#0B1226]"
                              >
                                {t.activo ? 'Suspender' : 'Reactivar'}
                              </button>
                              {confirmElimTrabId === t.id ? (
                                <button
                                  type="button"
                                  onClick={() => void eliminarTrabajador(t.id)}
                                  className="rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-semibold text-white"
                                >
                                  Confirmar
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmElimTrabId(t.id)}
                                  className="rounded-lg border border-slate-200 p-1.5 text-rose-600"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {/* SECCIÓN: MESAS EN VIVO, QR Y RESERVAS */}
        {seccion === 'mesas' && conMesas && (
          <SeccionMesasYReservas
            slugLocal={datos.local.slug}
            nombreLocal={datos.local.nombre}
            operativoInicial={datos.operativo}
            reservasIniciales={datos.reservas}
            qrsIniciales={datos.qrs}
            obtenerHeadersAuth={obtenerHeadersAuth}
            onActualizado={cargarResumen}
          />
        )}

        {/* SECCIÓN: VENTAS (POS RÁPIDO), QR DESCUENTO Y CAJA DIARIA */}
        {seccion === 'ventas' && conPos && (
          <SeccionVentasYCaja
            productos={datos.productos}
            mesas={datos.operativo.mesas}
            usaMesas={conMesas}
            ventasIniciales={datos.ventasData.ventas}
            cajasIniciales={datos.ventasData.cajas}
            obtenerHeadersAuth={obtenerHeadersAuth}
            onActualizado={cargarResumen}
          />
        )}

        {/* SECCIÓN: CONTROL DE HORARIOS Y ASISTENCIA DEL EQUIPO */}
        {seccion === 'asistencia' && (
          <SeccionAsistenciaEquipo
            trabajadores={datos.trabajadores}
            asistenciaInicial={datos.asistencia}
            obtenerHeadersAuth={obtenerHeadersAuth}
            onActualizado={cargarResumen}
          />
        )}

        {/* SECCIÓN 5: AUDITORÍA PROPIA DEL NEGOCIO */}
        {seccion === 'auditoria' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="relative min-w-[220px] flex-1">
                <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#64748B]" />
                <input
                  type="search"
                  value={busquedaAud}
                  onChange={(e) => setBusquedaAud(e.target.value)}
                  placeholder="Buscar por acción o responsable..."
                  autoComplete="off"
                  spellCheck={false}
                  suppressHydrationWarning
                  className="min-h-[38px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-9 pr-3 text-xs"
                />
              </div>
              <select
                value={filtroModAud}
                onChange={(e) =>
                  setFiltroModAud(e.target.value as 'todos' | ModuloAuditoriaLocal)
                }
                className="min-h-[38px] rounded-xl border border-slate-200 bg-white px-3 text-xs font-semibold"
              >
                <option value="todos">Todos los módulos</option>
                <option value="fotos">Galería de fotos</option>
                <option value="catalogo">Catálogo</option>
                <option value="reels">Reels y Ofertas</option>
                <option value="mesas">Mesas</option>
                <option value="reservas">Reservas</option>
                <option value="qr">Códigos QR</option>
                <option value="ventas">Ventas POS</option>
                <option value="caja">Caja diaria</option>
                <option value="asistencia">Horarios equipo</option>
                <option value="trabajadores">Trabajadores</option>
                <option value="negocio">Datos del negocio</option>
                <option value="resenas">Reseñas de clientes</option>
                <option value="acceso">Accesos</option>
              </select>
            </div>

            <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs sm:text-sm">
                  <thead className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-[#64748B]">
                    <tr>
                      <th className="px-4 py-3">Fecha</th>
                      <th className="px-4 py-3">Responsable</th>
                      <th className="px-4 py-3">Módulo</th>
                      <th className="px-4 py-3">Detalle de actividad</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {auditoriaFiltrada.length === 0 ? (
                      <tr>
                        <td
                          colSpan={4}
                          className="px-4 py-10 text-center text-sm text-[#64748B]"
                        >
                          No hay registros de auditoría que coincidan con el filtro.
                        </td>
                      </tr>
                    ) : (
                      auditoriaFiltrada.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-50/70">
                          <td className="whitespace-nowrap px-4 py-3 text-xs tabular-nums text-[#64748B]">
                            {new Date(item.fecha).toLocaleString('es-PE', {
                              day: '2-digit',
                              month: 'short',
                              hour: '2-digit',
                              minute: '2-digit',
                            })}
                          </td>
                          <td className="px-4 py-3">
                            <span className="font-semibold text-[#0B1226]">
                              {item.usuario_nombre}
                            </span>
                            <span className="block text-[11px] text-[#64748B]">
                              {item.usuario_rol}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-xs font-semibold uppercase text-[#1E56F0]">
                            {item.modulo} · {item.accion}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#0B1226]">
                            {item.detalle}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
      </main>
    </div>
  );
}
