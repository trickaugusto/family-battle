import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import type { NameStatus } from "../../lib/ui/gift-name";
import { createNameAutosaver } from "../../lib/ui/name-autosaver";

/** Salvamento controlável: cada chamada fica pendente até `resolve`. */
function deferredSave() {
  const calls: { name: string; resolve: (ok: boolean) => void }[] = [];
  const save = vi.fn(
    (name: string) =>
      new Promise<boolean>((resolve) => {
        calls.push({ name, resolve });
      }),
  );
  return { save, calls };
}

function setup(opts: { initial?: string | null; listed?: boolean } = {}) {
  const { save, calls } = deferredSave();
  const statuses: NameStatus[] = [];
  const saver = createNameAutosaver({
    initial: opts.initial ?? null,
    listed: opts.listed ?? false,
    save,
    onStatus: (s) => statuses.push(s),
  });
  return { saver, save, calls, statuses };
}

describe("createNameAutosaver", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it("should save 800ms after the last key", async () => {
    const { saver, save } = setup();
    saver.type("Meias");
    await vi.advanceTimersByTimeAsync(799);
    expect(save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(save).toHaveBeenCalledWith("Meias");
  });

  it("should restart the wait on every key and save only the final text", async () => {
    const { saver, save } = setup();
    saver.type("M");
    await vi.advanceTimersByTimeAsync(500);
    saver.type("Me");
    await vi.advanceTimersByTimeAsync(500);
    saver.type("Meias de rena");
    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);
    expect(save).toHaveBeenCalledWith("Meias de rena");
  });

  it("should save right away on flush and cancel the pending wait", async () => {
    const { saver, save, calls } = setup();
    saver.type("Bule");
    const done = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(1);
    calls[0]!.resolve(true);
    expect(await done).toBe(true);
    await vi.advanceTimersByTimeAsync(800);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("should report saving and then saved", async () => {
    const { saver, calls, statuses } = setup();
    saver.type("Bule");
    const done = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(statuses).toEqual(["saving"]);
    calls[0]!.resolve(true);
    await done;
    expect(statuses).toEqual(["saving", "saved"]);
  });

  it("should report an error and keep the name unsaved when the save fails", async () => {
    const { saver, save, calls, statuses } = setup();
    saver.type("Bule");
    const first = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    calls[0]!.resolve(false);
    expect(await first).toBe(false);
    expect(statuses.at(-1)).toBe("error");
    const retry = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(2);
    calls[1]!.resolve(true);
    expect(await retry).toBe(true);
  });

  it("should never run two saves at once and not repeat a name already saved", async () => {
    const { saver, save, calls } = setup();
    saver.type("Bule");
    const first = saver.flush();
    const second = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(1);
    calls[0]!.resolve(true);
    expect(await first).toBe(true);
    expect(await second).toBe(true);
    expect(save).toHaveBeenCalledTimes(1);
  });

  it("should save the newer text after the in-flight save finishes", async () => {
    const { saver, save, calls } = setup();
    saver.type("Bule");
    const first = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    saver.type("Bule azul");
    const second = saver.flush();
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenCalledTimes(1);
    calls[0]!.resolve(true);
    await first;
    await vi.advanceTimersByTimeAsync(0);
    expect(save).toHaveBeenLastCalledWith("Bule azul");
    calls[1]!.resolve(true);
    expect(await second).toBe(true);
  });

  it("should not save a name equal to the initial one", async () => {
    const { saver, save } = setup({ initial: "Caneca" });
    saver.type(" Caneca ");
    expect(await saver.flush()).toBe(true);
    expect(save).not.toHaveBeenCalled();
  });

  it("should not save once the gift is listed", async () => {
    const { saver, save } = setup();
    saver.type("Bule");
    saver.setListed(true);
    await vi.advanceTimersByTimeAsync(800);
    expect(save).not.toHaveBeenCalled();
  });

  it("should drop the pending wait when disposed", async () => {
    const { saver, save } = setup();
    saver.type("Bule");
    saver.dispose();
    await vi.advanceTimersByTimeAsync(800);
    expect(save).not.toHaveBeenCalled();
  });
});
