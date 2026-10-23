import "server-only";

import type { SupabaseClient } from "@supabase/supabase-js";

import { signMediaUrls } from "../media/sign";
import { resolveEvent } from "./event";
import { auctionGameId, loadItems, loadPeople, myParticipantId } from "./auction-common";

export interface ShowcaseListing {
  itemId: string;
  number: number;
  ownerId: string;
  ownerName: string;
  name: string;
  price: number;
  mine: boolean;
  /** Foto do presente aberto (URL assinada), se o dono subiu. */
  photoUrl: string | null;
}

export interface MyGift {
  itemId: string;
  number: number;
  /** Quanto paguei no leilão (ou o preço original, se comprei na vitrine). */
  paid: number;
  name: string | null;
  listedPrice: number | null;
  /** Foto do presente aberto (URL assinada), se subi. */
  photoUrl: string | null;
}

export interface ShowcaseRead {
  phase: string;
  meId: string | null;
  listings: ShowcaseListing[];
  mine: MyGift[];
}

/**
 * Vitrine de revenda (RLS `read_in_event`): presentes anunciados (com nome,
 * dono e preço) e os meus presentes (pra registrar e anunciar).
 */
export async function readShowcase(client: SupabaseClient, code: string): Promise<ShowcaseRead | null> {
  const ev = await resolveEvent(client, code);
  if (!ev) return null;
  const gameId = await auctionGameId(client, ev.id);
  if (!gameId) return null;

  const [items, people, meId] = await Promise.all([loadItems(client, gameId), loadPeople(client), myParticipantId(client)]);
  const sold = items.filter((i) => i.status === "sold" && i.owner_id !== null);
  // Bucket privado: a foto só é servida pela URL assinada.
  const urls = await signMediaUrls(sold.map((i) => i.opened_photo_path));
  const photo = (path: string | null): string | null => (path ? urls.get(path) ?? null : null);

  const listings = sold
    .filter((i) => i.listed_price !== null && i.opened_name !== null)
    .map(
      (i): ShowcaseListing => ({
        itemId: i.id,
        number: i.number,
        ownerId: i.owner_id!,
        ownerName: people.get(i.owner_id!)?.name ?? "—",
        name: i.opened_name!,
        price: i.listed_price!,
        mine: i.owner_id === meId,
        photoUrl: photo(i.opened_photo_path),
      }),
    );
  const mine = sold
    .filter((i) => meId !== null && i.owner_id === meId)
    .map(
      (i): MyGift => ({
        itemId: i.id,
        number: i.number,
        paid: i.price ?? 0,
        name: i.opened_name,
        listedPrice: i.listed_price,
        photoUrl: photo(i.opened_photo_path),
      }),
    );

  return { phase: ev.phase, meId, listings, mine };
}
