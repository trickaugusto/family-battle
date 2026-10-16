-- As sementes determinísticas (`games.tasting_seed`, `bet_windows.boost_seed`)
-- entraram no `grant select` de tabela inteira da 0004 e ficaram legíveis por
-- anon/authenticated. Com a semente de tasting dá pra reproduzir
-- `assignTastingNumbers`/`guessOptions` e deduzir o ingrediente secreto de cada
-- prato; com a de boost dá pra prever as turbinadas. Tiramos as sementes do
-- grant, trocando o select de tabela por select coluna a coluna (como
-- `participants`/`pin_hash`). Só o service role lê as sementes.

revoke select on public.games from anon, authenticated;
grant select (id, event_id, type, status, config) on public.games to anon, authenticated;

revoke select on public.bet_windows from anon, authenticated;
grant select (id, game_id, stage, opens_at, closes_at) on public.bet_windows to anon, authenticated;
