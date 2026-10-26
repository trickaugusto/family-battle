-- Plano 8, Parte B: canal Broadcast privado (fecha R12).
--
-- O Realtime autoriza a assinatura de um canal privado rodando um `select` em
-- `realtime.messages` com o JWT de quem assina e `realtime.topic()` = tópico
-- pedido. Esta policy só deixa passar o tópico `event:<código>` do evento do
-- device da sessão (participante ou TV; `current_event_id()` cobre os dois).
-- Sessões anônimas do Supabase têm papel `authenticated`; `anon` não tem policy.
--
-- Nenhuma policy de insert/update/delete: só o servidor (service role, que
-- ignora RLS) publica avisos. O "Allow public access" do Realtime fica
-- desligado no painel da nuvem, então canal público não existe em produção.

create policy event_topic_read on realtime.messages
  for select
  to authenticated
  using (
    extension = 'broadcast'
    and (select realtime.topic()) = 'event:' || (
      select e.code from public.events e where e.id = (select public.current_event_id())
    )
  );
