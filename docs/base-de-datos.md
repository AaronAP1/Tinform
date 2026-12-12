# Base de datos de Tinform

**Motor:** PostgreSQL en **Supabase**.

- **Datos de investigación:** relaciones claras, conteos y exportes con SQL.
- **Autenticación incluida:** con **sesiones anónimas**, quien responde sin cuenta puede registrarse después sin perder sus puntos (Supabase conserva el mismo id).
- **Seguridad por fila (RLS):** cada consulta del navegador solo ve lo que le corresponde.
- **Plan gratuito suficiente** para empezar.

El esquema es PostgreSQL estándar. Lo único propio de Supabase es `auth.users`, `auth.uid()`, `auth.jwt()` y los roles `anon` / `authenticated` / `service_role`.

| Archivo | Qué es |
| --- | --- |
| `supabase/migrations/20261212120000_esquema_inicial.sql` | Tablas, reglas, seguridad |
| `supabase/migrations/20261212130000_circulos.sql` | Círculos de intercambio |
| `supabase/seed.sql` | Datos de ejemplo (solo desarrollo) |
| `scripts/db-check.mjs` | `npm run db:check`: prueba todo sin Supabase (PGlite) |

## Diagrama

```mermaid
erDiagram
  AUTH_USERS ||--o| PROFILES : "cuenta real"
  PROFILES ||--o{ SURVEYS : crea
  SURVEYS ||--o{ SCALES : tiene
  SURVEYS ||--o{ QUESTIONS : tiene
  SCALES ||--o{ QUESTIONS : "ítems Likert"
  QUESTIONS ||--o{ QUESTION_OPTIONS : opciones
  SURVEYS ||--o{ RESPONSES : recibe
  RESPONSES ||--|{ ANSWERS : contiene
  QUESTIONS ||--o{ ANSWERS : responde
  QUESTION_OPTIONS ||--o{ ANSWERS : elegida
  AUTH_USERS ||--o{ PARTICIPATIONS : "respondió (sin vínculo)"
  SURVEYS ||--o{ PARTICIPATIONS : "de"
  AUTH_USERS ||--o{ POINT_TRANSACTIONS : puntos

  PROFILES {
    uuid id PK "= auth.users.id"
    text full_name
    text university
    text career
    user_role role
    category_arr interests
  }
  SURVEYS {
    uuid id PK
    text slug UK
    uuid owner_id FK
    text title
    text description
    category category
    bool anonymous
    int target_responses
    bool min_read_time
    status status
    text author_name
    text author_affiliation
    int responses_count
    int valid_responses_count
  }
  SCALES {
    uuid id PK
    uuid survey_id FK
    text name
    text_arr anchors
  }
  QUESTIONS {
    uuid id PK
    uuid survey_id FK
    smallint sort_order
    text code
    type type
    text prompt
    text yes_label
    text no_label
    uuid scale_id FK
    bool reverse
    text check_expected
  }
  QUESTION_OPTIONS {
    uuid id PK
    uuid question_id FK
    smallint sort_order
    text label
  }
  RESPONSES {
    uuid id PK
    uuid survey_id FK
    uuid respondent_id "null si es anónima"
    int duration_ms
    timestamptz consented_at
    flags_arr flags
    bool is_valid
  }
  ANSWERS {
    uuid response_id PK
    uuid question_id PK
    bool skipped
    bool bool_value
    uuid option_id
    smallint scale_value
    text text_value
    int time_ms
  }
  PARTICIPATIONS {
    uuid user_id PK
    uuid survey_id PK
    date answered_on
  }
  POINT_TRANSACTIONS {
    bigint id PK
    uuid user_id FK
    int amount
    point_reason reason
    date created_on
  }
```

## Qué guarda cada tabla

