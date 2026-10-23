import { describe, expect, it } from "vitest";

import type { CheckinDish } from "../../lib/server/read/checkin";
import { isNumbered, tastingTable } from "../../lib/ui/tasting-table";

function dish(partial: Partial<CheckinDish> & { dishId: string }): CheckinDish {
  return { cookName: "X", dessertName: "Doce", checkin: "confirmed", tastingNumber: null, photoUrl: null, ingredientName: "Coco", ...partial };
}

describe("tastingTable", () => {
  it("should list the confirmed dishes in the order of their tasting number", () => {
    const rows = tastingTable([
      dish({ dishId: "a", cookName: "Lu", tastingNumber: 2 }),
      dish({ dishId: "b", cookName: "Bia", tastingNumber: 1 }),
      dish({ dishId: "c", cookName: "Zé", tastingNumber: 3 }),
    ]);
    expect(rows.map((r) => [r.number, r.cookName])).toEqual([
      [1, "Bia"],
      [2, "Lu"],
      [3, "Zé"],
    ]);
  });

  it("should leave out the dishes that did not arrive", () => {
    const rows = tastingTable([
      dish({ dishId: "a", tastingNumber: 1 }),
      dish({ dishId: "b", checkin: "absent", tastingNumber: null }),
    ]);
    expect(rows.map((r) => r.dishId)).toEqual(["a"]);
  });

  it("should carry the dessert photo so the organizer can match the plate", () => {
    const rows = tastingTable([dish({ dishId: "a", tastingNumber: 1, photoUrl: "https://x/sign/a.jpg" })]);
    expect(rows[0]!.photoUrl).toBe("https://x/sign/a.jpg");
  });

  it("should leave out a confirmed dish still without a number", () => {
    expect(tastingTable([dish({ dishId: "a", tastingNumber: null })])).toEqual([]);
  });
});

describe("isNumbered", () => {
  it("should be numbered once any dish has a tasting number", () => {
    expect(isNumbered([dish({ dishId: "a", tastingNumber: 1 }), dish({ dishId: "b", checkin: "absent" })])).toBe(true);
  });

  it("should not be numbered while no dish has a number", () => {
    expect(isNumbered([dish({ dishId: "a" }), dish({ dishId: "b" })])).toBe(false);
  });
});

