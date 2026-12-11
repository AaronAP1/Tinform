import { useMemo, useSyncExternalStore } from "react";

import { DEMO_USER, SEED_SURVEYS } from "@/data/seedSurveys";
import { assessResponse, isValidResponse } from "@/lib/quality";
import type { AnswerRecord, QualityFlag, ResponseRecord, SurveyRecord, User } from "@/types/survey";

/**
 * "Backend" simulado del prototipo: cuentas, encuestas y respuestas viven en
 * localStorage de este navegador. La API (acciones + hooks) está pensada
 * para cambiarse por llamadas reales sin tocar las pantallas.
 */

const STORAGE_KEY = "tinform:v1";
export const POINTS_PER_RESPONSE = 10;

interface PersistedState {
  accounts: User[];
  sessionUserId: string | null;
  /** Encuestas creadas o editadas aquí (pisan a las de ejemplo con el mismo id). */
  surveys: SurveyRecord[];
  responses: ResponseRecord[];
}

export interface AppState extends PersistedState {
  /** false en el servidor y durante la hidratación: aún no leímos localStorage. */
  ready: boolean;
  /** true justo después de "Cerrar sesión" (no se persiste): evita mandar al login. */
  signedOut: boolean;
}

const EMPTY: PersistedState = { accounts: [], sessionUserId: null, surveys: [], responses: [] };
const SERVER_STATE: AppState = { ...EMPTY, ready: false, signedOut: false };

let state: AppState | null = null;
const listeners = new Set<() => void>();

function read(): PersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return EMPTY;
    const parsed = JSON.parse(raw) as Partial<PersistedState>;
    return {
      accounts: Array.isArray(parsed.accounts) ? parsed.accounts : [],
      sessionUserId: typeof parsed.sessionUserId === "string" ? parsed.sessionUserId : null,
      surveys: Array.isArray(parsed.surveys) ? parsed.surveys : [],
      responses: Array.isArray(parsed.responses) ? parsed.responses : [],
    };
  } catch {
    return EMPTY; // localStorage bloqueado o datos corruptos: arrancamos vacíos
  }
}

function write({ accounts, sessionUserId, surveys, responses }: PersistedState) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ accounts, sessionUserId, surveys, responses }));
  } catch {
    // Sin almacenamiento (modo privado, iframe con sandbox…): seguimos en memoria.
  }
}

function getSnapshot(): AppState {
  state ??= { ...read(), ready: true, signedOut: false };
  return state;
}

function getServerSnapshot(): AppState {
  return SERVER_STATE;
}

function emit() {
  for (const listener of listeners) listener();
}

function setState(update: (current: AppState) => AppState) {
  state = update(getSnapshot());
  write(state);
  emit();
}

function onStorage(event: StorageEvent) {
  if (event.key !== STORAGE_KEY) return;
  state = { ...read(), ready: true, signedOut: false }; // otra pestaña cambió los datos
  emit();
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) window.addEventListener("storage", onStorage);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) window.removeEventListener("storage", onStorage);
  };
}

export function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") return crypto.randomUUID();
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/* ───────────────────────── Selectores ───────────────────────── */

function currentUser(s: PersistedState): User | null {
  if (!s.sessionUserId) return null;
  return s.accounts.find((account) => account.id === s.sessionUserId) ?? null;
}

function allSurveys(s: PersistedState): SurveyRecord[] {
  const overrides = new Map(s.surveys.map((survey) => [survey.id, survey]));
  const seeds = SEED_SURVEYS.map((seed) => overrides.get(seed.id) ?? seed);
  const created = s.surveys.filter((survey) => !SEED_SURVEYS.some((seed) => seed.id === survey.id));
  return [...created.sort((a, b) => b.createdAt - a.createdAt), ...seeds];
}

/* ───────────────────────── Hooks ───────────────────────── */

export function useAppState(): AppState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

export function useSession(): { ready: boolean; user: User | null; signedOut: boolean } {
  const s = useAppState();
  return useMemo(() => ({ ready: s.ready, user: currentUser(s), signedOut: s.signedOut }), [s]);
}

export function useSurveys(): SurveyRecord[] {
  const s = useAppState();
  return useMemo(() => allSurveys(s), [s]);
}

export function useResponses(): ResponseRecord[] {
  return useAppState().responses;
}

