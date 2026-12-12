# Tinform · encuestas académicas que se deslizan

Prototipo frontend de una plataforma de encuestas para tesis, cursos y proyectos.
Las preguntas se responden como tarjetas swipeables. Es mobile-first: en escritorio se centra como un teléfono.

## Dos roles

| | Quien **crea** (cuenta obligatoria) | Quien **responde** (sin cuenta) |
| --- | --- | --- |
| Entra por | `/entrar` → registro con universidad, carrera, rol e intereses | Un link o QR `/e/[id]`, o `/explorar` |
| Vista principal | `/panel`: sus encuestas, avance hacia la meta, compartir y resultados | Portada con objetivo, autor, tiempo estimado y consentimiento |
| Acciones | `/panel/nueva`: crear, vista previa, guardar borrador o publicar | Responder deslizando, tocando opciones o escribiendo |
| Después | `/panel/[id]`: resultados por pregunta y exportar CSV | Cierre: "Así respondió la comunidad", invitación a crear cuenta (con +10 puntos guardados), compartir y siguiente encuesta |

**Puntos:** cada encuesta de otra persona que respondes con cuenta suma 10. Si respondes sin cuenta, los puntos se suman al registrarte o al iniciar sesión.

## Círculos de intercambio ("respondo la tuya si respondes la mía")

Para los grupos de tesis o de clase que ya se intercambian encuestas por WhatsApp.

1. **Crear o unirse:** en `/circulos` se crea un círculo o se entra con su código. El link `/c/[código]` (o su QR) invita al grupo.
   Quien abre el link sin cuenta ve de qué trata y se registra para unirse.
2. **Sumar tu encuesta:** cada miembro suma sus encuestas publicadas, desde el círculo o desde **Compartir** en el panel.
3. **Responder las de los demás:** el círculo muestra "Te faltan N". Al terminar una, el cierre ofrece **"Siguiente del círculo"**.
4. **Balance para todos:** cada miembro aparece como "Al día" o "x de y", y cada quien ve cuántos miembros ya respondieron su encuesta.

**Privacidad:** el círculo solo muestra **conteos**. Nadie ve cuáles encuestas respondió otra persona, ni qué respondió.
En círculos muy pequeños (2 o 3 personas) un conteo puede delatar quién respondió; las respuestas siguen siendo anónimas.

**Compartir más rápido:** la hoja **Compartir** de una encuesta propia incluye un mensaje de intercambio listo para copiar
("si respondes la mía, respondo la tuya") y botones para sumarla a tus círculos.

**Perfil (`/perfil`):** saldo de puntos con su historial, y cierre de sesión.

## Cómo correrlo

```bash
npm install
npm run dev     # http://localhost:3000
npm run build
npm run lint
```

En `/entrar`, el botón **"Entrar con la cuenta demo"** abre un panel con datos de ejemplo.

> **Sin backend todavía.** Cuentas, encuestas y respuestas se guardan en `localStorage` mediante `src/lib/store.ts`.
> Las encuestas de ejemplo traen respuestas simuladas deterministas (`src/data/seedSurveys.ts`),
> así los resultados tienen volumen. El CSV exporta solo las respuestas reales.
> Para pasar a producción, reemplaza `actions` y los hooks de `store.ts` por llamadas a una API (con autenticación real);
> las pantallas no cambian.

## Base de datos (Supabase / PostgreSQL)

Diseño completo, diagrama y reglas en **[docs/base-de-datos.md](docs/base-de-datos.md)**.

- `supabase/migrations/`: esquema con tablas, validaciones, ciclo de vida de encuestas, envío de respuestas (`submit_response`) y seguridad por fila (RLS).
- `supabase/seed.sql`: datos de ejemplo para desarrollo.
- `npm run db:check`: prueba el esquema en PostgreSQL embebido (PGlite), sin necesitar Supabase. Cubre 59 reglas: permisos por rol, anonimato, puntos, contadores, validaciones y círculos.

La app todavía usa `localStorage` (`src/lib/store.ts`). El siguiente paso es conectarla a Supabase manteniendo la misma API.

## Stack

Next.js 16 (App Router, Cache Components) · React 19 · TypeScript · Tailwind CSS v4 (tokens en `globals.css`) ·
`motion` · `lucide-react` · `canvas-confetti` · `qrcode`

## Estructura

