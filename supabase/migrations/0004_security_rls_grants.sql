-- Fundação: segurança no banco (spec seção 2.3).
-- Primeira camada: RLS ligada em todas as tabelas, nenhuma escrita para
-- anon/authenticated, e pin_hash fora do grant de SELECT.
-- As policies de leitura por fase ficam na migration 0005.

-- 1) RLS em todas as tabelas do schema public.
do $$
declare
  t text;
begin
  for t in
    select table_name
    from information_schema.tables
    where table_schema = 'public' and table_type = 'BASE TABLE'
  loop
    execute format('alter table public.%I enable row level security;', t);
    execute format('alter table public.%I force row level security;', t);
  end loop;
end $$;

-- 2) Revoga toda a escrita (e select amplo) de anon/authenticated.
revoke all privileges on all tables in schema public from anon, authenticated;
revoke all privileges on all sequences in schema public from anon, authenticated;
revoke all privileges on all functions in schema public from anon, authenticated;

-- Garante o mesmo para objetos criados em migrations futuras.
alter default privileges in schema public
  revoke all on tables from anon, authenticated;
alter default privileges in schema public
  revoke all on sequences from anon, authenticated;
alter default privileges in schema public
  revoke all on functions from anon, authenticated;

-- 3) Concede SELECT nas tabelas que têm leitura pública (as policies da
--    0005 restringem quais linhas). participants é tratada à parte, por
--    coluna, para manter pin_hash inacessível.
grant select on
  public.families,
  public.members,
  public.events,
  public.games,
  public.devices,
  public.wallets,
  public.coin_ledger,
  public.desserts,
  public.ingredients,
  public.draws,
  public.dishes,
  public.dish_secrets,
  public.dish_guess_options,
  public.ratings,
  public.final_votes,
  public.results,
  public.bet_windows,
  public.markets,
  public.market_options,
  public.bets,
  public.boosts,
  public.auction_items,
  public.resales,
  public.sponsors,
  public.awards
to anon, authenticated;

-- participants: SELECT coluna a coluna, sem pin_hash.
grant select (
  id, event_id, member_id, role, cook_status, paid,
  pin_fails, pin_locked_until, created_at
) on public.participants to anon, authenticated;

-- action_keys não tem leitura pública (nenhum grant de select).
