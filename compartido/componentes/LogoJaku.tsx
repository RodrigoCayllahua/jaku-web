import { useId } from 'react';

interface PropiedadesLogoJaku {
  variante?: 'compacto' | 'completo';
  fondo?: 'claro' | 'oscuro';
  className?: string;
}

export function LogoJaku({
  variante = 'compacto',
  fondo = 'claro',
  className = '',
}: PropiedadesLogoJaku) {
  const uid = useId().replace(/:/g, '');
  const esOscuro = fondo === 'oscuro';
  const colorAzul = esOscuro ? '#9DBDFF' : '#1E56F0';
  const colorAzulSecundario = esOscuro ? '#6D9BFF' : '#3B74FF';
  const colorNaranja = '#FF7A59';
  const idGlow = `jaku-glow-${uid}`;
  const idBg = `jaku-sky-${uid}`;
  const idPin = `jaku-pin-${uid}`;

  if (variante === 'compacto') {
    return (
      <span
        className={`inline-flex items-center gap-2.5 select-none whitespace-nowrap shrink-0 ${className}`}
        aria-label="jaku"
      >
        <svg
          width="34"
          height="34"
          viewBox="0 0 64 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <defs>
            <linearGradient id={idBg} x1="8" y1="6" x2="58" y2="60" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#FFFFFF" />
              <stop offset="100%" stopColor="#E6F1FF" />
            </linearGradient>
            <linearGradient id={idPin} x1="36" y1="10" x2="36" y2="36" gradientUnits="userSpaceOnUse">
              <stop offset="0%" stopColor="#4E83FF" />
              <stop offset="100%" stopColor="#1E56F0" />
            </linearGradient>
            <radialGradient id={idGlow} cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#FF7A59" stopOpacity="0.45" />
              <stop offset="100%" stopColor="#FF7A59" stopOpacity="0" />
            </radialGradient>
          </defs>
          <rect width="64" height="64" rx="16" fill={`url(#${idBg})`} stroke="#D5E5FF" strokeWidth="1.5" />
          <path
            d="M36 11C29.9 11 25 15.9 25 22C25 29.4 36 37 36 37C36 37 47 29.4 47 22C47 15.9 42.1 11 36 11Z"
            fill={`url(#${idPin})`}
          />
          <circle cx="36" cy="21.5" r="4" fill="#FFFFFF" />
          <circle cx="34.5" cy="41.5" r="2.1" fill="#1E56F0" />
          <circle cx="32.2" cy="46.8" r="2.2" fill="#1E56F0" />
          <circle cx="27.5" cy="50.5" r="2.4" fill="#1E56F0" />
          <circle cx="20" cy="48.5" r="8" fill={`url(#${idGlow})`} />
          <circle cx="20" cy="48.5" r="4.2" fill={colorNaranja} />
        </svg>

        <svg
          width="74"
          height="32"
          viewBox="0 0 148 64"
          fill="none"
          xmlns="http://www.w3.org/2000/svg"
          aria-hidden="true"
          className="shrink-0"
        >
          <path
            d="M17 4C11.5 4 7 8.5 7 14C7 20.8 17 27 17 27C17 27 27 20.8 27 14C27 8.5 22.5 4 17 4Z"
            fill={colorAzul}
          />
          <circle cx="17" cy="13.5" r="3.6" fill={esOscuro ? '#0B1226' : '#FFFFFF'} />
          <path
            d="M17 30V47C17 52 20.5 55.5 26 55.5H31"
            stroke={colorAzul}
            strokeWidth="7.5"
            strokeLinecap="round"
          />
          <text
            x="33"
            y="47"
            fill={colorAzul}
            fontFamily="var(--font-outfit), Outfit, system-ui, sans-serif"
            fontWeight="800"
            fontSize="38"
            letterSpacing="-1.5"
          >
            aku
          </text>
          <circle cx="43" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="56" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="69" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="82" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="95" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="108" cy="55.5" r="3" fill={colorAzulSecundario} />
          <circle cx="127" cy="55.5" r="11" fill={colorNaranja} fillOpacity="0.22" />
          <circle cx="127" cy="55.5" r="5.5" fill={colorNaranja} />
        </svg>
      </span>
    );
  }

  return (
    <div className={`inline-flex items-center gap-3.5 select-none ${className}`} aria-label="jaku">
      <svg
        width="44"
        height="44"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <defs>
          <linearGradient id={idBg} x1="8" y1="6" x2="58" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#E6F1FF" />
          </linearGradient>
          <linearGradient id={idPin} x1="36" y1="10" x2="36" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#4E83FF" />
            <stop offset="100%" stopColor="#1E56F0" />
          </linearGradient>
          <radialGradient id={idGlow} cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FF7A59" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FF7A59" stopOpacity="0" />
          </radialGradient>
        </defs>
        <rect width="64" height="64" rx="16" fill={`url(#${idBg})`} />
        <path
          d="M36 11C29.9 11 25 15.9 25 22C25 29.4 36 37 36 37C36 37 47 29.4 47 22C47 15.9 42.1 11 36 11Z"
          fill={`url(#${idPin})`}
        />
        <circle cx="36" cy="21.5" r="4" fill="#FFFFFF" />
        <circle cx="34.5" cy="41.5" r="2.1" fill="#1E56F0" />
        <circle cx="32.2" cy="46.8" r="2.2" fill="#1E56F0" />
        <circle cx="27.5" cy="50.5" r="2.4" fill="#1E56F0" />
        <circle cx="20" cy="48.5" r="8" fill={`url(#${idGlow})`} />
        <circle cx="20" cy="48.5" r="4.2" fill={colorNaranja} />
      </svg>

      <svg
        width="108"
        height="46"
        viewBox="0 0 148 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <path
          d="M17 4C11.5 4 7 8.5 7 14C7 20.8 17 27 17 27C17 27 27 20.8 27 14C27 8.5 22.5 4 17 4Z"
          fill={colorAzul}
        />
        <circle cx="17" cy="13.5" r="3.6" fill={esOscuro ? '#0B1226' : '#FFFFFF'} />
        <path
          d="M17 30V47C17 52 20.5 55.5 26 55.5H31"
          stroke={colorAzul}
          strokeWidth="7.5"
          strokeLinecap="round"
        />
        <text
          x="33"
          y="47"
          fill={colorAzul}
          fontFamily="var(--font-outfit), Outfit, system-ui, sans-serif"
          fontWeight="800"
          fontSize="38"
          letterSpacing="-1.5"
        >
          aku
        </text>
        <circle cx="43" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="56" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="69" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="82" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="95" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="108" cy="55.5" r="3" fill={colorAzulSecundario} />
        <circle cx="127" cy="55.5" r="11" fill={colorNaranja} fillOpacity="0.22" />
        <circle cx="127" cy="55.5" r="5.5" fill={colorNaranja} />
      </svg>
    </div>
  );
}
