"use client";

import { useMe } from "../../../../lib/realtime/hooks";
import { PhotoInput } from "../../../_ui/photo-input";
import styles from "./home.module.css";

/**
 * Card "Foto da sua sobremesa" na home do cozinheiro. O prato (`dishes`) só
 * nasce no `draw_closed`, então o `ownDishId` do `MeRead` fica `null` antes
 * disso — o card só aparece quando há prato e o evento ainda não encerrou.
 * A foto entra no encerramento da TV.
 */
export function DishPhoto({
  code,
  identity,
  phase,
}: {
  code: string;
  identity: string;
  phase: string;
}) {
  const me = useMe(code, identity);
  const dishId = me.data?.ownDishId ?? null;
  const photoUrl = me.data?.ownDishPhotoUrl ?? null;

  if (!dishId || phase === "closed") return null;

  return (
    <section className={styles.actionCard}>
      <p className={styles.actionTitle}>Foto da sua sobremesa</p>
      <p className={styles.actionDone}>Tira uma foto do prato pronto. Aparece no encerramento da TV.</p>
      <p className={styles.actionDone}>
        Fundo neutro: nada que mostre a sua casa ou diga quem é você. A foto aparece na degustação sem revelar o cozinheiro.
      </p>
      <PhotoInput code={code} kind="dish" targetId={dishId} currentUrl={photoUrl} />
    </section>
  );
}
