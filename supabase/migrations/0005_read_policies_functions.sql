-- Fundação: policies de leitura por fase e funções de leitura (spec 2.3, 5).
-- Segunda camada de proteção, depois da checagem no route handler.

-- Helpers de identidade -------------------------------------------------
-- Resolvem o participante/evento do device da sessão (auth.uid()).
-- security definer + search_path fixo (não enxergam o schema do chamador).

create or replace function public.current_participant_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.participant_id
  from public.devices d
  where d.auth_uid = (select auth.uid())
$$;

create or replace function public.current_event_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select d.event_id
  from public.devices d
  where d.auth_uid = (select auth.uid())
$$;

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.devices d
    join public.participants p on p.id = d.participant_id
    where d.auth_uid = (select auth.uid()) and p.role = 'admin'
  )
$$;

create or replace function public.event_phase_at_least(target public.event_phase)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select (
    select array_position(enum_range(null::public.event_phase)::text[], e.phase::text)
    from public.events e
    where e.id = public.current_event_id()
  ) >= array_position(enum_range(null::public.event_phase)::text[], target::text)
$$;

-- Policies de leitura ---------------------------------------------------
-- O leitor precisa de um device vinculado ao evento (current_event_id()).

-- Público do evento: todos que estão no evento leem.
create policy read_in_event on public.events
  for select using (id = public.current_event_id());

create policy read_in_event on public.participants
  for select using (event_id = public.current_event_id());

create policy read_in_event on public.members
  for select using (
    family_id = (select e.family_id from public.events e where e.id = public.current_event_id())
  );

create policy read_in_event on public.games
  for select using (event_id = public.current_event_id());

create policy read_in_event on public.devices
  for select using (event_id = public.current_event_id());

create policy read_in_event on public.sponsors
  for select using (event_id = public.current_event_id() and (paid or public.is_admin()));

-- Pratos e opções de palpite: públicos a partir de tasting.
create policy read_from_tasting on public.dishes
  for select using (public.event_phase_at_least('tasting'));

create policy read_from_tasting on public.dish_guess_options
  for select using (public.event_phase_at_least('tasting'));

-- Segredos do prato: admin sempre; todos a partir de grand_reveal.
create policy read_secrets on public.dish_secrets
  for select using (public.is_admin() or public.event_phase_at_least('grand_reveal'));

-- Votos: só o próprio votante.
create policy read_own on public.ratings
  for select using (voter_id = public.current_participant_id());

create policy read_own on public.final_votes
  for select using (voter_id = public.current_participant_id());

-- Bilhetes: só o dono.
create policy read_own on public.bets
  for select using (participant_id = public.current_participant_id());

-- Totais por opção e mercados: públicos (base das odds).
create policy read_public on public.markets
  for select using (game_id in (
    select g.id from public.games g where g.event_id = public.current_event_id()
  ));

create policy read_public on public.market_options
  for select using (true);

create policy read_public on public.bet_windows
  for select using (true);

-- Turbinadas: só as já iniciadas.
create policy read_started on public.boosts
  for select using (starts_at <= now());

-- Carteira e extrato: só do dono.
create policy read_own on public.wallets
  for select using (participant_id = public.current_participant_id());

create policy read_own on public.coin_ledger
  for select using (participant_id = public.current_participant_id());

-- Leilão: público no evento.
create policy read_in_event on public.auction_items
  for select using (game_id in (
    select g.id from public.games g where g.event_id = public.current_event_id()
  ));

create policy read_in_event on public.resales
  for select using (item_id in (
    select a.id from public.auction_items a
    join public.games g on g.id = a.game_id
    where g.event_id = public.current_event_id()
  ));

-- Resultados e troféus: públicos no evento (preenchidos só nas revelações).
create policy read_in_event on public.results
  for select using (game_id in (
    select g.id from public.games g where g.event_id = public.current_event_id()
  ));

create policy read_in_event on public.awards
  for select using (game_id in (
    select g.id from public.games g where g.event_id = public.current_event_id()
  ));

-- Pools e sorteio: desserts/ingredients/draws não têm leitura pública
-- (só servidor via service role). Sem policy = nenhuma linha para o cliente.

-- Funções de leitura agregada ------------------------------------------

create or replace function public.pool_count(p_game_id uuid)
returns table(desserts_available integer, ingredients_available integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(*)::integer from public.desserts
       where game_id = p_game_id and status = 'available'),
    (select count(*)::integer from public.ingredients
       where game_id = p_game_id and status = 'available')
$$;

create or replace function public.vote_progress(p_game_id uuid)
returns table(voted integer, total integer)
language sql
stable
security definer
set search_path = ''
as $$
  select
    (select count(distinct r.voter_id)::integer from public.ratings r
       where r.game_id = p_game_id),
    (select count(*)::integer from public.participants p
       where p.event_id = (select g.event_id from public.games g where g.id = p_game_id)
         and p.role <> 'admin')
$$;

create or replace function public.balance_ranking(p_event_id uuid)
returns table(participant_id uuid, name text, balance integer)
language sql
stable
security definer
set search_path = ''
as $$
  select w.participant_id, m.name, w.balance
  from public.wallets w
  join public.participants p on p.id = w.participant_id
  join public.members m on m.id = p.member_id
  where w.event_id = p_event_id
    and exists (
      select 1 from public.events e
      where e.id = p_event_id and e.phase in ('auction', 'closed')
    )
  order by w.balance desc
$$;

-- O cliente pode executar as funções de leitura agregada.
grant execute on function public.pool_count(uuid) to anon, authenticated;
grant execute on function public.vote_progress(uuid) to anon, authenticated;
grant execute on function public.balance_ranking(uuid) to anon, authenticated;
