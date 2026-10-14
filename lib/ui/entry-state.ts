import type { Role } from "../game/types";
import { pinLength } from "../game/identity";
import type { EnterResult } from "../server/identity/enter";
import type { CreateResult } from "../server/participants/create";

export interface EntryPerson {
  participantId: string;
  name: string;
  role: Role;
  hasPin: boolean;
}

export type PinPhase = "create" | "repeat" | "enter";
export type SignupChoice = "cook" | "guest";

export interface EntryState {
  // "signup": cadastro aberto (nome + papel) antes do PIN de criação.
  // "done": PIN aceito; a tela do PIN fica parada enquanto o servidor
  // redireciona (boas-vindas ou início — ver lib/ui/entry-routes.ts).
  step: "name" | "signup" | "confirm" | "pin" | "done";
  person: EntryPerson | null;
  signupName: string;
  signupChoice: SignupChoice;
  // Chave de idempotência fixa por tentativa de cadastro: um retry após
  // resposta perdida reusa a mesma chave e não cria a pessoa duas vezes.
  signupKey: string | null;
  pinPhase: PinPhase;
  digits: string;
  firstPin: string | null;
  error: string | null;
}

export type EntryAction =
  | { type: "pick"; person: EntryPerson }
  | { type: "startSignup"; key: string }
  | { type: "signupName"; name: string }
  | { type: "signupChoice"; choice: SignupChoice }
  | { type: "registered"; result: CreateResult }
  | { type: "confirm" }
  | { type: "back" }
  | { type: "digit"; d: string }
  | { type: "erase" }
  | { type: "serverResult"; result: EnterResult };

export function initialEntryState(): EntryState {
  return {
    step: "name",
    person: null,
    signupName: "",
    signupChoice: "guest",
    signupKey: null,
    pinPhase: "enter",
    digits: "",
    firstPin: null,
    error: null,
  };
}

type CreateErrorReason = Extract<CreateResult, { ok: false }>["reason"];

const CREATE_ERRORS: Record<CreateErrorReason, string> = {
  name_taken: "Esse nome já foi usado. Escolha outro.",
  invalid_name: "Nome inválido.",
  event_not_found: "Não achamos esse evento.",
  closed: "O cadastro de cozinheiro já fechou. Entre como só come e vota.",
};

/** Sucesso do cadastro vira o `person` pra criação do PIN. */
function onRegistered(state: EntryState, result: CreateResult): EntryState {
  if (result.ok) {
    const person: EntryPerson = {
      participantId: result.participantId,
      name: state.signupName,
      role: state.signupChoice,
      hasPin: false,
    };
    return { ...state, step: "pin", person, pinPhase: "create", digits: "", firstPin: null, error: null };
  }
  return { ...state, error: CREATE_ERRORS[result.reason] };
}

/** Minutos que faltam até o fim do bloqueio, no mínimo 1. */
function minutesUntil(lockedUntilIso: string): number {
  const diff = Date.parse(lockedUntilIso) - Date.now();
  return Math.max(1, Math.ceil(diff / 60_000));
}

function pinLenFor(state: EntryState): number {
  return state.person ? pinLength(state.person.role) : 4;
}

function onServerResult(state: EntryState, result: EnterResult): EntryState {
  if (result.ok) {
    return { ...state, step: "done", error: null };
  }
  switch (result.reason) {
    case "mismatch":
      return {
        ...state,
        pinPhase: "create",
        digits: "",
        firstPin: null,
        error: "Os PINs não batem. Crie de novo.",
      };
    case "wrong_pin":
      return {
        ...state,
        digits: "",
        error: "PIN errado. Esqueceu? O organizador reseta pra você.",
      };
    case "locked":
      return {
        ...state,
        digits: "",
        error: `Muitas tentativas. Tente de novo em ${minutesUntil(result.lockedUntil)} min ou peça pro organizador resetar.`,
      };
    case "invalid_pin":
      return { ...state, digits: "", error: "PIN inválido." };
    case "admin_needs_script":
      return { ...state, digits: "", error: "O PIN do organizador é criado fora do app." };
    case "not_found":
      return { ...state, digits: "", error: "Não achamos essa pessoa nesse evento." };
  }
}

export function entryReducer(state: EntryState, action: EntryAction): EntryState {
  switch (action.type) {
    case "pick":
      return action.person.hasPin
        ? { ...state, step: "pin", person: action.person, pinPhase: "enter", digits: "", firstPin: null, error: null }
        : { ...state, step: "confirm", person: action.person, digits: "", firstPin: null, error: null };

    case "startSignup":
      return {
        ...state,
        step: "signup",
        signupName: "",
        signupChoice: "guest",
        signupKey: action.key,
        error: null,
      };

    case "signupName":
      return { ...state, signupName: action.name, error: null };

    case "signupChoice":
      return { ...state, signupChoice: action.choice, error: null };

    case "registered":
      return onRegistered(state, action.result);

    case "confirm":
      return { ...state, step: "pin", pinPhase: "create", digits: "", firstPin: null, error: null };

    case "back":
      return initialEntryState();

    case "digit": {
      if (state.step !== "pin") return state;
      if (state.digits.length >= pinLenFor(state)) return state;
      const digits = state.digits + action.d;
      const next = { ...state, digits, error: null };
      if (digits.length === pinLenFor(state) && state.pinPhase === "create") {
        return { ...next, pinPhase: "repeat", digits: "", firstPin: digits };
      }
      return next;
    }

    case "erase":
      return { ...state, digits: state.digits.slice(0, -1), error: null };

    case "serverResult":
      return onServerResult(state, action.result);
  }
}
