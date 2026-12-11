import { ANCHOR_PRESETS } from "@/lib/scales";

import { EMOJIS, type DraftItem } from "./draft";

/**
 * Importar preguntas de formularios que ya existen.
 * - Texto pegado: Google Forms, Microsoft Forms, Word, PDF… (heurísticas, sin servidor).
 * - Archivo .qsf de Qualtrics (JSON).
 * El resultado siempre se muestra en una vista previa antes de agregarse.
 */

export interface ImportResult {
  title: string | null;
  description: string | null;
  items: DraftItem[];
  warnings: string[];
}

/** Pregunta detectada, antes de decidir su tipo. */
interface RawQuestion {
  prompt: string;
  options: string[];
  /** Hay una pista explícita de respuesta abierta ("Tu respuesta", tipo TE de Qualtrics). */
  forceText?: boolean;
  /** Era de selección múltiple (aquí se responde con una opción). */
  multi?: boolean;
  /** Ítem de una matriz/escala con anclas conocidas. */
  anchors?: string[];
  scaleKey?: string;
  scaleName?: string;
}

/* ───────────────────────── Clasificación común ───────────────────────── */

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[.:;!¡¿?]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();

type Shape =
  | { kind: "text" }
  | { kind: "swipe"; labels?: { yes: string; no: string } }
  | { kind: "likert"; anchors: string[] }
  | { kind: "multiple"; options: string[] };

const isNumber = (text: string) => /^\d{1,2}$/.test(text.trim());

/** Decide el tipo de tarjeta según las opciones de respuesta. */
export function classifyOptions(options: string[]): Shape {
  if (options.length === 0) return { kind: "text" };
  const pair = options.map(normalize).join("|");
  if (["si|no", "no|si", "yes|no"].includes(pair)) return { kind: "swipe" };
  if (["de acuerdo|en desacuerdo", "acuerdo|desacuerdo"].includes(pair)) {
    return { kind: "swipe", labels: { yes: "ACUERDO", no: "DESACUERDO" } };
  }
  if (pair === "verdadero|falso") return { kind: "swipe", labels: { yes: "VERDADERO", no: "FALSO" } };

  const n = options.map(normalize);
  const preset = ANCHOR_PRESETS.find(
    (p) => p.anchors.length === n.length && p.anchors.every((anchor, i) => normalize(anchor) === n[i]),
  );
  if (preset) return { kind: "likert", anchors: [...preset.anchors] };
  const last = n[n.length - 1];
  if (
    (n.length === 5 || n.length === 7) &&
    n[0].includes("desacuerdo") &&
    last.includes("acuerdo") &&
    !last.includes("desacuerdo")
  ) {
    return { kind: "likert", anchors: options };
  }

  // Escala lineal (Google Forms): 1…N con etiquetas opcionales en los extremos.
  const numbers = options.filter(isNumber).map(Number);
  const labels = options.filter((o) => !isNumber(o));
  const consecutive = numbers.every((v, i) => i === 0 || v === numbers[i - 1] + 1);
  if (numbers.length >= 3 && labels.length <= 2 && consecutive && numbers[0] <= 1) {
    const anchors = numbers.map(String);
    if (labels[0]) anchors[0] = `${anchors[0]} · ${labels[0]}`;
    if (labels[1]) anchors[anchors.length - 1] = `${anchors[anchors.length - 1]} · ${labels[1]}`;
    return { kind: "likert", anchors };
  }
  return { kind: "multiple", options };
}

const short = (text: string, max = 48) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);

