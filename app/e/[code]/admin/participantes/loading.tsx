import { Skeleton } from "../../../../_ui/skeleton";
import styles from "./participants.module.css";

/**
 * Skeleton no shape da própria tela de Participantes (cabeçalho com voltar +
 * título + resumo, e a lista de linhas com nome/sublinha e o menu de ações),
 * pra que a navegação não caia no esqueleto da home. Respeita
 * `prefers-reduced-motion` via o <Skeleton>.
 */
export default function ParticipantsLoading() {
  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <Skeleton variant="line" width="44px" height="44px" />
        <div className={styles.titleBlock}>
          <Skeleton variant="line" width="60%" height="26px" />
          <Skeleton variant="line" width="80%" height="12px" />
        </div>
      </header>

      <div className={styles.list}>
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className={styles.row}>
            <div className={styles.rowInfo}>
              <Skeleton variant="line" width="55%" height="15px" />
              <Skeleton variant="line" width="35%" height="11px" />
            </div>
            <Skeleton variant="line" width="40px" height="40px" />
          </div>
        ))}
      </div>
    </main>
  );
}
