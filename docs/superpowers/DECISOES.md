# Family Battle — Decisões consolidadas

Registro único das decisões de negócio, dos riscos tratados e das lacunas resolvidas no spec. Fonte: `docs/regras-de-negocio.md`, `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` e `docs/revisao-geral.md` (reunião de 13/10/2026).

Serve pra qualquer sessão nova entender *por que* o modelo e o fluxo estão como estão, sem reabrir discussões já encerradas.

## Decisões de negócio (D) — reunião 13/10

| # | Decisão | Status | Onde está no spec |
| --- | --- | --- | --- |
| D1 | O nome da sobremesa sorteada aparece em cada prato na degustação ("#3 · Pudim de leite"). Não revela o cozinheiro. | Aceito | Seção 2.3 (`dishes.dessert_name` legível a partir de `tasting`); seção 4 (efeitos de `tasting`) |
| D2 | Vota antes, aposta depois — na classificatória e na final. Inverte a regra antiga "apostas fecham antes da votação". | Aceito | Seção 4 (ordem das fases: `tasting` → `qualif_betting`; `final_voting` → `final_betting`) |
| D3 | O Patrick é o admin e **não cozinha** (admin vê o mapa prato→cozinheiro, então não pode competir). | Aceito | Seção 3.1 (`role = admin`); regras, tabela de papéis |
| D4 | Quem mora junto sabe o prato um do outro. Aceito; não dá pra bloquear. | Aceito | Regras, casos de borda |
| D5 | A vitrine permite passar moedas disfarçado (vender item barato por preço alto). Aceito; sem teto de preço. | Aceito | Seção 6.9 ("Não há teto de preço... decisão de 13/10") |
| D6 | Cozinheiro que não pagou até liberar o sorteio vira "só come e vota" (`guest`). | Aceito | Seção 4 (transição pra `draw_open`: `paid = false` → `guest`) |
| D7 | **Sem lista prévia do organizador. Cadastro aberto:** o organizador manda o link e cada pessoa se cadastra sozinha (nome + PIN + "vou cozinhar" / "só como e voto"). Motivo: não dá pra saber quem vem. | Aceito (14/10) | Plano 4 (muda a origem dos nomes; a máquina de identidade do Plano 3 é reaproveitada) |
| D8 | **Organizador como juiz, sem etapa de aprovação travando.** A pessoa se cadastra, entra e já participa; o organizador pode renomear/remover/resetar no painel se alguém pegar o nome de outro. O PIN (não o nome) é o que protege a identidade. | Aceito (14/10) | Plano 4 (tela de Participantes ganha renomear/remover) |
| D9 | **Pagamento do cozinheiro por Pix estático.** Quem escolhe cozinhar cai numa tela com o Pix copia-e-cola (BR Code estático) de R$10. É o mesmo código pra todos (Pix estático não casa por pessoa), então o organizador confere o comprovante e marca "pago" no painel. "Confirmar participação" = **marcar pago** (um estado só, não dois). D6 continua: quem não pagar até o sorteio vira `guest`. | Aceito (14/10) | Plano 4 |
| D10 | **Comprovante por botão de WhatsApp** pré-preenchido pro número do organizador (a pessoa anexa o print lá). Sem upload/storage de comprovante no app. | Aceito (14/10) | Plano 4 |
| D11 | **Bônus de coragem menor na grande final.** Mantém os percentuais 30/20/10%, mas comprime os cortes **pela metade** na final (30s/60s/90s em vez de 60s/120s/180s), proporcional à janela menor da final (5 min vs 10 min da qualif). Motivo: na final o tempo é curto, então o incentivo de apostar cedo precisa decair mais rápido. A qualificação segue inalterada. | Aceito (15/10) | `lib/game/odds.ts` (`courageBonusPct(elapsedMs, stage)`); `docs/regras-de-negocio.md` §6.1 |
| D12 | **Lance inicial por presente, sorteável e ajustável.** Substitui o "lance inicial único". O organizador pode "Gerar valores aleatoriamente" (um valor por presente) e ajustar cada um com −/+. Guardrail econômico: faixa de 10 até 15% do piso do votante (início + questionário + bônus do leilão = 220), arredondado pra baixo em múltiplos de 5 — hoje **10 a 30**, em passos de 5. O valor manual também fica preso na faixa, e a faixa acompanha a recalibragem das moedas. Presentes podem ser cadastrados em qualquer fase antes do leilão; durante o leilão só dá pra adicionar (no fim da fila). | Aceito (16/10) | `lib/game/auction-bids.ts`; Plano 6 |
| D13 | **Venda do leilão é definitiva** (sem "desfazer"), com confirmação "Vender Presente nº N pra X por Y?" antes de gravar. **"VENDIDO!" animado pra todos** nos celulares a cada venda da casa; a vitrine (revenda entre pessoas) não anima. | Aceito (16/10) | Plano 6 |
| D14 | **TV sem pareamento.** Abrir `/tv/[code]` e tocar uma vez em "Conectar esta TV" cria sessão anônima + `devices` com `kind='tv'` e `participant_id` nulo; a RLS existente (`current_participant_id()` nulo) já esconde carteira, bilhetes, notas e votos. Um aparelho já vinculado a participante é recusado (`device_is_participant`). **Risco aceito:** quem tem o código de 4 letras lê o público do evento sem PIN. | Aceito (19/10) | `lib/server/identity/tv-device.ts`; Plano 7 |
| D15 | **QR real** da entrada com `qrcode` (versão exata), SVG gerado no servidor, zero JS no cliente. A cena `entrance` é Server Component e entra no shell da TV como slot. | Aceito (19/10) | `app/tv/[code]/scenes/entrance/`; Plano 7 |
| D16 | **Fotos e logos no Supabase Storage**: bucket privado `event-media`, sem policy em `storage.objects`; o servidor emite URL de upload assinada e assina as URLs de leitura dentro das leituras; o cliente comprime (lado maior 1280 px, JPEG 0,82). Caminho `<evento>/<tipo>/<id>.jpg` decidido no servidor, com posse por tipo (logo = admin, presente = dono, sobremesa = cozinheiro). A foto da sobremesa fica na home do cozinheiro (o prato só nasce em `draw_closed`). | Aceito (19/10) | `lib/server/media/`; `app/_ui/photo-input.tsx`; Plano 7 |
| D17 | **Rodízio do patrocínio é puro**, sem estado no banco: `pickMaster(masters, random)` (master sorteado a cada aparição; até 24/12 era um master fixo por fase, que travava num só com o evento parado numa fase) e `goldAt(golds, elapsedMs)` (carrossel ouro a cada 6 s); faixa prata em ordem estável por nome. | Aceito (19/10) | `lib/game/sponsorship.ts`; Plano 7 |
| D18 | **"VENDIDO!" e "SEM LANCE..." também na TV** (revê a parte "a TV só mostra o estado" do D13/Task 16): mesma detecção do celular, pelo diff da leitura, sem replay ao recarregar; versão grande pra TV. Pedido do usuário no teste manual. | Aceito (19/10) | `app/tv/[code]/scenes/auction/`; Plano 7 |
| D19 | **Odds dinâmicas.** Cada opção abre com pote sorteado entre 6 e 14 (antes 10 pra todas, o que deixava tudo em 3,00x) e a odd oscila entre −10% e +10% em intervalos sorteados de 5 a 15 s. Tudo sai da semente escondida da janela (`boost_seed`): o servidor manda só a oscilação do intervalo atual (`readOdds`), aplica a mesma ao travar (`placeBet`), e ninguém prevê o próximo pico. Limites, bônus de coragem e turbinadas não mudam; polling das odds a 2 s com a janela aberta. Pedido do usuário no teste manual. | Aceito (23/10) | `lib/game/drift.ts`; `docs/superpowers/plans/2026-10-23-odds-dinamicas.md` |
| D20 | **Numeração separada da degustação.** No check-in, "Sortear numeração" fecha o check-in (ausentes saem), numera os pratos e gera as opções do palpite, e mostra ao organizador a mesa (número → foto → sobremesa → cozinheiro) pra pôr as plaquinhas na cozinha. "Começar a degustação" só vale depois disso e abre as notas (+50 dos cozinheiros). Participantes não veem números antes de `tasting` (RLS). Sem refazer o sorteio: ninguém chega atrasado (a batalha é depois do almoço). | Aceito (23/10) | `lib/server/phase/numbering.ts`; `app/e/[code]/admin/checkin-step.tsx` |
| D21 | **Organizador fora dos rankings.** Ele pode brincar (inclusive comprar no leilão, segue no "Quem levou?"), mas não aparece no "Mais ricos agora" do celular e da TV, nem em mais rico/mais pobre e no saldo final do encerramento. Filtro nas leituras (`readAuction.ranking`, `readClosing`), `balance_ranking` intacto. | Aceito (23/10) | `lib/server/read/auction.ts`, `lib/server/read/closing.ts`; review de layout |
| D22 | **Cotas de patrocínio.** Entrada R$ 16 (1 vaga), Master R$ 8 (2 vagas), Ouro R$ 4 (até 4), Prata R$ 2 (até 6); R$ 60 com tudo vendido (preços revistos em 23/12, eram 50/20/10/5). As vagas são recomendação pro admin, sem trava no app. Troféu é bancado à parte da cota; quem só banca troféu entra como Prata marcado pago, pra o "oferecido por" aparecer. O dinheiro vai pro organizador. | Aceito (13/11) | `docs/regras-de-negocio.md` § Patrocinadores e troféus |
| D23 | **Odd simples.** A odd exibida é a que trava (a própria aposta não muda a própria odd); pote inicial de 60 a 120 por opção; teto 6x (9x turbinada); oscilação com viés pro meio (≥4x: −10%..+3%; ≤1,6x: −3%..+10%), pela mesma odd base em TV, celular e servidor. Substitui a parte "a própria aposta entra na conta" da D19. Master também em tela cheia na TV, na troca de fase. | Aceito (13/11) | `lib/game/odds.ts`, `lib/game/drift.ts`, `lib/server/battle/bet.ts`; regras de negócio § Apostas |

