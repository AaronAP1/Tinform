-- =====================================================================
-- Tinform · esquema inicial
-- PostgreSQL 15+ (Supabase). Lo específico de Supabase: auth.users,
-- auth.uid(), auth.jwt() y los roles anon / authenticated / service_role.
-- =====================================================================


-- ─────────────────────────────── Tipos ───────────────────────────────

create type public.user_role as enum ('estudiante', 'docente', 'investigador');
create type public.survey_category as enum ('vida_u', 'salud', 'tecnologia', 'educacion', 'sociedad');
create type public.survey_status as enum ('draft', 'active', 'closed');
create type public.question_type as enum ('swipe', 'multiple', 'text', 'likert');
create type public.quality_flag as enum ('attention', 'straightlining', 'speeding', 'skipping');
create type public.point_reason as enum ('response', 'boost', 'adjustment');


-- ─────────────────────────────── Utilidades ───────────────────────────────

create function public.touch_updated_at() returns trigger
language plpgsql as $$
begin
  new.updated_at := now();
  return new;
end $$;


-- ─────────────────────────────── Perfiles ───────────────────────────────
-- Solo cuentas reales (quien crea encuestas). El correo vive en auth.users.
-- Quien responde sin cuenta usa una sesión anónima de Supabase y no tiene perfil.

create table public.profiles (
  id          uuid primary key references auth.users (id) on delete cascade,
  full_name   text not null check (char_length(full_name) between 2 and 80),
  university  text not null check (char_length(university) between 2 and 120),
  career      text not null check (char_length(career) between 2 and 120),
  role        public.user_role not null default 'estudiante',
  interests   public.survey_category[] not null default '{}',
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);

create trigger profiles_touch before update on public.profiles
  for each row execute function public.touch_updated_at();


-- ─────────────────────────────── Encuestas ───────────────────────────────

create table public.surveys (
  id                     uuid primary key default gen_random_uuid(),
  slug                   text not null unique,                   -- link público: /e/{slug}
  owner_id               uuid not null references public.profiles (id) on delete cascade,
  title                  text not null,
  description            text not null default '',               -- objetivo del estudio
  category               public.survey_category not null,
  anonymous              boolean not null default true,
  target_responses       integer not null default 100,
  min_read_time          boolean not null default true,          -- control de calidad
  status                 public.survey_status not null default 'draft',
  -- Copia del autor al publicar: el perfil sigue siendo privado.
  author_name            text,
  author_affiliation     text,
  -- Contadores mantenidos por trigger (Explorar y panel sin contar filas).
  responses_count        integer not null default 0,
  valid_responses_count  integer not null default 0,
  published_at           timestamptz,
  closed_at              timestamptz,
  created_at             timestamptz not null default now(),
  updated_at             timestamptz not null default now(),

  constraint surveys_slug_format check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 3 and 64),
  constraint surveys_title_length check (char_length(title) between 1 and 70),
  constraint surveys_description_length check (char_length(description) <= 280),
  constraint surveys_target_range check (target_responses between 1 and 100000),
  constraint surveys_published_at check ((status = 'draft') = (published_at is null)),
  constraint surveys_closed_at check ((status = 'closed') = (closed_at is not null))
);

create index surveys_owner_idx   on public.surveys (owner_id);
create index surveys_explore_idx on public.surveys (status, category, published_at desc);

create trigger surveys_touch before update on public.surveys
  for each row execute function public.touch_updated_at();


-- Escalas Likert: anclas compartidas por varios ítems.
create table public.scales (
  id         uuid primary key default gen_random_uuid(),
  survey_id  uuid not null references public.surveys (id) on delete cascade,
  name       text not null check (char_length(name) between 1 and 60),
  anchors    text[] not null check (array_length(anchors, 1) between 2 and 11 and '' <> all (anchors)),
  unique (id, survey_id)
);

create index scales_survey_idx on public.scales (survey_id);