/** Preguntas detectadas → bloques del borrador (escalas consecutivas iguales se agrupan). */
function buildItems(raw: RawQuestion[], legend: string[] | null, warnings: string[]): DraftItem[] {
  const items: DraftItem[] = [];
  let q = 0;
  let s = 0;
  let lastScaleKey: string | null = null;

  for (const r of raw) {
    let shape: Shape = r.anchors
      ? { kind: "likert", anchors: r.anchors }
      : r.forceText
        ? { kind: "text" }
        : classifyOptions(r.options);
    // Afirmaciones sin opciones bajo una leyenda "1 = Nunca, 2 = …" → ítems de escala.
    if (shape.kind === "text" && !r.forceText && legend && !r.prompt.trim().endsWith("?")) {
      shape = { kind: "likert", anchors: legend };
    }

    if (shape.kind === "likert") {
      const key = r.scaleKey ?? `anchors:${shape.anchors.map(normalize).join("|")}`;
      const last = items[items.length - 1];
      const item = { id: `q${++q}`, prompt: r.prompt, reverse: false, check: null };
      if (last?.kind === "scale" && lastScaleKey === key) last.items.push(item);
      else items.push({ kind: "scale", id: `s${++s}`, name: r.scaleName ?? "", anchors: shape.anchors, items: [item] });
      lastScaleKey = key;
      if (shape.anchors.length > 7) {
        warnings.push(`«${short(r.prompt)}» usa ${shape.anchors.length} puntos: en el celular conviene 5 o 7.`);
      }
      continue;
    }
    lastScaleKey = null;

    const base = { id: `q${++q}`, prompt: r.prompt, category: "", emoji: EMOJIS[items.length % EMOJIS.length] };
    if (shape.kind === "swipe") {
      items.push({
        kind: "question",
        question: { ...base, type: "swipe", ...(shape.labels ? { labels: shape.labels } : {}) },
      });
    } else if (shape.kind === "multiple") {
      if (r.multi) warnings.push(`«${short(r.prompt)}» era de selección múltiple: aquí se elige una sola opción.`);
      if (shape.options.length > 6) {
        warnings.push(
          `«${short(r.prompt)}» tiene ${shape.options.length} opciones: en el celular conviene dejar 6 o menos.`,
        );
      }
      items.push({
        kind: "question",
        question: { ...base, type: "multiple", options: shape.options.map((label, i) => ({ id: `o${i + 1}`, label })) },
      });
    } else {
      items.push({ kind: "question", question: { ...base, type: "text", placeholder: "", maxLength: 60 } });
    }
  }

  // Nombres de escala: el de la matriz original, o la pregunta si es de un solo ítem.
  let unnamed = 0;
  for (const item of items) {
    if (item.kind !== "scale" || item.name) continue;
    item.name = item.items.length === 1 ? short(item.items[0].prompt, 60) : `Escala importada ${++unnamed}`;
  }
  return items;
}

/* ───────────────────────── Texto pegado ───────────────────────── */

const TEXT_MARKERS = new Set(["tu respuesta", "your answer", "escribe tu respuesta"]);
const NOISE = new Set([
  "enviar",
  "submit",
  "borrar formulario",
  "clear form",
  "siguiente",
  "next",
  "atras",
  "back",
  "cambiar de cuenta",
  "switch account",
  "no compartido",
  "not shared",
  "formularios de google",
  "google forms",
  "microsoft forms",
  "elige",
  "choose",
  "denunciar abuso",
  "report abuse",
  "terminos del servicio",
  "terms of service",
  "politica de privacidad",
  "privacy policy",
  "obligatorio",
  "required",
  "respuesta obligatoria",
]);
const NOISE_PATTERNS = [
  /indica que la pregunta es obligatoria/,
  /indicates required question/,
  /nunca envies contrasenas/,
  /never submit passwords/,
  /no ha sido creado ni aprobado por google/,
  /neither created nor endorsed by google/,
  /este formulario se creo/,
  /this form was created/,
  /^pagina \d+ de \d+$/,
  /^page \d+ of \d+$/,
  /\S+@\S+\.\S+/,
];
/** "1. ", "1) ", "P3: ", "Pregunta 4 - " */
const QUESTION_NUMBER = /^(?:p(?:regunta)?\s*)?\d{1,3}\s*[.):\-–]\s+/i;
/** Viñetas, casillas y "a)" / "(b)" */
const OPTION_PREFIX = /^(?:[-–•*◦○◯●□☐▢■◻✓✔]|\(\s?\)|\[\s?\]|[a-hA-H][.)]|\([a-hA-H]\))\s+/;