Data e horário do evento: **25/12, almoço** (decidido 13/11; lançamento 03/12). Ver ROADMAP → "Pendências do usuário".

**Segredos de servidor pro Plano 4** (ficam em `.env.local`, nunca com `NEXT_PUBLIC_`, nunca no git): chave Pix + nome e cidade do titular (exigidos pelo padrão BR Code) e o número de WhatsApp do organizador. O usuário passa na hora de implementar o Plano 4.

## Riscos tratados (R)

| # | Risco | Mitigação adotada | Onde está no spec |
| --- | --- | --- | --- |
| R1 | iPhone esquece o login (Safari apaga storage JS após 7 dias). | Sessão anônima criada **no servidor**, cookie httpOnly longo via `Set-Cookie`; PIN digitado 2× na criação; admin reseta PIN no dia. | Seção 2.2 |
| R2 | Limite de logins anônimos do Supabase por IP (todos saem pelo mesmo Wi-Fi). | Subir o limite no painel antes do ensaio (~100). | Seção 9, checklist |
| R3 | Supabase Free pausa após 7 dias sem uso, entre o sorteio e o Natal. | Ping diário pela **Vercel Cron** (Plano 8): `vercel.json` chama `/api/health` todo dia às 12h UTC, que confere o `CRON_SECRET` e faz um `select 1`. Sem GitHub Action nem segredo no GitHub. | Seção 9, checklist |
| R4 | Celular do admin é ponto único de falha. | 2º aparelho logado como admin desde o começo; carregador; procedimento de reset de PIN pelo painel. | Revisão §4 |
| R5 | Escolha de nome errada "rouba" a identidade de outro. | Confirmação "Você é a Tia Lu?" antes de criar o PIN; admin vê quantos aparelhos cada pessoa tem. | Seção 2.2 |
| R6 | A odd muda entre ver e confirmar. | Cliente manda `expected_odd`; se a do servidor for menor, devolve a nova pra reconfirmar. | Seção 6.2 |
| R7 | Turbinada de 30s vista com atraso (RLS esconde turbinadas futuras). | Polling de 3–5s durante janelas de aposta abertas. | Seção 5 (Turbinada) |
| R8 | Tela cheia do Master na troca de fase come o bônus de coragem do 1º minuto. | Não mostrar o Master quando a fase nova é `qualif_betting`/`final_betting`. | Seção 6.10 (Patrocínio na UI) |
| R9 | Cozinheiro aposta Lanterna no próprio prato e lucra sabendo que deu errado. | Intencional; fica como brincadeira. | Seção 6.2; regras |
| R10 | Cota Entrada aparece pouco (QR só na chegada). | QR pequeno no canto de todas as cenas da TV, sempre com o selo Entrada. | Revisão §5 |
| R11 | Fase só avança e não tem volta; toque errado revela/fecha antes da hora. | Confirmação com pendências ("3 pessoas ainda não responderam. Revelar mesmo assim?"). | Seção 4 |
| R12 | Canal Broadcast do Realtime é público e gravável (quem sabe o código de 4 letras publica avisos → amplificação de recarga; sem vazamento de dado, pois o aviso não carrega dado). | **Fechado (Plano 8, 26/10).** Canal `event:{code}` privado: policy de `select` em `realtime.messages` só pro device do evento (migration `0015`), nenhuma policy de escrita (só o servidor publica, com `private: true`), e "Allow public access" do Realtime desligado no painel da nuvem. Aceito no MVP local até então (revisão do Plano 5, 15/10). | Seção 5; `lib/realtime/channel.ts`, `lib/realtime/emit.ts` |
| R13 | O canal privado precisa do JWT da sessão no navegador, mas o cookie é httpOnly (R1). | Route handler `GET /api/e/[code]/realtime-token` devolve o token da sessão (`no-store`) **só** pra device do evento. Trade-off aceito: é o mesmo token que o servidor já usa nas leituras RLS daquela pessoa, não dá escrita nenhuma (não há policy de escrita) e expira em 1 h; o cliente guarda e pede outro 60 s antes de expirar (`lib/realtime/token.ts`). | Seção 5; Plano 8 Parte B |

