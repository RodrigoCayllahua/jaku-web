-- =============================================================================
-- JAKU HUAMANGA · MIGRACIÓN FASE 3: CUENTAS, FAVORITOS Y NEGOCIOS INDEPENDIENTES
-- Ejecutar en Supabase SQL Editor para habilitar persistencia relacional con RLS.
-- =============================================================================

create extension if not exists pgcrypto;

-- 1. PERFILES DE USUARIO Y ROLES DE PLATAFORMA / NEGOCIO
create table if not exists public.perfil_usuario (
  id uuid primary key references auth.users(id) on delete cascade,
  nombre text not null,
  email text not null,
  telefono text,
  rol text not null default 'usuario'
    check (rol in ('usuario', 'propietario', 'trabajador', 'admin', 'superadmin')),
  local_id uuid references public.local(id) on delete set null,
  negocio_rol text
    check (negocio_rol in ('propietario', 'gerente', 'editor_catalogo', 'operador')),
  estado text not null default 'activo'
    check (estado in ('activo', 'suspendido')),
  acepto_terminos_en timestamptz,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index if not exists idx_perfil_usuario_local_id
  on public.perfil_usuario(local_id);

-- 2. FAVORITOS DE USUARIOS REGISTRADOS
create table if not exists public.favorito (
  id uuid primary key default gen_random_uuid(),
  usuario_id uuid not null references auth.users(id) on delete cascade,
  local_id uuid not null references public.local(id) on delete cascade,
  creado timestamptz not null default now(),
  unique (usuario_id, local_id)
);

create index if not exists idx_favorito_usuario
  on public.favorito(usuario_id);

-- 3. CATÁLOGO DE PLATILLOS, PRODUCTOS Y SERVICIOS POR NEGOCIO (CON TOPS)
create table if not exists public.producto_local (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.local(id) on delete cascade,
  nombre text not null,
  tipo text not null default 'platillo'
    check (tipo in ('platillo', 'servicio', 'producto', 'bebida', 'combo')),
  descripcion text,
  precio numeric(10, 2) not null check (precio >= 0),
  imagen_url text,
  es_top boolean not null default false,
  disponible boolean not null default true,
  orden integer not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index if not exists idx_producto_local_local_top
  on public.producto_local(local_id, es_top, orden);

-- 4. REELS, OFERTAS Y DESTACADOS VISUALES POR NEGOCIO
create table if not exists public.reel_local (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.local(id) on delete cascade,
  titulo text not null,
  descripcion text,
  tipo text not null default 'oferta'
    check (tipo in ('reel', 'oferta', 'top')),
  media_url text not null,
  media_tipo text not null default 'imagen'
    check (media_tipo in ('imagen', 'video')),
  precio_oferta numeric(10, 2) check (precio_oferta is null or precio_oferta >= 0),
  precio_regular numeric(10, 2) check (precio_regular is null or precio_regular >= 0),
  vigencia_hasta timestamptz,
  activo boolean not null default true,
  orden integer not null default 0,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now()
);

create index if not exists idx_reel_local_local_activo
  on public.reel_local(local_id, activo, orden);

-- 5. TRABAJADORES INDEPENDIENTES POR NEGOCIO
create table if not exists public.trabajador_local (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.local(id) on delete cascade,
  usuario_id uuid references auth.users(id) on delete set null,
  nombre text not null,
  email text not null,
  cargo text not null,
  rol_negocio text not null default 'editor_catalogo'
    check (rol_negocio in ('propietario', 'gerente', 'editor_catalogo', 'operador')),
  activo boolean not null default true,
  creado timestamptz not null default now(),
  actualizado timestamptz not null default now(),
  unique (local_id, email)
);

create index if not exists idx_trabajador_local_usuario
  on public.trabajador_local(usuario_id);

-- 6. AUDITORÍA INMUTABLE POR NEGOCIO
create table if not exists public.auditoria_local (
  id uuid primary key default gen_random_uuid(),
  local_id uuid not null references public.local(id) on delete cascade,
  usuario_id uuid references auth.users(id) on delete set null,
  usuario_nombre text not null,
  usuario_rol text not null,
  modulo text not null
    check (modulo in ('catalogo', 'reels', 'trabajadores', 'negocio', 'acceso')),
  accion text not null
    check (accion in ('crear', 'actualizar', 'eliminar', 'estado', 'login')),
  entidad_id text,
  detalle text not null,
  datos_previos jsonb,
  datos_nuevos jsonb,
  fecha timestamptz not null default now()
);

create index if not exists idx_auditoria_local_fecha
  on public.auditoria_local(local_id, fecha desc);

-- =============================================================================
-- FUNCIÓN AUXILIAR Y TRIGGER DE CREACIÓN AUTOMÁTICA DE PERFIL
-- =============================================================================
create or replace function public.manejar_nuevo_usuario_jaku()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.perfil_usuario (id, nombre, email, rol, estado)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data->>'nombre'), ''), split_part(new.email, '@', 1)),
    new.email,
    'usuario',
    'activo'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists trg_jaku_nuevo_usuario on auth.users;
