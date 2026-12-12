import type { Circle } from "@/types/survey";

import { DEMO_USER } from "./seedSurveys";

/**
 * Círculo de ejemplo para el prototipo. Sus miembros (salvo la cuenta demo)
 * son simulados: qué encuestas respondió cada uno está en SEED_CIRCLE_ANSWERS.
 */
const day = (d: number) => Date.UTC(2026, 10, d);

export const SEED_CIRCLES: Circle[] = [
  {
    id: "circulo-tesistas-uc",
    code: "tesis-uc",
    name: "Tesistas · Universidad Central",
    ownerId: "lucia-mendez",
    createdAt: day(8),
    members: [
      { userId: "lucia-mendez", name: "Lucía Méndez", joinedAt: day(8) },
      { userId: DEMO_USER.id, name: DEMO_USER.name, joinedAt: day(9) },
      { userId: "diego-paredes", name: "Diego Paredes", joinedAt: day(12) },
      { userId: "andrea-soto", name: "Andrea Soto", joinedAt: day(15) },
      { userId: "mateo-rojas", name: "Mateo Rojas", joinedAt: day(16) },
    ],
    surveys: [
      { surveyId: "bienestar-examenes", addedBy: "lucia-mendez" },
      { surveyId: "ia-en-tareas", addedBy: DEMO_USER.id },
      { surveyId: "transporte-campus", addedBy: "diego-paredes" },
      { surveyId: "comida-campus", addedBy: "andrea-soto" },
      { surveyId: "metodos-estudio", addedBy: "mateo-rojas" },
    ],
  },
];

/** Qué encuestas del círculo respondió cada miembro simulado. */
export const SEED_CIRCLE_ANSWERS: Record<string, string[]> = {
  "lucia-mendez": ["ia-en-tareas", "transporte-campus", "comida-campus", "metodos-estudio"],
  "diego-paredes": ["ia-en-tareas", "bienestar-examenes"],
  "andrea-soto": ["ia-en-tareas", "bienestar-examenes", "transporte-campus", "metodos-estudio"],
  "mateo-rojas": ["bienestar-examenes", "comida-campus"],
};
