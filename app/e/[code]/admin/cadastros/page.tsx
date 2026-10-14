import Link from "next/link";
import { notFound } from "next/navigation";

import { minDessertPool, minIngredientPool } from "../../../../../lib/game/draw";
import { normalizeEventCode } from "../../../../../lib/game/identity";
import { poolStatus } from "../../../../../lib/ui/pools-view";
import { loadPools } from "../../../../../lib/server/pools/read";
import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { DessertForm, IngredientForm } from "./pool-form";
import styles from "../admin.module.css";

type EventRow = { id: string; code: string };
type Tab = "sobremesas" | "ingredientes";

async function paidCooks(
  client: Awaited<ReturnType<typeof createSessionClient>>,
  eventId: string,
): Promise<number> {
  const rows = (
    await client.from("participants").select("id").eq("event_id", eventId).eq("role", "cook").eq("paid", true)
  ).data as { id: string }[] | null;
  return rows?.length ?? 0;
}

export default async function CadastrosPage({
  params,
  searchParams,
}: {
  params: Promise<{ code: string }>;
  searchParams: Promise<{ aba?: string }>;
}) {
  const code = normalizeEventCode((await params).code);
  if (!code) notFound();

  const client = await createSessionClient();
  const authUid = await getAuthUid(client);
  if (!authUid) notFound();

  const event = (await client.rpc("event_public", { p_code: code })).data as EventRow[] | null;
  const ev = event?.[0];
  if (!ev) notFound();

  const pools = await loadPools(authUid);
  if (!pools) notFound(); // não é admin

  const cooks = await paidCooks(client, ev.id);
  const tab: Tab = (await searchParams).aba === "ingredientes" ? "ingredientes" : "sobremesas";

  const dessertStatus = poolStatus(pools.desserts.length, minDessertPool(cooks));
  const ingredientStatus = poolStatus(pools.ingredients.length, minIngredientPool(cooks));

  const activeStatus = tab === "sobremesas" ? dessertStatus : ingredientStatus;
  const activeCount = tab === "sobremesas" ? pools.desserts.length : pools.ingredients.length;

  return (
    <main className={styles.screen}>
      <header className={styles.header}>
        <span className={styles.kicker}>
          <Link href={`/e/${ev.code}/admin`}>‹ Painel</Link>
        </span>
        <h1 className={styles.title}>Cadastros</h1>
      </header>

      <div className={styles.tabs}>
        <Link
          href={`/e/${ev.code}/admin/cadastros?aba=sobremesas`}
          className={`${styles.tab} ${tab === "sobremesas" ? styles.tabOn : ""}`}
        >
          Sobremesas
        </Link>
        <Link
          href={`/e/${ev.code}/admin/cadastros?aba=ingredientes`}
          className={`${styles.tab} ${tab === "ingredientes" ? styles.tabOn : ""}`}
        >
          Ingredientes
        </Link>
      </div>

      <div className={styles.poolHeader}>
        <span className={styles.poolCount}>
          {activeCount} {tab === "sobremesas" ? "sobremesas" : "ingredientes"}
        </span>
        <span className={`${styles.poolPill} ${activeStatus.ok ? styles.poolOk : styles.poolShort}`}>
          {activeStatus.label}
        </span>
      </div>

      {tab === "sobremesas" ? (
        <DessertForm code={ev.code} items={pools.desserts} />
      ) : (
        <IngredientForm code={ev.code} items={pools.ingredients} />
      )}
    </main>
  );
}
