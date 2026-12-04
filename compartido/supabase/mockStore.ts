import { LIMITE_PAGINA_CATALOGO } from '@/compartido/constantes/huamanga';
import type {
  DiaSemana,
  FiltrosCatalogo,
  Foto,
  Horario,
  LocalBusqueda,
  LocalDetalle,
  RangoPresupuesto,
  RespuestaPaginadaLocales,
  TipoEvento,
} from '@/compartido/tipos';
import { generarSlug } from '@/compartido/utilidades/formato';
import type {
  EntradaActualizarLocalAdmin,
  EntradaCrearLocalAdmin,
} from '@/modulos/admin/esquemas';
import type { LocalAdminConMetricas } from '@/modulos/admin/servicio';

function calcularDistanciaMetros(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

function crearHorariosSemana(
  localId: string,
  dias: DiaSemana[],
  abre: string,
  cierra: string
): Horario[] {
  return dias.map((dia) => ({
    id: `${localId}-h-${dia}`,
    local_id: localId,
    dia,
    abre,
    cierra,
  }));
}

function crearDatosIniciales(): LocalAdminConMetricas[] {
  const todosDias: DiaSemana[] = [1, 2, 3, 4, 5, 6, 0];
  const lunesASabado: DiaSemana[] = [1, 2, 3, 4, 5, 6];
  const finDeSemana: DiaSemana[] = [4, 5, 6, 0];

  return [
    {
      id: '11111111-1111-4111-8111-111111111101',
      nombre: 'Café Plaza Mayor',
      slug: 'cafe-plaza-mayor',
      categoria: 'Café',
      descripcion:
        'Café de especialidad ayacuchano, jugos naturales y postres artesanales frente a los portales de la Plaza Mayor.',
      precio_ref: 16,
      rango: 1,
      direccion: 'Portal Constitución 18, Plaza Mayor de Huamanga',
      telefono: '966101202',
      estado: 'verificado',
      actualizado: '2026-12-01T15:00:00.000Z',
      lat: -13.16035,
      lng: -74.22592,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111101',
        todosDias,
        '07:30',
        '22:00'
      ),
      metricas: { vistas: 148, comoLlegar: 42, compartidos: 19 },
    },
    {
      id: '11111111-1111-4111-8111-111111111102',
      nombre: 'Picantería La Huamanguina',
      slug: 'picanteria-la-huamanguina',
      categoria: 'Restaurante',
      descripcion:
        'Comida tradicional ayacuchana: puca picante, mondongo, qapchi de queso y chicha de jora.',
      precio_ref: 28,
      rango: 2,
      direccion: 'Jr. 28 de Julio 245, Huamanga',
      telefono: '966234567',
      estado: 'verificado',
      actualizado: '2026-12-01T14:30:00.000Z',
      lat: -13.1621,
      lng: -74.2248,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111102',
        todosDias,
        '10:00',
        '17:00'
      ),
      metricas: { vistas: 215, comoLlegar: 76, compartidos: 34 },
    },
    {
      id: '11111111-1111-4111-8111-111111111103',
      nombre: 'Brasas del Portal',
      slug: 'brasas-del-portal',
      categoria: 'Pollería',
      descripcion:
        'Pollo a la brasa al carbón, papas nativas y parrillas familiares en el centro histórico.',
      precio_ref: 24,
      rango: 2,
      direccion: 'Jr. Asamblea 112, Huamanga',
      telefono: '966345678',
      estado: 'verificado',
      actualizado: '2026-12-01T13:45:00.000Z',
      lat: -13.1592,
      lng: -74.2261,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111103',
        todosDias,
        '12:00',
        '23:30'
      ),
      metricas: { vistas: 184, comoLlegar: 55, compartidos: 27 },
    },
    {
      id: '11111111-1111-4111-8111-111111111104',
      nombre: 'Mirador Acuchimay Restobar',
      slug: 'mirador-acuchimay-restobar',
      categoria: 'Restobar',
      descripcion:
        'Cocteles de autor, piqueos andinos y vista panorámica nocturna de toda la ciudad de Huamanga.',
      precio_ref: 55,
      rango: 3,
      direccion: 'Cerro Acuchimay s/n, Huamanga',
      telefono: '966456789',
      estado: 'verificado',
      actualizado: '2026-12-01T12:20:00.000Z',
      lat: -13.1695,
      lng: -74.2229,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111104',
        finDeSemana,
        '17:00',
        '01:30'
      ),
      metricas: { vistas: 162, comoLlegar: 61, compartidos: 29 },
    },
    {
      id: '11111111-1111-4111-8111-111111111105',
      nombre: 'Heladería Artesanal Retama',
      slug: 'heladeria-artesanal-retama',
      categoria: 'Heladería',
      descripcion:
        'Helados artesanales de tuna, lúcuma, cacao del VRAEM y queso helado ayacuchano.',
      precio_ref: 12,
      rango: 1,
      direccion: 'Jr. 9 de Diciembre 168, Huamanga',
      telefono: null,
      estado: 'verificado',
      actualizado: '2026-12-01T11:10:00.000Z',
      lat: -13.1609,
      lng: -74.2242,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111105',
        lunesASabado,
        '11:00',
        '21:30'
      ),
      metricas: { vistas: 97, comoLlegar: 30, compartidos: 15 },
    },
    {
      id: '11111111-1111-4111-8111-111111111106',
      nombre: 'Puerto Sur Cevichería',
      slug: 'puerto-sur-cevicheria',
      categoria: 'Cevichería',
      descripcion:
        'Ceviches frescos, trucha crocante de la región y dúos marinos para almorzar con amigos.',
      precio_ref: 35,
      rango: 2,
      direccion: 'Av. Mariscal Cáceres 840, Huamanga',
      telefono: '966567890',
      estado: 'verificado',
      actualizado: '2026-12-01T10:00:00.000Z',
      lat: -13.1578,
      lng: -74.2225,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111106',
        todosDias,
        '10:30',
        '16:30'
      ),
      metricas: { vistas: 112, comoLlegar: 38, compartidos: 14 },
    },
    {
      id: '11111111-1111-4111-8111-111111111107',
      nombre: 'Chifa Dragón Dorado',
      slug: 'chifa-dragon-dorado',
      categoria: 'Chifa',
      descripcion:
        'Arroz chaufa, tallarines saltados y combos económicos cerca al Parque Sucre.',
      precio_ref: 18,
      rango: 1,
      direccion: 'Jr. Cusco 310, Huamanga',
      telefono: '966678901',
      estado: 'verificado',
      actualizado: '2026-11-30T19:00:00.000Z',
      lat: -13.1618,
      lng: -74.2271,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111107',
        todosDias,
        '12:00',
        '22:30'
      ),
      metricas: { vistas: 88, comoLlegar: 21, compartidos: 9 },
    },
    {
      id: '11111111-1111-4111-8111-111111111108',
      nombre: 'Recreo Campestre Quinuapata',
      slug: 'recreo-campestre-quinuapata',
      categoria: 'Recreo campestre',
      descripcion:
        'Áreas verdes, pachamanca a la tierra y juegos al aire libre ideal para fines de semana en familia.',
      precio_ref: 45,
      rango: 2,
      direccion: 'Av. Independencia 420, Quinuapata, Huamanga',
      telefono: '966789012',
      estado: 'borrador',
      actualizado: '2026-11-29T16:00:00.000Z',
      lat: -13.1669,
      lng: -74.2194,
      fotos: [],
      horarios: crearHorariosSemana(
        '11111111-1111-4111-8111-111111111108',
        [5, 6, 0],
        '10:00',
        '18:00'
      ),
      metricas: { vistas: 12, comoLlegar: 2, compartidos: 1 },
    },
  ];
}

