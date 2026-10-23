-- Plano 7: foto da sobremesa e o bucket de mídia do evento (D16).
--
-- Patrocínio e troféus não precisam de schema novo: `sponsors` (com o índice
-- único da cota de entrada), `awards` (com `unique (game_id, kind)` e
-- `tiebreak_seed`) e `auction_items.opened_photo_path` já existem desde a 0003.
-- Falta só onde mora a foto da sobremesa e o bucket em si.

alter table dishes add column photo_path text;

-- Bucket privado: nada é servido sem URL assinada pelo servidor, e não há
-- policy em `storage.objects` pra anon/authenticated — quem assina é o service
-- role, dentro das leituras. O plano Free não tem transformação de imagem, por
-- isso a compressão é no cliente (lado maior 1280px, JPEG).
insert into storage.buckets (id, name, public)
values ('event-media', 'event-media', false)
on conflict (id) do nothing;
