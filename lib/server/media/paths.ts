import "server-only";

/**
 * Caminhos da mídia no bucket privado `event-media` (D16).
 *
 * O caminho carrega o escopo — `<evento>/<tipo>/<id>.jpg` — porque é o que
 * garante que uma URL assinada nunca atravesse evento, e porque apagar um
 * evento um dia vira apagar um prefixo. Nada de nome de arquivo escolhido pelo
 * cliente: o id é sempre o da linha (patrocinador, presente ou prato).
 */

export const MEDIA_BUCKET = "event-media";

export const MEDIA_KINDS = ["sponsor-logo", "gift", "dish"] as const;

export type MediaKind = (typeof MEDIA_KINDS)[number];

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function mediaPath(eventId: string, kind: MediaKind, id: string): string {
  return `${eventId}/${kind}/${id}.jpg`;
}

export interface ParsedMediaPath {
  eventId: string;
  kind: MediaKind;
  id: string;
}

/**
 * Lê um caminho de volta, recusando qualquer coisa que não seja exatamente a
 * nossa forma (inclusive travessia de diretório e outra extensão).
 */
export function parseMediaPath(path: string): ParsedMediaPath | null {
  const parts = path.split("/");
  if (parts.length !== 3) return null;
  const [eventId, kind, file] = parts as [string, string, string];
  if (!UUID.test(eventId)) return null;
  if (!(MEDIA_KINDS as readonly string[]).includes(kind)) return null;
  if (!file.endsWith(".jpg")) return null;
  const id = file.slice(0, -".jpg".length);
  if (!UUID.test(id)) return null;
  return { eventId, kind: kind as MediaKind, id };
}
