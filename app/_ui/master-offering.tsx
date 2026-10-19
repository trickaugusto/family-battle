"use client";

import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import type { Phase } from "../../lib/game/types";
import { PHASES } from "../../lib/game/types";
import { masterForMoment, momentIndexForPhase } from "../../lib/game/sponsorship";
import type { Sponsor } from "../../lib/server/read/sponsors";
import { useSponsors } from "../../lib/realtime/hooks";
import {
  MASTER_SECONDS,
  masterCountdown,
  shouldShowMaster,
} from "../../lib/ui/master-moment";
import styles from "./master-offering.module.css";

/** Balde de cache próprio: o cartão não compartilha os sponsors com outra tela. */
const MASTER_IDENTITY = "master-offering";
/** Prefixo da chave de sessão da última fase vista (uma por evento). */
const SEEN_KEY = "fb:master-seen";

function isPhase(value: string): value is Phase {
  return (PHASES as readonly string[]).includes(value);
}

function readSeen(code: string): Phase | null {
  if (typeof window === "undefined") return null;
  const raw = window.sessionStorage.getItem(`${SEEN_KEY}:${code}`);
  return raw && isPhase(raw) ? raw : null;
}

function writeSeen(code: string, phase: Phase): void {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(`${SEEN_KEY}:${code}`, phase);
}

/** O oferecimento master mostrado agora e por quanto tempo ainda. */
interface Active {
  phase: Phase;
  master: Sponsor;
  startedAtMs: number;
}

/**
 * Overlay do "Oferecimento master" no celular (regras de negócio §
 * Patrocinadores). Montado no `template.tsx` de `/e/[code]`, aparece na 1ª
 * visita e a cada troca de fase — nunca quando a fase nova abre apostas
 * (bônus de coragem vale mais). Fecha sozinho em 5s, tem "Pular" e respeita
 * `prefers-reduced-motion`. A fase vista fica em `sessionStorage`.
 */
export function MasterOffering() {
  const params = useParams<{ code?: string }>();
  const code = typeof params.code === "string" ? params.code : "";
  const sponsors = useSponsors(code, MASTER_IDENTITY);

  const [active, setActive] = useState<Active | null>(null);
  const [left, setLeft] = useState(MASTER_SECONDS);
  const reduce = useReducedMotion() ?? false;

  const phase = sponsors.data?.phase;
  const masters = sponsors.data?.masters;

  const close = useCallback(() => {
    setActive((cur) => {
      if (cur) writeSeen(code, cur.phase);
      return null;
    });
  }, [code]);

  // Decide se abre quando a fase (ou a lista de masters) muda. A fase vista só
  // é gravada quando o cartão fecha, pra não "consumir" a troca antes da hora.
  useEffect(() => {
    if (!code || !phase || !isPhase(phase)) return;
    const paidMasters = masters ?? [];
    const lastSeen = readSeen(code);
    if (!shouldShowMaster({ phase, lastSeenPhase: lastSeen, hasMaster: paidMasters.length > 0 })) {
      // Fase silenciosa (aposta) ou sem master: marca como vista pra não abrir
      // retroativamente ao sair dela.
      writeSeen(code, phase);
      return;
    }
    const master = masterForMoment(paidMasters, momentIndexForPhase(phase));
    if (!master) {
      writeSeen(code, phase);
      return;
    }
    setActive({ phase, master, startedAtMs: Date.now() });
    setLeft(MASTER_SECONDS);
  }, [code, phase, masters]);

  // Relógio do cartão: atualiza o contador e fecha ao chegar em zero.
  useEffect(() => {
    if (!active) return;
    const tick = (): void => {
      const remaining = masterCountdown(active.startedAtMs, Date.now());
      setLeft(remaining);
      if (remaining <= 0) close();
    };
    const id = window.setInterval(tick, 250);
    return () => window.clearInterval(id);
  }, [active, close]);

  const pct = active ? `${Math.round((left / MASTER_SECONDS) * 100)}%` : "0%";
  const kicker = active ? kickerFor(active.phase) : "";

  return (
    <AnimatePresence>
      {active ? (
        <motion.div
          key={active.phase}
          className={styles.layer}
          role="dialog"
          aria-label="Patrocínio master"
          initial={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
          animate={reduce ? { opacity: 1 } : { opacity: 1, y: 0 }}
          exit={reduce ? { opacity: 0 } : { opacity: 0, y: 24 }}
          transition={{ duration: reduce ? 0.2 : 0.32, ease: "easeOut" }}
        >
          <div className={styles.topRow}>
            <span className={styles.kicker}>PATROCÍNIO MASTER</span>
            <button type="button" className={styles.skip} onClick={close}>
              Pular · {left}s
            </button>
          </div>

          <div className={styles.body}>
            <span className={styles.offering}>{kicker}</span>
            <div className={styles.logo}>
              {active.master.logoUrl ? (
                <img src={active.master.logoUrl} alt={active.master.name} className={styles.logoImg} />
              ) : (
                <span className={styles.logoFallback}>[logo]</span>
              )}
            </div>
            <h2 className={styles.name}>{active.master.name}</h2>
            {active.master.slogan ? <p className={styles.slogan}>{active.master.slogan}</p> : null}
          </div>

          <div className={styles.bar}>
            <div className={styles.barFill} style={{ width: pct }} />
          </div>
          <p className={styles.foot}>Aparece ao entrar e a cada troca de fase. Fecha sozinho.</p>
        </motion.div>
      ) : null}
    </AnimatePresence>
  );
}

/** Chamada do oferecimento, por fase (a final tem a sua, do canvas). */
function kickerFor(phase: Phase): string {
  if (phase === "grand_reveal" || phase === "final_voting") {
    return "A FINAL É UM OFERECIMENTO DE";
  }
  return "ESTE MOMENTO É UM OFERECIMENTO DE";
}
