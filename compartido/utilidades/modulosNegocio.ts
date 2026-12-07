import type { TipoProductoLocal } from '@/compartido/tipos';

const CATEGORIAS_CON_MESAS = new Set([
  'restaurante',
  'polleria',
  'cevicheria',
  'chifa',
  'cafe',
  'bar',
  'restobar',
  'karaoke',
  'discoteca',
  'recreo campestre',
]);

const CATEGORIAS_SOLO_INFORMATIVO = new Set([
  'mirador',
  'museo',
  'iglesia',
]);

export function normalizarCategoriaNegocio(categoria: string): string {
  return categoria
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function usaMesasYReservas(categoria: string): boolean {
  const norm = normalizarCategoriaNegocio(categoria);
  return CATEGORIAS_CON_MESAS.has(norm);
}

export function usaVentasPos(categoria: string): boolean {
  const norm = normalizarCategoriaNegocio(categoria);
  return !CATEGORIAS_SOLO_INFORMATIVO.has(norm);
}

export interface ConfigCatalogoCategoria {
  tiposPermitidos: TipoProductoLocal[];
  etiquetasPlural: Record<TipoProductoLocal, string>;
  etiquetasSingular: Record<TipoProductoLocal, string>;
  ejemploPlaceholder: string;
  tituloPublico: string;
  subtituloPublico: string;
}

export function obtenerConfigCatalogoCategoria(
  categoria: string
): ConfigCatalogoCategoria {
  const norm = normalizarCategoriaNegocio(categoria);

  if (norm === 'heladeria') {
    return {
      tiposPermitidos: ['platillo', 'bebida', 'combo', 'producto'],
      etiquetasPlural: {
        platillo: 'Helados y copas',
        bebida: 'Malteadas y jugos',
        combo: 'Combos y promos',
        producto: 'Potes para llevar',
        servicio: 'Cumpleaños / Eventos',
      },
      etiquetasSingular: {
        platillo: 'Helado / Copa',
        bebida: 'Malteada / Bebida',
        combo: 'Combo',
        producto: 'Para llevar',
        servicio: 'Evento',
      },
      ejemploPlaceholder: 'Ej. Copa Queso Helado Ayacuchano / Pote 1 Litro',
      tituloPublico: 'Helados, copas y especialidades',
      subtituloPublico: 'Sabores destacados, malteadas y presentaciones para llevar',
    };
  }

  if (norm === 'cafe') {
    return {
      tiposPermitidos: ['bebida', 'platillo', 'combo', 'producto'],
      etiquetasPlural: {
        bebida: 'Cafés y bebidas',
        platillo: 'Postres y sanguches',
        combo: 'Combos y desayunos',
        producto: 'Café para llevar',
        servicio: 'Catering / Eventos',
      },
      etiquetasSingular: {
        bebida: 'Café / Bebida',
        platillo: 'Postre / Sanguche',
        combo: 'Combo',
        producto: 'Café en grano/molido',
        servicio: 'Evento',
      },
      ejemploPlaceholder: 'Ej. Capuccino artesanal / Torta de chocolate',
      tituloPublico: 'Carta de cafés, postres y desayunos',
      subtituloPublico: 'Bebidas de especialidad, repostería y combos del día',
    };
  }

  if (norm === 'licoreria') {
    return {
      tiposPermitidos: ['producto', 'combo', 'bebida'],
      etiquetasPlural: {
        producto: 'Botellas y cajas',
        combo: 'Combos y promos',
        bebida: 'Cervezas y mixers',
        platillo: 'Piqueos y hielo',
        servicio: 'Delivery / Eventos',
      },
      etiquetasSingular: {
        producto: 'Botella / Caja',
        combo: 'Combo / Promo',
        bebida: 'Cerveza / Mixer',
        platillo: 'Piqueo / Hielo',
        servicio: 'Servicio',
      },
      ejemploPlaceholder:
        'Ej. Ron Cartavio Black + 2 Gaseosas + Hielo / Six-pack Pilsen',
      tituloPublico: 'Botellas, combos y promociones',
      subtituloPublico:
        'Packs promocionales, cervezas, licores y complementos disponibles',
    };
  }

  if (
    norm === 'bar' ||
    norm === 'restobar' ||
    norm === 'karaoke' ||
    norm === 'discoteca'
  ) {
    return {
      tiposPermitidos: ['bebida', 'producto', 'platillo', 'combo', 'servicio'],
      etiquetasPlural: {
        bebida: 'Tragos y cocteles',
        producto: 'Botellas y cajas',
        platillo: 'Piqueos y carta',
        combo: 'Boxes y cumpleaños',
        servicio: 'Reservas VIP / Salas',
      },
      etiquetasSingular: {
        bebida: 'Trago / Coctel',
        producto: 'Botella / Caja',
        platillo: 'Piqueo',
        combo: 'Box / Cumpleaños',
        servicio: 'Reserva VIP / Evento',
      },
      ejemploPlaceholder: 'Ej. Box Cumpleañero + Whisky / Chilcano clásico',
      tituloPublico: 'Tragos, botellas, piqueos y boxes',
      subtituloPublico: 'Carta de barra, promociones grupales y paquetes de celebración',
    };
  }

  if (norm === 'cine') {
    return {
      tiposPermitidos: ['servicio', 'combo', 'producto', 'bebida'],
      etiquetasPlural: {
        servicio: 'Entradas y funciones',
        combo: 'Combos dulcería',
        producto: 'Canchita y snacks',
        bebida: 'Gaseosas y bebidas',
        platillo: 'Snacks calientes',
      },
      etiquetasSingular: {
        servicio: 'Entrada / Sala',
        combo: 'Combo dulcería',
        producto: 'Snack / Canchita',
        bebida: 'Bebida',
        platillo: 'Snack',
      },
      ejemploPlaceholder: 'Ej. Entrada 2D General / Combo Canchita Gigante + 2 Gaseosas',
      tituloPublico: 'Entradas y dulcería',
      subtituloPublico: 'Precios referenciales de boletos y combos de confitería',
    };
  }

  if (norm === 'recreo campestre') {
    return {
      tiposPermitidos: ['platillo', 'bebida', 'combo', 'servicio'],
      etiquetasPlural: {
        platillo: 'Platos típicos',
        bebida: 'Bebidas y jarras',
        combo: 'Paquetes familiares',
        servicio: 'Cumpleaños y eventos',
        producto: 'Extras',
      },
      etiquetasSingular: {
        platillo: 'Plato típico',
        bebida: 'Bebida / Jarra',
        combo: 'Paquete familiar',
        servicio: 'Cumpleaños / Evento',
        producto: 'Extra',
      },
      ejemploPlaceholder: 'Ej. Pachamanca 3 carnes / Paquete Cumpleaños Campestre',
      tituloPublico: 'Platos típicos, jarras y eventos',
      subtituloPublico: 'Gastronomía ayacuchana y paquetes para celebraciones',
    };
  }

  if (norm === 'mirador' || norm === 'museo' || norm === 'iglesia') {
    return {
      tiposPermitidos: ['servicio', 'producto', 'combo'],
      etiquetasPlural: {
        servicio: norm === 'iglesia' ? 'Visitas y horarios' : 'Entradas y guiados',
        producto: 'Recuerdos y artesanías',
        combo: 'Tours y paquetes',
        platillo: 'Cafetería',
        bebida: 'Bebidas',
      },
      etiquetasSingular: {
        servicio: norm === 'iglesia' ? 'Visita / Misa' : 'Entrada / Guiado',
        producto: 'Recuerdo / Artesanía',
        combo: 'Tour / Paquete',
        platillo: 'Snack',
        bebida: 'Bebida',
      },
      ejemploPlaceholder:
        norm === 'iglesia'
          ? 'Ej. Recorrido guiado por campanario / Misa dominical'
          : 'Ej. Ingreso general / Tour guiado fotográfico',
      tituloPublico: 'Visitas, entradas y recorridos',
      subtituloPublico: 'Información de acceso, guiados y recuerdos del lugar',
    };
  }

  // Restaurante, Pollería, Cevichería, Chifa y gastronomía general
  return {
    tiposPermitidos: ['platillo', 'bebida', 'combo', 'servicio'],
    etiquetasPlural: {
      platillo: 'Platillos',
      bebida: 'Bebidas y gaseosas',
      combo: 'Combos y banquetes',
      servicio: 'Cumpleaños / Eventos',
      producto: 'Extras y porciones',
    },
    etiquetasSingular: {
      platillo: 'Platillo',
      bebida: 'Bebida / Gaseosa',
      combo: 'Combo / Banquete',
      servicio: 'Cumpleaños / Evento',
      producto: 'Extra',
    },
    ejemploPlaceholder:
      norm === 'chifa'
        ? 'Ej. Arroz Chaufa Especial / Inca Kola 1.5L / Paquete Cumpleaños'
        : 'Ej. 1/2 Pollo a la brasa / Chicha morada jarra / Pack Cumpleaños',
    tituloPublico: 'Carta y platos estrella',
    subtituloPublico: 'Platillos principales, bebidas, combos y celebraciones',
  };
}
