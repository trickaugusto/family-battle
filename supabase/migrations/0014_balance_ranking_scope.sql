-- Plano 8, Parte A: o ranking de saldos só responde ao evento do chamador.
--
-- Antes, `balance_ranking(p_event_id)` só conferia a fase do evento pedido:
-- qualquer sessão (até de outro evento, ou sem device) lia nomes e saldos de um
-- evento em `auction`/`closed`. `current_event_id()` vem do device da sessão e
-- cobre participante e TV (os dois têm linha em `devices`). Mesma assinatura,
-- mesmo grant.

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
    and p_event_id = public.current_event_id()
    and exists (
      select 1 from public.events e
      where e.id = p_event_id and e.phase in ('auction', 'closed')
    )
  order by w.balance desc
$$;
