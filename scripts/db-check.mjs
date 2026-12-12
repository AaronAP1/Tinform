// Verifica el esquema de la base sin necesitar Supabase:
// PGlite (PostgreSQL en WebAssembly) + una imitación mínima de auth/roles,
// aplica las migraciones y el seed, y prueba permisos y reglas de negocio.
//
//   npm run db:check

import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { PGlite } from "@electric-sql/pglite";

const root = new URL("..", import.meta.url).pathname;
const db = new PGlite();
let failures = 0;

const ok = (label) => console.log(`  ✓ ${label}`);
const fail = (label, detail) => {
  failures += 1;
  console.log(`  ✗ ${label}${detail ? `\n      ${detail}` : ""}`);
};
const expect = (label, condition, detail) => (condition ? ok(label) : fail(label, detail));

/** Actuar como un rol de Supabase con (o sin) usuario. */
async function as(role, userId = null, { anonymous = false } = {}) {
  const claims = userId ? JSON.stringify({ sub: userId, role, is_anonymous: anonymous }) : "";
  await db.exec(`reset role; select set_config('request.jwt.claims', '${claims}', false); set role ${role};`);
}
const rows = async (sql, params) => (await db.query(sql, params)).rows;
const one = async (sql, params) => (await rows(sql, params))[0];
async function fails(sql, params) {
  try {
    await db.query(sql, params);
    return null;
  } catch (error) {
    return error.message;
  }
}

const A = "10000000-0000-4000-8000-00000000000a"; // investigadora
const B = "10000000-0000-4000-8000-00000000000b"; // estudiante con cuenta
const C = "10000000-0000-4000-8000-00000000000c"; // invitado (sesión anónima)