-- Una fila = una tarjeta.
create table public.questions (
  id              uuid primary key default gen_random_uuid(),
  survey_id       uuid not null references public.surveys (id) on delete cascade,
  sort_order      smallint not null check (sort_order >= 0),
  code            text not null check (code ~ '^[A-Za-z][A-Za-z0-9_]{0,19}$'),  -- variable para CSV/SPSS: P1, P2…
  type            public.question_type not null,
  prompt          text not null check (char_length(prompt) between 1 and 300),
  emoji           text not null default '🤔' check (char_length(emoji) <= 16),
  -- swipe: etiquetas propias (ACUERDO / DESACUERDO). Null = SÍ / NO.
  yes_label       text,
  no_label        text,
  -- text
  placeholder     text,
  max_length      smallint check (max_length between 1 and 500),
  -- likert
  scale_id        uuid,
  reverse         boolean not null default false,
  -- Control de atención: 'yes'/'no' (swipe), id de opción (multiple) o '1'..'N' (likert).
  check_expected  text,

  unique (survey_id, sort_order) deferrable initially deferred,
  unique (survey_id, code),
  foreign key (scale_id, survey_id) references public.scales (id, survey_id) on delete cascade,
  constraint questions_likert_has_scale check ((type = 'likert') = (scale_id is not null)),
  constraint questions_reverse_only_likert check (not reverse or type = 'likert'),
  constraint questions_labels_pair check ((yes_label is null) = (no_label is null)),
  constraint questions_labels_only_swipe check (type = 'swipe' or yes_label is null),
  constraint questions_text_fields check (type = 'text' or (placeholder is null and max_length is null))
);

create index questions_survey_idx on public.questions (survey_id, sort_order);


create table public.question_options (
  id           uuid primary key default gen_random_uuid(),
  question_id  uuid not null references public.questions (id) on delete cascade,
  sort_order   smallint not null check (sort_order >= 0),
  label        text not null check (char_length(label) between 1 and 80),
  emoji        text check (char_length(emoji) <= 16),
  unique (question_id, sort_order) deferrable initially deferred
);

create index question_options_question_idx on public.question_options (question_id, sort_order);


-- ─────────────────────────────── Respuestas ───────────────────────────────

create table public.responses (
  id               uuid primary key default gen_random_uuid(),
  survey_id        uuid not null references public.surveys (id) on delete cascade,
  -- Solo en encuestas con identificación. En las anónimas siempre es null:
  -- no hay forma de vincular una respuesta con una persona.
  respondent_id    uuid references auth.users (id) on delete set null,
  submitted_at     timestamptz not null default now(),
  duration_ms      integer not null check (duration_ms >= 0),
  consented_at     timestamptz not null,
  consent_version  text not null default 'v1',
  flags            public.quality_flag[] not null default '{}',
  is_valid         boolean generated always as (cardinality(flags) = 0) stored
);

create index responses_survey_idx on public.responses (survey_id, submitted_at);


create table public.answers (
  response_id  uuid not null references public.responses (id) on delete cascade,
  question_id  uuid not null references public.questions (id) on delete cascade,
  skipped      boolean not null default false,
  bool_value   boolean,                                                         -- swipe
  option_id    uuid references public.question_options (id) on delete cascade,  -- multiple
  scale_value  smallint check (scale_value between 1 and 11),                   -- likert (sin invertir)
  text_value   text check (char_length(text_value) <= 500),                     -- text
  time_ms      integer check (time_ms >= 0),                                    -- tiempo en la tarjeta
  primary key (response_id, question_id),
  constraint answers_one_value check (
    num_nonnulls(bool_value, option_id, scale_value, text_value) = case when skipped then 0 else 1 end
  )
);

create index answers_question_idx on public.answers (question_id);


-- Quién respondió qué encuesta (para no repetir y para los puntos).
-- Sin vínculo con la respuesta y solo con la fecha: tampoco se puede
-- reidentificar cruzando horas.
create table public.participations (
  user_id      uuid not null references auth.users (id) on delete cascade,
  survey_id    uuid not null references public.surveys (id) on delete cascade,
  answered_on  date not null default current_date,
  primary key (user_id, survey_id)
);


-- Libro de puntos (permite gastarlos más adelante, p. ej. para destacar encuestas).
create table public.point_transactions (
  id          bigint generated always as identity primary key,
  user_id     uuid not null references auth.users (id) on delete cascade,
  amount      integer not null check (amount <> 0),
  reason      public.point_reason not null,
  survey_id   uuid references public.surveys (id) on delete set null,  -- solo para 'boost'
  created_on  date not null default current_date,
  constraint points_survey_only_boost check (survey_id is null or reason = 'boost')
);

