import Link from 'next/link';
import { Logo } from '@/compartido/componentes/Logo';

export function PiePagina() {
  return (
    <footer className="border-t border-[#1A2647] bg-[#0B1226] text-slate-300">
      <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
          <div className="space-y-3">
            <Logo variant="oscuro" imgClassName="h-10 w-auto object-contain" />
            <p className="max-w-md text-sm leading-relaxed text-slate-300">
              Tu plan ideal en Huamanga, según tu presupuesto y cercanía.
            </p>
          </div>

          <nav
            aria-label="Enlaces del pie de página"
            className="flex flex-wrap gap-x-7 gap-y-3 text-sm font-medium text-slate-300"
          >
            <Link href="/explorar" className="transition hover:text-[#9DBDFF]">
              Explorar lugares
            </Link>
            <Link href="/categorias" className="transition hover:text-[#9DBDFF]">
              Categorías
            </Link>
            <Link href="/mapa" className="transition hover:text-[#9DBDFF]">
              Mapa de Huamanga
            </Link>
            <Link href="/como-funciona" className="transition hover:text-[#9DBDFF]">
              Cómo funciona
            </Link>
            <Link
              href="/registrar-negocio"
              className="transition hover:text-[#9DBDFF]"
            >
              Registrar negocio
            </Link>
            <Link href="/mi-negocio" className="transition hover:text-[#9DBDFF]">
              Panel de negocios
            </Link>
            <Link href="/acceso" className="transition hover:text-[#9DBDFF]">
              Ingresar
            </Link>
          </nav>
        </div>

        <div className="mt-8 flex flex-col gap-2 border-t border-white/10 pt-6 text-xs text-slate-400 sm:flex-row sm:items-center sm:justify-between">
          <p>JAKU · Plataforma de descubrimiento local en Huamanga, Ayacucho.</p>
          <p>Precios referenciales por persona · Horarios en hora local de Perú.</p>
        </div>
      </div>
    </footer>
  );
}
