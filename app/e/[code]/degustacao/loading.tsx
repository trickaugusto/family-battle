import { Skeleton } from "../../../_ui/skeleton";
import styles from "./degustacao.module.css";

/**
 * Skeleton da degustação, no mesmo shape do gate `isPending` do
 * `DegustacaoView` (um kicker, o cartão do prato e as linhas das perguntas),
 * pra que a navegação não caia no esqueleto da home nem troque de forma entre
 * o `loading.tsx` da rota e o gate do componente — uma cascata de skeletons
 * diferentes era o que o usuário via.
 */
export default function DegustacaoLoading() {
  return (
    <main className={styles.screen}>
      <Skeleton variant="line" width="55%" height="20px" />
      <Skeleton variant="card" />
      <Skeleton variant="line" count={4} />
    </main>
  );
}
