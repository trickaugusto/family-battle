"use client";

import Link from "next/link";
import { useState } from "react";

import styles from "./home.module.css";

/**
 * Mostra o sorteio do cozinheiro direto na home, escondido por padrão (como o
 * canvas: "•••" com "Toque pra ver"). Evita obrigar a abrir outra tela só pra
 * conferir o que vai fazer. O link pro re-roll só aparece se ele ainda tem.
 */
export function DrawReveal({
  code,
  dessert,
  ingredient,
  rerollUsed,
}: {
  code: string;
  dessert: string;
  ingredient: string;
  rerollUsed: boolean;
}) {
  const [shown, setShown] = useState(false);

  return (
    <section className={styles.drawCard}>
      <div className={styles.drawHead}>
        <p className={styles.actionTitle}>Seu sorteio</p>
        <button type="button" className={styles.drawToggle} onClick={() => setShown((v) => !v)}>
          {shown ? "Esconder" : "Toque pra ver"}
        </button>
      </div>

      {shown ? (
        <div className={styles.drawBody}>
          <div className={styles.drawItem}>
            <span className={styles.drawItemLabel}>VOCÊ VAI FAZER</span>
            <span className={styles.drawItemValue}>{dessert}</span>
          </div>
          <div className={styles.drawItem}>
            <span className={styles.drawItemLabel}>INGREDIENTE SECRETO</span>
            <span className={styles.drawItemValue}>{ingredient}</span>
          </div>
          {!rerollUsed ? (
            <Link href={`/e/${code}/sorteio`} className={styles.payLink}>
              Trocar sobremesa ou ingrediente (1 re-roll)
            </Link>
          ) : (
            <p className={styles.actionDone}>Re-roll usado · essa é a definitiva.</p>
          )}
        </div>
      ) : (
        <span className={styles.drawMasked} aria-hidden>
          •••••••••
        </span>
      )}
    </section>
  );
}
