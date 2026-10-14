import { describe, expect, it } from "vitest";

import { unwrap } from "../../../lib/server/read/unwrap";

describe("unwrap", () => {
  it("should return the data when there is no error", () => {
    expect(unwrap({ data: [{ id: "x" }], error: null }, "games")).toEqual([{ id: "x" }]);
  });

  it("should treat null data without error as empty-but-valid", () => {
    expect(unwrap({ data: null, error: null }, "games")).toBeNull();
  });

  it("should throw a labelled error when the client reports one", () => {
    expect(() => unwrap({ data: null, error: { message: "permission denied" } }, "games")).toThrowError(
      /games.*permission denied/,
    );
  });
});