create index point_transactions_user_idx on public.point_transactions (user_id);

create view public.user_points with (security_invoker = true) as
  select user_id, sum(amount)::integer as points
  from public.point_transactions
  group by user_id;


-- ─────────────────────────────── Reglas de negocio ───────────────────────────────

-- Validaciones para publicar.
create function public.assert_publishable(p_survey_id uuid, p_description text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if btrim(p_description) = '' then
    raise exception 'Falta el objetivo del estudio.' using errcode = 'P0001';
  end if;
  if not exists (select 1 from questions where survey_id = p_survey_id) then
    raise exception 'Agrega al menos una pregunta.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from questions q
    where q.survey_id = p_survey_id and q.type = 'multiple'
      and (select count(*) from question_options o where o.question_id = q.id) < 2
  ) then
    raise exception 'Las preguntas de opciones necesitan al menos 2 opciones.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from questions q join question_options o on o.question_id = q.id
    where q.survey_id = p_survey_id and q.type <> 'multiple'
  ) then
    raise exception 'Solo las preguntas de opción múltiple llevan opciones.' using errcode = 'P0001';
  end if;
  if exists (
    select 1 from questions q left join scales sc on sc.id = q.scale_id
    where q.survey_id = p_survey_id and q.check_expected is not null and not (
         (q.type = 'swipe' and q.check_expected in ('yes', 'no'))
      or (q.type = 'multiple' and exists (
            select 1 from question_options o where o.question_id = q.id and o.id::text = q.check_expected))
      or (q.type = 'likert' and q.check_expected ~ '^\d{1,2}$'
            and q.check_expected::integer between 1 and array_length(sc.anchors, 1))
    )
  ) then
    raise exception 'Hay una pregunta de control con una respuesta esperada inválida.' using errcode = 'P0001';
  end if;
end $$;

-- Al crear: siempre como borrador y sin datos que maneja el sistema.
create function public.surveys_before_insert() returns trigger
language plpgsql as $$
begin
  new.status := 'draft';
  new.published_at := null;
  new.closed_at := null;
  new.author_name := null;
  new.author_affiliation := null;
  new.responses_count := 0;
  new.valid_responses_count := 0;
  return new;
end $$;

create trigger surveys_before_insert before insert on public.surveys
  for each row execute function public.surveys_before_insert();

-- Ciclo de vida: borrador → activa ⇄ cerrada. Publicada = contenido congelado.
create function public.surveys_lifecycle() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  -- Actualizaciones internas (contadores desde el trigger de respuestas).
  if pg_trigger_depth() > 1 then
    return new;
  end if;

  new.id := old.id;
  new.owner_id := old.owner_id;
  new.created_at := old.created_at;
  new.responses_count := old.responses_count;
  new.valid_responses_count := old.valid_responses_count;
  new.author_name := old.author_name;
  new.author_affiliation := old.author_affiliation;
  new.published_at := old.published_at;
  new.closed_at := old.closed_at;

  if old.status <> 'draft' then
    if new.status = 'draft' then
      raise exception 'Una encuesta publicada no vuelve a ser borrador.' using errcode = 'P0001';
    end if;
    if (new.slug, new.title, new.description, new.category, new.anonymous, new.min_read_time)
       is distinct from (old.slug, old.title, old.description, old.category, old.anonymous, old.min_read_time) then
      raise exception 'La encuesta ya está publicada: su contenido no se puede cambiar.' using errcode = 'P0001';
    end if;
  end if;

  if old.status = 'draft' and new.status = 'closed' then
    raise exception 'Publica la encuesta antes de cerrarla.' using errcode = 'P0001';
  end if;

  if old.status = 'draft' and new.status = 'active' then
    perform public.assert_publishable(new.id, new.description);
    new.published_at := now();
    select p.full_name, p.career || ' · ' || p.university
      into new.author_name, new.author_affiliation
      from profiles p where p.id = new.owner_id;
  elsif old.status = 'active' and new.status = 'closed' then
    new.closed_at := now();
  elsif old.status = 'closed' and new.status = 'active' then
    new.closed_at := null;
  end if;

  return new;
end $$;

create trigger surveys_lifecycle before update on public.surveys
  for each row execute function public.surveys_lifecycle();

