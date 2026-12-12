-- =====================================================================
-- Tinform · círculos de intercambio
-- Grupos que se responden las encuestas entre sí ("respondo la tuya si
-- respondes la mía"). El balance usa solo CONTEOS sobre participations:
-- nadie puede ver qué encuestas respondió otra persona, ni qué respondió.
-- =====================================================================

create table public.circles (
  id           uuid primary key default gen_random_uuid(),
  name         text not null check (char_length(name) between 3 and 60),
  invite_code  text not null unique default substr(replace(gen_random_uuid()::text, '-', ''), 1, 10)
               check (invite_code ~ '^[a-z0-9-]{4,40}$'),
  owner_id     uuid not null references public.profiles (id) on delete cascade,
  created_at   timestamptz not null default now()
);

create table public.circle_members (
  circle_id  uuid not null references public.circles (id) on delete cascade,
  user_id    uuid not null references public.profiles (id) on delete cascade,
  joined_at  timestamptz not null default now(),
  primary key (circle_id, user_id)
);

create index circle_members_user_idx on public.circle_members (user_id);

create table public.circle_surveys (
  circle_id  uuid not null,
  survey_id  uuid not null references public.surveys (id) on delete cascade,
  added_by   uuid not null,
  added_at   timestamptz not null default now(),
  primary key (circle_id, survey_id),
  -- Si alguien sale del círculo, sus encuestas también salen.
  foreign key (circle_id, added_by) references public.circle_members (circle_id, user_id) on delete cascade
);

create index circle_surveys_survey_idx on public.circle_surveys (survey_id);


-- ─────────────────────────────── Reglas ───────────────────────────────

-- Quien crea el círculo es su primer miembro.
create function public.circles_add_owner() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into circle_members (circle_id, user_id) values (new.id, new.owner_id);
  return null;
end $$;

create trigger circles_add_owner after insert on public.circles
  for each row execute function public.circles_add_owner();

-- Solo se suman encuestas propias y publicadas.
create function public.circle_surveys_check() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if not exists (
    select 1 from surveys where id = new.survey_id and owner_id = new.added_by and status <> 'draft'
  ) then
    raise exception 'Solo puedes sumar tus propias encuestas publicadas.' using errcode = 'P0001';
  end if;
  return new;
end $$;

create trigger circle_surveys_check before insert or update on public.circle_surveys
  for each row execute function public.circle_surveys_check();

create function public.is_circle_member(p_circle_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from circle_members where circle_id = p_circle_id and user_id = auth.uid());
$$;

create function public.is_circle_owner(p_circle_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from circles where id = p_circle_id and owner_id = auth.uid());
$$;


-- ─────────────────────────────── Funciones ───────────────────────────────

-- Vista previa del link de invitación (también sin sesión).
create function public.circle_preview(p_code text)
returns table (id uuid, name text, members integer, surveys integer)
language sql stable security definer set search_path = public as $$
  select c.id, c.name,
         (select count(*)::integer from circle_members m where m.circle_id = c.id),
         (select count(*)::integer from circle_surveys s where s.circle_id = c.id)
  from circles c
  where c.invite_code = lower(btrim(p_code));
$$;

-- Unirse con el código. Hace falta cuenta real (perfil), no sesión anónima.
create function public.join_circle(p_code text) returns uuid
language plpgsql security definer set search_path = public as $$
declare
  v_circle uuid;
begin
  if auth.uid() is null or not exists (select 1 from profiles where id = auth.uid()) then
    raise exception 'Necesitas una cuenta para unirte a un círculo.' using errcode = 'P0001';
  end if;
  select id into v_circle from circles where invite_code = lower(btrim(p_code));
  if v_circle is null then
    raise exception 'No encontramos ese círculo.' using errcode = 'P0001';
  end if;
  insert into circle_members (circle_id, user_id) values (v_circle, auth.uid()) on conflict do nothing;
  return v_circle;
end $$;

-- Balance por miembro: cuántas encuestas ajenas del círculo respondió (solo conteos).
create function public.circle_progress(p_circle_id uuid)
returns table (user_id uuid, full_name text, answered integer, available integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_circle_member(p_circle_id) then
    raise exception 'No eres miembro de este círculo.' using errcode = 'P0001';
  end if;
  return query
    select m.user_id,
           p.full_name,
           (select count(*)::integer
              from circle_surveys cs
              join participations pa on pa.survey_id = cs.survey_id and pa.user_id = m.user_id
             where cs.circle_id = p_circle_id and cs.added_by <> m.user_id),
           (select count(*)::integer
              from circle_surveys cs
             where cs.circle_id = p_circle_id and cs.added_by <> m.user_id)
    from circle_members m
    join profiles p on p.id = m.user_id
    where m.circle_id = p_circle_id
    order by m.joined_at;
end $$;

-- Por encuesta: cuántos miembros (sin contar a quien la sumó) ya la respondieron.
create function public.circle_survey_progress(p_circle_id uuid)
returns table (survey_id uuid, responded integer, others integer)
language plpgsql stable security definer set search_path = public as $$
begin
  if not is_circle_member(p_circle_id) then
    raise exception 'No eres miembro de este círculo.' using errcode = 'P0001';
  end if;
  return query
    select cs.survey_id,
           (select count(*)::integer
              from circle_members m
              join participations pa on pa.user_id = m.user_id and pa.survey_id = cs.survey_id
             where m.circle_id = p_circle_id and m.user_id <> cs.added_by),
           (select count(*)::integer from circle_members m where m.circle_id = p_circle_id and m.user_id <> cs.added_by)
    from circle_surveys cs
    where cs.circle_id = p_circle_id;
end $$;


-- ─────────────────────────────── Seguridad (RLS) ───────────────────────────────

alter table public.circles        enable row level security;
alter table public.circle_members enable row level security;
alter table public.circle_surveys enable row level security;

-- owner_id también: al crear (insert … returning) el trigger aún no lo agregó como miembro.
create policy "círculos: ver los míos" on public.circles
  for select to authenticated using (owner_id = auth.uid() or public.is_circle_member(id));
create policy "círculos: crear" on public.circles
  for insert to authenticated with check (owner_id = auth.uid());
create policy "círculos: editar si lo creé" on public.circles
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "círculos: borrar si lo creé" on public.circles
  for delete to authenticated using (owner_id = auth.uid());

create policy "miembros: ver los de mis círculos" on public.circle_members
  for select to authenticated using (public.is_circle_member(circle_id));
-- Unirse solo con join_circle (necesita el código). Salir: uno mismo (salvo quien lo creó) o quien lo creó saca a otros.
create policy "miembros: salir o sacar" on public.circle_members
  for delete to authenticated using (
    (user_id = auth.uid() and not public.is_circle_owner(circle_id))
    or (public.is_circle_owner(circle_id) and user_id <> auth.uid())
  );

create policy "encuestas del círculo: ver" on public.circle_surveys
  for select to authenticated using (public.is_circle_member(circle_id));
create policy "encuestas del círculo: sumar las mías" on public.circle_surveys
  for insert to authenticated with check (added_by = auth.uid() and public.is_circle_member(circle_id));
create policy "encuestas del círculo: quitar" on public.circle_surveys
  for delete to authenticated using (added_by = auth.uid() or public.is_circle_owner(circle_id));

revoke insert, update on public.circle_members from anon, authenticated;
revoke all on function public.join_circle(text) from public, anon;
grant execute on function public.join_circle(text) to authenticated;
revoke all on function public.circle_progress(uuid) from public, anon;
grant execute on function public.circle_progress(uuid) to authenticated;
revoke all on function public.circle_survey_progress(uuid) from public, anon;
grant execute on function public.circle_survey_progress(uuid) to authenticated;
