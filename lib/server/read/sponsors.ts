import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import type { AwardKind } from "../../game/awards";
import { signMediaUrls } from "../media/sign";
import { battleId, resolveEvent } from "./event";
import { unwrap } from "./unwrap";

/**
 * Patrocínio do evento (spec §3.5). A RLS de `sponsors` já decide o que cada
 * um vê: `paid or is_admin()`, então `all` só traz não-pagos quando quem lê é
 * o organizador — não há flag de admin nesta leitura.
 */

export type SponsorTier = "entrance" | "master" | "gold" | "silver";

export interface Sponsor {
  id: string;
  name: string;
  slogan: string | null;
  /** URL assinada do logo (o bucket é privado), ou null sem logo. */
  logoUrl: string | null;
  tier: SponsorTier;
  paid: boolean;
  priceCents: number | null;
}

export interface SponsorsRead {
  phase: string;
  /** Cota exclusiva: no máximo 1 por evento (índice único no banco). */
  entrance: Sponsor | null;
  masters: Sponsor[];
  golds: Sponsor[];
  silvers: Sponsor[];
  /** Todos, pro painel do organizador. */
  all: Sponsor[];
  /** Configuração dos 3 troféus (quem banca e o prêmio), sempre nesta ordem. */
  awards: AwardConfig[];
}

export interface AwardConfig {
  kind: AwardKind;
  sponsorId: string | null;
  prizeText: string | null;
}

/** Ordem fixa dos troféus na aba e no encerramento. */
const AWARD_KINDS: readonly AwardKind[] = ["best_palate", "best_bettor", "fair_judge"];

type Row = {
  id: string;
  name: string;
  slogan: string | null;
  logo_path: string | null;
  tier: SponsorTier;
  paid: boolean;
  price_cents: number | null;
};

function toSponsor(row: Row, urls: ReadonlyMap<string, string>): Sponsor {
  return {
    id: row.id,
    name: row.name,
    slogan: row.slogan,
    // O bucket é privado: só a URL assinada serve a imagem.
    logoUrl: row.logo_path ? urls.get(row.logo_path) ?? null : null,
    tier: row.tier,
    paid: row.paid,
    priceCents: row.price_cents,
  };
}

/**
 * Patrocinadores do evento, agrupados por cota. A RLS já filtra o que cada um
 * vê (`paid or is_admin()`), então aqui só agrupamos: `all` traz tudo que veio
 * (pro painel do organizador) e os grupos por cota traz só os **pagos**, que
 * são os que aparecem na TV e no celular.
 *
 * A ordem é por nome, estável de propósito: a faixa prata e o carrossel ouro
 * giram sobre esta lista, e uma ordem instável faria o patrocínio pular.
 */
export async function readSponsors(client: SupabaseClient, code: string): Promise<SponsorsRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;

  const rows =
    unwrap<Row[]>(
      await client
        .from("sponsors")
        .select("id, name, slogan, logo_path, tier, paid, price_cents")
        .eq("event_id", ev.id)
        .order("name"),
      "sponsors",
    ) ?? [];

  const urls = await signMediaUrls(rows.map((r) => r.logo_path));
  const all = rows.map((r) => toSponsor(r, urls));
  const paidOf = (tier: SponsorTier): Sponsor[] => all.filter((s) => s.paid && s.tier === tier);
  return {
    phase: ev.phase,
    entrance: paidOf("entrance")[0] ?? null,
    masters: paidOf("master"),
    golds: paidOf("gold"),
    silvers: paidOf("silver"),
    all,
    awards: await readAwardConfig(client, ev.id),
  };
}

/**
 * Configuração dos troféus pela RLS (`read_in_event`). Troféu sem linha ainda
 * aparece, vazio: a aba mostra os três desde o primeiro dia. O vencedor fica
 * de fora de propósito — é do encerramento (`readClosing`).
 */
async function readAwardConfig(client: SupabaseClient, eventId: string): Promise<AwardConfig[]> {
  const gameId = await battleId(client, eventId);
  const rows = gameId
    ? unwrap<{ kind: AwardKind; sponsor_id: string | null; prize_text: string | null }[]>(
        await client.from("awards").select("kind, sponsor_id, prize_text").eq("game_id", gameId),
        "awards",
      ) ?? []
    : [];
  const byKind = new Map(rows.map((r) => [r.kind, r]));
  return AWARD_KINDS.map((kind) => ({
    kind,
    sponsorId: byKind.get(kind)?.sponsor_id ?? null,
    prizeText: byKind.get(kind)?.prize_text ?? null,
  }));
}
