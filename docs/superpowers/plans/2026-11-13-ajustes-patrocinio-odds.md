# Ajustes do teste de patrocínio + odds simples (D23)

> Teste manual do usuário em 13/11 (mock `NTAU` com 8 patrocinadores). Branch `ajustes-patrocinio-odds`, a partir da `main`. Execução orquestrada: coordenador no núcleo (`lib/game`, `lib/server`, banco) e 3 workers Orca em pastas separadas, só `npx vitest run tests/ui tests/game`.

## Decisões (D23, aprovadas pelo usuário em 13/11)

- **A. A odd da tela é a odd que trava.** O bilhete paga `stake × odd exibida`. A própria aposta não entra no cálculo da própria odd (entra no pote pros próximos). Some do slip o "odd já com a sua aposta".
- **B. Mercado mais pesado.** Pote inicial por opção sorteado entre 60 e 120 (antes 6–14); teto da odd 6x (turbinada proporcional).
- **C. Odd alta tende a cair.** A oscilação de ±10% ganha viés pro meio: odd perto do teto oscila mais pra baixo, odd muito baixa oscila mais pra cima. Determinística (mesma semente, mesma base ⇒ TV, celular e servidor iguais).
- **Master na TV:** tela cheia na troca de fase (a piada é essa), com as mesmas exceções do celular (não nas aberturas de aposta).
- **Painel do admin:** botão fixo "Painel" em qualquer tela, só pra quem é admin.

## Coordenador (núcleo, TDD, banco)

- [x] **C1. Selo da Entrada sumido na TV** — investigar a causa (skill `systematic-debugging`) e corrigir com teste.
- [x] **C2. Odds (A, B, C)** em `lib/game/odds.ts` e `lib/game/drift.ts`: `quoteOdd` ignora a própria stake; `ODD_MAX_BP` 6x; `OPENING_STAKE` 60–120; viés de oscilação pelo nível da odd. Testes RED→GREEN em `tests/game`.
- [x] **C3. `placeBet`** trava a odd exibida (stake 0 no quote); reconfirmação continua quando a odd exibida muda. Testes de servidor.
- [x] **C4. Integração:** merge dos workers, suíte completa, lint, typecheck, build, mock com patrocinadores refeito, prints de conferência, D23 no `DECISOES.md`, regras de negócio (§ Apostas), ROADMAP, PR.

## W-TV — `app/tv/**`, `lib/ui/tv/**`

- [x] "OFERECIMENTO" vira rótulo em cima do logo (hoje vertical e vazando).
- [x] Logo da Prata inteiro na faixa (sem corte) e logo alto legível no carrossel Ouro (`contain` numa caixa fixa).
- [x] Master em tela cheia na troca de fase (~5 s), rodízio pelo `masterForMoment`, mesmas exceções do celular (`lib/ui/master-moment.ts`).
- [x] Relógio das apostas contando sozinho a cada 1 s (hoje só anda no polling de 2 s).
- [x] Leilão: "Vendas e revendas" vira "Últimas transações", sem scroll, as mais recentes e um "+N" no fim; tira o "A seguir" e a lista ocupa o espaço; "Presente nº 12" sem quebrar linha.

## W-CEL — `app/e/[code]/**` (menos `admin/`), `lib/ui/**` (menos `tv/`)

- [x] Botão "Vou cozinhar" com aparência de desativado quando o cadastro de cozinheiro fechou.
- [x] Home esconde o card "Foto da sua sobremesa" a partir do leilão.
- [x] Slip de aposta: uma odd só (a da opção, já com bônus), "paga = stake × odd", sem "com a sua aposta". Contrato: o cliente chama `quoteOdd` com `stake: 0`, como a lista.

## W-ADM — `app/e/[code]/admin/**`, `app/_ui/admin-*`

- [x] Botão fixo "Painel" em toda tela quando o participante logado é admin (fora do próprio painel).
- [x] Cartão "Explicar a dinâmica do leilão" no painel em `grand_reveal`, antes do "Iniciar leilão": +100 moedas pra todos e saldo no app; presentes mistério (nem o leiloeiro sabe); lance no grito e o leiloeiro registra; depois de abrir, vitrine com foto e preço livre pra revender; moedas zeram no fim.

## Issue #22 (teste com a família, 14/11)

- [x] Celular preso em "A degustação não está aberta agora": degustação e apostas fora da fase redirecionam pra home, que escuta o canal.
- [x] Anúncios repetidos: **sem mudança**. Eram as janelas de 1 min do ensaio; no evento real as fases demoram (decisão do usuário).
- [x] Evento `TEST` apagado da produção (`npm run rehearsal -- delete`): 0 eventos, 0 participantes, 0 fotos no bucket.
