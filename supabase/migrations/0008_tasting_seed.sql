-- Semente da numeração da degustação e das opções do palpite, gerada no
-- servidor em `tasting` (crypto.randomInt). Guardá-la deixa a numeração
-- reproduzível. Sem leitura pública: games já tem grant de select amplo e a
-- policy read_in_event (0005); a coluna fica junto, mas o cliente só lê o
-- próprio evento. Não é segredo (não revela quem é qual prato por si só).
alter table games add column tasting_seed bigint;