```
src/
├── app/                      # Rutas: cada page.tsx envuelve su pantalla en <Suspense>
│   ├── page.tsx              # /            Inicio público
│   ├── entrar/               # /entrar      Registro e inicio de sesión
│   ├── explorar/             # /explorar    Encuestas de otras personas
│   ├── e/[id]/               # /e/:id       Responder (sin cuenta)
│   ├── panel/                # /panel, /panel/nueva, /panel/:id  (requieren cuenta)
│   ├── circulos/             # /circulos    Mis círculos de intercambio
│   ├── c/[code]/             # /c/:code     Un círculo (invitación, balance, pendientes)
│   └── perfil/               # /perfil      Puntos e historial
├── components/
│   ├── screens/              # Una pantalla por ruta
│   ├── builder/              # Creador: borrador, editores, importadores (texto / .qsf / IA) y plantillas
│   ├── survey/               # Mazo swipeable: SwipeDeck, SurveyCard, DeckControls, ProgressBar,
│   │                         # SurveyRunner (header + mazo) y SurveyIntro (portada + consentimiento)
│   ├── summary/              # CompletionScreen (cierre con invitación)
│   ├── app/                  # PhoneFrame, BottomNav, ShareSheet (link, QR, WhatsApp, intercambio), QrImage
│   └── ui/primitives.tsx     # Botones, Card, Chip, Meter, Avatar…
├── data/                     # Encuestas, círculo de ejemplo y cuenta demo
├── hooks/                    # useSurvey (sesión de respuesta), useRequireUser (rutas protegidas)
├── lib/                      # store (backend simulado), results (estadísticas y CSV), quality (controles),
│                             # scales (anclas Likert), circles (balance del círculo), swipe, insights…
└── types/survey.ts
```

## Generar con IA ("trae tu propia IA")

Sin servidor ni API keys. Funciona con ChatGPT, Claude, Gemini, Copilot u otra IA:

