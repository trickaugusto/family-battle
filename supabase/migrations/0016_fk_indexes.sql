-- Índices de cobertura para toda foreign key do schema public, fechando o
-- advisor `unindexed_foreign_keys`. Sem o índice, o Postgres varre a tabela
-- ao resolver joins pela FK e ao validar a constraint em deletes/updates do
-- lado referenciado. Com os volumes de uma família não muda o plano hoje, mas
-- é higiene barata e aditiva (só cria índice, não toca dado).
--
-- Nota sobre `ratings`: a FK `game_id` ganha índice aqui; `voter_id` já é
-- coberto pela unique `(voter_id, dish_id)` e `dish_id` pelo índice existente
-- `ratings_dish_idx` — que o advisor "unused index" marca, mas é justamente a
-- cobertura dessa FK (índice de FK não aparece em scans de leitura, só protege
-- joins/deletes), então fica.

create index if not exists action_keys_participant_idx on public.action_keys (participant_id);

create index if not exists auction_items_buyer_idx on public.auction_items (buyer_id);
create index if not exists auction_items_owner_idx on public.auction_items (owner_id);

create index if not exists awards_sponsor_idx on public.awards (sponsor_id);
create index if not exists awards_winner_idx on public.awards (winner_id);

create index if not exists bets_option_idx on public.bets (option_id);
create index if not exists bets_participant_idx on public.bets (participant_id);

create index if not exists boosts_market_idx on public.boosts (market_id);
create index if not exists boosts_option_idx on public.boosts (option_id);

create index if not exists devices_event_idx on public.devices (event_id);

create index if not exists dish_secrets_cook_idx on public.dish_secrets (cook_id);
create index if not exists dish_secrets_dessert_idx on public.dish_secrets (dessert_id);
create index if not exists dish_secrets_ingredient_idx on public.dish_secrets (ingredient_id);

create index if not exists draws_dessert_idx on public.draws (dessert_id);
create index if not exists draws_ingredient_idx on public.draws (ingredient_id);
create index if not exists draws_participant_idx on public.draws (participant_id);

create index if not exists events_family_idx on public.events (family_id);

create index if not exists final_votes_dish_idx on public.final_votes (dish_id);
create index if not exists final_votes_voter_idx on public.final_votes (voter_id);

create index if not exists market_options_dish_idx on public.market_options (dish_id);

create index if not exists participants_member_idx on public.participants (member_id);

create index if not exists ratings_game_idx on public.ratings (game_id);

create index if not exists resales_buyer_idx on public.resales (buyer_id);
create index if not exists resales_seller_idx on public.resales (seller_id);

create index if not exists results_dish_idx on public.results (dish_id);

create index if not exists wallets_event_idx on public.wallets (event_id);
