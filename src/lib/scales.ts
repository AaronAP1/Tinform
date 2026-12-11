/**
 * Anclas habituales para escalas tipo Likert. Son genéricas: si usas un
 * instrumento validado, edita las etiquetas para que coincidan EXACTAMENTE
 * con la versión validada (incluida su traducción).
 */
export const ANCHOR_PRESETS = [
  {
    id: "acuerdo-5",
    label: "Acuerdo · 5",
    anchors: [
      "Totalmente en desacuerdo",
      "En desacuerdo",
      "Ni de acuerdo ni en desacuerdo",
      "De acuerdo",
      "Totalmente de acuerdo",
    ],
  },
  {
    id: "acuerdo-7",
    label: "Acuerdo · 7",
    anchors: [
      "Totalmente en desacuerdo",
      "En desacuerdo",
      "Algo en desacuerdo",
      "Neutral",
      "Algo de acuerdo",
      "De acuerdo",
      "Totalmente de acuerdo",
    ],
  },
  {
    id: "frecuencia-5",
    label: "Frecuencia · 5",
    anchors: ["Nunca", "Casi nunca", "A veces", "Casi siempre", "Siempre"],
  },
  { id: "intensidad-5", label: "Intensidad · 5", anchors: ["Nada", "Poco", "Moderadamente", "Bastante", "Mucho"] },
] as const;

/** Texto de un ítem de control dentro de una escala. */
export function controlItemPrompt(anchors: string[], expectedPoint: number): string {
  return `Para confirmar que lees con atención, marca «${anchors[expectedPoint - 1] ?? expectedPoint}».`;
}

export const SWIPE_CONTROL_PROMPT = "Para confirmar que lees con atención, desliza a la IZQUIERDA (No).";

export function formatScore(value: number): string {
  return value.toLocaleString("es", { minimumFractionDigits: 1, maximumFractionDigits: 1 });
}
