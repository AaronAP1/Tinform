import type { Survey } from "@/types/survey";

/**
 * Encuesta de ejemplo sobre vida universitaria.
 * Mezcla los tres tipos soportados: swipe (Sí/No y Acuerdo/Desacuerdo),
 * opción múltiple y texto corto.
 */
export const mockSurvey: Survey = {
  id: "vida-u-2026",
  title: "Vida U 2026",
  description:
    "Encuesta anual del Centro de Estudiantes para conocer cómo se vive la universidad y priorizar propuestas para el próximo semestre.",
  questions: [
    {
      id: "deadline-1159",
      type: "swipe",
      category: "Supervivencia",
      emoji: "⏰",
      prompt: "¿Alguna vez entregaste un trabajo a las 11:59 p.m.?",
    },
    {
      id: "study-spot",
      type: "multiple",
      category: "Hábitat natural",
      emoji: "📚",
      prompt: "¿Cuál es tu spot favorito para estudiar?",
      options: [
        { id: "library", label: "Biblioteca, cero ruido", emoji: "🤫" },
        { id: "cafe", label: "Cafetería con ruido blanco", emoji: "☕" },
        { id: "bed", label: "Mi cama (y me dormí)", emoji: "🛏️" },
        { id: "campus", label: "El pasto del campus", emoji: "🌳" },
      ],
    },
    {
      id: "early-classes",
      type: "swipe",
      category: "Opinión impopular",
      emoji: "😴",
      prompt: "Las clases a las 7:00 a.m. deberían ser ilegales.",
      labels: { yes: "ACUERDO", no: "DESACUERDO" },
    },
    {
      id: "exam-sleep",
      type: "multiple",
      category: "Semana de parciales",
      emoji: "🧟",
      prompt: "¿Cuántas horas duermes en semana de parciales?",
      options: [
        { id: "lt4", label: "Menos de 4", emoji: "💀" },
        { id: "4to6", label: "Entre 4 y 6", emoji: "😵‍💫" },
        { id: "6to8", label: "Entre 6 y 8", emoji: "😌" },
        { id: "none", label: "¿Dormir? No lo conozco", emoji: "🦉" },
      ],
    },
    {
      id: "semester-word",
      type: "text",
      category: "Último round",
      emoji: "✍️",
      prompt: "Describe tu semestre en una sola palabra.",
      placeholder: "caótico, épico, sobreviviendo…",
      maxLength: 24,
    },
  ],
};