/** Leyenda de escala en una línea: "1 = Nunca, 2 = Casi nunca, 3 = A veces…" */
export function parseAnchorLegend(line: string): string[] | null {
  const matches = [...line.matchAll(/(\d{1,2})\s*[=:)\-–]\s*([^,;\n]+?)(?=\s*[,;]|\s+\(?\d{1,2}\s*[=:)\-–]|$)/g)];
  if (matches.length < 3) return null;
  const numbers = matches.map((m) => Number(m[1]));
  if (numbers[0] > 1 || !numbers.every((v, i) => i === 0 || v === numbers[i - 1] + 1)) return null;
  return matches.map((m) => m[2].trim());
}

export function parseQuestionsText(text: string): ImportResult {
  const warnings: string[] = [];
  let legend: string[] | null = null;
  const lines = text
    .split(/\r?\n/)
    .map((line) => line.replace(/\s+/g, " ").trim())
    .filter(Boolean)
    .filter((line) => {
      const anchors = legend ? null : parseAnchorLegend(line);
      if (anchors) legend = anchors;
      return !anchors;
    });

  const header: string[] = [];
  const questions: RawQuestion[] = [];
  const current = () => questions[questions.length - 1];

  for (const line of lines) {
    const n = normalize(line);
    // "Tu respuesta": la pregunta anterior es abierta (y si quedó como opción, era su título).
    if (TEXT_MARKERS.has(n)) {
      const q = current();
      if (q && q.options.length > 0) questions.push({ prompt: q.options.pop()!, options: [], forceText: true });
      else if (q) q.forceText = true;
      else if (header.length) questions.push({ prompt: header.pop()!, options: [], forceText: true });
      continue;
    }
    // Google Forms marca las obligatorias con un "*" en la línea siguiente al título.
    if (line === "*") {
      const q = current();
      if (q && q.options.length > 0) questions.push({ prompt: q.options.pop()!, options: [] });
      else if (!q && header.length) questions.push({ prompt: header.pop()!, options: [] });
      continue;
    }
    if (NOISE.has(n) || NOISE_PATTERNS.some((pattern) => pattern.test(n))) continue;

    const isOption = OPTION_PREFIX.test(line);
    const cleaned = line
      .replace(OPTION_PREFIX, "")
      .replace(QUESTION_NUMBER, "")
      .replace(/\s*\*$/, "")
      .trim();
    const looksLikeQuestion = /\?\s*\*?$/.test(line) || /\s\*$/.test(line) || QUESTION_NUMBER.test(line);
    if (!cleaned) continue;
    if (!isOption && looksLikeQuestion) questions.push({ prompt: cleaned, options: [] });
    else if (current()) current()!.options.push(cleaned.replace(/:$/, ""));
    else header.push(cleaned);
  }

  // Sin preguntas reconocibles: cada línea es una afirmación de una escala (p. ej., ítems de un instrumento).
  if (questions.length === 0 && header.length >= 2) {
    warnings.push(
      "No encontramos preguntas con «?» ni numeradas: importamos cada línea como un ítem de escala. Revisa las opciones de respuesta.",
    );
    return {
      title: null,
      description: null,
      items: buildItems(
        header.map((prompt) => ({ prompt, options: [] })),
        legend ?? [...ANCHOR_PRESETS[0].anchors],
        warnings,
      ),
      warnings,
    };
  }

  const title = header[0] && header[0].length <= 90 ? header[0] : null;
  const description =
    header
      .slice(title ? 1 : 0)
      .join(" ")
      .slice(0, 280) || null;
  return { title, description, items: buildItems(questions, legend, warnings), warnings };
}

/* ───────────────────────── Qualtrics (.qsf) ───────────────────────── */

type Dict = Record<string, unknown>;
const isDict = (value: unknown): value is Dict => typeof value === "object" && value !== null;

