import { createUploadUrl } from "../../../lib/server/media/sign";

/** Bytes mínimos: o bucket só assina leitura de objeto que existe de fato. */
export const TINY_JPEG = Uint8Array.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
]);

/** Sobe um arquivo de verdade no `event-media`, pela URL de upload assinada. */
export async function uploadMedia(path: string): Promise<void> {
  const ticket = await createUploadUrl(path);
  const base = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const res = await fetch(`${base}/storage/v1/object/upload/sign/event-media/${ticket.path}?token=${ticket.token}`, {
    method: "PUT",
    headers: { "content-type": "image/jpeg" },
    body: TINY_JPEG,
  });
  if (!res.ok) throw new Error(`upload falhou: ${res.status} ${await res.text()}`);
}
