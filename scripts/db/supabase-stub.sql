-- Imitación mínima de Supabase para probar las migraciones con PGlite (scripts/db-check.mjs).
-- NO se usa en producción: Supabase ya trae todo esto.

create schema auth;

create table auth.users (
  id            uuid primary key,
  email         text,
  is_anonymous  boolean not null default false
);

-- Igual que en Supabase: los claims del JWT llegan en la variable request.jwt.claims.
create function auth.jwt() returns jsonb
language sql stable as $$
  select coalesce(nullif(current_setting('request.jwt.claims', true), ''), '{}')::jsonb;
$$;

create function auth.uid() returns uuid
language sql stable as $$
  select nullif(auth.jwt() ->> 'sub', '')::uuid;
$$;

create role anon nologin;
create role authenticated nologin;
create role service_role nologin bypassrls;

grant usage on schema public, auth to anon, authenticated, service_role;
grant execute on all functions in schema auth to anon, authenticated, service_role;

-- Supabase da estos privilegios por defecto en `public`; la seguridad real la pone RLS.
alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
