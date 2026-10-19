import "server-only";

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
}

// A função de leitura (`readSponsors`) entra na Task 5 do Plano 7, já implementada e
// testada. Esta task declara só os tipos, que é o que as pistas de UI
// precisam pra compilar em paralelo com a espinha do servidor.
