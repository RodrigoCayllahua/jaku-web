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
  icons: {
    icon: [
      { url: '/icons/favicon.ico' },
      { url: '/icons/favicon.svg', type: 'image/svg+xml' },
    ],
    apple: [{ url: '/icons/apple-touch-icon.png' }],
  },
  openGraph: {
    title: 'JAKU | Tu plan ideal en Huamanga',
    description: 'Descubre dónde ir, qué hacer y cuánto gastar en Huamanga, Ayacucho.',
    images: [{ url: '/icons/og_image_1200x630.png', width: 1200, height: 630, alt: 'JAKU Huamanga' }],
    locale: 'es_PE',
    type: 'website',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: '#E6F1FF',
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
