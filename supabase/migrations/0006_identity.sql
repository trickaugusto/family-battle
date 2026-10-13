-- Identidade: o que a entrada precisa antes de existir uma linha em devices.
--
-- A 0004 ligou RLS num loop só nas tabelas existentes e revogou execute por
-- padrão; aqui não há tabela nova, mas as duas funções precisam de grant
-- execute explícito. O pin_hash continua fora do grant de select; o has_pin
-- é a projeção pública (true/false) dele.

-- Coluna gerada: "já criou o PIN?" sem expor o hash.
alter table participants
  add column has_pin boolean generated always as (pin_hash is not null) stored;

grant select (has_pin) on public.participants to anon, authenticated;

-- A entrada e o reset mexem muito em devices por participante.
create index devices_participant_idx on devices (participant_id);

-- Dados básicos do evento a partir do código (antes de ter device vinculado).
create or replace function public.event_public(p_code text)
returns table(id uuid, code text, name text, phase public.event_phase)
language sql
stable
security definer
set search_path = ''
as $$
  select e.id, e.code, e.name, e.phase
  from public.events e
  where e.code = p_code
$$;

-- Lista de nomes do evento. Exclui o admin que ainda não tem PIN, para
-- ninguém assumir a identidade do organizador antes de ele rodar o script.
create or replace function public.event_roster(p_code text)
returns table(
  participant_id uuid,
  name text,
  role public.participant_role,
  has_pin boolean
)
language sql
stable
security definer
set search_path = ''
as $$
  select p.id, m.name, p.role, (p.pin_hash is not null) as has_pin
  from public.participants p
  join public.events e on e.id = p.event_id
  join public.members m on m.id = p.member_id
  where e.code = p_code
    and not (p.role = 'admin' and p.pin_hash is null)
  order by m.name
$$;

grant execute on function public.event_public(text) to anon, authenticated;
grant execute on function public.event_roster(text) to anon, authenticated;
