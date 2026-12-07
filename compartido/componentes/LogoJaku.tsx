import React from 'react';
import { Logo } from './Logo';

interface PropiedadesLogoJaku {
  variante?: 'compacto' | 'completo';
  fondo?: 'claro' | 'oscuro';
  className?: string;
}

export function LogoJaku({
  fondo = 'claro',
  className = '',
}: PropiedadesLogoJaku) {
  return <Logo variant={fondo} className={className} />;
}
