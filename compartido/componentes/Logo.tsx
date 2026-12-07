import React from 'react';
import Image from 'next/image';

interface LogoProps {
  variant?: 'claro' | 'oscuro';
  className?: string;
  imgClassName?: string;
  width?: number;
  height?: number;
}

export function Logo({
  variant = 'claro',
  className = '',
  imgClassName = 'h-9 w-auto object-contain',
  width = 132,
  height = 66,
}: LogoProps) {
  const src =
    variant === 'oscuro'
      ? '/img/logo/Jaku_logo_final_oscuro.svg'
      : '/img/logo/Jaku_logo_final.svg';

  return (
    <div className={`inline-flex items-center shrink-0 select-none ${className}`}>
      <Image
        src={src}
        alt="Jaku - Huamanga"
        width={width}
        height={height}
        unoptimized
        className={imgClassName}
      />
    </div>
  );
}