/** `undefined` mientras no sabemos (antes de hidratar), `null` si no existe. */
export function useSurveyRecord(id: string | undefined): SurveyRecord | null | undefined {
  const s = useAppState();
  const surveys = useMemo(() => allSurveys(s), [s]);
  const found = id ? surveys.find((survey) => survey.id === id) : undefined;
  if (found) return found;
  return s.ready ? null : undefined;
}

/* ───────────────────────── Acciones ───────────────────────── */

export type SignUpInput = Pick<User, "name" | "email" | "university" | "career" | "role" | "interests">;

/** Puntos que esperan a que alguien sin cuenta se registre (solo respuestas válidas). */
export function claimablePoints(responses: ResponseRecord[]): number {
  return responses.filter((r) => r.respondentId === null && isValidResponse(r)).length * POINTS_PER_RESPONSE;
}

/** Las respuestas hechas sin cuenta en este navegador pasan a la cuenta y suman puntos. */
function claimGuestResponses(s: AppState, user: User): AppState {
  const guestResponses = s.responses.filter((response) => response.respondentId === null);
  if (guestResponses.length === 0) return s;
  const claimedPoints = claimablePoints(s.responses);
  return {
    ...s,
    responses: s.responses.map((response) =>
      response.respondentId === null ? { ...response, respondentId: user.id } : response,
    ),
    accounts: s.accounts.map((account) =>
      account.id === user.id ? { ...account, points: account.points + claimedPoints } : account,
    ),
  };
}

export const actions = {
  signUp(input: SignUpInput): { ok: true; claimedPoints: number } | { ok: false; error: string } {
    const current = getSnapshot();
    const email = input.email.trim().toLowerCase();
    if (email === DEMO_USER.email || current.accounts.some((account) => account.email === email)) {
      return { ok: false, error: "Ya existe una cuenta con ese correo. Inicia sesión." };
    }
    const user: User = { ...input, email, id: newId(), points: 0, createdAt: Date.now() };
    const claimedPoints = claimablePoints(current.responses);
    setState((s) =>
      claimGuestResponses({ ...s, accounts: [...s.accounts, user], sessionUserId: user.id, signedOut: false }, user),
    );
    return { ok: true, claimedPoints };
  },

  signIn(email: string): boolean {
    const normalized = email.trim().toLowerCase();
    if (normalized === DEMO_USER.email) {
      actions.signInDemo();
      return true;
    }
    const account = getSnapshot().accounts.find((a) => a.email === normalized);
    if (!account) return false;
    setState((s) => claimGuestResponses({ ...s, sessionUserId: account.id, signedOut: false }, account));
    return true;
  },

  signInDemo() {
    setState((s) => {
      const exists = s.accounts.some((account) => account.id === DEMO_USER.id);
      const accounts = exists ? s.accounts : [...s.accounts, DEMO_USER];
      const next = { ...s, accounts, sessionUserId: DEMO_USER.id, signedOut: false };
      return claimGuestResponses(next, DEMO_USER);
    });
  },

  signOut() {
    setState((s) => ({ ...s, sessionUserId: null, signedOut: true }));
  },

  saveSurvey(survey: SurveyRecord) {
    setState((s) => ({ ...s, surveys: [...s.surveys.filter((existing) => existing.id !== survey.id), survey] }));
  },

  /**
   * Guarda la respuesta con su evaluación de calidad. Solo las respuestas válidas
   * suman puntos: así responder rápido "para farmear" no tiene premio.
   */
  submitResponse(input: { survey: SurveyRecord; answers: AnswerRecord[]; durationMs: number }): {
    pointsEarned: number;
    flags: QualityFlag[];
  } {
    const user = currentUser(getSnapshot());
    const flags = assessResponse(input.survey.questions, input.answers);
    const pointsEarned = user && input.survey.ownerId !== user.id && flags.length === 0 ? POINTS_PER_RESPONSE : 0;
    const response: ResponseRecord = {
      id: newId(),
      surveyId: input.survey.id,
      respondentId: user?.id ?? null,
      answers: input.answers,
      durationMs: input.durationMs,
      submittedAt: Date.now(),
      flags,
    };
    setState((s) => ({
      ...s,
      responses: [...s.responses, response],
      accounts:
        user && pointsEarned
          ? s.accounts.map((account) =>
              account.id === user.id ? { ...account, points: account.points + pointsEarned } : account,
            )
          : s.accounts,
    }));
    return { pointsEarned, flags };
  },
};
