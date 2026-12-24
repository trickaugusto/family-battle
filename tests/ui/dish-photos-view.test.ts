import { describe, expect, it } from "vitest";

import { dishPhotoProgress } from "../../lib/ui/dish-photos-view";

const dish = (cookName: string, photoUrl: string | null) => ({ cookName, photoUrl });

describe("dishPhotoProgress", () => {
  it("should count how many cooks already sent the dish photo", () => {
    const p = dishPhotoProgress([dish("Ana", "https://x/1.jpg"), dish("Bia", null), dish("Caio", "https://x/2.jpg")]);
    expect(p.sent).toBe(2);
    expect(p.total).toBe(3);
  });

  it("should list the cooks still missing the photo first", () => {
    const p = dishPhotoProgress([dish("Ana", "https://x/1.jpg"), dish("Bia", null), dish("Caio", null)]);
    expect(p.rows.map((r) => r.cookName)).toEqual(["Bia", "Caio", "Ana"]);
  });

  it("should report zero of zero when there are no dishes yet", () => {
    expect(dishPhotoProgress([])).toEqual({ sent: 0, total: 0, rows: [] });
  });
});
