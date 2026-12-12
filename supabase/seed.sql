-- =====================================================================
-- Tinform · datos de ejemplo (SOLO DESARROLLO)
-- `supabase db reset` lo ejecuta en local. Nunca se aplica en producción.
-- Las respuestas se generan al azar pasando por submit_response, igual que la app.
-- =====================================================================

do $$
declare
  valeria  uuid := '00000000-0000-4000-8000-000000000001';
  lucia    uuid := '00000000-0000-4000-8000-000000000002';
  centro   uuid := '00000000-0000-4000-8000-000000000003';
  acuerdo5 text[] := array['Totalmente en desacuerdo', 'En desacuerdo', 'Ni de acuerdo ni en desacuerdo', 'De acuerdo', 'Totalmente de acuerdo'];
  s  uuid;
  sc uuid;
  q  uuid;
begin
  -- Cuentas (en Supabase local se puede entrar con enlace mágico a estos correos).
  insert into auth.users (id, email) values
    (valeria, 'valeria@demo.tinform.app'),
    (lucia, 'lucia@demo.tinform.app'),
    (centro, 'centro@demo.tinform.app')
  on conflict (id) do nothing;

  insert into public.profiles (id, full_name, university, career, role, interests) values
    (valeria, 'Valeria Ríos', 'Universidad Central', 'Psicología', 'estudiante', '{tecnologia,educacion}'),
    (lucia, 'Lucía Méndez', 'Universidad Central', 'Psicología Clínica', 'investigador', '{salud}'),
    (centro, 'Centro de Estudiantes', 'Universidad Central', 'Representación estudiantil', 'estudiante', '{vida_u}')
  on conflict (id) do nothing;

  -- 1 · ¿Cómo usas la IA para estudiar? (con escala, ítems inversos y control)
  insert into public.surveys (slug, owner_id, title, description, category, target_responses)
  values ('ia-en-tareas', valeria, '¿Cómo usas la IA para estudiar?',
          'Tesis de pregrado en Psicología: cómo los estudiantes usan herramientas de IA en sus tareas y cuánto confían en ellas.',
          'tecnologia', 200)
  returning id into s;

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 0, 'P1', 'swipe', '¿Usaste IA para alguna tarea esta semana?', '🤖');

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 1, 'P2', 'multiple', '¿Para qué la usas más?', '🧰') returning id into q;
  insert into public.question_options (question_id, sort_order, label, emoji) values
    (q, 0, 'Buscar ideas', '💡'), (q, 1, 'Redactar o corregir textos', '📝'),
    (q, 2, 'Resolver ejercicios', '🧮'), (q, 3, 'Traducir', '🌐');

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji, yes_label, no_label)
  values (s, 2, 'P3', 'swipe', 'Mi universidad debería enseñar a usar la IA de forma ética.', '⚖️', 'ACUERDO', 'DESACUERDO');

  insert into public.scales (survey_id, name, anchors)
  values (s, 'Actitud hacia la IA en el estudio (ejemplo)', acuerdo5) returning id into sc;
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji, scale_id, reverse, check_expected) values
    (s, 3, 'P4', 'likert', 'La IA me ayuda a entender mejor los temas de clase.', '📏', sc, false, null),
    (s, 4, 'P5', 'likert', 'Siento que dependo demasiado de la IA para hacer mis tareas.', '📏', sc, true, null),
    (s, 5, 'P6', 'likert', 'Usar IA para estudiar es una forma válida de aprender.', '📏', sc, false, null),
    (s, 6, 'P7', 'likert', 'Para confirmar que lees con atención, marca «En desacuerdo».', '📏', sc, false, '2'),
    (s, 7, 'P8', 'likert', 'Prefiero resolver los ejercicios sin ayuda de la IA.', '📏', sc, true, null);

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji, placeholder, max_length)
  values (s, 8, 'P9', 'text', 'En una palabra: ¿qué sientes al estudiar con IA?', '💭', 'útil, culpa, curiosidad…', 24);

  update public.surveys set status = 'active' where id = s;

  -- 2 · Bienestar en época de exámenes (con control Sí/No)
  insert into public.surveys (slug, owner_id, title, description, category, target_responses)
  values ('bienestar-examenes', lucia, 'Bienestar en época de exámenes',
          'Investigación del área de Psicología Clínica sobre estrés académico. Tus respuestas son anónimas y solo se analizan en conjunto.',
          'salud', 300)
  returning id into s;

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 0, 'P1', 'swipe', '¿Sentiste que los exámenes te sobrepasaron este mes?', '😮‍💨');
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 1, 'P2', 'multiple', '¿Qué te ayuda más a bajar el estrés?', '🧘') returning id into q;
  insert into public.question_options (question_id, sort_order, label, emoji) values
    (q, 0, 'Escuchar música', '🎧'), (q, 1, 'Hacer deporte', '🏃'), (q, 2, 'Hablar con amigos', '🫂'), (q, 3, 'Dormir', '😴');
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji, check_expected)
  values (s, 2, 'P3', 'swipe', 'Para confirmar que lees con atención, desliza a la IZQUIERDA (No).', '👀', 'no');
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 3, 'P4', 'swipe', '¿Sabes dónde pedir apoyo psicológico en tu universidad?', '🏥');

  update public.surveys set status = 'active' where id = s;

  -- 3 · Vida U 2026 (simple)
  insert into public.surveys (slug, owner_id, title, description, category, target_responses)
  values ('vida-u-2026', centro, 'Vida U 2026',
          'Encuesta anual del Centro de Estudiantes para conocer cómo se vive la universidad y priorizar propuestas.',
          'vida_u', 500)
  returning id into s;

  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 0, 'P1', 'swipe', '¿Alguna vez entregaste un trabajo a las 11:59 p.m.?', '⏰');
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 1, 'P2', 'multiple', '¿Cuál es tu spot favorito para estudiar?', '📚') returning id into q;
  insert into public.question_options (question_id, sort_order, label, emoji) values
    (q, 0, 'Biblioteca, cero ruido', '🤫'), (q, 1, 'Cafetería con ruido blanco', '☕'),
    (q, 2, 'Mi cama (y me dormí)', '🛏️'), (q, 3, 'El pasto del campus', '🌳');
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji, placeholder, max_length)
  values (s, 2, 'P3', 'text', 'Describe tu semestre en una sola palabra.', '✍️', 'caótico, épico…', 24);

  update public.surveys set status = 'active' where id = s;

  -- 4 · Un borrador de Valeria
  insert into public.surveys (slug, owner_id, title, description, category, target_responses)
  values ('sueno-parciales', valeria, 'Sueño en semana de parciales',
          'Proyecto del curso Psicología de la Salud.', 'salud', 150)
  returning id into s;
  insert into public.questions (survey_id, sort_order, code, type, prompt, emoji)
  values (s, 0, 'P1', 'swipe', '¿Tomas café o energizantes para estudiar de noche?', '☕');