## Lacunas do spec resolvidas (B)

| # | Lacuna | Resolução | Onde está no spec |
| --- | --- | --- | --- |
| B1 | Trocar de pessoa no mesmo celular (`devices.auth_uid` apontava pra 1 participante só). | Server action `switchPerson` apaga a linha em `devices`; app volta pra lista de nomes. | Seção 2.2 |
| B2 | Desempate só estava definido no 2º lugar. | Mesma regra em qualquer posição: nota final → média de "gostoso" → sorteio com semente gravada. | Seção 6.3 |
| B3 | Revelação em etapas controlada por quem (TV é só leitura, mas o canvas tinha botões). | `events.reveal_step`, avançado pelo celular do admin; a TV só acompanha. | Seção 3.1, seção 4 |
| B4 | Participante adicionado no meio do evento ficava sem bônus coletivos. | Ao criar participante, creditar os bônus de fases já passadas que valem pra todos (início, leilão). | Seção 4 (fim) |
| B5 | Ranking de saldo ao vivo na TV do leilão (saldo era só do dono). | Função `balance_ranking()` pública a partir de `auction`. | Seção 2.3, seção 5 |
| B6 | Faltava a tela do painel do admin no dia (controle das 13 fases). | Rota `e/[code]/admin` com o controle das fases, contadores e revelações. | Seção 7 |
| B7 | Opções erradas do palpite do ingrediente eram ambíguas. | Erradas sorteadas entre **todos** os ingredientes cadastrados (inclusive de outros pratos), menos o certo, embaralhadas. | Seção 3.2, seção 4 (`tasting`) |

## Detalhes de cálculo já fixados (da revisão §6)

- Questionário incompleto: as notas dos pratos respondidos contam; só o +20 exige todos.
- Jurado justo compara a nota do votante (sem ingrediente) com a `média_questionário` do prato (mesma escala).
- Acertos do ingrediente creditados numa linha só ("+30"), sem `ref_id` de prato, pra não revelar o ingrediente de cada número antes da grande revelação.
- O próprio prato some da lista do questionário (sem marcação "SEU").
- Descarte de extremos só com 3+ notas; com menos, usa todas.
