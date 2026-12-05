import { crearClienteSupabaseAdmin } from '@/compartido/supabase/admin';
import { tieneSupabaseAdmin } from '@/compartido/supabase/config';

const BUCKET_SISTEMA_PRIVADO = 'jaku-privado';

type NombreTablaSistema =
  | 'perfil_usuario'
  | 'favorito'
  | 'producto_local'
  | 'reel_local'
  | 'trabajador_local'
  | 'auditoria_local';

const cacheTablas = new Map<
  NombreTablaSistema,
  { existe: boolean; ts: number }
>();
const TTL_CACHE_TABLA_MS = 30_000;
let bucketVerificado = false;

export async function tablaSistemaExiste(
  tabla: NombreTablaSistema
): Promise<boolean> {
  if (!tieneSupabaseAdmin()) {
    return false;
  }

  const ahora = Date.now();
  const cached = cacheTablas.get(tabla);
  if (cached && ahora - cached.ts < TTL_CACHE_TABLA_MS) {
    return cached.existe;
  }

  try {
    const supabase = crearClienteSupabaseAdmin();
    const { error, status } = await supabase
      .from(tabla)
      .select('*')
      .limit(0);

    const existe = !error && status >= 200 && status < 300;
    cacheTablas.set(tabla, { existe, ts: ahora });
    return existe;
  } catch {
    cacheTablas.set(tabla, { existe: false, ts: ahora });
    return false;
  }
}

async function asegurarBucketPrivado(): Promise<void> {
  if (bucketVerificado || !tieneSupabaseAdmin()) return;
  const supabase = crearClienteSupabaseAdmin();
  const { data } = await supabase.storage.getBucket(BUCKET_SISTEMA_PRIVADO);
  if (!data) {
    await supabase.storage.createBucket(BUCKET_SISTEMA_PRIVADO, {
      public: false,
    });
  }
  bucketVerificado = true;
}

const memoriaFallbackLocal = new Map<string, string>();

export async function leerJsonPrivado<T>(
  ruta: string,
  porDefecto: T
): Promise<T> {
  if (!tieneSupabaseAdmin()) {
    const raw = memoriaFallbackLocal.get(ruta);
    if (!raw) return porDefecto;
    try {
      return JSON.parse(raw) as T;
    } catch {
      return porDefecto;
    }
  }

  try {
    await asegurarBucketPrivado();
    const supabase = crearClienteSupabaseAdmin();
    const { data, error } = await supabase.storage
      .from(BUCKET_SISTEMA_PRIVADO)
      .download(ruta);

    if (error || !data) {
      return porDefecto;
    }

    const texto = await data.text();
    return JSON.parse(texto) as T;
  } catch {
    return porDefecto;
  }
}

export async function guardarJsonPrivado<T>(
  ruta: string,
  datos: T
): Promise<void> {
  const serializado = JSON.stringify(datos);

  if (!tieneSupabaseAdmin()) {
    memoriaFallbackLocal.set(ruta, serializado);
    return;
  }

  await asegurarBucketPrivado();
  const supabase = crearClienteSupabaseAdmin();
  const buffer = Buffer.from(serializado, 'utf8');

  const { error } = await supabase.storage
    .from(BUCKET_SISTEMA_PRIVADO)
    .upload(ruta, buffer, {
      contentType: 'application/json',
      cacheControl: '0',
      upsert: true,
    });

  if (error) {
    throw new Error(`No se pudo persistir información en Supabase: ${error.message}`);
  }
}

export interface ResultadoValidacionMedia {
  valido: boolean;
  mediaTipo?: 'imagen' | 'video';
  mime?: string;
  extension?: string;
  error?: string;
}

export function validarMagicBytesMedia(
  buffer: ArrayBuffer,
  permitirVideo: boolean
): ResultadoValidacionMedia {
  const bytes = new Uint8Array(buffer);
  if (bytes.length < 12) {
    return { valido: false, error: 'Archivo demasiado pequeño o corrupto.' };
  }

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return { valido: true, mediaTipo: 'imagen', mime: 'image/jpeg', extension: 'jpg' };
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47
  ) {
    return { valido: true, mediaTipo: 'imagen', mime: 'image/png', extension: 'png' };
  }

  // WEBP: RIFF....WEBP
  if (
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50
  ) {
    return { valido: true, mediaTipo: 'imagen', mime: 'image/webp', extension: 'webp' };
  }

  if (permitirVideo) {
    // MP4 / MOV ISO Base Media: 'ftyp' at offset 4..7
    if (
      bytes[4] === 0x66 &&
      bytes[5] === 0x74 &&
      bytes[6] === 0x79 &&
      bytes[7] === 0x70
    ) {
      return { valido: true, mediaTipo: 'video', mime: 'video/mp4', extension: 'mp4' };
    }

    // WEBM / Matroska: 1A 45 DF A3
    if (
      bytes[0] === 0x1a &&
      bytes[1] === 0x45 &&
      bytes[2] === 0xdf &&
      bytes[3] === 0xa3
    ) {
      return { valido: true, mediaTipo: 'video', mime: 'video/webm', extension: 'webm' };
    }
  }

  return {
    valido: false,
    error: permitirVideo
      ? 'Formato no admitido. Sube una imagen (JPG, PNG, WEBP) o video corto (MP4, WEBM).'
      : 'Formato de imagen no admitido. Usa JPG, PNG o WEBP.',
  };
}
