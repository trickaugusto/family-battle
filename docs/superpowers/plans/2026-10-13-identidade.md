# Plano 3 — Identidade

> **Pra quem executa:** use superpowers:executing-plans. Os passos usam checkbox `- [ ]`. A Task 1 começa salvando este plano em `docs/superpowers/plans/2026-10-13-identidade.md`. Execução **native** aprovada pelo usuário: implemente todas as tasks nesta sessão, uma de cada vez, TDD (RED → GREEN), um commit por task com arquivos específicos. Ao final, um revisor novo (modelo mais capaz) revisa a branch inteira antes do PR.

**Objetivo:** entrar no evento pelo código, escolher o nome, confirmar e criar ou digitar o PIN. Também cobre trocar de pessoa no mesmo aparelho e o reset de PIN pelo admin.

**Arquitetura:**
- A sessão anônima do Supabase nasce no servidor, na primeira server action de PIN, num cookie httpOnly de 400 dias. O `proxy.ts` renova o token.
- As regras puras de código, PIN e bloqueio ficam em `lib/game/identity.ts`.
- As regras com banco ficam em `lib/server/identity/`. São funções que recebem `authUid` e `nowMs`, então os testes não precisam de cookie.
- As server actions só validam com zod, resolvem a sessão e chamam o core.
- As páginas são server components que leem com o cliente da sessão, com a RLS ativa.

**Stack:** Next 16.4 (`proxy.ts`), @supabase/ssr 0.12.7, Drizzle/postgres.js, zod 4.6.7, `node:crypto` (scrypt), Vitest, CSS Modules, `next/font/google`. Entra uma devDependency nova, `tsx`, com versão exata.

**Specs:**
- Arquitetura: `docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md` §2.2, §2.3 e §3.1
- `docs/regras-de-negocio.md`: seção "Entrada no app"
- `docs/superpowers/DECISOES.md`: R1, R4, R5 e B1
- Canvas `Family Battle — Natal 2026.html`: "Entrada · QR, nome e PIN", "Entrada · Início do participante" e "Admin · Participantes"

## Restrições globais

**Fluxo e código**
- Branch `identidade` a partir de `main`, um commit por task.
- `git add` com arquivos específicos. Nunca commitar o `.env.local`.
- TS strict, sem `any`. Usar `import type` (por causa do `verbatimModuleSyntax`) e imports relativos (o código atual não usa o alias `@/`; a `vitest.config.ts` não resolve `@/`).
- Arquivos de até ~200 linhas e funções de até ~40.
- Testes em inglês no estilo BDD (`should ...`).
- Dependências novas com versão exata (sem `^`/`~`).

**Regras de identidade**
- PIN de participante tem 4 dígitos e o do admin tem 6. Vale qualquer combinação de dígitos (sem lista de PINs proibidos).
- 5 erros seguidos bloqueiam por 10 minutos. Ao bloquear, `pin_fails` volta a 0. Um acerto zera os erros e o bloqueio.
- Código do evento: `^[A-HJKMNP-Z]{4}$`. Antes de validar, a entrada passa por trim e uppercase.
- O admin nunca cria o PIN pelo app; só pelo `npm run admin:pin`. O admin também não pode ter o PIN resetado pelo app.
- Um aparelho fica vinculado a um evento por vez. Entrar em outro evento substitui o vínculo (upsert em `devices` com `on conflict (auth_uid)`).
- A página nunca cria sessão. Só as server actions de PIN chamam `signInAnonymously`.
- Cookie da sessão: `httpOnly: true`, `sameSite: "lax"`, `path: "/"`, `maxAge: 34560000` (400 dias) e `secure` só em produção.

**Visual (tokens do canvas)**
- Fundo `#0E0C16` e texto `#F5F3FF`.
- Texto secundário `#A49FBF` e mais apagado `#6E6890`.
- Superfície `#1A1726`. Bordas `#2C2840` (fraca) e `#4A4466` (forte).
- Destaque `#D4FF3A` (hover `#E6FF85`). Rosa `#FF3D7F`, erro em texto `#FF7AA8`, dourado `#FFC53D`.
- Botão desabilitado `#3A3552`. Fundo das pílulas: sucesso `#1F2A0A`, perigo `#3A0F22`, dourado `#2A2208`.
- Fontes: Bricolage Grotesque 500/700/800 e Manrope 400/500/600/700 (via `next/font/google`).
- Raios: 18 (botões e teclas), 16 (botões de nome), 14 (linhas do admin), 999 (pílulas).
- Altura mínima: 60 no botão primário e 64 nas teclas.
- Foco: `outline 2px #D4FF3A, offset 2px`.
- Artboards de celular são 390×844.

**Textos novos** (o canvas não tem; a lista fecha aqui)
- Bloqueado: "Muitas tentativas. Tente de novo em {m} min ou peça pro organizador resetar."
- Evento inexistente: "Não achamos esse evento. Confere as 4 letras na TV."
- `/` sem QR: subtítulo "Digite as 4 letras que aparecem na TV."
- Card AGORA em `setup`: título "Aguardando o sorteio" / sub "O organizador libera o sorteio da sobremesa em breve."
- Card AGORA nas fases depois de `draw_open` (fallback): título "Evento em andamento" / sub "Fique de olho na TV."
- Linha do admin: "· {n} aparelho(s)" e o botão "Confirmar reset".
- Link do admin na home: "Participantes".

