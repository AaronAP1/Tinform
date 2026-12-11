/**
 * Feedback háptico ligero. `navigator.vibrate` no existe en iOS Safari ni en
 * escritorio, así que se ignora en silencio donde no esté disponible.
 */
export function haptic(pattern: number | number[] = 15): void {
  if (typeof navigator === "undefined" || typeof navigator.vibrate !== "function") return;
  try {
    navigator.vibrate(pattern);
  } catch {
    // Algunos navegadores lanzan si no hubo interacción previa: no es crítico.
  }
}
