'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  ArrowLeft,
  Building2,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Loader2,
  Mail,
  ShieldCheck,
  UserPlus,
} from 'lucide-react';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { PerfilUsuario } from '@/compartido/tipos';

type ModoAcceso = 'login' | 'registro' | 'recuperar' | 'negocio';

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
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensajeOk, setMensajeOk] = useState<string | null>(null);
  const [verLegal, setVerLegal] = useState<'terminos' | 'privacidad' | null>(null);

  const cambiarModo = (nuevo: ModoAcceso) => {
    setModo(nuevo);
    setError(null);
    setMensajeOk(null);
  };

  const manejarLogin = async (e: FormEvent, esNegocio: boolean) => {
    e.preventDefault();
    setError(null);
    setMensajeOk(null);
    setCargando(true);

    try {
      const endpoint = esNegocio ? '/api/v1/negocio/login' : '/api/v1/cuenta/login';
      const res = await fetch(endpoint, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim(), password }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        accessToken?: string | null;
        perfil?: PerfilUsuario;
        favoritosIds?: string[];
        error?: { mensaje?: string };
      };

      if (!res.ok || !data.perfil) {
        setError(data.error?.mensaje ?? 'No se pudo iniciar sesión.');
        return;
      }

      establecerSesion({
        perfil: data.perfil,
        favoritosIds: data.favoritosIds ?? [],
        accessToken: data.accessToken ?? null,
      });

      if (esNegocio || data.perfil.local_id) {
        router.push('/mi-negocio');
      } else {
        router.push('/explorar');
      }
      router.refresh();
    } catch {
      setError('Ocurrió un error de conexión. Intenta nuevamente.');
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
            'Cuenta creada. Revisa tu correo electrónico para confirmar tu cuenta antes de iniciar sesión.'
        );
        return;
      }

      establecerSesion({
        perfil: data.perfil,
        favoritosIds: data.favoritosIds ?? [],
        accessToken: data.accessToken ?? null,
      });

      router.push('/explorar');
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
          'Si el correo está registrado, enviamos instrucciones para restablecer tu contraseña.'
      );
    } catch {
      setError('No pudimos procesar tu solicitud en este momento.');
    } finally {
      setCargando(false);
    }
  };

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-12">
        {/* Columna izquierda: formulario principal */}
        <div className="rounded-2xl border border-[#D5E5FF] bg-white p-6 shadow-sm sm:p-8 lg:col-span-7">
          <div className="flex flex-wrap gap-1.5 rounded-xl bg-[#E6F1FF]/70 p-1">
            {[
              { id: 'login' as const, label: 'Iniciar sesión' },
              { id: 'registro' as const, label: 'Crear cuenta' },
              { id: 'negocio' as const, label: 'Soy negocio' },
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => cambiarModo(tab.id)}
                className={`flex-1 whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold transition sm:text-sm ${
                  modo === tab.id
                    ? 'bg-white text-[#0B1226] shadow-sm'
                    : 'text-[#475569] hover:text-[#0B1226]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="mt-6">
            {modo === 'login' && (
              <>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
                  Bienvenido de vuelta a JAKU
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Accede a tus lugares favoritos y gestiona tu perfil en Huamanga.
                </p>
              </>
            )}

            {modo === 'registro' && (
              <>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
                  Crea tu cuenta gratis en JAKU
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Guarda tus lugares favoritos, comparte experiencias y descubre
                  Huamanga a tu presupuesto.
                </p>
              </>
            )}

            {modo === 'negocio' && (
              <>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
                  Panel independiente de negocio
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Ingresa con el correo y contraseña exclusivos de tu establecimiento
                  para gestionar platillos, servicios, reels/ofertas, equipo y auditoría.
                </p>
              </>
            )}

            {modo === 'recuperar' && (
              <>
                <h1 className="font-display text-2xl font-extrabold text-[#0B1226]">
                  Recuperar contraseña
                </h1>
                <p className="mt-1 text-sm text-[#475569]">
                  Ingresa tu correo electrónico y te enviaremos un enlace seguro
                  para crear una nueva contraseña.
                </p>
              </>
            )}
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
              {error}
            </div>
          )}

          {mensajeOk && (
            <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{mensajeOk}</span>
            </div>
          )}

          {modo === 'registro' ? (
            <form onSubmit={manejarRegistro} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="reg-nombre"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Nombre completo
                </label>
                <input
                  id="reg-nombre"
                  type="text"
                  required
                  minLength={2}
                  value={nombre}
                  onChange={(e) => setNombre(e.target.value)}
                  placeholder="Ej. Valeria Quispe"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
              </div>

              <div>
                <label
                  htmlFor="reg-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Correo electrónico
                </label>
                <input
                  id="reg-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="reg-pass"
                    className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                  >
                    Contraseña (mín. 8 caracteres)
                  </label>
                  <div className="relative">
                    <input
                      id="reg-pass"
                      type={mostrarPass ? 'text' : 'password'}
                      required
                      minLength={8}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-10 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                    />
                    <button
                      type="button"
                      onClick={() => setMostrarPass((v) => !v)}
                      aria-label={mostrarPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                      className="absolute right-2.5 top-2.5 p-1 text-[#64748B] hover:text-[#0B1226]"
                    >
                      {mostrarPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>

                <div>
                  <label
                    htmlFor="reg-confirm"
                    className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                  >
                    Confirmar contraseña
                  </label>
                  <input
                    id="reg-confirm"
                    type={mostrarPass ? 'text' : 'password'}
                    required
                    minLength={8}
                    value={confirmarPassword}
                    onChange={(e) => setConfirmarPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                  />
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs leading-relaxed text-[#475569]">
                <input
                  type="checkbox"
                  checked={aceptoTerminos}
                  onChange={(e) => setAceptoTerminos(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E56F0] focus:ring-[#1E56F0]"
                />
                <span>
                  Acepto los{' '}
                  <button
                    type="button"
                    onClick={() => setVerLegal('terminos')}
                    className="font-semibold text-[#1E56F0] underline"
                  >
                    Términos de uso
                  </button>{' '}
                  y la{' '}
                  <button
                    type="button"
                    onClick={() => setVerLegal('privacidad')}
                    className="font-semibold text-[#1E56F0] underline"
                  >
                    Política de privacidad
                  </button>{' '}
                  de JAKU.
                </span>
              </label>

              <button
                type="submit"
                disabled={cargando}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                Crear cuenta gratis
              </button>
            </form>
          ) : modo === 'recuperar' ? (
            <form onSubmit={manejarRecuperar} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="rec-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  Correo registrado
                </label>
                <input
                  id="rec-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="tucorreo@ejemplo.com"
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Mail className="h-4 w-4" />
                )}
                Enviar enlace de recuperación
              </button>

              <button
                type="button"
                onClick={() => cambiarModo('login')}
                className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E56F0] hover:underline"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                Volver a iniciar sesión
              </button>
            </form>
          ) : (
            <form
              onSubmit={(e) => void manejarLogin(e, modo === 'negocio')}
              className="mt-6 space-y-4"
            >
              <div>
                <label
                  htmlFor="login-email"
                  className="mb-1.5 block text-xs font-semibold text-[#0B1226]"
                >
                  {modo === 'negocio'
                    ? 'Correo de tu negocio o trabajador'
                    : 'Correo electrónico'}
                </label>
                <input
                  id="login-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder={
                    modo === 'negocio'
                      ? 'negocio@tunegocio.pe'
                      : 'tucorreo@ejemplo.com'
                  }
                  className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                />
              </div>

              <div>
                <div className="mb-1.5 flex items-center justify-between">
                  <label
                    htmlFor="login-pass"
                    className="block text-xs font-semibold text-[#0B1226]"
                  >
                    Contraseña
                  </label>
                  <button
                    type="button"
                    onClick={() => cambiarModo('recuperar')}
                    className="text-xs font-semibold text-[#1E56F0] hover:underline"
                  >
                    ¿Olvidaste tu contraseña?
                  </button>
                </div>
                <div className="relative">
                  <input
                    id="login-pass"
                    type={mostrarPass ? 'text' : 'password'}
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] pl-3.5 pr-10 text-sm text-[#0B1226] outline-none transition focus:border-[#1E56F0] focus:bg-white focus:ring-2 focus:ring-[#E6F1FF]"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarPass((v) => !v)}
                    aria-label={mostrarPass ? 'Ocultar contraseña' : 'Ver contraseña'}
                    className="absolute right-2.5 top-2.5 p-1 text-[#64748B] hover:text-[#0B1226]"
                  >
                    {mostrarPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={cargando}
                className="inline-flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
              >
                {cargando ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <KeyRound className="h-4 w-4" />
                )}
                {modo === 'negocio'
                  ? 'Ingresar a mi panel de negocio'
                  : 'Iniciar sesión'}
              </button>

              {modo === 'negocio' && (
                <p className="pt-1 text-center text-xs text-[#475569]">
                  ¿Tu negocio aún no está en JAKU?{' '}
                  <Link
                    href="/registrar-negocio"
                    className="font-semibold text-[#1E56F0] hover:underline"
                  >
                    Regístralo gratis con su cuenta independiente
                  </Link>
                </p>
              )}
            </form>
          )}
        </div>

        {/* Columna derecha: accesos e info */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-5">
          <div className="rounded-2xl border border-[#D5E5FF] bg-[#E6F1FF]/60 p-6">
            <Building2 className="h-6 w-6 text-[#1E56F0]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-lg font-bold text-[#0B1226]">
              ¿Administras un negocio en Huamanga?
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
              Cada negocio tiene su panel independiente con contraseña propia para
              publicar platillos o servicios top, reels de ofertas, gestionar
              trabajadores y revisar su propia auditoría.
            </p>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Link
                href="/mi-negocio"
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#1E56F0] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1640B8]"
              >
                Ir a Mi Negocio
              </Link>
              <Link
                href="/registrar-negocio"
                className="inline-flex min-h-[40px] items-center justify-center rounded-xl border border-[#1E56F0] bg-white px-4 py-2 text-xs font-semibold text-[#1E56F0] transition hover:bg-white/80"
              >
                Registrar nuevo negocio
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6">
            <ShieldCheck className="h-6 w-6 text-[#FF7A59]" aria-hidden="true" />
            <h2 className="mt-3 font-display text-base font-bold text-[#0B1226]">
              Administración central de JAKU
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-[#475569]">
              Acceso exclusivo para el equipo administrador de la plataforma JAKU
              (verificación de establecimientos y asignación de credenciales).
            </p>
            <Link
              href="/admin"
              className="mt-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#1E56F0] hover:underline"
            >
              Ingresar al panel central
            </Link>
          </div>
        </div>
      </div>

      {verLegal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#0B1226]/55 p-4"
        >
          <div className="max-h-[80vh] w-full max-w-lg overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 shadow-xl">
            <h3 className="font-display text-xl font-bold text-[#0B1226]">
              {verLegal === 'terminos'
                ? 'Términos de uso de JAKU'
                : 'Política de privacidad de JAKU'}
            </h3>
            <div className="mt-3 space-y-2 text-sm leading-relaxed text-[#475569]">
              {verLegal === 'terminos' ? (
                <>
                  <p>
                    JAKU conecta a personas en Huamanga, Ayacucho con comercios
                    locales según presupuesto referencial por persona, categoría y
                    cercanía.
                  </p>
                  <p>
                    Al crear una cuenta te comprometes a proporcionar información
                    veraz, respetar a los establecimientos y no publicar contenido
                    ofensivo ni engañoso.
                  </p>
                </>
              ) : (
                <>
                  <p>
                    Solo recopilamos los datos mínimos necesarios para tu cuenta
                    (nombre y correo electrónico) y tus lugares guardados como
                    favoritos.
                  </p>
                  <p>
                    Nunca compartimos ni vendemos tus datos personales a terceros.
                    La ubicación del navegador solo se usa localmente para calcular
                    distancias en el mapa cuando tú lo autorizas.
                  </p>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={() => setVerLegal(null)}
              className="mt-5 inline-flex min-h-[40px] items-center justify-center rounded-xl bg-[#1E56F0] px-4 py-2 text-sm font-semibold text-white"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
