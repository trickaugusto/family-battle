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

  it("should offer to swap the photo when one already exists and is idle", () => {
    expect(photoButtonLabel("idle", true)).toBe("Trocar foto");
  });

  it("should still invite to pick when no photo exists and is idle", () => {
    expect(photoButtonLabel("idle", false)).toBe("Escolher foto");
  });

  it("should offer to swap after an error when a photo already exists", () => {
    expect(photoButtonLabel("error", true)).toBe("Trocar foto");
  });

  it("should keep the sent confirmation regardless of an existing photo", () => {
    expect(photoButtonLabel("done", true)).toBe("Foto enviada ✓");
  });

  it("should keep announcing the upload regardless of an existing photo", () => {
    expect(photoButtonLabel("uploading", true)).toBe("Enviando…");
  });
});
