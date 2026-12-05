import type { Metadata, Viewport } from 'next';
import { Figtree, Outfit } from 'next/font/google';
import { ProveedorSesion } from '@/compartido/proveedores/ProveedorSesion';
import './globals.css';

const outfit = Outfit({
  subsets: ['latin'],
  weight: ['600', '700', '800'],
  variable: '--font-outfit',
  display: 'swap',
});

const figtree = Figtree({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-figtree',
  display: 'swap',
});

export const metadata: Metadata = {
  title: {
    default: 'JAKU | Tu plan ideal en Huamanga según tu presupuesto y cercanía',
    template: '%s | JAKU Huamanga',
  },
  description:
    'Descubre dónde ir, qué hacer y cuánto gastar en Huamanga, Ayacucho. Encuentra restaurantes, cafés, bares, miradores y más según tu presupuesto por persona.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#1E56F0',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className={`${outfit.variable} ${figtree.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-[#F8FAFC] font-sans text-[#0B1226] antialiased" suppressHydrationWarning>
        <ProveedorSesion>{children}</ProveedorSesion>
      </body>
    </html>
  );
}
