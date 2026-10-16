import { notFound, redirect } from "next/navigation";

import { normalizeEventCode } from "../../../../lib/game/identity";
import { getAuthUid } from "../../../../lib/server/session";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { ShowcaseView } from "./showcase-view";

type EventRow = { id: string; code: string };
type DeviceRow = { participant_id: string | null; event_id: string };

export default async function VitrinePage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  const authUid = await getAuthUid(client);
  const device = authUid
    ? ((await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid)).data?.[0] as
        | DeviceRow
        | undefined)
    : undefined;
  if (!device?.participant_id || device.event_id !== ev.id) redirect(`/e/${ev.code}`);

  const tab = (await searchParams).aba === "meus" ? "mine" : "shop";
  return <ShowcaseView code={ev.code} participantId={device.participant_id} initialTab={tab} />;
}
