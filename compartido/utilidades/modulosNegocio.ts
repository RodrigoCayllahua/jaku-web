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

function normalizarCategoria(categoria: string): string {
  return categoria
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function usaMesasYReservas(categoria: string): boolean {
  const norm = normalizarCategoria(categoria);
  return CATEGORIAS_CON_MESAS.has(norm);
}

export function usaVentasPos(categoria: string): boolean {
  const norm = normalizarCategoria(categoria);
  return !CATEGORIAS_SOLO_INFORMATIVO.has(norm);
}
