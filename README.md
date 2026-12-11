# Tinform · encuestas que se deslizan

MVP frontend de encuestas interactivas estilo tarjetas swipeables, pensado para universitarios y Gen Z.
Mobile-first estricto (`100dvh`, sin scroll en la encuesta); en escritorio se centra como un teléfono (`max-w-md`).

## Cómo correrlo

```bash
npm install
npm run dev     # http://localhost:3000
npm run build   # build de producción
npm run lint
```

## Stack

- **Next.js 16** (App Router, Turbopack) + **TypeScript** + **React 19**
- **Tailwind CSS v4**: la configuración vive en `src/app/globals.css` (`@theme`), no hay `tailwind.config.ts`
- **motion** (`motion/react`, el sucesor de framer-motion): drag, resortes, `AnimatePresence`
- **lucide-react** (iconos), **canvas-confetti** (cierre), `navigator.vibrate(15)` (háptica)
- Fuentes vía `next/font`: **Plus Jakarta Sans** (preguntas) y **DM Sans** (UI)

## Estructura

```
src/
├── app/
│   ├── globals.css          # Tokens de diseño (colores claro/oscuro, fuentes, radios, sombras)
│   ├── layout.tsx           # Fuentes, metadata, viewport (safe areas, theme-color)
│   ├── page.tsx             # Pantalla principal: header + mazo + controles → resumen
│   └── icon.svg
├── components/
│   ├── survey/
│   │   ├── ProgressBar.tsx  # Barra segmentada estilo historias (color según respuesta)
│   │   ├── SwipeDeck.tsx    # Mazo (70%) + controles (20%), teclado, AnimatePresence
│   │   ├── SurveyCard.tsx   # Tarjeta: drag, rotación, sellos, swipe / opción múltiple / texto
│   │   └── DeckControls.tsx # Botones ✕ · Saltar · ✓ que reaccionan al arrastre
│   └── summary/
│       └── WrappedSummary.tsx # Pantalla final "Wrapped" con confeti y compartir
├── data/mockSurvey.ts       # 5 preguntas de ejemplo
├── hooks/useSurvey.ts       # Estado: respuestas, deshacer, cronómetro (useReducer)
├── lib/
│   ├── swipe.ts             # Umbral (100px), detección de flick, resortes, destinos de salida
│   ├── insights.ts          # Stats del resumen, dato curioso simulado, formato de tiempo
│   ├── haptics.ts           # Wrapper seguro de navigator.vibrate
│   └── cn.ts
└── types/survey.ts          # Modelo tipado (unión discriminada por `type`)
```

## Interacciones

| Acción | Gesto | Botón | Teclado |
| --- | --- | --- | --- |
| Sí / Acuerdo | arrastrar → más de 100px | ✓ verde | → |
| No / Desacuerdo | arrastrar ← más de 100px | ✕ rojo | ← |
| Saltar | arrastrar ↑ más de 100px | ⏭ ámbar | ↑ |
| Deshacer | — | "Deshacer" | ⌘Z / Ctrl+Z |

- Bajo el umbral, la tarjeta vuelve al centro con un resorte. Un flick rápido (más de 650 px/s) también cuenta.
- La tarjeta rota según el eje X y muestra un sello cuya opacidad depende de la distancia de arrastre.
- Los botones crecen y se rellenan mientras arrastras hacia ellos, y hay un tick háptico al cruzar el umbral.
- Opción múltiple: la opción tocada se resalta y avanza sola a los 300 ms.
- Deshacer: la tarjeta vuelve desde la dirección por la que salió.
- Se respeta `prefers-reduced-motion` y `prefers-color-scheme`.

## Agregar preguntas

Edita `src/data/mockSurvey.ts`. Tipos soportados:

```ts
{ type: "swipe", labels?: { yes: "ACUERDO", no: "DESACUERDO" }, ... }
{ type: "multiple", options: [{ id, label, emoji? }], ... }
{ type: "text", placeholder?, maxLength?, ... }
```