function htmlToText(html: unknown): string {
  if (typeof html !== "string") return "";
  if (typeof DOMParser !== "undefined") {
    return (new DOMParser().parseFromString(html, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();
  }
  return html
    .replace(/<[^>]*>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/** Opciones en el orden definido por Qualtrics (ChoiceOrder / AnswerOrder). */
function ordered(dict: unknown, order: unknown): string[] {
  if (!isDict(dict)) return [];
  const keys = Array.isArray(order) && order.length ? order.map(String) : Object.keys(dict);
  return keys
    .map((key) => {
      const entry = dict[key];
      return isDict(entry) ? htmlToText(entry.Display) : "";
    })
    .filter(Boolean);
}

export function parseQualtrics(text: string): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error("El archivo no es un .qsf válido.");
  }
  if (!isDict(data) || !Array.isArray(data.SurveyElements))
    throw new Error("El archivo no parece una encuesta de Qualtrics.");

  const elements = data.SurveyElements.filter(isDict);
  const payloads = new Map<string, Dict>();
  for (const element of elements) {
    if (element.Element === "SQ" && isDict(element.Payload)) {
      payloads.set(String(element.Payload.QuestionID ?? element.PrimaryAttribute), element.Payload);
    }
  }

  // Orden de los bloques (sin la papelera); si no hay, el orden del archivo.
  const order: string[] = [];
  const blockElement = elements.find((element) => element.Element === "BL");
  const blocks = blockElement && isDict(blockElement.Payload) ? Object.values(blockElement.Payload) : [];
  for (const block of blocks) {
    if (!isDict(block) || block.Type === "Trash" || !Array.isArray(block.BlockElements)) continue;
    for (const entry of block.BlockElements) {
      if (isDict(entry) && entry.Type === "Question" && payloads.has(String(entry.QuestionID)))
        order.push(String(entry.QuestionID));
    }
  }
  if (order.length === 0) order.push(...payloads.keys());

  const warnings: string[] = [];
  const raw: RawQuestion[] = [];
  for (const id of order) {
    const p = payloads.get(id)!;
    const prompt = htmlToText(p.QuestionText) || htmlToText(p.QuestionDescription);
    switch (p.QuestionType) {
      case "DB": // texto descriptivo, no es pregunta
        break;
      case "TE":
        raw.push({ prompt, options: [], forceText: true });
        break;
      case "MC":
        raw.push({ prompt, options: ordered(p.Choices, p.ChoiceOrder), multi: /^MA/.test(String(p.Selector ?? "")) });
        break;
      case "Matrix": {
        // Filas = ítems, columnas = puntos de la escala.
        const anchors = ordered(p.Answers, p.AnswerOrder);
        for (const statement of ordered(p.Choices, p.ChoiceOrder)) {
          raw.push({ prompt: statement, options: [], anchors, scaleKey: id, scaleName: short(prompt, 60) });
        }
        break;
      }
      default:
        warnings.push(
          `Se omitió «${short(prompt || id)}»: el tipo ${String(p.QuestionType)} de Qualtrics aún no es compatible.`,
        );
    }
  }

  const entry = isDict(data.SurveyEntry) ? data.SurveyEntry : {};
  return {
    title: typeof entry.SurveyName === "string" ? entry.SurveyName : null,
    description:
      typeof entry.SurveyDescription === "string" && entry.SurveyDescription ? entry.SurveyDescription : null,
    items: buildItems(raw, null, warnings),
    warnings,
  };
}

/* ───────────────────────── Ejemplo para probar ───────────────────────── */

/** Texto tal como queda al copiar un Google Forms (para el botón "Probar con un ejemplo"). */
export const SAMPLE_PASTE = `Hábitos de estudio en la universidad
Encuesta para mi trabajo final de Metodología de la Investigación.
* Indica que la pregunta es obligatoria
¿Cuántas horas estudias al día fuera de clase?
*
Menos de 1
1 a 2
3 a 4
Más de 4
¿Estudias con el celular cerca?
*
Sí
No
Planifico mis horas de estudio.
*
Nunca
Casi nunca
A veces
Casi siempre
Siempre
Repaso los temas antes de cada examen.
*
Nunca
Casi nunca
A veces
Casi siempre
Siempre
¿Cuánta motivación sientes este semestre?
Nada
1
2
3
4
5
Muchísimo
¿Algo que quieras comentar?
Tu respuesta
Enviar
Borrar formulario
Nunca envíes contraseñas a través de Formularios de Google.`;
