import { describe, expect, it } from "vitest";

import { createUploadUrl, signMediaUrls } from "../../../lib/server/media/sign";
import { mediaPath } from "../../../lib/server/media/paths";

/**
 * Storage local de verdade (Docker). O que importa provar: o bucket é privado
 * (nada é servido sem assinatura) e o servidor consegue assinar upload e
 * leitura sem a chave sair do servidor.
 */

const EVENT = "11111111-1111-4111-8111-111111111111";
const ID = "33333333-3333-4333-8333-333333333333";
const PATH = mediaPath(EVENT, "sponsor-logo", ID);

const PNG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

async function upload(path: string): Promise<void> {
  const ticket = await createUploadUrl(path);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const res = await fetch(`${base}/storage/v1/object/upload/sign/event-media/${ticket.path}?token=${ticket.token}`, {
    method: "PUT",
    headers: { "content-type": "image/jpeg" },
    body: PNG,
  });
  if (!res.ok) throw new Error(`upload falhou: ${res.status} ${await res.text()}`);
}

describe("media signing", () => {
  it("should mint an upload ticket for our path", async () => {
    const ticket = await createUploadUrl(PATH);
    expect(ticket.path).toBe(PATH);
    expect(ticket.token.length).toBeGreaterThan(10);
  });

  it("should serve nothing from the private bucket without a signature", async () => {
    await upload(PATH);
    const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const res = await fetch(`${base}/storage/v1/object/public/event-media/${PATH}`);
    expect(res.ok).toBe(false);
  });

  it("should serve the file through a signed read url", async () => {
    await upload(PATH);
    const urls = await signMediaUrls([PATH]);
    const signed = urls.get(PATH);
    expect(signed).toBeTruthy();
    const res = await fetch(signed!);
    expect(res.ok).toBe(true);
    expect(new Uint8Array(await res.arrayBuffer())).toEqual(PNG);
  });

  it("should not round-trip for an empty or null list", async () => {
    expect((await signMediaUrls([])).size).toBe(0);
    expect((await signMediaUrls([null, ""])).size).toBe(0);
  });
});
