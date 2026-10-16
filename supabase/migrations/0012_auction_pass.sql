-- Polimento do leilão: animação "SEM LANCE..." em todos os celulares.
--
-- `auction_items.passed_at`: hora do último "Sem lance" do presente. É
-- sobrescrita a cada passe; junto com `pass_count` identifica o passe mais
-- recente, que o celular detecta pela diferença entre leituras (R12: o canal
-- só avisa, o dado vem da leitura). Legível pelo grant de select de tabela da
-- 0004, como `sold_at`; nenhuma policy nova (escrita continua só no servidor).

alter table public.auction_items add column passed_at timestamptz;
