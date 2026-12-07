'use client';

import { useEffect, useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  UserPlus,
} from 'lucide-react';
import { Logo } from '@/compartido/componentes/Logo';
import { BackButton } from '@/compartido/componentes/BackButton';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { PerfilUsuario } from '@/compartido/tipos';
import { guardarTokenAdmin } from '@/modulos/admin/clienteAuth';

type ModoAcceso = 'login' | 'registro' | 'recuperar';

interface PropiedadesPortalAcceso {
  modoInicial: ModoAcceso;
}

export function PortalAccesoView({ modoInicial }: PropiedadesPortalAcceso) {
  const router = useRouter();
  const { establecerSesion } = useSesionJaku();

  const [modo, setModo] = useState<ModoAcceso>(modoInicial);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [aceptoTerminos, setAceptoTerminos] = useState(false);
  const [mostrarPass, setMostrarPass] = useState(false);
  const [mostrarConfirmarPass, setMostrarConfirmarPass] = useState(false);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [verLegal, setVerLegal] = useState<'terminos' | 'privacidad' | null>(null);

  useEffect(() => {
    if (!verLegal) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setVerLegal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [verLegal]);

  const cambiarModo = (nuevo: ModoAcceso) => {
    setModo(nuevo);
    setError(null);
    setMensajeOk(null);
    setPassword('');
    setConfirmarPassword('');
  };

  const manejarLogin = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMensajeOk(null);
    setCargando(true);

    try {
      const res = await fetch('/api/v1/cuenta/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        accessToken?: string | null;
        perfil?: PerfilUsuario;
        destino?: string;
        favoritosIds?: string[];
        error?: { mensaje?: string };
      };

      if (!res.ok || !data.perfil) {
        setError(data.error?.mensaje ?? 'Correo o contraseña incorrectos.');
        return;
      }

      establecerSesion({
        perfil: data.perfil,
        favoritosIds: data.favoritosIds ?? [],
        accessToken: data.accessToken ?? null,
      });

      if (
        data.perfil.rol === 'admin' ||
        data.perfil.rol === 'superadmin' ||
        data.perfil.rol === 'admin_sede'
      ) {
        guardarTokenAdmin(data.accessToken);
      }

      const destino = data.destino ?? (data.perfil.local_id ? '/mi-negocio' : '/explorar');
      router.replace(destino);
      router.refresh();
    } catch {
      setError('Ocurrió un error de conexión al iniciar sesión. Inténtalo de nuevo.');
    } finally {
      setCargando(false);
    }
  };

  const manejarRegistro = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMensajeOk(null);

    if (password !== confirmarPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!aceptoTerminos) {
      setError('Debes aceptar los Términos de uso y la Política de privacidad.');
      return;
    }

    setCargando(true);
    try {
      const res = await fetch('/api/v1/cuenta/registro', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombre: nombre.trim(),
          email: email.trim(),
          password,
          confirmarPassword,
          aceptoTerminos,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        requiereConfirmacion?: boolean;
        mensaje?: string;
        accessToken?: string | null;
        perfil?: PerfilUsuario;
        favoritosIds?: string[];
        error?: { mensaje?: string };
      };

      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo crear tu cuenta.');
        return;
      }

      if (data.requiereConfirmacion || !data.perfil) {
        setMensajeOk(
          data.mensaje ??
            'Cuenta creada con éxito. Revisa tu correo para confirmarla antes de iniciar sesión.'
        );
        return;
      }

      establecerSesion({
        perfil: data.perfil,
        favoritosIds: data.favoritosIds ?? [],
        accessToken: data.accessToken ?? null,
      });

      router.replace('/explorar');
      router.refresh();
    } catch {
      setError('Ocurrió un error al registrar la cuenta.');
    } finally {
      setCargando(false);
    }
  };

  const manejarRecuperar = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setMensajeOk(null);
    setCargando(true);

    try {
      const res = await fetch('/api/v1/cuenta/recuperar', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });

      const data = (await res.json()) as {
        mensaje?: string;
        error?: { mensaje?: string };
      };

      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo enviar el enlace.');
        return;
      }

      setMensajeOk(
        data.mensaje ??
          'Si el correo está registrado en JAKU, enviamos instrucciones para restablecer tu contraseña.'
      );
    } catch {
      setError('No pudimos procesar tu solicitud en este momento.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="mx-auto flex w-full max-w-md flex-col items-center justify-center px-4 py-12 sm:px-6">
      <div className="w-full rounded-3xl border border-[#D5E5FF] bg-white p-7 shadow-sm sm:p-9">
        <div className="mb-6">
          <BackButton fallbackHref="/" label="Volver al inicio" />
        </div>
        {/* Logotipo JAKU destacado */}
        <div className="flex flex-col items-center text-center">
          <Link
            href="/"
            className="inline-flex focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#1E56F0]"
          >
            <Logo variant="claro" imgClassName="h-10 w-auto object-contain" />
          </Link>
          <h1 className="mt-5 font-display text-2xl font-extrabold text-[#0B1226]">
            {modo === 'login' && 'Iniciar sesión'}
            {modo === 'registro' && 'Crear cuenta'}
            {modo === 'recuperar' && 'Recuperar contraseña'}
          </h1>
          <p className="mt-1.5 text-xs text-[#64748B]">
            {modo === 'login' && 'Ingresa a tu cuenta para continuar en JAKU'}
            {modo === 'registro' && 'Regístrate como cliente para guardar tus lugares favoritos'}
            {modo === 'recuperar' && 'Ingresa tu correo para recibir las instrucciones'}
          </p>
        </div>

        {/* Notificaciones de error o éxito */}
        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700"
          >
            {error}
          </div>
        )}

        {mensajeOk && (
          <div
            role="status"
            className="mt-5 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
          >
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <p>{mensajeOk}</p>
          </div>
        )}

        {/* 1. Formulario Único de Inicio de Sesión */}
        {modo === 'login' && (
          <form onSubmit={manejarLogin} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="correo-login"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Correo electrónico
              </label>
              <input
                id="correo-login"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
              />
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between">
                <label
                  htmlFor="pass-login"
                  className="block text-xs font-semibold text-[#0B1226]"
                >
                  Contraseña
                </label>
                <button
                  type="button"
                  onClick={() => cambiarModo('recuperar')}
                  className="text-xs font-medium text-[#1E56F0] hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              <div className="relative">
                <input
                  id="pass-login"
                  type={mostrarPass ? 'text' : 'password'}
                  required
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-11 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPass((v) => !v)}
                  aria-label={mostrarPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] transition hover:bg-slate-200 hover:text-[#0B1226]"
                >
                  {mostrarPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
            >
              {cargando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              Iniciar sesión
            </button>

            <div className="border-t border-slate-100 pt-4 text-center">
              <p className="text-xs text-[#64748B]">
                ¿No tienes una cuenta?{' '}
                <button
                  type="button"
                  onClick={() => cambiarModo('registro')}
                  className="font-semibold text-[#1E56F0] hover:underline"
                >
                  Crear cuenta de cliente
                </button>
              </p>
            </div>
          </form>
        )}

        {/* 2. Registro Público Exclusivo para Clientes */}
        {modo === 'registro' && (
          <form onSubmit={manejarRegistro} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="registro-nombre"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Nombre completo
              </label>
              <input
                id="registro-nombre"
                type="text"
                required
                value={nombre}
                onChange={(e) => setNombre(e.target.value)}
                placeholder="Ej. Rodrigo Cayllahua"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
              />
            </div>

            <div>
              <label
                htmlFor="registro-correo"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Correo electrónico
              </label>
              <input
                id="registro-correo"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
              />
            </div>

            <div>
              <label
                htmlFor="registro-pass"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Contraseña
              </label>
              <div className="relative">
                <input
                  id="registro-pass"
                  type={mostrarPass ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={8}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Mínimo 8 caracteres"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-11 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
                <button
                  type="button"
                  onClick={() => setMostrarPass((v) => !v)}
                  aria-label={mostrarPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                  className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] transition hover:bg-slate-200 hover:text-[#0B1226]"
                >
                  {mostrarPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <label
                htmlFor="registro-confirmar-pass"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Confirmar contraseña
              </label>
              <div className="relative">
                <input
                  id="registro-confirmar-pass"
                  type={mostrarConfirmarPass ? 'text' : 'password'}
                  required
                  autoComplete="new-password"
                  minLength={8}
                  value={confirmarPassword}
                  onChange={(e) => setConfirmarPassword(e.target.value)}
                  placeholder="Repite la contraseña"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-11 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
                <button
                  type="button"
                  onClick={() => setMostrarConfirmarPass((v) => !v)}
                  aria-label={
                    mostrarConfirmarPass ? 'Ocultar contraseña' : 'Ver contraseña'
                  }
                  className="absolute right-2.5 top-2.5 inline-flex h-7 w-7 items-center justify-center rounded-lg text-[#64748B] transition hover:bg-slate-200 hover:text-[#0B1226]"
                >
                  {mostrarConfirmarPass ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex items-start gap-2.5 pt-1 text-xs text-[#475569]">
              <input
                type="checkbox"
                required
                checked={aceptoTerminos}
                onChange={(e) => setAceptoTerminos(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E56F0] focus:ring-[#1E56F0]"
              />
              <span>
                Acepto los{' '}
                <button
                  type="button"
                  onClick={() => setVerLegal('terminos')}
                  className="font-semibold text-[#1E56F0] underline underline-offset-2"
                >
                  Términos de uso
                </button>{' '}
                y la{' '}
                <button
                  type="button"
                  onClick={() => setVerLegal('privacidad')}
                  className="font-semibold text-[#1E56F0] underline underline-offset-2"
                >
                  Política de privacidad
                </button>
                .
              </span>
            </label>

            <button
              type="submit"
              disabled={cargando}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
            >
              {cargando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <UserPlus className="h-4 w-4" />
              )}
              Crear cuenta
            </button>

            <div className="border-t border-slate-100 pt-4 text-center">
              <p className="text-xs text-[#64748B]">
                ¿Ya tienes una cuenta?{' '}
                <button
                  type="button"
                  onClick={() => cambiarModo('login')}
                  className="font-semibold text-[#1E56F0] hover:underline"
                >
                  Iniciar sesión
                </button>
              </p>
            </div>
          </form>
        )}

        {/* 3. Recuperación de Contraseña */}
        {modo === 'recuperar' && (
          <form onSubmit={manejarRecuperar} className="mt-6 space-y-4">
            <div>
              <label
                htmlFor="correo-recuperar"
                className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
              >
                Correo electrónico registrado
              </label>
              <input
                id="correo-recuperar"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="tu@correo.com"
                className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
              />
            </div>

            <button
              type="submit"
              disabled={cargando}
              className="mt-2 inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
            >
              {cargando ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Mail className="h-4 w-4" />
              )}
              Enviar instrucciones
            </button>

            <div className="pt-2 text-center">
              <button
                type="button"
                onClick={() => cambiarModo('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E56F0] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a iniciar sesión
              </button>
            </div>
          </form>
        )}
      </div>

      {/* Modal de Términos Legales */}
      {verLegal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4 backdrop-blur-xs"
        >
          <div className="max-h-[85vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="font-display text-xl font-bold text-[#0B1226]">
              {verLegal === 'terminos'
                ? 'Términos de uso de JAKU'
                : 'Política de privacidad de JAKU'}
            </h3>
            <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-[#475569]">
              {verLegal === 'terminos' ? (
                <>
                  <p>
                    JAKU es la plataforma de descubrimiento de negocios y gastronomía
                    en Huamanga, Ayacucho, orientada a presupuesto referencial por
                    persona.
                  </p>
                  <p>
                    Al registrarte como cliente te comprometes a hacer un uso honesto
                    y respetuoso de la plataforma, cuidando la integridad de los
                    establecimientos y de la comunidad ayacuchana.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Recopilamos únicamente los datos mínimos indispensables para tu
                    cuenta de cliente (nombre, correo y lista de favoritos).
                  </p>
                  <p>
                    Tus datos se gestionan con altos estándares de seguridad y
                    confidencialidad bajo la Ley N.° 29733 de Protección de Datos
                    Personales. Nunca vendemos tu información.
                  </p>
                </>
              )}
            </div>
            <div className="mt-5 text-right">
              <button
                type="button"
                onClick={() => setVerLegal(null)}
                className="inline-flex min-h-[38px] items-center justify-center rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1640B8]"
              >
                Aceptar y cerrar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
