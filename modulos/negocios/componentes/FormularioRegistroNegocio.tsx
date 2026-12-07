'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import {
  Building2,
  CheckCircle2,
  KeyRound,
  Loader2,
  MapPin,
} from 'lucide-react';
import {
  CATEGORIAS_LOCAL,
  PLAZA_ARMAS_HUAMANGA,
} from '@/compartido/constantes/huamanga';
import { BackButton } from '@/compartido/componentes/BackButton';
import { useSesionJaku } from '@/compartido/proveedores/ProveedorSesion';
import type { PerfilUsuario } from '@/compartido/tipos';
import { SelectorUbicacion } from '@/modulos/mapa/componentes/SelectorUbicacion';

export function FormularioRegistroNegocio() {
  const router = useRouter();
  const { establecerSesion } = useSesionJaku();

  const [nombreNegocio, setNombreNegocio] = useState('');
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_LOCAL[0]);
  const [precioRef, setPrecioRef] = useState('25');
  const [direccion, setDireccion] = useState('');
  const [referencia, setReferencia] = useState('');
  const [telefono, setTelefono] = useState('');
  const [descripcion, setDescripcion] = useState('');
  const [lat, setLat] = useState<number>(PLAZA_ARMAS_HUAMANGA.lat);
  const [lng, setLng] = useState<number>(PLAZA_ARMAS_HUAMANGA.lng);

  const [nombrePropietario, setNombrePropietario] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmarPassword, setConfirmarPassword] = useState('');
  const [aceptoTerminos, setAceptoTerminos] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [exito, setExito] = useState(false);

  const manejarSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (password !== confirmarPassword) {
      setError('Las contraseñas no coinciden.');
      return;
    }
    if (!aceptoTerminos) {
      setError('Debes aceptar los términos y condiciones.');
      return;
    }

    setEnviando(true);
    try {
      const res = await fetch('/api/v1/negocio/registro', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          nombreNegocio: nombreNegocio.trim(),
          categoria,
          precio_ref: Number(precioRef),
          direccion: direccion.trim(),
          referencia: referencia.trim() || null,
          telefono: telefono.trim() || null,
          descripcion: descripcion.trim() || null,
          lat,
          lng,
          nombrePropietario: nombrePropietario.trim(),
          email: email.trim(),
          password,
          confirmarPassword,
          aceptoTerminos,
        }),
      });

      const data = (await res.json()) as {
        ok?: boolean;
        accessToken?: string | null;
        perfil?: PerfilUsuario | null;
        error?: { mensaje?: string };
      };

      if (!res.ok) {
        setError(data.error?.mensaje ?? 'No se pudo registrar tu negocio.');
        return;
      }

      if (data.perfil) {
        establecerSesion({
          perfil: data.perfil,
          accessToken: data.accessToken ?? null,
        });
      }

      setExito(true);
      setTimeout(() => {
        router.replace('/mi-negocio');
        router.refresh();
      }, 900);
    } catch {
      setError('Error de conexión al registrar tu negocio.');
    } finally {
      setEnviando(false);
    }
  };

  if (exito) {
    return (
      <div className="mx-auto max-w-2xl rounded-2xl border border-emerald-200 bg-white p-8 text-center shadow-sm">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-4 font-display text-2xl font-extrabold text-[#0B1226]">
          ¡Negocio registrado con acceso independiente!
        </h2>
        <p className="mt-2 text-sm text-[#475569]">
          Estamos abriendo el panel de tu negocio para que subas tus platillos,
          servicios top, reels y equipo de trabajo...
        </p>
      </div>
    );
  }

  return (
    <form
      onSubmit={manejarSubmit}
      className="mx-auto w-full max-w-4xl space-y-6 rounded-2xl border border-[#D5E5FF] bg-white p-6 shadow-sm sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-5">
        <div>
          <span className="text-xs font-bold uppercase tracking-wider text-[#1E56F0]">
            Registro de Establecimientos · Huamanga
          </span>
          <h1 className="mt-1 font-display text-2xl font-extrabold text-[#0B1226] sm:text-3xl">
            Crea el panel independiente de tu negocio
          </h1>
          <p className="mt-1 text-sm text-[#475569]">
            Tendrás tu propia contraseña para subir platillos o servicios top,
            reels de ofertas, trabajadores y ver tu propia auditoría.
          </p>
        </div>

        <Link
          href="/mi-negocio"
          className="inline-flex items-center gap-1.5 rounded-xl border border-[#D5E5FF] bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-[#1E56F0] hover:bg-[#E6F1FF]"
        >
          <KeyRound className="h-3.5 w-3.5" />
          Ya tengo acceso de negocio
        </Link>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* Bloque 1: Datos del negocio */}
      <div className="space-y-4">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B1226]">
          <Building2 className="h-5 w-5 text-[#1E56F0]" />
          1. Datos del establecimiento
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Nombre comercial
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={nombreNegocio}
              onChange={(e) => setNombreNegocio(e.target.value)}
              placeholder="Ej. Picantería El Portal Ayacuchano"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Categoría principal
            </label>
            <select
              value={categoria}
              onChange={(e) => setCategoria(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            >
              {CATEGORIAS_LOCAL.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Precio referencial por persona (S/)
            </label>
            <input
              type="number"
              required
              min={1}
              step="0.5"
              value={precioRef}
              onChange={(e) => setPrecioRef(e.target.value)}
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm tabular-nums"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Teléfono o WhatsApp
            </label>
            <input
              type="tel"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="966123456"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
            Dirección en Huamanga
          </label>
          <input
            type="text"
            required
            minLength={5}
            value={direccion}
            onChange={(e) => setDireccion(e.target.value)}
            placeholder="Jr. 28 de Julio 210, Huamanga"
            className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
          />
        </div>

        <div>
          <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
            Descripción corta
          </label>
          <textarea
            rows={2}
            value={descripcion}
            onChange={(e) => setDescripcion(e.target.value)}
            placeholder="Especialidades, ambiente y propuesta para tus visitantes..."
            className="w-full rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm"
          />
        </div>

        <div>
          <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#0B1226]">
            <MapPin className="h-4 w-4 text-[#FF5A0F]" />
            Ubicación exacta del local en el mapa de Huamanga
          </p>
          <SelectorUbicacion
            lat={lat}
            lng={lng}
            categoria={categoria}
            alCambiar={(nuevaLat, nuevaLng) => {
              setLat(nuevaLat);
              setLng(nuevaLng);
            }}
            alSugerirDireccion={(dir) => setDireccion(dir)}
            direccionActual={direccion}
            referenciaActual={referencia}
            alCambiarReferencia={(ref) => setReferencia(ref)}
            alturaClase="h-80"
          />
        </div>
      </div>

      {/* Bloque 2: Credenciales independientes del propietario */}
      <div className="space-y-4 border-t border-slate-100 pt-6">
        <h2 className="flex items-center gap-2 font-display text-lg font-bold text-[#0B1226]">
          <KeyRound className="h-5 w-5 text-[#1E56F0]" />
          2. Acceso independiente del propietario
        </h2>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Nombre del propietario o responsable
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={nombrePropietario}
              onChange={(e) => setNombrePropietario(e.target.value)}
              placeholder="Ej. Carlos Huamán"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Correo de acceso para tu negocio
            </label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="admin@minegocio.pe"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Contraseña independiente (mín. 8 caracteres)
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-[#0B1226]">
              Confirmar contraseña
            </label>
            <input
              type="password"
              required
              minLength={8}
              value={confirmarPassword}
              onChange={(e) => setConfirmarPassword(e.target.value)}
              placeholder="••••••••"
              className="min-h-[44px] w-full rounded-xl border border-slate-200 bg-[#F8FAFC] px-3.5 text-sm"
            />
          </div>
        </div>

        <label className="flex items-start gap-2.5 text-xs text-[#475569]">
          <input
            type="checkbox"
            checked={aceptoTerminos}
            onChange={(e) => setAceptoTerminos(e.target.checked)}
            className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#1E56F0]"
          />
          <span>
            Declaro representar a este establecimiento y acepto que JAKU revise
            y verifique los datos antes de su publicación pública.
          </span>
        </label>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
        <BackButton fallbackHref="/" label="Volver al inicio" />
        <button
          type="submit"
          disabled={enviando}
          className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#1E56F0] px-6 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-[#1640B8] disabled:opacity-60"
        >
          {enviando && <Loader2 className="h-4 w-4 animate-spin" />}
          Registrar negocio y abrir panel
        </button>
      </div>
    </form>
  );
}