create trigger trg_jaku_nuevo_usuario
  after insert on auth.users
  for each row execute function public.manejar_nuevo_usuario_jaku();

-- Bloquear auto-elevación de rol/estado/local_id desde el cliente en perfil_usuario
create or replace function public.proteger_campos_sensibles_perfil()
returns trigger
language plpgsql
as $$
begin
  if auth.role() <> 'service_role' then
    new.rol := old.rol;
    new.local_id := old.local_id;
    new.negocio_rol := old.negocio_rol;
    new.estado := old.estado;
  end if;
  new.actualizado := now();
  return new;
end;
$$;

drop trigger if exists trg_proteger_perfil_usuario on public.perfil_usuario;
create trigger trg_proteger_perfil_usuario
  before update on public.perfil_usuario
  for each row execute function public.proteger_campos_sensibles_perfil();

-- =============================================================================
-- ROW LEVEL SECURITY (RLS)
-- =============================================================================
alter table public.perfil_usuario enable row level security;
alter table public.favorito enable row level security;
alter table public.producto_local enable row level security;
alter table public.reel_local enable row level security;
alter table public.trabajador_local enable row level security;
alter table public.auditoria_local enable row level security;

-- perfil_usuario
drop policy if exists "Usuario lee su propio perfil" on public.perfil_usuario;
create policy "Usuario lee su propio perfil"
  on public.perfil_usuario for select
  using (auth.uid() = id);

drop policy if exists "Usuario actualiza sus datos básicos" on public.perfil_usuario;
create policy "Usuario actualiza sus datos básicos"
  on public.perfil_usuario for update
  using (auth.uid() = id)
  with check (auth.uid() = id);

-- favorito
drop policy if exists "Usuario gestiona sus favoritos" on public.favorito;
create policy "Usuario gestiona sus favoritos"
  on public.favorito for all
  using (auth.uid() = usuario_id)
  with check (auth.uid() = usuario_id);

-- producto_local (público para locales verificados; gestión por dueño/trabajador del local)
drop policy if exists "Público lee productos disponibles de locales verificados" on public.producto_local;
create policy "Público lee productos disponibles de locales verificados"
  on public.producto_local for select
  using (
    exists (
      select 1 from public.local l
      where l.id = producto_local.local_id and l.estado = 'verificado'
    )
  );

drop policy if exists "Miembros del negocio gestionan su catálogo" on public.producto_local;
create policy "Miembros del negocio gestionan su catálogo"
  on public.producto_local for all
  using (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = producto_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  )
  with check (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = producto_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  );

-- reel_local
drop policy if exists "Público lee reels activos de locales verificados" on public.reel_local;
create policy "Público lee reels activos de locales verificados"
  on public.reel_local for select
  using (
    activo = true
    and exists (
      select 1 from public.local l
      where l.id = reel_local.local_id and l.estado = 'verificado'
    )
  );

drop policy if exists "Miembros del negocio gestionan sus reels" on public.reel_local;
create policy "Miembros del negocio gestionan sus reels"
  on public.reel_local for all
  using (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = reel_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  )
  with check (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = reel_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  );

-- trabajador_local (solo miembros activos del mismo negocio leen; gerente/propietario gestiona)
drop policy if exists "Miembros leen equipo de su negocio" on public.trabajador_local;
create policy "Miembros leen equipo de su negocio"
  on public.trabajador_local for select
  using (
    exists (
      select 1 from public.trabajador_local yo
      where yo.local_id = trabajador_local.local_id
        and yo.usuario_id = auth.uid()
        and yo.activo = true
    )
  );

drop policy if exists "Gerencia gestiona trabajadores de su negocio" on public.trabajador_local;
create policy "Gerencia gestiona trabajadores de su negocio"
  on public.trabajador_local for all
  using (
    exists (
      select 1 from public.trabajador_local yo
      where yo.local_id = trabajador_local.local_id
        and yo.usuario_id = auth.uid()
        and yo.activo = true
        and yo.rol_negocio in ('propietario', 'gerente')
    )
  )
  with check (
    exists (
      select 1 from public.trabajador_local yo
      where yo.local_id = trabajador_local.local_id
        and yo.usuario_id = auth.uid()
        and yo.activo = true
        and yo.rol_negocio in ('propietario', 'gerente')
    )
  );

-- auditoria_local (inmutable: solo lectura e inserción para miembros del negocio)
drop policy if exists "Miembros leen auditoría de su negocio" on public.auditoria_local;
create policy "Miembros leen auditoría de su negocio"
  on public.auditoria_local for select
  using (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = auditoria_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  );

drop policy if exists "Miembros registran auditoría de su negocio" on public.auditoria_local;
create policy "Miembros registran auditoría de su negocio"
  on public.auditoria_local for insert
  with check (
    exists (
      select 1 from public.trabajador_local t
      where t.local_id = auditoria_local.local_id
        and t.usuario_id = auth.uid()
        and t.activo = true
    )
  );