end $$;

-- Respuestas simuladas (sin cuenta), ~6 % marcadas por calidad.
do $$
declare
  s        record;
  q        record;
  i        integer;
  n        integer;
  payload  jsonb;
  words    text[] := array['útil', 'rápido', 'curiosidad', 'culpa', 'práctico', 'caótico', 'intenso', 'épico'];
begin
  for s in select id, slug from public.surveys where status = 'active' loop
    n := case s.slug when 'ia-en-tareas' then 132 when 'bienestar-examenes' then 203 else 80 end;
    for i in 1..n loop
      payload := '[]'::jsonb;
      for q in
        select qq.id, qq.type, qq.check_expected, array_length(sc.anchors, 1) as points
        from public.questions qq left join public.scales sc on sc.id = qq.scale_id
        where qq.survey_id = s.id order by qq.sort_order
      loop
        if q.check_expected is null and random() < 0.04 then
          payload := payload || jsonb_build_array(jsonb_build_object('question_id', q.id, 'skipped', true, 'time_ms', 700));
          continue;
        end if;
        payload := payload || jsonb_build_array(
          jsonb_build_object('question_id', q.id, 'time_ms', 1200 + (random() * 4000)::integer) ||
          case q.type
            when 'swipe' then jsonb_build_object('bool', coalesce(q.check_expected = 'yes', random() < 0.6))
            when 'multiple' then jsonb_build_object('option_id',
              (select o.id from public.question_options o where o.question_id = q.id order by random() limit 1))
            when 'likert' then jsonb_build_object('scale', coalesce(q.check_expected::integer, 1 + floor(random() * q.points)::integer))
            else jsonb_build_object('text', words[1 + floor(random() * array_length(words, 1))::integer])
          end
        );
      end loop;
      perform public.submit_response(
        s.id, null, payload, 20000 + (random() * 30000)::integer, now(),
        case when random() < 0.06 then array['attention']::public.quality_flag[] else '{}' end
      );
    end loop;
  end loop;
end $$;