try {
  console.log("\n1 · Esquema");
  await db.exec(readFileSync(join(root, "scripts/db/supabase-stub.sql"), "utf8"));
  for (const file of readdirSync(join(root, "supabase/migrations")).sort()) {
    await db.exec(readFileSync(join(root, "supabase/migrations", file), "utf8"));
    ok(`migración ${file}`);
  }
  await db.exec(readFileSync(join(root, "supabase/seed.sql"), "utf8"));
  const seeded = await one(
    `select count(*) filter (where status = 'active')::int as active,
          sum(responses_count)::int as counted,
          (select count(*)::int from responses) as real
     from surveys`,
  );
  expect(`seed: 3 encuestas activas y ${seeded.real} respuestas`, seeded.active === 3 && seeded.real > 0);
  expect("contadores = respuestas reales", seeded.counted === seeded.real, JSON.stringify(seeded));

  await db.exec(`
  insert into auth.users (id, email, is_anonymous) values
    ('${A}', 'a@uni.edu', false), ('${B}', 'b@uni.edu', false), ('${C}', null, true);
`);

  console.log("\n2 · Visitante sin sesión (anon)");
  await as("anon");
  const publicSurveys = await rows("select slug, status from surveys order by slug");
  expect(
    "ve las encuestas publicadas y no los borradores",
    publicSurveys.length === 3 && publicSurveys.every((s) => s.status !== "draft"),
  );
  const qCount = await one(
    "select count(*)::int as n from questions q join surveys s on s.id = q.survey_id where s.slug = 'ia-en-tareas'",
  );
  expect("ve las preguntas de una encuesta publicada", qCount.n === 9);
  expect("no ve respuestas", (await one("select count(*)::int as n from responses")).n === 0);
  expect(
    "no puede insertar respuestas directo",
    !!(await fails(
      "insert into responses (survey_id, duration_ms, consented_at) select id, 1, now() from surveys limit 1",
    )),
  );
  expect(
    "no puede llamar a submit_response",
    !!(await fails("select submit_response(gen_random_uuid(), null, '[]', 1, now())")),
  );

  console.log("\n3 · Crear y publicar (investigadora A)");
  await as("authenticated", A);
  await db.query(
    `insert into profiles (id, full_name, university, career) values ($1, 'Ana Torres', 'U. Central', 'Sociología')`,
    [A],
  );
  const draft = await one(
    `insert into surveys (slug, owner_id, title, category, status, responses_count)
   values ('redes-y-sueno', $1, 'Redes y sueño', 'salud', 'active', 999) returning id, status, responses_count`,
    [A],
  );
  expect(
    "al crear queda en borrador y sin contadores falsos",
    draft.status === "draft" && draft.responses_count === 0,
    JSON.stringify(draft),
  );
  const sid = draft.id;
  const scale = await one(
    `insert into scales (survey_id, name, anchors) values ($1, 'Descanso', array['Nunca','A veces','Siempre']) returning id`,
    [sid],
  );
  const q1 = await one(
    `insert into questions (survey_id, sort_order, code, type, prompt) values ($1, 0, 'P1', 'swipe', '¿Usas el celular en la cama?') returning id`,
    [sid],
  );
  const q2 = await one(
    `insert into questions (survey_id, sort_order, code, type, prompt) values ($1, 1, 'P2', 'multiple', '¿Cuántas horas duermes?') returning id`,
    [sid],
  );
  const [o1] = await rows(
    `insert into question_options (question_id, sort_order, label) values ($1, 0, 'Menos de 6'), ($1, 1, '6 o más') returning id`,
    [q2.id],
  );
  const q3 = await one(
    `insert into questions (survey_id, sort_order, code, type, prompt, scale_id, reverse) values ($1, 2, 'P3', 'likert', 'Duermo bien.', $2, true) returning id`,
    [sid, scale.id],
  );
  const q4 = await one(
    `insert into questions (survey_id, sort_order, code, type, prompt, scale_id, check_expected) values ($1, 3, 'P4', 'likert', 'Marca «A veces».', $2, '2') returning id`,
    [sid, scale.id],
  );
  ok("arma la encuesta (escala, opciones, ítem inverso y control)");
  expect(
    "no puede publicar sin objetivo",
    (await fails(`update surveys set status = 'active' where id = $1`, [sid]))?.includes("objetivo"),
  );
  await db.query(`update surveys set description = 'Tesis sobre uso del celular y descanso.' where id = $1`, [sid]);
  const published = await one(
    `update surveys set status = 'active' where id = $1 returning status, published_at, author_name, author_affiliation`,
    [sid],
  );
  expect(
    "publica y guarda el autor",
    published.status === "active" &&
      published.published_at &&
      published.author_affiliation === "Sociología · U. Central",
    JSON.stringify(published),
  );
  expect(
    "ya no puede cambiar el título",
    (await fails(`update surveys set title = 'Otro' where id = $1`, [sid]))?.includes("publicada"),
  );
  expect(
    "ya no puede agregar preguntas",
    !!(await fails(
      `insert into questions (survey_id, sort_order, code, type, prompt) values ($1, 9, 'P9', 'text', 'Extra')`,
      [sid],
    )),
  );
  const bad = await one(
    `insert into surveys (slug, owner_id, title, description, category) values ('control-roto', $1, 'Control roto', 'Prueba', 'salud') returning id`,
    [A],
  );
  const badScale = await one(
    `insert into scales (survey_id, name, anchors) values ($1, 'S', array['1','2','3']) returning id`,
    [bad.id],
  );
  await db.query(
    `insert into questions (survey_id, sort_order, code, type, prompt, scale_id, check_expected) values ($1, 0, 'P1', 'likert', 'Marca 5', $2, '5')`,
    [bad.id, badScale.id],
  );
  expect(
    "no publica un control que pide un punto inexistente",
    (await fails(`update surveys set status = 'active' where id = $1`, [bad.id]))?.includes("control"),
  );
  await db.query(`update surveys set responses_count = 500 where id = $1`, [sid]);
  expect(
    "no puede inflar sus contadores",
    (await one(`select responses_count from surveys where id = $1`, [sid])).responses_count === 0,
  );

  console.log("\n4 · Otra persona (B) no toca lo ajeno");
  await as("authenticated", B);
  await db.query(
    `insert into profiles (id, full_name, university, career) values ($1, 'Bruno Díaz', 'U. Central', 'Derecho')`,
    [B],
  );
  expect(
    "no ve borradores ajenos",
    (await one("select count(*)::int as n from surveys where slug = 'sueno-parciales'")).n === 0,
  );
  const hijack = await rows(`update surveys set target_responses = 1 where id = $1 returning id`, [sid]);
  expect("no puede editar encuestas ajenas", hijack.length === 0);

  console.log("\n5 · Sesión anónima (C, sin cuenta)");
  await as("authenticated", C, { anonymous: true });
  expect(
    "no puede crear perfil",
    !!(await fails(`insert into profiles (id, full_name, university, career) values ($1, 'Invitado', 'X', 'Y')`, [C])),
  );
  expect(
    "no puede crear encuestas",
    !!(await fails(`insert into surveys (slug, owner_id, title, category) values ('spam', $1, 'Spam', 'salud')`, [C])),
  );

  console.log("\n6 · Enviar respuestas (servidor, service_role)");
  await as("service_role");
  const foreignOption = (
    await one(
      `select o.id from question_options o join questions q on q.id = o.question_id
      join surveys s on s.id = q.survey_id where s.slug = 'ia-en-tareas' limit 1`,
    )
  ).id;
  const answers = (likert = 3, control = 2) =>
    JSON.stringify([
      { question_id: q1.id, bool: true, time_ms: 1800 },
      { question_id: q2.id, option_id: o1.id, time_ms: 2100 },
      { question_id: q3.id, scale: likert, time_ms: 1500 },
      { question_id: q4.id, scale: control, time_ms: 1400 },
    ]);
  const submit = (user, payload, flags = "{}") =>
    one(`select submit_response($1, $2, $3::jsonb, 30000, now(), $4::quality_flag[]) as r`, [
      sid,
      user,
      payload,
      flags,
    ]);

  const guest = (await submit(null, answers())).r;
  expect("respuesta sin sesión se guarda (0 puntos)", guest.points_awarded === 0);
  const fromB = (await submit(B, answers())).r;
  expect("respuesta válida con cuenta suma 10 puntos", fromB.points_awarded === 10);
  expect(
    "no se puede responder dos veces",
    (await fails(`select submit_response($1, $2, $3::jsonb, 1, now())`, [sid, B, answers()]))?.includes(
      "Ya respondiste",
    ),
  );
  const fromC = (await submit(C, answers(), "{attention}")).r;
  expect("respuesta marcada no suma puntos", fromC.points_awarded === 0);
  const fromOwner = (await submit(A, answers())).r;
  expect("responder la propia encuesta no suma puntos", fromOwner.points_awarded === 0);
  const before = (await one("select count(*)::int as n from responses")).n;
  expect(
    "rechaza una opción de otra pregunta (y no guarda nada)",
    !!(await fails(`select submit_response($1, null, $2::jsonb, 1, now())`, [
      sid,
      answers().replace(o1.id, foreignOption),
    ])) && (await one("select count(*)::int as n from responses")).n === before,
  );
  expect(
    "rechaza un valor fuera de la escala",
    !!(await fails(`select submit_response($1, null, $2::jsonb, 1, now())`, [sid, answers(7)])),
  );
  expect(
    "rechaza respuestas incompletas",
    (
      await fails(`select submit_response($1, null, $2::jsonb, 1, now())`, [
        sid,
        JSON.stringify([{ question_id: q1.id, bool: true }]),
      ])
    )?.includes("Faltan"),
  );
  const counts = await one(`select responses_count, valid_responses_count from surveys where id = $1`, [sid]);
  expect(
    "contadores: 4 recogidas, 3 válidas",
    counts.responses_count === 4 && counts.valid_responses_count === 3,
    JSON.stringify(counts),
  );
  const linked = await one(
    `select count(*)::int as n from responses where survey_id = $1 and respondent_id is not null`,
    [sid],
  );
  expect("encuesta anónima: ninguna respuesta vinculada a una persona", linked.n === 0);

  console.log("\n7 · Lectura de resultados y puntos");
  await as("authenticated", A);
  expect(
    "A ve las respuestas de su encuesta",
    (await one(`select count(*)::int as n from responses where survey_id = $1`, [sid])).n === 4,
  );
  expect("A ve el detalle (respuestas por pregunta)", (await one(`select count(*)::int as n from answers`)).n === 16);
  expect(
    "A no ve respuestas de encuestas ajenas",
    (await one(`select count(*)::int as n from responses where survey_id <> $1`, [sid])).n === 0,
  );
  expect(
    "A no ve quién respondió (participaciones ajenas)",
    (await one("select count(*)::int as n from participations")).n === 1,
  );
  await as("authenticated", B);
  expect("B no ve respuestas de A", (await one("select count(*)::int as n from responses")).n === 0);
  const points = await rows("select user_id, points from user_points");
  expect("B ve solo sus puntos (10)", points.length === 1 && points[0].points === 10, JSON.stringify(points));

  console.log("\n7b · Círculos de intercambio");
  await as("authenticated", A);
  const circle = await one(
    `insert into circles (name, owner_id) values ('Tesistas 2026', $1) returning id, invite_code`,
    [A],
  );
  expect(
    "quien crea el círculo queda como miembro",
    (await one(`select count(*)::int as n from circle_members where circle_id = $1`, [circle.id])).n === 1,
  );
  await db.query(`insert into circle_surveys (circle_id, survey_id, added_by) values ($1, $2, $3)`, [
    circle.id,
    sid,
    A,
  ]);
  ok("suma su encuesta publicada al círculo");

  await as("anon");
  const preview = await one(`select * from circle_preview($1)`, [circle.invite_code]);
  expect(
    "el link de invitación muestra una vista previa sin sesión",
    preview?.name === "Tesistas 2026" && preview.members === 1,
  );
  expect("sin sesión no se puede unir", !!(await fails(`select join_circle($1)`, [circle.invite_code])));

  await as("authenticated", C, { anonymous: true });
  expect(
    "una sesión anónima no se puede unir",
    (await fails(`select join_circle($1)`, [circle.invite_code]))?.includes("cuenta"),
  );
  expect(
    "quien no es miembro no ve el círculo",
    (await one(`select count(*)::int as n from circles where id = $1`, [circle.id])).n === 0,
  );
  expect("quien no es miembro no ve el balance", !!(await fails(`select * from circle_progress($1)`, [circle.id])));

  await as("authenticated", B);
  expect(
    "código inexistente da un error claro",
    (await fails(`select join_circle('no-existe')`))?.includes("No encontramos"),
  );
  await db.query(`select join_circle($1)`, [circle.invite_code.toUpperCase()]);
  expect(
    "B se une con el código (sin importar mayúsculas)",
    (await one(`select count(*)::int as n from circle_members where circle_id = $1`, [circle.id])).n === 2,
  );
  expect(
    "B no puede sumar la encuesta de A",
    !!(await fails(
      `insert into circle_surveys (circle_id, survey_id, added_by) values ($1, $2, $3) on conflict do nothing`,
      [circle.id, sid, B],
    )) || (await one(`select added_by from circle_surveys where survey_id = $1`, [sid])).added_by === A,
  );
  const bSurvey = await one(
    `insert into surveys (slug, owner_id, title, description, category) values ('encuesta-de-b', $1, 'La de B', 'Proyecto de B.', 'sociedad') returning id`,
    [B],
  );
  await db.query(
    `insert into questions (survey_id, sort_order, code, type, prompt) values ($1, 0, 'P1', 'swipe', '¿Sí?')`,
    [bSurvey.id],
  );
  expect(
    "no se puede sumar un borrador",
    !!(await fails(`insert into circle_surveys (circle_id, survey_id, added_by) values ($1, $2, $3)`, [
      circle.id,
      bSurvey.id,
      B,
    ])),
  );
  await db.query(`update surveys set status = 'active' where id = $1`, [bSurvey.id]);
  await db.query(`insert into circle_surveys (circle_id, survey_id, added_by) values ($1, $2, $3)`, [
    circle.id,
    bSurvey.id,
    B,
  ]);
  ok("B suma su propia encuesta publicada");

  const progress = await rows(`select full_name, answered, available from circle_progress($1)`, [circle.id]);
  const byName = Object.fromEntries(progress.map((r) => [r.full_name, r]));
  expect(
    "balance: B respondió 1 de 1 (la de A), A 0 de 1 (la de B)",
    byName["Bruno Díaz"]?.answered === 1 &&
      byName["Bruno Díaz"]?.available === 1 &&
      byName["Ana Torres"]?.answered === 0,
    JSON.stringify(progress),
  );
  const perSurvey = Object.fromEntries(
    (await rows(`select * from circle_survey_progress($1)`, [circle.id])).map((r) => [r.survey_id, r]),
  );
  expect(
    "la encuesta de A: 1 de 1 miembros la respondió",
    perSurvey[sid]?.responded === 1 && perSurvey[sid]?.others === 1,
  );
  expect(
    "B sigue sin ver las participaciones de A",
    (await one(`select count(*)::int as n from participations where user_id = $1`, [A])).n === 0,
  );

  await db.query(`delete from circle_members where circle_id = $1 and user_id = $2`, [circle.id, B]);
  expect(
    "al salir B, su encuesta sale del círculo",
    !(await rows(`select 1 from circle_surveys where survey_id = $1`, [bSurvey.id])).length,
  );
  await as("authenticated", A);
  await db.query(`delete from circle_members where circle_id = $1 and user_id = $2`, [circle.id, A]);
  expect(
    "quien creó el círculo no puede abandonarlo (debe borrarlo)",
    (await one(`select count(*)::int as n from circle_members where circle_id = $1`, [circle.id])).n === 1,
  );

  console.log("\n8 · Cerrar y reabrir");
  await as("authenticated", A);
  const closed = await one(`update surveys set status = 'closed' where id = $1 returning closed_at`, [sid]);
  expect("cerrar guarda la fecha", !!closed.closed_at);
  await as("service_role");
  expect(
    "cerrada no recibe respuestas",
    (await fails(`select submit_response($1, null, $2::jsonb, 1, now())`, [sid, answers()]))?.includes(
      "no está recibiendo",
    ),
  );
  await as("authenticated", A);
  expect("no vuelve a borrador", !!(await fails(`update surveys set status = 'draft' where id = $1`, [sid])));
  await db.query(`update surveys set status = 'active' where id = $1`, [sid]);
  ok("reabrir funciona");
  await db.query(`delete from surveys where id = $1`, [sid]);
  await as("service_role");
  expect(
    "borrar la encuesta borra sus respuestas",
    (await one(`select count(*)::int as n from responses where survey_id = $1`, [sid])).n === 0,
  );
} catch (error) {
  failures += 1;
  console.log(`\n  ✗ Error inesperado: ${error.message}${error.query ? `\n      en: ${error.query}` : ""}`);
}

await db.close();
console.log(failures ? `\n✗ ${failures} comprobaciones fallaron\n` : "\n✓ Todo en orden\n");
process.exit(failures ? 1 : 0);
