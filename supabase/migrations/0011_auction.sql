-- Leilão e vitrine (Plano 6).
--
-- `auction_items.sold_at`: hora da venda, base da "última venda" e da
-- animação "VENDIDO!" no celular (legível pelo grant de tabela da 0004).
-- `games.auction_seed`: semente que embaralha a fila na entrada em `auction`.
-- Fica fora do grant de select automaticamente: desde a 0010 o `games` usa
-- grant coluna a coluna, e esta coluna não entra na lista.

alter table public.auction_items add column sold_at timestamptz;

alter table public.auction_items
  add constraint auction_items_price_min check (price is null or price >= 10);

alter table public.games add column auction_seed bigint;

create index resales_item_idx on public.resales (item_id);