| Tabla | Contenido | Equivale en el prototipo a |
| --- | --- | --- |
| `auth.users` | Cuentas de Supabase, incluidas las sesiones anónimas de quien responde sin cuenta. Aquí vive el correo. | `User.email` |
| `profiles` | Datos de quien crea encuestas: nombre, universidad, carrera, rol, intereses. | `User` |
| `surveys` | Encuesta: título, objetivo, categoría, anónima, meta, estado, control de lectura. Al publicar copia autor y afiliación (el perfil sigue privado). Contadores de respuestas. | `SurveyRecord` (`id` del prototipo = `slug`) |
| `scales` | Bloque Likert: nombre y anclas. | `LikertScale` |
| `questions` | Una fila por tarjeta, en orden. `code` (P1, P2…) es el nombre de variable para CSV/SPSS. | `Question` |
| `question_options` | Opciones de las preguntas de opción múltiple. | `ChoiceOption` |
| `responses` | Una respuesta completa: duración, consentimiento, motivos de calidad y `is_valid`. | `ResponseRecord` |
| `answers` | Una fila por pregunta respondida, con columnas tipadas: `bool_value`, `option_id`, `scale_value` (sin invertir), `text_value`, `skipped`, y además `time_ms`. | `AnswerRecord` |
| `participations` | Quién respondió qué encuesta (una vez por persona), solo con la fecha. | antes: `respondentId` |
| `point_transactions` | Libro de puntos; la vista `user_points` da el saldo. | `User.points` |

## Reglas que garantiza la base, no solo la app

1. **Borrador → publicada → cerrada.**
   - **Al crear:** siempre es borrador.
   - **Al publicar se valida:**
     - Que tenga objetivo y al menos una pregunta.
     - Que las preguntas de opciones tengan 2 opciones o más.
     - Que los controles de atención sean válidos.
   - **Publicada:** el contenido queda congelado (título, objetivo, preguntas), para no alterar datos ya recogidos. Una publicada no vuelve a borrador; se puede cerrar y reabrir.
2. **Anonimato real.**
   - **Encuestas anónimas:** `responses.respondent_id` siempre es `null`.
   - **Puntos y "ya respondiste":** se llevan en `participations` y `point_transactions`, sin ningún vínculo con la respuesta y solo con fecha (sin hora). Así tampoco se puede cruzar por horario.
   - **Ni quien creó la encuesta ni la plataforma** pueden saber qué respondió una persona. Esto es útil ante un comité de ética.
3. **Una respuesta por persona y encuesta** (con sesión, aunque sea anónima).
4. **Puntos solo por respuestas válidas** en encuestas ajenas. Los contadores no se pueden inflar desde el cliente.
5. **Las respuestas solo entran por `submit_response`**, en una sola transacción, y la función valida:
   - Que la encuesta esté abierta.
   - Que haya consentimiento.
   - Que estén todas las preguntas.
   - Que cada valor sea del tipo correcto, que la opción pertenezca a su pregunta y que el punto exista en la escala.

## Círculos de intercambio

Grupos que se responden las encuestas entre sí ("respondo la tuya si respondes la mía").

```mermaid
erDiagram
  PROFILES ||--o{ CIRCLES : crea
  CIRCLES ||--|{ CIRCLE_MEMBERS : tiene
  PROFILES ||--o{ CIRCLE_MEMBERS : "es miembro"
  CIRCLES ||--o{ CIRCLE_SURVEYS : reúne
  SURVEYS ||--o{ CIRCLE_SURVEYS : "sumada a"
  CIRCLE_MEMBERS ||--o{ CIRCLE_SURVEYS : "la sumó"

  CIRCLES {
    uuid id PK
    text name
    text invite_code UK "link /c/código"
    uuid owner_id FK
  }
  CIRCLE_MEMBERS {
    uuid circle_id PK
    uuid user_id PK
    timestamptz joined_at
  }
  CIRCLE_SURVEYS {
    uuid circle_id PK
    uuid survey_id PK
    uuid added_by FK
  }
```

| Pieza | Qué hace |
| --- | --- |
| `circles` | Nombre y código de invitación (minúsculas, números y guiones). Quien lo crea queda como primer miembro (trigger). |
| `circle_members` | Quién está en cada círculo. No se insertan filas directo: solo con `join_circle(código)`. |
| `circle_surveys` | Encuestas sumadas al círculo. Solo encuestas **propias y no borrador**. Si alguien sale del círculo, sus encuestas también salen (clave foránea en cascada). |
| `circle_preview(código)` | Nombre y número de miembros y encuestas, para la página de invitación. Funciona sin sesión. |
| `join_circle(código)` | Unirse. Exige una cuenta real (perfil); una sesión anónima no basta. |
| `circle_progress(círculo)` | Por miembro: cuántas encuestas ajenas del círculo respondió y cuántas hay. Solo para miembros. |
| `circle_survey_progress(círculo)` | Por encuesta: cuántos miembros (sin contar a quien la sumó) ya la respondieron. Solo para miembros. |

