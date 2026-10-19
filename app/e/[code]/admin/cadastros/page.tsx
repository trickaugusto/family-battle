import Link from "next/link";
import { notFound } from "next/navigation";

import { minDessertPool, minIngredientPool } from "../../../../../lib/game/draw";
import { normalizeEventCode } from "../../../../../lib/game/identity";
import { poolStatus } from "../../../../../lib/ui/pools-view";
import { loadPools } from "../../../../../lib/server/pools/read";
import { createSessionClient } from "../../../../../lib/server/supabase/session-client";
import { getAuthUid } from "../../../../../lib/server/session";
import { DessertForm, IngredientForm } from "./pool-form";
import { GiftsManager } from "./gifts-manager";
import { SponsorsManager } from "./sponsors/sponsors-manager";
import styles from "../admin.module.css";

type EventRow = { id: string; code: string };
type Tab = "sobremesas" | "ingredientes" | "presentes" | "patrocinio";

const TABS: { id: Tab; label: string }[] = [
  { id: "sobremesas", label: "Sobremesas" },
  { id: "ingredientes", label: "Ingredientes" },
  { id: "presentes", label: "Presentes" },
  { id: "patrocinio", label: "Patrocínio" },
];

function parseTab(raw: string | undefined): Tab {
  return TABS.find((t) => t.id === raw)?.id ?? "sobremesas";
}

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
  const tab = parseTab((await searchParams).aba);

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
        {TABS.map((t) => (
          <Link
            key={t.id}
            href={`/e/${ev.code}/admin/cadastros?aba=${t.id}`}
            className={`${styles.tab} ${tab === t.id ? styles.tabOn : ""}`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "presentes" ? (
        <GiftsManager code={ev.code} identity={authUid} />
      ) : tab === "patrocinio" ? (
        <SponsorsManager code={ev.code} identity={authUid} />
      ) : (
        <PoolTab code={ev.code} tab={tab} pools={pools} status={activeStatus} count={activeCount} />
      )}
    </main>
  );
}

function PoolTab({
  code,
  tab,
  pools,
  status,
  count,
}: {
  code: string;
  tab: "sobremesas" | "ingredientes";
  pools: NonNullable<Awaited<ReturnType<typeof loadPools>>>;
  status: ReturnType<typeof poolStatus>;
  count: number;
}) {
  return (
    <>
      <div className={styles.poolHeader}>
        <span className={styles.poolCount}>
          {count} {tab === "sobremesas" ? "sobremesas" : "ingredientes"}
        </span>
        <span className={`${styles.poolPill} ${status.ok ? styles.poolOk : styles.poolShort}`}>{status.label}</span>
      </div>

      {tab === "sobremesas" ? (
        <DessertForm code={code} items={pools.desserts} />
      ) : (
        <IngredientForm code={code} items={pools.ingredients} />
      )}
    </>
  );
}