1. **Describe el estudio:** objetivo, población, cantidad de preguntas, tipos, escala preferida, ítems inversos y tono.
2. **Copia el prompt:** `buildAiPrompt` (`builder/aiPrompt.ts`) incluye reglas de metodología (una idea por pregunta, opciones excluyentes, lenguaje neutro, ítems inversos marcados) y exige un **JSON** con un esquema simple (`si_no`, `acuerdo`, `opciones`, `escala`, `texto`).
3. **Pega la respuesta de la IA:** `parseAiResponse` la interpreta aunque venga con texto alrededor, dentro de ```json, con comillas tipográficas, comas sobrantes o claves en inglés. Si no hay JSON, cae al lector de texto. Muestra la vista previa con avisos antes de agregar, y completa título, objetivo y categoría.

Si el navegador no deja copiar automáticamente, el prompt queda seleccionado para copiarlo a mano. Entradas: botón **Generar con IA** en una encuesta nueva, el área de agregar y `/panel/nueva?ia=1`.

## Importar preguntas y plantillas

Desde **Nueva encuesta**, con los botones **Importar** y **Plantillas**, o desde el panel vacío.
`src/components/builder/importers.ts` lee:

- **Texto pegado** desde Google Forms o Microsoft Forms (vista previa → seleccionar todo → copiar), Word o PDF. Detecta:
  - **Preguntas:** terminan en «?», van numeradas o llevan el `*` de obligatoria.
  - **Opciones:** viñetas, `a)` o líneas sueltas.
  - **Respuesta abierta:** marcadores como «Tu respuesta».
  - **Tipo de tarjeta:** Sí/No o Verdadero/Falso pasan a swipe. Las anclas Likert conocidas y las escalas lineales 1–N pasan a escala. Las preguntas seguidas con las mismas opciones se agrupan en un bloque.
  - **Leyendas:** del tipo `1 = Nunca, 2 = …`.
  - **Ruido:** ignora el texto propio de Google Forms ("Enviar", "Borrar formulario"…).
  - **Lista suelta de afirmaciones:** se importa como escala.
- **Archivo `.qsf` de Qualtrics:**
  - Opción múltiple, texto y matrices Likert (filas = ítems, columnas = anclas).
  - Respeta el orden de los bloques y omite la papelera.
  - Avisa de los tipos no compatibles.

### Traer un formulario existente con su link (Link + IA)

Es la primera pestaña de **Importar**. Sirve para Google Forms (`docs.google.com/forms`, `forms.gle`) y Microsoft Forms (`forms.office.com`, `forms.cloud.microsoft`).

`buildFormExtractionPrompt(url)` le pide a la IA de la persona:

- **Revisar todo el formulario:** abrir el link y recorrer todas sus secciones.
- **Transcribir literal:** preguntas y opciones **tal cual**, sin corregir ni resumir.
- **Convertir tipos:**
  - Opción múltiple y desplegable → opciones; casillas → opciones con `seleccion_multiple`.
  - Escala lineal, calificación y NPS → escala.
  - Cuadrículas y Likert → escala (filas = ítems, columnas = anclas).
  - Respuesta corta y párrafo → texto.
  - Fecha, archivo y clasificación → lista `omitidas`.
- **Si no puede abrir el link:** responder `NO_PUDE_ABRIR` y pedir capturas o el texto, sin inventar nada. Los formularios que piden iniciar sesión no son visibles para ninguna IA.

La respuesta se pega en la app y pasa por `parseAiResponse`, igual que en "Generar con IA". Los avisos de selección múltiple y de preguntas omitidas aparecen en la vista previa.

Siempre hay una vista previa con avisos antes de agregar. Si el borrador está vacío, lo importado lo reemplaza; si no, se agrega al final.

Las plantillas (`templates.ts`) son ejemplos editables, **no instrumentos validados**.

### Siguiente paso: conexión directa (requiere backend)

| Integración | Qué hace falta |
| --- | --- |
| Google Forms (sin IA intermedia) | Proyecto en Google Cloud con OAuth (scope `forms.body.readonly`) y una ruta de servidor que llame a `forms.get`. El JSON de la API se mapea igual que el `.qsf`; las cuadrículas pasan a escalas. |
| Generar con IA integrada | Hoy se usa la IA de cada persona (copiar y pegar). Para generar dentro de la app: una ruta de servidor con la API de Claude que reciba el mismo prompt y devuelva el mismo JSON. La API key va en el servidor, nunca en el navegador. |
| Microsoft Forms | No tiene una API pública de lectura de formularios: se usa el texto pegado. |

## Escalas validadas (Likert)

- En el creador, **Agregar → Escala** crea un bloque: nombre, anclas de 5 o 7 puntos (presets de acuerdo, frecuencia e intensidad, o etiquetas propias) e ítems.
- **Cada ítem va en su propia tarjeta** con todas las anclas visibles, en lista vertical. Las matrices de escritorio funcionan mal en el teléfono.
- Marca **Inverso** en los ítems que puntúan al revés. El puntaje de la escala los recodifica (N + 1 − valor).
- **Si usas un instrumento validado,** copia ítems y etiquetas tal cual aparecen en la versión validada; los presets son genéricos.
- Resultados: puntaje medio de la escala, distribución y media por ítem.
- CSV: valores 1…N sin invertir, `[R]` en los ítems inversos y una columna con el puntaje medio de cada escala.

## Calidad de datos (contra el "swipe rápido")

`src/lib/quality.ts` aplica prácticas habituales de investigación por encuesta:

| Control | Cómo funciona |
| --- | --- |
| Tiempo mínimo de lectura | Cada tarjeta acepta respuesta tras ~90 ms por palabra (entre 0,8 y 2,6 s). Una barra fina muestra el avance. Si se intenta antes, la tarjeta tiembla y aparece "Tómate un segundo para leer". Se puede desactivar por encuesta. |
| Pregunta de control | Una tarjeta Sí/No ("desliza a la IZQUIERDA") o un ítem dentro de una escala ("marca «En desacuerdo»"). Fallarla o saltarla marca la respuesta. |
| Línea recta | El mismo valor en ≥ 4 ítems de una escala que tiene ítems inversos. |
| Velocidad | ≥ 40% de las tarjetas respondidas antes de su tiempo de lectura (solo puede ocurrir si se desactiva el tiempo mínimo). |
| Omisiones | Más de la mitad de las preguntas saltadas. |

- **Puntos solo para respuestas válidas:** apurarse no tiene premio.
- **Resultados:** muestran el % de respuestas válidas y los motivos, con un interruptor para excluir las marcadas.
- **CSV:** incluye todas las respuestas, con las columnas `calidad` y `motivos`.
- **Tiempo por tarjeta:** se registra en cada respuesta (`timeMs`).

## Gestos

| Acción | Gesto | Botón | Teclado |
| --- | --- | --- | --- |
| Sí / Acuerdo | arrastrar → más de 100px | ✓ verde | → |
| No / Desacuerdo | arrastrar ← más de 100px | ✕ rojo | ← |
| Saltar | arrastrar ↑ más de 100px | ⏭ ámbar | ↑ |
| Deshacer | — | "Deshacer" | ⌘Z / Ctrl+Z |
