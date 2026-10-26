import { describe, expect, it } from "vitest";

import { drawStatus } from "../../lib/ui/draw-view";

describe("drawStatus", () => {
  it("should allow drawing both kinds when nothing is drawn yet", () => {
    const s = drawStatus({ hasDessert: false, hasIngredient: false, rerollUsed: false });
    expect(s.canDraw).toEqual(["dessert", "ingredient"]);
    expect(s.done).toBe(false);
  });

  it("should report needsBothDraw when nothing is drawn yet", () => {
    const s = drawStatus({ hasDessert: false, hasIngredient: false, rerollUsed: false });
    expect(s.needsBothDraw).toBe(true);
  });

  it("should not report needsBothDraw once both kinds are drawn", () => {
    const s = drawStatus({ hasDessert: true, hasIngredient: true, rerollUsed: false });
    expect(s.needsBothDraw).toBe(false);
  });

  it("should not report needsBothDraw when only one kind is drawn and still list the missing kind", () => {
    const s = drawStatus({ hasDessert: true, hasIngredient: false, rerollUsed: false });
    expect(s.needsBothDraw).toBe(false);
    expect(s.canDraw).toEqual(["ingredient"]);
  });

  it("should allow a reroll once both are drawn and the reroll is unused", () => {
    const s = drawStatus({ hasDessert: true, hasIngredient: true, rerollUsed: false });
    expect(s.canDraw).toEqual([]);
    expect(s.canReroll).toBe(true);
    expect(s.done).toBe(false);
  });

  it("should report done after both kinds are drawn and the reroll is used", () => {
    const s = drawStatus({ hasDessert: true, hasIngredient: true, rerollUsed: true });
    expect(s.canReroll).toBe(false);
    expect(s.done).toBe(true);
  });

  it("should still list the missing kind to draw", () => {
    const s = drawStatus({ hasDessert: true, hasIngredient: false, rerollUsed: false });
    expect(s.canDraw).toEqual(["ingredient"]);
  });

  it("should not let the cook finish before both kinds are drawn", () => {
    expect(drawStatus({ hasDessert: false, hasIngredient: false, rerollUsed: false }).canFinish).toBe(false);
    expect(drawStatus({ hasDessert: true, hasIngredient: false, rerollUsed: false }).canFinish).toBe(false);
  });

  it("should let the cook finish once both are drawn and keep it after the reroll", () => {
    expect(drawStatus({ hasDessert: true, hasIngredient: true, rerollUsed: false }).canFinish).toBe(true);
    expect(drawStatus({ hasDessert: true, hasIngredient: true, rerollUsed: true }).canFinish).toBe(true);
  });
});
