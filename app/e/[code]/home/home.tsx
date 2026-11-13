import Link from "next/link";

import type { Phase, Role } from "../../../../lib/game/types";
import { dishPhotoVisible, homeCta, nowCard, roleLabel, tastingDone, TIMELINE, timelineIndex } from "../../../../lib/ui/home-view";
import { roleToggle } from "../../../../lib/ui/role-toggle-view";
import { buildBetTicket } from "../../../../lib/ui/bet-ticket-view";
import { createSessionClient } from "../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../lib/server/session";
import { loadMyDraw } from "../../../../lib/server/draw/read";
import { readTasting } from "../../../../lib/server/read/tasting";
import { readMe } from "../../../../lib/server/read/me";
import { readOdds } from "../../../../lib/server/read/odds";
import { WalletPill } from "../../../_ui/wallet-pill";
import { DrawReveal } from "./draw-reveal";
import { DishPhoto } from "./dish-photo";
import { BetTicket } from "./bet-ticket";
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

  const current = timelineIndex(phase as Phase);
  const paid = participant?.paid ?? false;
  const payment = paymentNote(role, paid);
  const toggle = roleToggle({ phase: phase as Phase, role, paid });
  const needsPayment = role === "cook" && !paid;

  const phaseValue = phase as Phase;
  const isCook = role === "cook" && phaseValue === "draw_open";
  // Fases em que faz sentido ler estado extra do participante (não-admin).
  const isTastingPhase = phaseValue === "tasting";
  // Fases que leem o estado da pessoa (bilhete e/ou condição de finalista).
  const needsMePhases: Phase[] = [
    "qualif_betting",
    "qualif_revealed",
    "final_voting",
    "final_betting",
    "grand_reveal",
  ];
  const isMePhase = needsMePhases.includes(phaseValue);
  const needsAuth = role !== "admin" && (isCook || isTastingPhase || isMePhase);
  const authUid = needsAuth ? await getAuthUid(client) : null;

  // Estado do sorteio do cozinheiro, resolvido antes do card "AGORA" pra o
  // texto não pedir pra sortear depois de já ter sorteado.
  const myDraw = isCook && authUid ? await loadMyDraw(authUid) : null;
  const drawComplete = myDraw?.dessert != null && myDraw?.ingredient != null;

  // Degustação: já enviou todas as notas? (fonte de verdade no servidor).
  const tasting = isTastingPhase && authUid ? await readTasting(client, code, authUid) : null;
  const ratingDone = tasting ? tastingDone(tasting.dishes, tasting.myRatings) : false;

  // Estado da pessoa (bilhete travado + condição de finalista) e, só nas fases
  // com mercado, as odds pra montar o bilhete somente-leitura.
  const me = isMePhase && authUid ? await readMe(client, code, authUid) : null;
  const odds = isMePhase && authUid ? await readOdds(client, code) : null;
  const ticket = me && odds ? buildBetTicket(me.bets, odds.markets) : [];
  const isFinalist = me?.isFinalist ?? false;

  // Admin acompanha pelo painel; participante tem a ação do dia.
  const cta = role === "admin" ? null : homeCta(phaseValue, isFinalist);
  const card = nowCard(phaseValue, drawComplete, isFinalist);
  // Esconde o CTA "Responder" quando o participante já avaliou tudo.
  const showCta = cta !== null && !(isTastingPhase && ratingDone);

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <div className={styles.greeting}>
          <h1 className={styles.hi}>Oi, {name}</h1>
          <span className={styles.subRow}>
            <span>{payment ? `${roleLabel(role)} · ${payment}` : roleLabel(role)}</span>
            <SwitchPersonButton code={code} />
          </span>
        </div>
        <WalletPill code={code} balance={wallet ? wallet.balance : null} />
      </header>

      <section
        className={`${styles.nowCard} ${card.tone === "lime" ? styles.nowCardLime : styles.nowCardLight}`}
      >
        <span className={styles.nowKicker}>AGORA</span>
        <h2 className={styles.nowTitle}>{card.title}</h2>
        <p className={styles.nowSub}>{card.sub}</p>
        {showCta && cta ? (
          <Link href={`/e/${code}/${cta.href}`} className={styles.nowCta}>
            {cta.label}
          </Link>
        ) : null}
      </section>

      {isTastingPhase && ratingDone ? (
        <section className={styles.actionCard}>
          <p className={styles.actionTitle}>Notas enviadas</p>
          <p className={styles.actionDone}>
            Você já avaliou todos os pratos. Agora é esperar abrir as apostas.
          </p>
        </section>
      ) : null}

      {ticket.length > 0 ? <BetTicket code={code} rows={ticket} /> : null}

      {role === "cook" && dishPhotoVisible(phaseValue) ? <DishPhoto code={code} identity={participantId} phase={phase} /> : null}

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
