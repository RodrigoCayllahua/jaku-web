export function obtenerSlugCategoria(categoria: string): string {
  if (!categoria) return 'otros';
  const normalizada = categoria
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();

  if (normalizada.includes('polleria') || normalizada.includes('pollo')) {
    return 'polleria';
  }
  if (normalizada.includes('cevicheria') || normalizada.includes('ceviche')) {
    return 'cevicheria';
  }
  if (normalizada.includes('chifa')) {
    return 'chifa';
  }
  if (normalizada.includes('cafe') || normalizada.includes('cafeteria')) {
    return 'cafe';
  }
  if (normalizada.includes('heladeria')) {
    return 'heladeria';
  }
  if (normalizada.includes('restobar')) {
    return 'restobar';
  }
  if (normalizada.includes('bar')) {
    return 'bar';
  }
  if (normalizada.includes('karaoke')) {
    return 'karaoke';
  }
  if (normalizada.includes('discoteca') || normalizada.includes('disco')) {
    return 'discoteca';
  }
  if (normalizada.includes('cine')) {
    return 'cine';
  }
  if (normalizada.includes('recreo')) {
    return 'recreo';
  }
  if (
    normalizada.includes('turismo') ||
    normalizada.includes('monumento') ||
    normalizada.includes('mirador') ||
    normalizada.includes('museo') ||
    normalizada.includes('iglesia')
  ) {
    return 'monumento';
  }
  if (normalizada.includes('restaurante')) {
    return 'restaurante';
  }
  return 'otros';
}
