"use client";

import { useState, useTransition } from "react";

import {
  createSponsorAction,
  removeSponsorAction,
  setSponsorPaidAction,
} from "../../../../../../lib/server/actions/sponsors";
import { useEventChannel } from "../../../../../../lib/realtime/channel";
import { useSponsors } from "../../../../../../lib/realtime/hooks";
import type { Sponsor, SponsorTier } from "../../../../../../lib/server/read/sponsors";
import { buttonState } from "../../../../../../lib/ui/button-state";
import { TIER_LABELS, sponsorsSummaryLine, tierSlots } from "../../../../../../lib/ui/sponsors-view";
import { ButtonSpinner } from "../../../../../_ui/button-spinner";
import { PhotoInput } from "../../../../../_ui/photo-input";
import { Skeleton } from "../../../../../_ui/skeleton";
import { AwardConfig } from "./award-config";
import styles from "./sponsors.module.css";

const TIERS: SponsorTier[] = ["entrance", "master", "gold", "silver"];

/** Classe da pílula/botão por cota (cores do canvas). */
const PILL_CLASS: Record<SponsorTier, string | undefined> = {
  entrance: styles.pillEntrance,
  master: styles.pillMaster,
  gold: styles.pillGold,
  silver: styles.pillSilver,
};

const TIER_BTN_CLASS: Record<SponsorTier, string | undefined> = {
  entrance: styles.tierEntrance,
  master: styles.tierMaster,
  gold: styles.tierGold,
  silver: styles.tierSilver,
};

/**
 * Aba "Patrocínio" dos Cadastros (canvas "Admin · Cadastros"): cadastrar
 * patrocinador com nome + cota, logo pelo `<PhotoInput>`, marcar pago e
 * remover. `useSponsors` traz também os não pagos pro organizador (a RLS
 * decide). Abaixo, a configuração dos três troféus.
 */
export function SponsorsManager({ code, identity }: { code: string; identity: string }) {
  useEventChannel(code);
  const sponsors = useSponsors(code, identity);
  const [pending, startTransition] = useTransition();
  const [name, setName] = useState("");
  const [tier, setTier] = useState<SponsorTier>("silver");

  if (sponsors.isPending) return <Skeleton variant="card" count={2} />;
  if (!sponsors.data) return <p className={styles.empty}>Não deu pra carregar os patrocinadores.</p>;

  const { all, awards } = sponsors.data;
  const run = (fn: () => Promise<unknown>): void => {
    startTransition(async () => {
      await fn();
      void sponsors.refetch();
    });
  };

  const countOf = (t: SponsorTier): number => all.filter((s) => s.tier === t).length;
  const nameOk = name.trim().length > 0;
  const entranceTaken = tierSlots("entrance", countOf("entrance")).full;
  const add = buttonState({ pending, idleLabel: "Adicionar", pendingLabel: "Adicionando…", disabled: !nameOk });

  function create(): void {
    if (!nameOk) return;
    run(async () => {
      const result = await createSponsorAction(code, {
        name: name.trim(),
        slogan: null,
        tier,
        priceCents: null,
      });
      if (result.ok) {
        setName("");
        setTier("silver");
      }
    });
  }

  return (
    <div className={styles.sponsors}>
      <section className={styles.card}>
        <label className={styles.formLabel} htmlFor="sponsor-name">
          Novo patrocinador · pagamento em dinheiro, fora do app
        </label>
        <input
          id="sponsor-name"
          className={styles.input}
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Nome, ex: Padaria da Vó"
          maxLength={40}
        />
        <div className={styles.tierGrid}>
          {TIERS.map((t) => {
            const off = t === "entrance" && entranceTaken;
            const on = tier === t;
            return (
              <button
                key={t}
                type="button"
                className={`${styles.tier} ${TIER_BTN_CLASS[t]} ${on ? styles.tierOn : ""}`}
                aria-pressed={on}
                disabled={pending || off}
                onClick={() => setTier(t)}
              >
                {TIER_LABELS[t]}
                <span className={styles.tierPrice}>{off ? "já tem" : t === "entrance" ? "exclusiva" : "R$ a definir"}</span>
              </button>
            );
          })}
        </div>
        <button
          type="button"
          className={styles.add}
          disabled={add.disabled || pending}
          onClick={create}
        >
          {add.busy ? <ButtonSpinner /> : null}
          {add.label}
        </button>
      </section>

      <p className={styles.hint}>Só patrocinador pago aparece na TV e no celular.</p>

      <section className={styles.listSection}>
        <div className={styles.sectionHead}>
          <h2 className={styles.sectionTitle}>Patrocinadores</h2>
          <span className={styles.summary}>{sponsorsSummaryLine(all)}</span>
        </div>

        {all.length === 0 ? (
          <p className={styles.empty}>Nenhum patrocinador ainda.</p>
        ) : (
          <div className={styles.list}>
            {all.map((s) => (
              <SponsorRow key={s.id} code={code} sponsor={s} pending={pending} run={run} />
            ))}
          </div>
        )}
      </section>

      <AwardConfig code={code} sponsors={all} awards={awards} />
    </div>
  );
}

function SponsorRow({
  code,
  sponsor,
  pending,
  run,
}: {
  code: string;
  sponsor: Sponsor;
  pending: boolean;
  run: (fn: () => Promise<unknown>) => void;
}) {
  const pay = buttonState({
    pending,
    idleLabel: sponsor.paid ? "Pago" : "Marcar pago",
    pendingLabel: "…",
  });
  const remove = buttonState({ pending, idleLabel: "Remover", pendingLabel: "…" });

  return (
    <div className={styles.sponsor}>
      <div className={styles.sponsorHead}>
        <span className={`${styles.pill} ${PILL_CLASS[sponsor.tier]}`}>{TIER_LABELS[sponsor.tier]}</span>
        <span className={styles.name}>
          {sponsor.name}
          {sponsor.slogan ? <span className={styles.slogan}>{sponsor.slogan}</span> : null}
        </span>
      </div>
      <div className={styles.sponsorLogo}>
        <PhotoInput code={code} kind="sponsor-logo" targetId={sponsor.id} currentUrl={sponsor.logoUrl} />
      </div>
      <div className={styles.sponsorActions}>
        <button
          type="button"
          className={`${styles.pay} ${sponsor.paid ? styles.payOn : ""}`}
          aria-pressed={sponsor.paid}
          disabled={pay.disabled}
          onClick={() => run(() => setSponsorPaidAction(code, { sponsorId: sponsor.id, paid: !sponsor.paid }))}
        >
          {pay.busy ? <ButtonSpinner /> : null}
          {pay.label}
        </button>
        <button
          type="button"
          className={styles.remove}
          disabled={remove.disabled}
          onClick={() => run(() => removeSponsorAction(code, { sponsorId: sponsor.id }))}
        >
          {remove.busy ? <ButtonSpinner /> : null}
          {remove.label}
        </button>
      </div>
      {!sponsor.paid ? (
        <p className={styles.unpaidWarn}>Não aparece na TV nem no celular até marcar Pago.</p>
      ) : null}
    </div>
  );
}
