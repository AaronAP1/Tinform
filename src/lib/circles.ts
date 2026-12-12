import { SEED_CIRCLE_ANSWERS } from "@/data/seedCircles";
import type { Circle, CircleMember, ResponseRecord, SurveyRecord } from "@/types/survey";

/**
 * Balance de un círculo. Solo se usan CONTEOS: el círculo sabe cuántas encuestas
 * respondió cada miembro, nunca qué respondió (y en la base, ni siquiera cuáles).
 */

/** ¿Este miembro respondió esta encuesta? Miembros reales: sus respuestas; simulados: el seed. */
function hasAnswered(memberId: string, surveyId: string, responses: ResponseRecord[]): boolean {
  if (responses.some((r) => r.surveyId === surveyId && r.respondentId === memberId)) return true;
  return SEED_CIRCLE_ANSWERS[memberId]?.includes(surveyId) ?? false;
}

export interface MemberProgress {
  member: CircleMember;
  answered: number;
  /** Encuestas del círculo que no son suyas. */
  available: number;
  upToDate: boolean;
}

export interface CircleSurveyProgress {
  survey: SurveyRecord;
  addedBy: string;
  /** Miembros (sin contar a quien la sumó) que ya la respondieron. */
  responded: number;
  others: number;
}

export interface CircleSummary {
  members: MemberProgress[];
  surveys: CircleSurveyProgress[];
  /** Para la persona actual. */
  me: MemberProgress | null;
  pending: SurveyRecord[];
  done: SurveyRecord[];
  mine: CircleSurveyProgress[];
}

export function summarizeCircle(
  circle: Circle,
  userId: string | null,
  allSurveys: SurveyRecord[],
  responses: ResponseRecord[],
): CircleSummary {
  const surveys = circle.surveys
    .map((entry) => ({ entry, survey: allSurveys.find((s) => s.id === entry.surveyId) }))
    .filter(
      (x): x is { entry: Circle["surveys"][number]; survey: SurveyRecord } => !!x.survey && x.survey.status !== "draft",
    );

  const members = circle.members.map((member): MemberProgress => {
    const others = surveys.filter(({ entry }) => entry.addedBy !== member.userId);
    const answered = others.filter(({ survey }) => hasAnswered(member.userId, survey.id, responses)).length;
    return { member, answered, available: others.length, upToDate: answered === others.length };
  });

  const surveyProgress = surveys.map(({ entry, survey }): CircleSurveyProgress => {
    const others = circle.members.filter((m) => m.userId !== entry.addedBy);
    return {
      survey,
      addedBy: entry.addedBy,
      responded: others.filter((m) => hasAnswered(m.userId, survey.id, responses)).length,
      others: others.length,
    };
  });

  const theirs = surveys.filter(({ entry }) => entry.addedBy !== userId).map(({ survey }) => survey);
  const answeredByMe = (survey: SurveyRecord) => !!userId && hasAnswered(userId, survey.id, responses);

  return {
    members: members.sort((a, b) => b.answered / (b.available || 1) - a.answered / (a.available || 1)),
    surveys: surveyProgress,
    me: members.find((m) => m.member.userId === userId) ?? null,
    pending: theirs.filter((survey) => survey.status === "active" && !answeredByMe(survey)),
    done: theirs.filter(answeredByMe),
    mine: surveyProgress.filter((p) => p.addedBy === userId),
  };
}

/** Mensaje listo para pegar en un grupo de WhatsApp/Telegram. */
/** "1 miembro · 3 encuestas". */
export function circleSizeLabel(members: number, surveys: number): string {
  return `${members} ${members === 1 ? "miembro" : "miembros"} · ${surveys} ${surveys === 1 ? "encuesta" : "encuestas"}`;
}

/** "Te falta 1" / "Te faltan 3". */
export function pendingLabel(count: number): string {
  return `Te ${count === 1 ? "falta" : "faltan"} ${count}`;
}

/** Cuántos miembros respondieron una encuesta propia: "1 de 4 miembros ya la respondió". */
export function respondedLabel(responded: number, others: number): string {
  if (others === 0) return "Cuando se unan más miembros, aquí verás cuántos la respondieron.";
  const verb = responded === 1 ? "respondió" : "respondieron";
  return `${responded} de ${others} ${others === 1 ? "miembro" : "miembros"} ya la ${verb}`;
}

export function circleInviteMessage(circle: Circle, url: string): string {
  return `🔁 Únete a «${circle.name}» en Tinform: nos respondemos las encuestas entre todos (≈1 min cada una) y cada quien ve quién está al día. 👉 ${url}`;
}

export function swapMessage(surveyTitle: string, url: string): string {
  return `🔁 Intercambio de encuestas: si respondes la mía (≈1 min, se responde deslizando), respondo la tuya. Déjame tu link 👇\n«${surveyTitle}»: ${url}`;
}
