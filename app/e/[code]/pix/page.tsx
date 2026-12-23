import Link from "next/link";

import { isPixPayload, resolvePixPayload, whatsappLink } from "../../../../lib/game/pix";
import { normalizeEventCode } from "../../../../lib/game/identity";
import { receiptMessage } from "../../../../lib/ui/pix-view";
import { getAuthUid } from "../../../../lib/server/session";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { PixView } from "./pix-view";
import styles from "./pix.module.css";

type EventRow = { id: string; name: string };
type DeviceRow = { participant_id: string | null; event_id: string };
type ParticipantRow = { member_id: string };
type MemberRow = { name: string };

/** Lê os segredos do Pix do servidor (nunca NEXT_PUBLIC_). */
function pixSecrets(): {
  key: string;
  merchantName: string;
  merchantCity: string;
  amountCents: number;
  whatsapp: string | null;
} | null {
  const key = process.env.PIX_KEY?.trim();
  // Copia-e-cola completo do banco dispensa nome e cidade (já vêm dentro dele).
  const pasted = key ? isPixPayload(key) : false;
  const merchantName = process.env.PIX_MERCHANT_NAME || (pasted ? "" : undefined);
  const merchantCity = process.env.PIX_MERCHANT_CITY || (pasted ? "" : undefined);
  if (!key || merchantName === undefined || merchantCity === undefined) return null;
  return {
    key,
    merchantName,
    merchantCity,
    amountCents: Number(process.env.PIX_AMOUNT_CENTS ?? "1000"),
    whatsapp: process.env.ORG_WHATSAPP ?? null,
  };
}

async function personName(
  client: Awaited<ReturnType<typeof createSessionClient>>,
  participantId: string,
): Promise<string> {
  const p = (await client.from("participants").select("member_id").eq("id", participantId)).data?.[0] as
    | ParticipantRow
    | undefined;
  if (!p) return "";
  const m = (await client.from("members").select("name").eq("id", p.member_id)).data?.[0] as
    | MemberRow
    | undefined;
  return m?.name ?? "";
}

export default async function PixPage({ params }: { params: Promise<{ code: string }> }) {
  const code = normalizeEventCode((await params).code);
  const secrets = pixSecrets();

  if (!code || !secrets) {
    return (
      <main className={styles.screen}>
        <p className={styles.missing}>
          O Pix ainda não está configurado. Fale com o organizador pra pagar a inscrição.
        </p>
      </main>
    );
  }

  const client = await createSessionClient();
  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];

  const authUid = await getAuthUid(client);
  const device = authUid
    ? ((await client.from("devices").select("participant_id, event_id").eq("auth_uid", authUid))
        .data?.[0] as DeviceRow | undefined)
    : undefined;
  const name = device?.participant_id ? await personName(client, device.participant_id) : "";

  const payload = resolvePixPayload({
    key: secrets.key,
    merchantName: secrets.merchantName,
    merchantCity: secrets.merchantCity,
    amountCents: secrets.amountCents,
  });
  const whatsappUrl = secrets.whatsapp
    ? whatsappLink(secrets.whatsapp, receiptMessage(name || "cozinheiro", ev?.name ?? "o evento"))
    : null;

  return (
    <main className={styles.screen}>
      <Link href={`/e/${code}`} className={styles.back} aria-label="Voltar ao início">
        ‹
      </Link>
      <h1 className={styles.title}>Pague a inscrição de R$10</h1>
      <p className={styles.sub}>
        Pix copia-e-cola. Depois mande o comprovante no WhatsApp do organizador.
      </p>
      <PixView payload={payload} whatsappUrl={whatsappUrl} />
    </main>
  );
}