const globalForMock = globalThis as typeof globalThis & {
  __jakuMockLocales?: LocalAdminConMetricas[];
};

function obtenerStore(): LocalAdminConMetricas[] {
  if (!globalForMock.__jakuMockLocales) {
    globalForMock.__jakuMockLocales = crearDatosIniciales();
  }
  return globalForMock.__jakuMockLocales;
}

export function buscarLocalesMock(
  filtros: FiltrosCatalogo
): RespuestaPaginadaLocales {
  const store = obtenerStore();
  const pagina = Math.max(1, filtros.pagina ?? 1);
  const limite = Math.min(
    50,
    Math.max(1, filtros.limite ?? LIMITE_PAGINA_CATALOGO)
  );
  const offset = (pagina - 1) * limite;

  const tieneCoords =
    filtros.lat !== undefined && filtros.lng !== undefined;

  const terminoNormalizado = (filtros.q ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();

  let resultados: LocalBusqueda[] = store
    .filter((item) => item.estado === 'verificado')
    .filter((item) => {
      if (filtros.rango !== undefined && item.rango !== filtros.rango) {
        return false;
      }
      if (
        filtros.precioMax !== undefined &&
        item.precio_ref > filtros.precioMax
      ) {
        return false;
      }
      if (
        filtros.categoria &&
        item.categoria.toLowerCase() !== filtros.categoria.toLowerCase()
      ) {
        return false;
      }
      if (terminoNormalizado) {
        const campos = [
          item.nombre,
          item.categoria,
          item.descripcion ?? '',
          item.direccion,
        ]
          .map((c) =>
            c
              .normalize('NFD')
              .replace(/[\u0300-\u036f]/g, '')
              .toLowerCase()
          )
          .join(' ');
        const coincide = terminoNormalizado
          .split(/\s+/)
          .filter(Boolean)
          .every((p) => campos.includes(p));
        if (!coincide) return false;
      }
      return true;
    })
    .map((item) => {
      const distancia = tieneCoords
        ? calcularDistanciaMetros(
            filtros.lat!,
            filtros.lng!,
            item.lat,
            item.lng
          )
        : null;

      return {
        id: item.id,
        nombre: item.nombre,
        slug: item.slug,
        categoria: item.categoria,
        descripcion: item.descripcion,
        precio_ref: item.precio_ref,
        rango: item.rango,
        direccion: item.direccion,
        telefono: item.telefono,
        estado: item.estado,
        actualizado: item.actualizado,
        lat: item.lat,
        lng: item.lng,
        distancia_metros: distancia,
        foto_principal: item.fotos[0]?.url ?? null,
        horarios: item.horarios.map((h) => ({
          dia: h.dia,
          abre: h.abre,
          cierra: h.cierra,
        })),
      };
    });

  if (tieneCoords && filtros.radioMetros !== undefined) {
    resultados = resultados.filter(
      (item) =>
        item.distancia_metros !== null &&
        item.distancia_metros <= filtros.radioMetros!
    );
  }

  if (filtros.orden === 'cercania' && tieneCoords) {
    resultados.sort(
      (a, b) => (a.distancia_metros ?? Infinity) - (b.distancia_metros ?? Infinity)
    );
  } else if (filtros.orden === 'precio_asc') {
    resultados.sort((a, b) => a.precio_ref - b.precio_ref);
  } else if (filtros.orden === 'precio_desc') {
    resultados.sort((a, b) => b.precio_ref - a.precio_ref);
  } else {
    resultados.sort((a, b) => b.actualizado.localeCompare(a.actualizado));
  }

  const paginaItems = resultados.slice(offset, offset + limite);
  const hayMas = offset + limite < resultados.length;

  return {
    locales: paginaItems,
    pagina,
    limite,
    hayMas,
  };
}

export function contarLocalesPorCategoriaMock(): Record<string, number> {
  const conteos: Record<string, number> = {};
  for (const item of obtenerStore()) {
    if (item.estado === 'verificado') {
      conteos[item.categoria] = (conteos[item.categoria] ?? 0) + 1;
    }
  }
  return conteos;
}

export function obtenerLocalVerificadoPorSlugMock(
  slug: string
): LocalDetalle | null {
  const encontrado = obtenerStore().find(
    (item) => item.slug === slug && item.estado === 'verificado'
  );
  if (!encontrado) {
    return null;
  }
  const { metricas: _metricas, ...detalle } = encontrado;
  void _metricas;
  return detalle;
}

export function registrarEventoLocalMock(
  localId: string,
  tipo: TipoEvento
): { ok: boolean; error?: string } {
  const encontrado = obtenerStore().find(
    (item) => item.id === localId && item.estado === 'verificado'
  );
  if (!encontrado) {
    return {
      ok: false,
      error: 'El local no existe o no está publicado.',
    };
  }

  if (tipo === 'vista') {
    encontrado.metricas.vistas += 1;
  } else if (tipo === 'como_llegar') {
    encontrado.metricas.comoLlegar += 1;
  } else if (tipo === 'compartir') {
    encontrado.metricas.compartidos += 1;
  }

  return { ok: true };
}

export function listarLocalesAdminMock(): LocalAdminConMetricas[] {
  return obtenerStore()
    .slice()
    .sort((a, b) => b.actualizado.localeCompare(a.actualizado));
}

export function obtenerLocalAdminPorIdMock(
  id: string
): LocalAdminConMetricas | null {
  return obtenerStore().find((item) => item.id === id) ?? null;
}

export function crearLocalAdminMock(
  datos: EntradaCrearLocalAdmin
): LocalAdminConMetricas {
  const store = obtenerStore();
  const id = crypto.randomUUID();
  const slugBase = generarSlug(datos.slug || datos.nombre);
  const existeSlug = store.some((item) => item.slug === slugBase);
  const slugFinal = existeSlug
    ? `${slugBase}-${Date.now().toString().slice(-4)}`
    : slugBase;

  const fotos: Foto[] = datos.fotos.map((f, index) => ({
    id: `${id}-f-${index}`,
    local_id: id,
    url: f.url,
    orden: f.orden ?? index,
  }));

  const horarios: Horario[] = datos.horarios
    .map((h) => ({
      id: `${id}-h-${h.dia}`,
      local_id: id,
      dia: h.dia as DiaSemana,
      abre: h.abre,
      cierra: h.cierra,
    }))
    .sort((a, b) => a.dia - b.dia);

  const nuevo: LocalAdminConMetricas = {
    id,
    nombre: datos.nombre,
    slug: slugFinal,
    categoria: datos.categoria,
    descripcion: datos.descripcion ?? null,
    precio_ref: Number(datos.precio_ref),
    rango: datos.rango as RangoPresupuesto,
    direccion: datos.direccion,
    telefono: datos.telefono ?? null,
    estado: datos.estado,
    actualizado: new Date().toISOString(),
    lat: Number(datos.lat),
    lng: Number(datos.lng),
    fotos,
    horarios,
    metricas: { vistas: 0, comoLlegar: 0, compartidos: 0 },
  };

  store.unshift(nuevo);
  return nuevo;
}

export function actualizarLocalAdminMock(
  id: string,
  datos: EntradaActualizarLocalAdmin
): LocalAdminConMetricas | null {
  const store = obtenerStore();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) {
    return null;
  }

  const actual = store[index];
  const actualizado: LocalAdminConMetricas = {
    ...actual,
    nombre: datos.nombre ?? actual.nombre,
    slug: datos.slug !== undefined ? generarSlug(datos.slug) : actual.slug,
    categoria: datos.categoria ?? actual.categoria,
    descripcion:
      datos.descripcion !== undefined ? datos.descripcion : actual.descripcion,
    precio_ref:
      datos.precio_ref !== undefined
        ? Number(datos.precio_ref)
        : actual.precio_ref,
    rango: (datos.rango ?? actual.rango) as RangoPresupuesto,
    direccion: datos.direccion ?? actual.direccion,
    telefono: datos.telefono !== undefined ? datos.telefono : actual.telefono,
    estado: datos.estado ?? actual.estado,
    lat: datos.lat !== undefined ? Number(datos.lat) : actual.lat,
    lng: datos.lng !== undefined ? Number(datos.lng) : actual.lng,
    actualizado: new Date().toISOString(),
    horarios:
      datos.horarios !== undefined
        ? datos.horarios
            .map((h) => ({
              id: `${id}-h-${h.dia}`,
              local_id: id,
              dia: h.dia as DiaSemana,
              abre: h.abre,
              cierra: h.cierra,
            }))
            .sort((a, b) => a.dia - b.dia)
        : actual.horarios,
    fotos:
      datos.fotos !== undefined
        ? datos.fotos.map((f, idx) => ({
            id: `${id}-f-${idx}`,
            local_id: id,
            url: f.url,
            orden: f.orden ?? idx,
          }))
        : actual.fotos,
  };

  store[index] = actualizado;
  return actualizado;
}

export function eliminarLocalAdminMock(id: string): boolean {
  const store = obtenerStore();
  const index = store.findIndex((item) => item.id === id);
  if (index === -1) {
    return false;
  }
  store.splice(index, 1);
  return true;
}
