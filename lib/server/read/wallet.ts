import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { resolveEvent } from "./event";
import { unwrap } from "./unwrap";

export interface LedgerEntry {
  amount: number;
  reason: string;
  createdAt: string;
}

export interface WalletRead {
  balance: number;
  ledger: LedgerEntry[];
}

type WalletRow = { balance: number };
type LedgerRow = { amount: number; reason: string; created_at: string };

/**
 * Saldo e extrato do dono (RLS: `wallets`/`coin_ledger` só do próprio
 * participante). O extrato vem do mais novo pro mais antigo.
 */
export async function readWallet(client: SupabaseClient, code: string): Promise<WalletRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;

  const wallet = unwrap<WalletRow[]>(await client.from("wallets").select("balance"), "wallets");
  if (!wallet || wallet.length === 0) return null;

  const ledger = unwrap<LedgerRow[]>(
    await client.from("coin_ledger").select("amount, reason, created_at").order("created_at", { ascending: false }),
    "coin_ledger",
  );

  return {
    balance: wallet[0]!.balance,
    ledger: (ledger ?? []).map((l) => ({ amount: l.amount, reason: l.reason, createdAt: l.created_at })),
  };
}
