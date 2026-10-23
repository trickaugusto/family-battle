import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { unwrap } from "./unwrap";

export type TvStatus = "connected" | "unbound";

type PublicRow = { id: string };

/**
 * Este navegador já é a TV deste evento? A TV não pareia (D14): a página
 * `/tv/[code]` mostra o toque único de "Conectar esta TV" enquanto a resposta
 * for `unbound`.
 *
 * O evento sai de `event_public` (função `security definer`, legível sem
 * device). O vínculo sai de `devices` pela RLS: sem device, a policy
 * `read_in_event` não devolve linha nenhuma — então a ausência já é a
 * resposta, sem precisar de leitura privilegiada.
 */
export async function tvStatus(client: SupabaseClient, code: string): Promise<TvStatus> {
  const pub = unwrap<PublicRow[]>(await client.rpc("event_public", { p_code: code }), "event_public");
  const eventId = pub?.[0]?.id;
  if (!eventId) return "unbound";

  const devices = unwrap<{ event_id: string }[]>(
    await client.from("devices").select("event_id").eq("event_id", eventId),
    "devices",
  );
  return devices && devices.length > 0 ? "connected" : "unbound";
}