**Privacidad.**

- **Solo conteos:** el balance sale de `participations`, que ya no tiene vínculo con las respuestas. Las funciones devuelven conteos, nunca *cuáles* encuestas respondió cada quien.
- **Ni siquiera los miembros** pueden leer `participations` ajenas.
- **Límite:** en un círculo de 2 o 3 personas, un conteo puede revelar quién respondió. Aun así, *qué* respondió sigue siendo anónimo.

**Detalle de RLS:** la política de lectura de `circles` incluye `owner_id = auth.uid()`. Al crear un círculo (`insert … returning`), el trigger todavía no agregó a quien lo creó como miembro, y sin esa condición Postgres rechaza la fila.

## Quién puede hacer qué (RLS)

| | Visitante (`anon`) | Sesión anónima | Cuenta real | Autor de la encuesta | Servidor (`service_role`) |
| --- | --- | --- | --- | --- | --- |
| Ver encuestas publicadas y sus preguntas | ✓ | ✓ | ✓ | ✓ | ✓ |
| Ver borradores | — | — | — | solo los suyos | ✓ |
| Crear / editar encuestas | — | — | ✓ (las suyas, contenido solo en borrador) | ✓ | ✓ |
| Enviar respuestas | — | — | — | — | ✓ vía `submit_response` |
| Ver respuestas | — | — | — | solo de sus encuestas | ✓ |
| Ver puntos / participaciones | — | los suyos | los suyos | los suyos | ✓ |
| Ver la invitación a un círculo (`circle_preview`) | ✓ | ✓ | ✓ | ✓ | ✓ |
| Unirse a un círculo / ver su balance | — | — | ✓ (balance solo si es miembro) | ✓ | ✓ |
| Sumar encuestas a un círculo | — | — | ✓ (propias y publicadas, si es miembro) | ✓ | ✓ |

## Cómo se envía una respuesta

```
Navegador ──POST /api/encuestas/{slug}/respuestas──▶ Servidor Next.js
  (respuestas + tiempos por tarjeta + token de sesión)       │
                                                           │ 1. verifica la sesión (anónima o real)
                                                           │ 2. evalúa calidad con src/lib/quality.ts (mismo código)
                                                           │ 3. llama submit_response(...) con service_role
                                                           ▼
                                                  PostgreSQL: response + answers
                                                  + participation + puntos (todo o nada)
```

La evaluación de calidad se hace en el **servidor**. Si se hiciera en el navegador, alguien podría marcarse como "válido" para ganar puntos.

## Probarlo

```bash
npm run db:check
```

Levanta PostgreSQL en memoria (PGlite) con una imitación mínima de Supabase (`scripts/db/supabase-stub.sql`), aplica la migración y el seed, y verifica 59 reglas: permisos de cada rol, ciclo de vida, validaciones, anonimato, puntos, contadores y círculos.

Con Supabase real:

```bash
npx supabase init                      # una vez
npx supabase start                     # Supabase local (Docker)
npx supabase db reset                  # aplica migraciones + seed
npx supabase link --project-ref <ref>  # proyecto en la nube
npx supabase db push                   # sube las migraciones
```

En el panel de Supabase hay que activar **Anonymous sign-ins** (Authentication → Providers).

## Siguiente paso: conectar la app

1. **Crear el proyecto en Supabase** y poner en `.env.local`:
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `SUPABASE_SERVICE_ROLE_KEY` (solo en el servidor)
2. **Reemplazar `src/lib/store.ts` (localStorage)** por llamadas a Supabase, manteniendo la misma API (`actions` y hooks) para que las pantallas no cambien.
3. **Ruta de servidor para enviar respuestas,** usando `assessResponse` y `submit_response`.
4. **Generar los tipos de TypeScript:** `npx supabase gen types typescript`.
5. **Agregar RPC de resultados y exportación a CSV** (`answers` + `questions` + `scales`).
6. **Círculos:** `CircleScreen` usa `circle_preview`, `join_circle`, `circle_progress` y `circle_survey_progress` en vez de `src/lib/circles.ts`.
7. **Vista previa del link (Open Graph)** para `/e/[id]` y `/c/[code]`, con título y número de preguntas, para que se vea bien en WhatsApp.
