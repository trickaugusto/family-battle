"use client";

import { useState, useTransition } from "react";

import { setAwardConfigAction } from "../../../../../../lib/server/actions/awards";
import type { AwardConfig as AwardConfigRow, Sponsor } from "../../../../../../lib/server/read/sponsors";
import { buttonState } from "../../../../../../lib/ui/button-state";
import { awardTitle } from "../../../../../../lib/ui/sponsors-view";
import { ButtonSpinner } from "../../../../../_ui/button-spinner";
import styles from "./sponsors.module.css";

/**
 * Configuração dos três troféus (canvas § Troféus oficiais): por troféu, um
 * patrocinador que o banca e o texto do prêmio físico. O vencedor é decidido
 * no servidor no encerramento; aqui o organizador só escolhe quem oferece.
 */
export function AwardConfig({
  code,
  sponsors,
  awards,
}: {
  code: string;
  sponsors: readonly Sponsor[];
  awards: readonly AwardConfigRow[];
}) {
  return (
    <section className={styles.awards}>
      <h2 className={styles.awardsTitle}>Troféus oficiais · prêmios dos patrocinadores</h2>
      {awards.map((award) => (
        <AwardRow key={award.kind} code={code} sponsors={sponsors} award={award} />
      ))}
    </section>
  );
}

function AwardRow({
  code,
  sponsors,
  award,
}: {
  code: string;
  sponsors: readonly Sponsor[];
  award: AwardConfigRow;
}) {
  const [sponsorId, setSponsorId] = useState<string>(award.sponsorId ?? "");
  const [prize, setPrize] = useState<string>(award.prizeText ?? "");
  const [pending, startTransition] = useTransition();
  const save = buttonState({ pending, idleLabel: "Salvar", pendingLabel: "…" });

  function submit(): void {
    startTransition(async () => {
      await setAwardConfigAction(code, {
        kind: award.kind,
        sponsorId: sponsorId === "" ? null : sponsorId,
        prizeText: prize.trim() === "" ? null : prize.trim(),
      });
    });
  }

  return (
    <div className={styles.award}>
      <span className={styles.awardName}>{awardTitle(award.kind)}</span>
      <select
        className={styles.select}
        value={sponsorId}
        aria-label={`Patrocinador de ${awardTitle(award.kind)}`}
        onChange={(e) => setSponsorId(e.target.value)}
      >
        <option value="">Sem patrocinador</option>
        {sponsors.map((s) => (
          <option key={s.id} value={s.id}>
            {s.name}
          </option>
        ))}
      </select>
      <div className={styles.prizeRow}>
        <input
          className={`${styles.input} ${styles.prizeInput}`}
          value={prize}
          onChange={(e) => setPrize(e.target.value)}
          placeholder="Prêmio, ex: vale-compras de R$ 50"
          maxLength={80}
          aria-label={`Prêmio de ${awardTitle(award.kind)}`}
        />
        <button type="button" className={styles.save} disabled={save.disabled} onClick={submit}>
          {save.busy ? <ButtonSpinner /> : null}
          {save.label}
        </button>
      </div>
    </div>
  );
}
