import { afterEach, describe, expect, it, vi } from "vitest";

import { emitTopic } from "../../lib/realtime/emit";

interface Sent {
  url: string;
  headers: Record<string, string>;
  body: { messages: { topic: string; event: string; payload: unknown; private?: boolean }[] };
}

function stubFetch(): Sent[] {
  const sent: Sent[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    sent.push({
      url,
      headers: init.headers as Record<string, string>,
      body: JSON.parse(String(init.body)) as Sent["body"],
    });
    return new Response(null, { status: 202 });
  });
  return sent;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("emitTopic", () => {
  it("should mark the notice as private", async () => {
    const sent = stubFetch();

    await emitTopic("ABCD", "phase");

    expect(sent).toHaveLength(1);
    expect(sent[0]!.body.messages).toEqual([
      { topic: "event:ABCD", event: "notice", payload: { t: "phase" }, private: true },
    ]);
  });

  it("should send a legacy service role JWT as apikey and bearer", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "eyJhbGciOi.legacy.jwt");
    const sent = stubFetch();

    await emitTopic("ABCD", "phase");

    expect(sent[0]!.headers.apikey).toBe("eyJhbGciOi.legacy.jwt");
    expect(sent[0]!.headers.authorization).toBe("Bearer eyJhbGciOi.legacy.jwt");
  });

  it("should send a new secret key only as apikey", async () => {
    vi.stubEnv("SUPABASE_SERVICE_ROLE_KEY", "sb_secret_abc");
    const sent = stubFetch();

    await emitTopic("ABCD", "phase");

    expect(sent[0]!.headers.apikey).toBe("sb_secret_abc");
    expect(sent[0]!.headers.authorization).toBeUndefined();
  });
});