## Pontos de atenção (todos têm teste)

1. **Dois aparelhos criam o PIN da mesma pessoa ao mesmo tempo.** O primeiro vence. O segundo cai na conferência de PIN e não sobrescreve o hash (Task 3).
2. **Pessoa bloqueada digita o PIN certo.** Continua bloqueada, e a tentativa não conta erro novo (Task 3).
3. **Aparelho vinculado ao evento A entra no B.** O vínculo passa pro B, e o A perde a leitura (Task 3).
4. **Alguém tenta virar admin.** Um admin sem PIN não aparece na lista nem aceita criar PIN, e o reset recusa admin como alvo (Tasks 2, 3 e 4).
5. **Código digitado de qualquer jeito.** `" ntau"` vira `NTAU`. `NTAO`, `NTA` e `NT4U` são recusados antes de chegar no banco (Task 1).

---

## Tarefas

### Task 1: regras puras de identidade

**Objetivo:** criar a branch, salvar o plano e escrever as regras puras de código, PIN e bloqueio.

**Arquivos:**
- Criar `lib/game/identity.ts`
- Criar `tests/game/identity.test.ts`
- Salvar `docs/superpowers/plans/2026-10-13-identidade.md`

**Interfaces que nascem aqui:**
- `normalizeEventCode(raw: string): string | null` — trim + uppercase; devolve o código se casar `^[A-HJKMNP-Z]{4}$`, senão `null`.
- `pinLength(role: Role): 4 | 6` — 6 pra admin, 4 pros demais. (`Role` vem de `lib/game/types.ts`.)
- `isValidPin(pin: string, role: Role): boolean` — só dígitos, comprimento igual a `pinLength(role)`.
- `PIN_MAX_FAILS = 5`
- `PIN_LOCK_MS = 600_000`
- `isLocked(lockedUntilMs: number | null, nowMs: number): boolean` — bloqueado quando `lockedUntilMs > nowMs`.
- `registerPinFailure(fails: number, nowMs: number): { fails: number; lockedUntilMs: number | null }` — incrementa; ao chegar em `PIN_MAX_FAILS` devolve `fails: 0` e `lockedUntilMs: nowMs + PIN_LOCK_MS`; antes disso, `lockedUntilMs: null`.

**Passos:**
- [ ] `git switch -c identidade` a partir de `main`; salvar o plano em `docs/superpowers/plans/2026-10-13-identidade.md`.
- [ ] Escrever os testes. Ver falhar (RED).
- [ ] Implementar e ver passar (GREEN). O `tests/game/purity.test.ts` já cobre o arquivo novo.
- [ ] Commit: `feat(identity): regras puras de código, PIN e bloqueio`.

**Demo:** `npm run test:run -- identity` verde.

### Task 2: migration, espelho no Drizzle e seed

Ver mensagem do usuário para o detalhe completo. Cria `supabase/migrations/0006_identity.sql` (coluna `has_pin` gerada, índice em devices, funções `event_public` e `event_roster` security definer), espelho em `lib/db/schema/hub.ts`, seed com Tia Lu / Vô Zé / Vó Nena.

### Task 3: hash do PIN e `enterWithPin`

`lib/server/identity/{pin-hash,enter,device}.ts`. scrypt, verifyPin timingSafeEqual, bindDevice upsert, enterWithPin dentro de withTx com FOR UPDATE, bloqueio, criação e conferência de PIN.

### Task 4: trocar de pessoa, reset de PIN e script do admin

`lib/server/identity/{switch,reset,admin-pin}.ts`, `scripts/admin-pin.ts`, script `admin:pin` com `tsx`.

### Task 5: sessão no servidor e `proxy.ts`

`lib/server/supabase/{cookie-options,session-client}.ts`, `lib/server/session.ts`, `proxy.ts`.

### Task 6: server actions e schemas zod

`lib/server/identity/schemas.ts`, `lib/server/actions/identity.ts`.

### Task 7: tokens visuais, fontes e a tela `/`

`app/layout.tsx`, `app/globals.css`, `app/page.tsx`, `app/code-form.tsx`, `app/entry.module.css`.

### Task 8: o fluxo de entrada em `/e/[code]`

`lib/ui/entry-state.ts`, `app/e/[code]/page.tsx`, `app/e/[code]/entry/*`.

### Task 9: início do participante e "Trocar de pessoa"

`lib/ui/home-view.ts`, `app/e/[code]/home/*`.

### Task 10: Admin · Participantes e verificação final

`lib/ui/participants-view.ts`, `app/e/[code]/admin/participantes/*`, atualizar o ROADMAP, PR.

---

**Fica de fora, de propósito:** aviso `people` pelo realtime (Plano 5), cadastro e pagamento de pessoas (Plano 4), patrocínio master na entrada (Plano 7), E2E com Playwright (Plano 7), idempotência nas ações de identidade.
