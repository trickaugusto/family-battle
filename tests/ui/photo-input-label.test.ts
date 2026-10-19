import { describe, expect, it } from "vitest";

import {
  photoButtonLabel,
  type PhotoStatus,
} from "../../lib/ui/photo-input-label";

describe("photoButtonLabel", () => {
  it("should invite to pick a photo when idle", () => {
    expect(photoButtonLabel("idle")).toBe("Escolher foto");
  });

  it("should announce the upload in progress", () => {
    expect(photoButtonLabel("uploading")).toBe("Enviando…");
  });

  it("should confirm the sent photo", () => {
    expect(photoButtonLabel("done")).toBe("Foto enviada ✓");
  });

  it("should invite to try again after an error", () => {
    const status: PhotoStatus = "error";
    expect(photoButtonLabel(status)).toBe("Escolher foto");
  });
});
