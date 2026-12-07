'use client';

import React from 'react';
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

interface BackButtonProps {
  fallbackHref?: string;
  label?: string;
  className?: string;
  onClick?: () => void;
}

function esRutaAuth(ruta: string): boolean {
  return (
    ruta.startsWith('/acceso') ||
    ruta.startsWith('/admin/login') ||
    ruta.startsWith('/cuenta/restablecer')
  );
}

export function BackButton({
  fallbackHref = '/admin',
  label = 'Volver',
  className = '',
  onClick,
}: BackButtonProps) {
  const router = useRouter();

  const handleBack = () => {
    if (onClick) {
      onClick();
      return;
    }

    try {
      if (typeof window === 'undefined') {
        router.push(fallbackHref);
        return;
      }

      const actual = `${window.location.pathname}${window.location.search}`;
      const prevGuardada = window.sessionStorage.getItem('jaku_nav_prev');
      const hasHistory = window.history.length > 1;

      const tienePrevSegura =
        hasHistory &&
        Boolean(prevGuardada) &&
        prevGuardada !== actual &&
        !esRutaAuth(prevGuardada!);

      const referrer = typeof document !== 'undefined' ? document.referrer : '';
      let referrerPath = '';
      let esMismoOrigenReferrer = false;

      if (referrer) {
        try {
          const refUrl = new URL(referrer);
          esMismoOrigenReferrer = refUrl.origin === window.location.origin;
          referrerPath = `${refUrl.pathname}${refUrl.search}`;
        } catch {
          esMismoOrigenReferrer = false;
        }
      }

      const tieneReferrerSeguro =
        hasHistory &&
        esMismoOrigenReferrer &&
        referrerPath !== '' &&
        referrerPath !== actual &&
        !esRutaAuth(referrerPath);

      if (tienePrevSegura || tieneReferrerSeguro) {
        router.back();
      } else {
        router.push(fallbackHref);
      }
    } catch {
      router.push(fallbackHref);
    }
  };

  return (
    <button
      type="button"
      onClick={handleBack}
      aria-label="Volver a la pantalla anterior"
      className={`inline-flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-xl border border-[#D5E5FF] bg-white px-3.5 py-2 text-xs font-semibold text-[#1E56F0] shadow-xs transition hover:border-[#1E56F0] hover:bg-[#E6F1FF]/50 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#1E56F0] focus-visible:ring-offset-2 ${className}`}
    >
      <ArrowLeft className="h-4 w-4 shrink-0 text-[#1E56F0]" aria-hidden="true" />
      <span>{label}</span>
    </button>
  );
}
