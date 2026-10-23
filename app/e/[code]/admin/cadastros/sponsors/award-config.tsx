"use client";

import { useEffect, useState, useTransition } from "react";

import { setAwardConfigAction } from "../../../../../../lib/server/actions/awards";
import type { AwardConfig as AwardConfigRow, Sponsor } from "../../../../../../lib/server/read/sponsors";
import { saveFeedback, type SaveOutcome } from "../../../../../../lib/ui/save-feedback";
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
  const [outcome, setOutcome] = useState<SaveOutcome>("idle");
  const [pending, startTransition] = useTransition();
  const feedback = saveFeedback({ pending, outcome });

  // "Salvo ✓" some sozinho depois de ~2 s; qualquer edição também o limpa.
  useEffect(() => {
    if (outcome !== "saved") return;
    const timer = setTimeout(() => setOutcome("idle"), 2000);
    return () => clearTimeout(timer);
  }, [outcome]);

  const edit = (apply: () => void): void => {
    setOutcome("idle");
    apply();
  };

  function submit(): void {
    startTransition(async () => {
      const result = await setAwardConfigAction(code, {
        kind: award.kind,
        sponsorId: sponsorId === "" ? null : sponsorId,
        prizeText: prize.trim() === "" ? null : prize.trim(),
      });
      setOutcome(result.ok ? "saved" : "error");
    });
  }

  return (
    <div className={styles.award}>
      <span className={styles.awardName}>{awardTitle(award.kind)}</span>
      <select
        className={styles.select}
        value={sponsorId}
        aria-label={`Patrocinador de ${awardTitle(award.kind)}`}
        onChange={(e) => edit(() => setSponsorId(e.target.value))}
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
          onChange={(e) => edit(() => setPrize(e.target.value))}
          placeholder="Prêmio, ex: vale-compras de R$ 50"
          maxLength={80}
          aria-label={`Prêmio de ${awardTitle(award.kind)}`}
        />
        <button
          type="button"
          className={`${styles.save} ${feedback.saved ? styles.saveOk : ""}`}
          disabled={feedback.busy}
          aria-busy={feedback.busy}
          onClick={submit}
        >
          {feedback.busy ? <ButtonSpinner /> : null}
          {feedback.label}
        </button>
      </div>
      {feedback.error ? (
        <span className={styles.error} role="alert">
          {feedback.error}
        </span>
      ) : null}
    </div>
  );
}