-- Contadores de respuestas.
create function public.responses_count_sync() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    update surveys
       set responses_count = responses_count + 1,
           valid_responses_count = valid_responses_count + new.is_valid::integer
     where id = new.survey_id;
  else
    update surveys
       set responses_count = responses_count - 1,
           valid_responses_count = valid_responses_count - old.is_valid::integer
     where id = old.survey_id;
  end if;
  return null;
end $$;

create trigger responses_count_sync after insert or delete on public.responses
  for each row execute function public.responses_count_sync();


-- ─────────────────────────────── Enviar una respuesta ───────────────────────────────
-- Única vía de escritura de respuestas. La llama el servidor (service_role) después de
-- evaluar la calidad con el mismo código del cliente (src/lib/quality.ts), así nadie
-- puede marcarse "válido" para ganar puntos.
--
-- p_answers: [{ "question_id", "skipped", "bool", "option_id", "scale", "text", "time_ms" }]

create function public.submit_response(
  p_survey_id     uuid,
  p_user_id       uuid,
  p_answers       jsonb,
  p_duration_ms   integer,
  p_consented_at  timestamptz,
  p_flags         public.quality_flag[] default '{}'
) returns jsonb
language plpgsql security definer set search_path = public as $$
declare
  s          surveys%rowtype;
  v_response uuid;
  v_points   integer := 0;
  v_expected integer;
  v_received integer;
begin
  select * into s from surveys where id = p_survey_id;
  if not found or s.status <> 'active' then
    raise exception 'La encuesta no está recibiendo respuestas.' using errcode = 'P0001';
  end if;
  if p_consented_at is null then
    raise exception 'Falta el consentimiento.' using errcode = 'P0001';
  end if;

  if p_user_id is not null then
    insert into participations (user_id, survey_id) values (p_user_id, p_survey_id)
      on conflict do nothing;
    if not found then
      raise exception 'Ya respondiste esta encuesta.' using errcode = 'P0001';
    end if;
  end if;

  insert into responses (survey_id, respondent_id, duration_ms, consented_at, flags)
  values (
    p_survey_id,
    case when s.anonymous then null else p_user_id end,
    p_duration_ms,
    p_consented_at,
    coalesce(p_flags, '{}')
  )
  returning id into v_response;

  insert into answers (response_id, question_id, skipped, bool_value, option_id, scale_value, text_value, time_ms)
  select v_response,
         (a ->> 'question_id')::uuid,
         coalesce((a ->> 'skipped')::boolean, false),
         (a ->> 'bool')::boolean,
         (a ->> 'option_id')::uuid,
         (a ->> 'scale')::smallint,
         nullif(a ->> 'text', ''),
         (a ->> 'time_ms')::integer
  from jsonb_array_elements(p_answers) as a;

  select count(*) into v_expected from questions where survey_id = p_survey_id;
  select count(*) into v_received from answers where response_id = v_response;
  if v_expected <> v_received then
    raise exception 'Faltan respuestas: se esperaban %, llegaron %.', v_expected, v_received using errcode = 'P0001';
  end if;

  if exists (
    select 1
    from answers an
    join questions q on q.id = an.question_id
    left join scales sc on sc.id = q.scale_id
    left join question_options o on o.id = an.option_id
    where an.response_id = v_response and (
      q.survey_id <> p_survey_id
      or (not an.skipped and not (
           (q.type = 'swipe'    and an.bool_value is not null)
        or (q.type = 'multiple' and an.option_id is not null and o.question_id = q.id)
        or (q.type = 'likert'   and an.scale_value between 1 and array_length(sc.anchors, 1))
        or (q.type = 'text'     and an.text_value is not null
                                and char_length(an.text_value) <= coalesce(q.max_length, 500))
      ))
    )
  ) then
    raise exception 'Hay respuestas que no corresponden a sus preguntas.' using errcode = 'P0001';
  end if;

  -- Puntos: solo respuestas válidas, con cuenta (o sesión anónima) y en encuestas ajenas.
  if p_user_id is not null and p_user_id <> s.owner_id and cardinality(coalesce(p_flags, '{}')) = 0 then
    insert into point_transactions (user_id, amount, reason) values (p_user_id, 10, 'response');
    v_points := 10;
  end if;

  return jsonb_build_object('response_id', v_response, 'points_awarded', v_points);
end $$;


