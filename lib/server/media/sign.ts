import "server-only";

import { createServiceClient } from "../supabase/service-client";
import { MEDIA_BUCKET } from "./paths";

/** Validade da URL de leitura: uma hora cobre a TV ligada e um refresh. */
const READ_TTL_SECONDS = 3600;

export interface UploadTicket {
  path: string;
  token: string;
}

/**
 * Bilhete de upload pra um caminho nosso. O cliente faz o PUT direto no
 * Storage com este token, sem nunca ver a chave de service role, e sem o
 * servidor ter que receber os bytes da foto.
 */
export async function createUploadUrl(path: string): Promise<UploadTicket> {
  const client = createServiceClient();
  const { data, error } = await client.storage.from(MEDIA_BUCKET).createSignedUploadUrl(path, {
    upsert: true,
  });
  if (error || !data) throw error ?? new Error(`não foi possível assinar o upload de ${path}`);
  return { path: data.path, token: data.token };
}

/**
 * URLs de leitura assinadas pros caminhos dados. O bucket é privado, então sem
 * isto nada é servido. Caminho nulo ou lista vazia não gera round-trip.
 */
export async function signMediaUrls(
  paths: readonly (string | null)[],
  ttlSeconds: number = READ_TTL_SECONDS,
): Promise<Map<string, string>> {
  const wanted = [...new Set(paths.filter((p): p is string => typeof p === "string" && p.length > 0))];
  const urls = new Map<string, string>();
  if (wanted.length === 0) return urls;

  const client = createServiceClient();
  const { data, error } = await client.storage
    .from(MEDIA_BUCKET)
    .createSignedUrls(wanted, ttlSeconds);
  if (error) throw error;
  for (const entry of data ?? []) {
    if (entry.path && entry.signedUrl) urls.set(entry.path, entry.signedUrl);
  }
  return urls;
}
