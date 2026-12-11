import type { SwipeDirection } from "@/types/survey";

/** Distancia (px) que hay que superar para que el swipe cuente. */
export const SWIPE_THRESHOLD = 100;
/** Zona muerta antes de empezar a mostrar sellos / tintes. */
const DEAD_ZONE = 16;
/** Un "flick" rápido también cuenta aunque no llegue al umbral. */
const FLICK_VELOCITY = 650; // px/s
const FLICK_MIN_DISTANCE = 40; // px

/** Separación vertical de la tarjeta que asoma detrás. */
export const BACK_CARD_OFFSET_Y = 16;

/** Resorte para reacomodar el mazo (promover / degradar tarjetas). */
export const DECK_SPRING = { type: "spring", stiffness: 320, damping: 30 } as const;
/** Regreso elástico al centro cuando no se supera el umbral. */
export const RETURN_SPRING = { type: "spring", stiffness: 420, damping: 22 } as const;
/** Salida volando: casi crítico, hereda la velocidad del gesto. */
export const EXIT_SPRING = { type: "spring", stiffness: 170, damping: 26, restDelta: 2 } as const;

interface Point {
  x: number;
  y: number;
}

/**
 * Progreso (0 → 1) del arrastre hacia una dirección.
 * Devuelve 0 si el gesto va claramente hacia otro eje, así solo un sello se enciende.
 */
export function swipeProgress(x: number, y: number, direction: SwipeDirection): number {
  const along = direction === "right" ? x : direction === "left" ? -x : -y;
  const across = direction === "up" ? Math.abs(x) : Math.abs(y);
  if (along <= 0 || across > along) return 0;
  return clamp01((along - DEAD_ZONE) / (SWIPE_THRESHOLD - DEAD_ZONE));
}

/**
 * Decide si un gesto se convierte en respuesta.
 * - Posición más allá del umbral (100px) → swipe.
 * - Sin velocidad (p. ej. mientras se arrastra) solo cuenta la posición.
 */
export function resolveSwipeDirection(position: Point, velocity?: Point): SwipeDirection | null {
  const directions: SwipeDirection[] = ["right", "left", "up"];
  for (const direction of directions) {
    if (swipeProgress(position.x, position.y, direction) >= 1) return direction;
  }
  if (!velocity) return null;

  const absX = Math.abs(position.x);
  const absY = Math.abs(position.y);
  if (
    absX >= absY &&
    absX > FLICK_MIN_DISTANCE &&
    Math.abs(velocity.x) > FLICK_VELOCITY &&
    Math.sign(velocity.x) === Math.sign(position.x)
  ) {
    return position.x > 0 ? "right" : "left";
  }
  if (absY > absX && position.y < -FLICK_MIN_DISTANCE && velocity.y < -FLICK_VELOCITY) {
    return "up";
  }
  return null;
}

/** Punto fuera de la pantalla hacia el que vuela (o desde el que vuelve) una tarjeta. */
export function offscreenTarget(direction: SwipeDirection): Partial<Point> {
  const width = typeof window === "undefined" ? 1200 : window.innerWidth;
  const height = typeof window === "undefined" ? 1200 : window.innerHeight;
  switch (direction) {
    case "left":
      return { x: -(width / 2 + 420) };
    case "right":
      return { x: width / 2 + 420 };
    case "up":
      return { y: -(height / 2 + 520) };
  }
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}