-- ─────────────────────────────── Seguridad (RLS) ───────────────────────────────

create function public.owns_survey(p_survey_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from surveys where id = p_survey_id and owner_id = auth.uid());
$$;

create function public.can_view_survey(p_survey_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from surveys where id = p_survey_id and (status <> 'draft' or owner_id = auth.uid()));
$$;

create function public.can_edit_survey(p_survey_id uuid) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from surveys where id = p_survey_id and owner_id = auth.uid() and status = 'draft');
$$;

create function public.question_survey(p_question_id uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select survey_id from questions where id = p_question_id;
$$;

create function public.response_survey(p_response_id uuid) returns uuid
language sql stable security definer set search_path = public as $$
  select survey_id from responses where id = p_response_id;
$$;

alter table public.profiles           enable row level security;
alter table public.surveys            enable row level security;
alter table public.scales             enable row level security;
alter table public.questions          enable row level security;
alter table public.question_options   enable row level security;
alter table public.responses          enable row level security;
alter table public.answers            enable row level security;
alter table public.participations     enable row level security;
alter table public.point_transactions enable row level security;

-- Perfiles: cada quien el suyo. Las sesiones anónimas no crean perfil.
create policy "perfil: ver el propio" on public.profiles
  for select to authenticated using (id = auth.uid());
create policy "perfil: crear el propio" on public.profiles
  for insert to authenticated
  with check (id = auth.uid() and coalesce((auth.jwt() ->> 'is_anonymous')::boolean, false) = false);
create policy "perfil: editar el propio" on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

-- Encuestas: publicadas visibles para todos; borradores solo para su autor.
create policy "encuestas: ver publicadas o propias" on public.surveys
  for select to anon, authenticated using (status <> 'draft' or owner_id = auth.uid());
create policy "encuestas: crear" on public.surveys
  for insert to authenticated with check (owner_id = auth.uid());
create policy "encuestas: editar propias" on public.surveys
  for update to authenticated using (owner_id = auth.uid()) with check (owner_id = auth.uid());
create policy "encuestas: borrar propias" on public.surveys
  for delete to authenticated using (owner_id = auth.uid());

-- Contenido de la encuesta: se ve si la encuesta se ve; se edita solo en borrador.
create policy "escalas: ver" on public.scales
  for select to anon, authenticated using (public.can_view_survey(survey_id));
create policy "escalas: editar en borrador" on public.scales
  for all to authenticated using (public.can_edit_survey(survey_id)) with check (public.can_edit_survey(survey_id));

create policy "preguntas: ver" on public.questions
  for select to anon, authenticated using (public.can_view_survey(survey_id));
create policy "preguntas: editar en borrador" on public.questions
  for all to authenticated using (public.can_edit_survey(survey_id)) with check (public.can_edit_survey(survey_id));

create policy "opciones: ver" on public.question_options
  for select to anon, authenticated using (public.can_view_survey(public.question_survey(question_id)));
create policy "opciones: editar en borrador" on public.question_options
  for all to authenticated
  using (public.can_edit_survey(public.question_survey(question_id)))
  with check (public.can_edit_survey(public.question_survey(question_id)));

-- Respuestas: solo las lee quien creó la encuesta. Nadie escribe directo (ver submit_response).
create policy "respuestas: ver las de mis encuestas" on public.responses
  for select to authenticated using (public.owns_survey(survey_id));
create policy "respuestas: ver detalle de mis encuestas" on public.answers
  for select to authenticated using (public.owns_survey(public.response_survey(response_id)));

-- Participaciones y puntos: cada quien los suyos.
create policy "participaciones: ver las propias" on public.participations
  for select to authenticated using (user_id = auth.uid());
create policy "puntos: ver los propios" on public.point_transactions
  for select to authenticated using (user_id = auth.uid());

-- Defensa extra además de RLS.
revoke insert, update, delete on public.responses, public.answers, public.participations, public.point_transactions
  from anon, authenticated;
revoke all on function public.submit_response(uuid, uuid, jsonb, integer, timestamptz, public.quality_flag[])
  from public, anon, authenticated;
grant execute on function public.submit_response(uuid, uuid, jsonb, integer, timestamptz, public.quality_flag[])
  to service_role;
revoke all on function public.assert_publishable(uuid, text) from public, anon, authenticated;
