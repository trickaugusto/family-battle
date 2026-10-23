import { describe, expect, it } from "vitest";

import {
  ACCEPTED_MIME,
  fitWithin,
  isAcceptedImage,
  MAX_EDGE,
  MAX_UPLOAD_BYTES,
} from "../../lib/ui/image-file";

describe("fitWithin", () => {
  it("should shrink the longest edge to the limit keeping the ratio", () => {
    expect(fitWithin(4000, 3000)).toEqual({ width: 1280, height: 960 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 960, height: 1280 });
  });

  it("should never upscale an image smaller than the limit", () => {
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(MAX_EDGE, 400)).toEqual({ width: MAX_EDGE, height: 400 });
  });

  it("should keep a square square", () => {
    expect(fitWithin(2000, 2000)).toEqual({ width: 1280, height: 1280 });
  });

  it("should round to whole pixels and never to zero", () => {
    const { width, height } = fitWithin(5000, 7);
    expect(Number.isInteger(width)).toBe(true);
    expect(Number.isInteger(height)).toBe(true);
    expect(height).toBeGreaterThanOrEqual(1);
  });

  it("should accept a custom limit", () => {
    expect(fitWithin(1000, 500, 100)).toEqual({ width: 100, height: 50 });
  });
});

describe("isAcceptedImage", () => {
  it("should accept the three formats a phone camera produces", () => {
    for (const mime of ACCEPTED_MIME) expect(isAcceptedImage(mime, 1024), mime).toBe(true);
  });

  it("should reject anything that is not one of them", () => {
    expect(isAcceptedImage("image/gif", 1024)).toBe(false);
    expect(isAcceptedImage("application/pdf", 1024)).toBe(false);
    expect(isAcceptedImage("", 1024)).toBe(false);
  });

  it("should reject a file over the size limit", () => {
    expect(isAcceptedImage("image/jpeg", MAX_UPLOAD_BYTES)).toBe(true);
    expect(isAcceptedImage("image/jpeg", MAX_UPLOAD_BYTES + 1)).toBe(false);
  });

  it("should reject an empty file", () => {
    expect(isAcceptedImage("image/jpeg", 0)).toBe(false);
  });
});
