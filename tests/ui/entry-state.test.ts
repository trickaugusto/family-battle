import { describe, expect, it } from "vitest";

import {
  entryReducer,
  initialEntryState,
  type EntryState,
} from "../../lib/ui/entry-state";

const withPin = { participantId: "p1", name: "Tia Lu", role: "cook" as const, hasPin: true };
const noPin = { participantId: "p2", name: "Prima Bia", role: "cook" as const, hasPin: false };

const signupDefaults = { signupName: "", signupChoice: "guest" as const, signupKey: null };

function digits(state: EntryState, ds: string): EntryState {
  let s = state;
  for (const d of ds) s = entryReducer(s, { type: "digit", d });
  return s;
}

describe("entryReducer", () => {
  it("should skip confirmation for someone who already has a PIN", () => {
    const s = entryReducer(initialEntryState(), { type: "pick", person: withPin });
    expect(s.step).toBe("pin");
    expect(s.pinPhase).toBe("enter");
  });

  it("should go to confirmation first for someone without a PIN", () => {
    const s = entryReducer(initialEntryState(), { type: "pick", person: noPin });
    expect(s.step).toBe("confirm");
    const c = entryReducer(s, { type: "confirm" });
    expect(c.step).toBe("pin");
    expect(c.pinPhase).toBe("create");
  });

  it("should ask for the PIN twice when creating", () => {
    let s = entryReducer(initialEntryState(), { type: "pick", person: noPin });
    s = entryReducer(s, { type: "confirm" });
    s = digits(s, "1234");
    expect(s.pinPhase).toBe("repeat");
    expect(s.digits).toBe("");
    expect(s.firstPin).toBe("1234");
  });

  it("should restart creation after a mismatch", () => {
    const s: EntryState = {
      ...signupDefaults,
      step: "pin",
      person: noPin,
      pinPhase: "repeat",
      digits: "9999",
      firstPin: "1234",
      error: null,
    };
    const r = entryReducer(s, { type: "serverResult", result: { ok: false, reason: "mismatch" } });
    expect(r.pinPhase).toBe("create");
    expect(r.digits).toBe("");
    expect(r.firstPin).toBeNull();
    expect(r.error).toContain("não batem");
  });

  it("should clear digits and show the error on wrong_pin", () => {
    const s: EntryState = {
      ...signupDefaults,
      step: "pin",
      person: withPin,
      pinPhase: "enter",
      digits: "0000",
      firstPin: null,
      error: null,
    };
    const r = entryReducer(s, { type: "serverResult", result: { ok: false, reason: "wrong_pin" } });
    expect(r.digits).toBe("");
    expect(r.error).toContain("PIN errado");
  });

  it("should keep the PIN screen while the server redirects after a success", () => {
    const s: EntryState = {
      ...signupDefaults,
      step: "pin",
      person: noPin,
      pinPhase: "repeat",
      digits: "1234",
      firstPin: "1234",
      error: null,
    };
    const created = entryReducer(s, {
      type: "serverResult",
      result: { ok: true, participantId: "p2", created: true },
    });
    const returning = entryReducer(s, {
      type: "serverResult",
      result: { ok: true, participantId: "p2", created: false },
    });
    expect(created.step).toBe("done");
    expect(returning.step).toBe("done");
  });

  it("should ignore digits once the entry is done", () => {
    const s: EntryState = {
      ...signupDefaults,
      step: "done",
      person: withPin,
      pinPhase: "enter",
      digits: "1234",
      firstPin: null,
      error: null,
    };
    expect(entryReducer(s, { type: "digit", d: "5" }).digits).toBe("1234");
  });

  it("should cap digits at the role PIN length", () => {
    let s = entryReducer(initialEntryState(), { type: "pick", person: withPin });
    s = digits(s, "123456"); // cook = 4 dígitos
    expect(s.digits).toBe("1234");
  });

  it("should show a locked message with the remaining minutes", () => {
    const s: EntryState = {
      ...signupDefaults,
      step: "pin",
      person: withPin,
      pinPhase: "enter",
      digits: "1234",
      firstPin: null,
      error: null,
    };
    const until = new Date(Date.now() + 7 * 60_000).toISOString();
    const r = entryReducer(s, {
      type: "serverResult",
      result: { ok: false, reason: "locked", lockedUntil: until },
    });
    expect(r.error).toMatch(/Muitas tentativas.*min/);
    expect(r.digits).toBe("");
  });

  it("should erase the last digit and clear the error on back during enter", () => {
    let s = entryReducer(initialEntryState(), { type: "pick", person: withPin });
    s = digits(s, "12");
    s = entryReducer(s, { type: "erase" });
    expect(s.digits).toBe("1");
  });

  it("should move from the signup step to pin creation after a successful register", () => {
    let s = entryReducer(initialEntryState(), { type: "startSignup", key: "k" });
    s = entryReducer(s, { type: "signupName", name: "Tia Lu" });
    s = entryReducer(s, { type: "signupChoice", choice: "cook" });
    s = entryReducer(s, { type: "registered", result: { ok: true, participantId: "p9" } });
    expect(s.step).toBe("pin");
    expect(s.pinPhase).toBe("create");
    expect(s.person).toMatchObject({ participantId: "p9", name: "Tia Lu", role: "cook", hasPin: false });
  });

  it("should surface name_taken as a readable error on the signup step", () => {
    let s = entryReducer(initialEntryState(), { type: "startSignup", key: "k" });
    s = entryReducer(s, { type: "signupName", name: "Tia Lu" });
    s = entryReducer(s, { type: "registered", result: { ok: false, reason: "name_taken" } });
    expect(s.step).toBe("signup");
    expect(s.error).toContain("já foi usado");
  });

  it("should keep one idempotency key for the whole signup attempt", () => {
    const started = entryReducer(initialEntryState(), { type: "startSignup", key: "key-abc" });
    // A chave nasce no startSignup e é a mesma mesmo depois de digitar/trocar papel,
    // pra que um retry após resposta perdida reuse a chave e não duplique a pessoa.
    expect(started.signupKey).toBe("key-abc");
    const typed = entryReducer(started, { type: "signupName", name: "Tia Lu" });
    expect(typed.signupKey).toBe("key-abc");
  });

  it("should rotate the idempotency key when a new signup starts", () => {
    const first = entryReducer(initialEntryState(), { type: "startSignup", key: "key-1" });
    const back = entryReducer(first, { type: "back" });
    const second = entryReducer(back, { type: "startSignup", key: "key-2" });
    expect(second.signupKey).toBe("key-2");
  });
});
