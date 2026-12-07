import { MetadataRoute } from 'next';

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'JAKU - Marketplace de Planes en Huamanga',
    short_name: 'JAKU',
    description: 'Encuentra restaurantes, cafés, bares, miradores y más en Huamanga según tu presupuesto y cercanía.',
    start_url: '/',
    display: 'standalone',
    background_color: '#E6F1FF',
    theme_color: '#1E56F0',
    icons: [
      {
        src: '/icons/android_icon_192.png',
        sizes: '192x192',
        type: 'image/png',
      },
      {
        src: '/icons/android_icon_512.png',
        sizes: '512x512',
        type: 'image/png',
      },
    ],
  };
}
