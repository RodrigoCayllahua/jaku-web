-- ============================================================================
-- JAKU FASE 4 (Opcional - Referencia relacional para operación por negocio)
-- Nota: El sistema ya opera de forma inmediata usando almacenamiento privado
-- aislado por local_id. Ejecuta este script si deseas migrar estas entidades
-- a tablas PostgreSQL dedicadas con Row Level Security (RLS).
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.mesa_local (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  numero TEXT NOT NULL,
  capacidad INTEGER NOT NULL DEFAULT 4 CHECK (capacidad BETWEEN 1 AND 30),
  zona TEXT,
  estado TEXT NOT NULL DEFAULT 'libre' CHECK (estado IN ('libre', 'ocupada', 'reservada')),
  actualizado TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.reserva_local (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  mesa_id UUID REFERENCES public.mesa_local(id) ON DELETE SET NULL,
  cliente_nombre TEXT NOT NULL,
  cliente_telefono TEXT NOT NULL,
  personas INTEGER NOT NULL DEFAULT 2,
  fecha_hora TIMESTAMPTZ NOT NULL,
  notas TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'confirmada', 'llego', 'no_asistio', 'cancelada')),
  codigo_qr TEXT,
  creado TIMESTAMPTZ NOT NULL DEFAULT now(),
  actualizado TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.codigo_qr_jaku (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  codigo TEXT NOT NULL UNIQUE,
  tipo TEXT NOT NULL CHECK (tipo IN ('promo', 'reserva')),
  reel_id UUID,
  titulo_promo TEXT,
  precio_oferta NUMERIC(10, 2),
  precio_regular NUMERIC(10, 2),
  descuento_monto NUMERIC(10, 2),
  reserva_id UUID REFERENCES public.reserva_local(id) ON DELETE SET NULL,
  cliente_nombre TEXT NOT NULL,
  cliente_telefono TEXT,
  estado TEXT NOT NULL DEFAULT 'pendiente' CHECK (estado IN ('pendiente', 'canjeado', 'expirado', 'cancelado')),
  creado TIMESTAMPTZ NOT NULL DEFAULT now(),
  expira_en TIMESTAMPTZ NOT NULL,
  canjeado_en TIMESTAMPTZ,
  canjeado_por TEXT
);

CREATE TABLE IF NOT EXISTS public.caja_diaria_local (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  estado TEXT NOT NULL DEFAULT 'abierta' CHECK (estado IN ('abierta', 'cerrada')),
  monto_inicial NUMERIC(10, 2) NOT NULL DEFAULT 0,
  monto_cierre_reportado NUMERIC(10, 2),
  notas TEXT,
  abierta_por TEXT NOT NULL,
  cerrada_por TEXT,
  abierta_en TIMESTAMPTZ NOT NULL DEFAULT now(),
  cerrada_en TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS public.venta_local (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  numero_ticket TEXT NOT NULL,
  items JSONB NOT NULL DEFAULT '[]'::jsonb,
  subtotal NUMERIC(10, 2) NOT NULL,
  descuento NUMERIC(10, 2) NOT NULL DEFAULT 0,
  total NUMERIC(10, 2) NOT NULL,
  metodo_pago TEXT NOT NULL CHECK (metodo_pago IN ('efectivo', 'yape', 'plin', 'tarjeta')),
  origen TEXT NOT NULL DEFAULT 'mostrador' CHECK (origen IN ('mostrador', 'jaku_qr')),
  codigo_qr_id UUID REFERENCES public.codigo_qr_jaku(id) ON DELETE SET NULL,
  mesa_id UUID REFERENCES public.mesa_local(id) ON DELETE SET NULL,
  cliente_nombre TEXT,
  vendedor_nombre TEXT NOT NULL,
  caja_id UUID REFERENCES public.caja_diaria_local(id) ON DELETE SET NULL,
  estado TEXT NOT NULL DEFAULT 'completada' CHECK (estado IN ('completada', 'anulada')),
  creado TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.asistencia_trabajador_local (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  local_id UUID NOT NULL REFERENCES public.local(id) ON DELETE CASCADE,
  trabajador_id UUID NOT NULL,
  trabajador_nombre TEXT NOT NULL,
  trabajador_dni TEXT,
  fecha DATE NOT NULL DEFAULT CURRENT_DATE,
  hora_entrada TIMESTAMPTZ NOT NULL DEFAULT now(),
  hora_salida TIMESTAMPTZ,
  estado TEXT NOT NULL DEFAULT 'en_turno' CHECK (estado IN ('en_turno', 'finalizado'))
);

CREATE INDEX IF NOT EXISTS idx_qr_jaku_local_estado ON public.codigo_qr_jaku (local_id, estado);
CREATE INDEX IF NOT EXISTS idx_venta_local_creado ON public.venta_local (local_id, creado DESC);
CREATE INDEX IF NOT EXISTS idx_reserva_local_fecha ON public.reserva_local (local_id, fecha_hora DESC);

ALTER TABLE public.mesa_local ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reserva_local ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.codigo_qr_jaku ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.caja_diaria_local ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.venta_local ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.asistencia_trabajador_local ENABLE ROW LEVEL SECURITY;
