import Link from "next/link";

import type { Phase, Role } from "../../../../lib/game/types";
import { homeCta, nowCard, roleLabel, TIMELINE, timelineIndex } from "../../../../lib/ui/home-view";
import { roleToggle } from "../../../../lib/ui/role-toggle-view";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../lib/server/session";
import { loadMyDraw } from "../../../../lib/server/draw/read";
import { DrawReveal } from "./draw-reveal";
import { RoleToggleButton } from "./role-toggle";
import { SwitchPersonButton } from "./switch-person-button";
import styles from "./home.module.css";

type ParticipantRow = { role: Role; paid: boolean; member_id: string };
type MemberRow = { name: string };
type WalletRow = { balance: number };

function paymentNote(role: Role, paid: boolean): string | null {
  if (role !== "cook") return null;
  return paid ? "inscrição paga" : "inscrição pendente";
}

export async function Home({
  code,
  phase,
  participantId,
}: {
  code: string;
  phase: string;
  participantId: string;
}) {
  const client = await createSessionClient();

  const participant = (
    await client.from("participants").select("role, paid, member_id").eq("id", participantId)
  ).data?.[0] as ParticipantRow | undefined;
  const role: Role = participant?.role ?? "guest";

  const member = participant
    ? ((await client.from("members").select("name").eq("id", participant.member_id)).data?.[0] as
        | MemberRow
        | undefined)
    : undefined;
  const name = member?.name ?? "você";

  const wallet = (
    await client.from("wallets").select("balance").eq("participant_id", participantId)
  ).data?.[0] as WalletRow | undefined;
  const balance = wallet ? String(wallet.balance) : "—";

  const current = timelineIndex(phase as Phase);
  const paid = participant?.paid ?? false;
  const payment = paymentNote(role, paid);
  const toggle = roleToggle({ phase: phase as Phase, role, paid });
  const needsPayment = role === "cook" && !paid;
  // Admin acompanha pelo painel; participante tem a ação do dia.
  const cta = role === "admin" ? null : homeCta(phase as Phase);

  // Estado do sorteio do cozinheiro, resolvido antes do card "AGORA" pra o
  // texto não pedir pra sortear depois de já ter sorteado.
  const isCook = role === "cook" && phase === "draw_open";
  const authUid = isCook ? await getAuthUid(client) : null;
  const myDraw = authUid ? await loadMyDraw(authUid) : null;
  const drawComplete = myDraw?.dessert != null && myDraw?.ingredient != null;

  const card = nowCard(phase as Phase, drawComplete);

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.greeting}>
          <h1 className={styles.hi}>Oi, {name}</h1>
          <span className={styles.subRow}>
            {roleLabel(role)}
            {payment ? ` · ${payment} · ` : " · "}
            <SwitchPersonButton code={code} />
          </span>
        </div>
        <Link href={`/e/${code}/carteira`} className={styles.coinPill}>
          <span aria-hidden>◉</span>
          {balance}
        </Link>
      </header>

      <section
        className={`${styles.nowCard} ${card.tone === "lime" ? styles.nowCardLime : styles.nowCardLight}`}
      >
        <span className={styles.nowKicker}>AGORA</span>
        <h2 className={styles.nowTitle}>{card.title}</h2>
        <p className={styles.nowSub}>{card.sub}</p>
        {cta ? (
          <Link href={`/e/${code}/${cta.href}`} className={styles.nowCta}>
            {cta.label}
          </Link>
        ) : null}
      </section>

      {isCook && drawComplete && myDraw ? (
        <DrawReveal
          code={code}
          dessert={myDraw.dessert?.name ?? ""}
          ingredient={myDraw.ingredient?.name ?? ""}
          rerollUsed={myDraw.rerollUsed}
        />
      ) : isCook ? (
        <section className={styles.actionCard}>
          <p className={styles.actionTitle}>Sorteio</p>
          <Link href={`/e/${code}/sorteio`} className={styles.payLink}>
            {myDraw?.dessert || myDraw?.ingredient ? "Continuar o sorteio" : "Sortear sobremesa e ingrediente"}
          </Link>
        </section>
      ) : null}

      {needsPayment || toggle.show || toggle.blockedNote ? (
        <section className={styles.actionCard}>
          {needsPayment ? (
            <>
              <p className={styles.actionTitle}>Inscrição</p>
              <Link href={`/e/${code}/pix`} className={styles.payLink}>
                Pagar inscrição
              </Link>
            </>
          ) : null}
          <RoleToggleButton code={code} toggle={toggle} />
        </section>
      ) : null}

      <section className={styles.timeline}>
        <span className={styles.timelineKicker}>O DIA</span>
        {TIMELINE.map((label, i) => {
          const dotClass =
            i === current ? styles.tlDotCurrent : i < current ? styles.tlDotDone : "";
          const labelClass =
            i === current
              ? styles.tlLabelCurrent
              : i < current
                ? styles.tlLabelDone
                : styles.tlLabelFuture;
          return (
            <div key={label} className={styles.timelineRow}>
              <span className={`${styles.tlDot} ${dotClass}`} />
              <span className={labelClass}>{label}</span>
            </div>
          );
        })}
      </section>

      {role === "admin" ? (
        <Link href={`/e/${code}/admin/participantes`} className={styles.adminLink}>
          Participantes
        </Link>
      ) : null}
    </main>
  );
}
