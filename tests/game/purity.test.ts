import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const GAME_DIR = join(import.meta.dirname, "../../lib/game");

/** Imports permitidos: relativos dentro de lib/game, zod, e `import type` do lib/db. */
function violations(source: string): string[] {
  const found: string[] = [];
  const importRe =
    /import\s+(type\s+)?[^"';]*?from\s+["']([^"']+)["']|import\s+["']([^"']+)["']|import\(\s*["']([^"']+)["']\s*\)/g;
  for (const m of source.matchAll(importRe)) {
    const isType = Boolean(m[1]);
    const spec = m[2] ?? m[3] ?? m[4] ?? "";
    const insideGame = spec.startsWith("./");
    const typeFromDb = isType && spec.startsWith("../db/");
    if (!insideGame && spec !== "zod" && !typeFromDb) found.push(`import "${spec}"`);
  }
  for (const banned of ["Math.random", "Date.now", "new Date(", "process.", "fetch("]) {
    if (source.includes(banned)) found.push(banned);
  }
  return found;
}

describe("lib/game purity", () => {
  it("should flag I/O, server and randomness in a sample source", () => {
    const sample = [
      'import { randomInt } from "node:crypto";',
      'import "server-only";',
      'import { db } from "../server/db";',
      'import { eventPhase } from "../db/schema/enums";',
      "const t = Date.now() + Math.random();",
    ].join("\n");
    expect(violations(sample)).toEqual([
      'import "node:crypto"',
      'import "server-only"',
      'import "../server/db"',
      'import "../db/schema/enums"',
      "Math.random",
      "Date.now",
    ]);
    expect(violations('import type { X } from "../db/schema/enums";\nimport { z } from "zod";')).toEqual([]);
  });

  it("should not import I/O, server or randomness modules from lib/game", () => {
    const files = readdirSync(GAME_DIR).filter((f) => f.endsWith(".ts"));
    expect(files.length).toBeGreaterThan(10);
    const bad = files.flatMap((f) =>
      violations(readFileSync(join(GAME_DIR, f), "utf8")).map((v) => `${f}: ${v}`),
    );
    expect(bad).toEqual([]);
  });
});
