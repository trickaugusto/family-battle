# Deploy — Family Battle (Vercel `gru1` + Supabase Cloud `sa-east-1`)

Runbook da nuvem (Partes E–H do Plano 8, `docs/superpowers/plans/2026-10-26-deploy.md`). Roda **depois do merge** do PR do Plano 8, a partir da `main`. Nenhum valor de segredo mora neste arquivo nem no git.

**Regra de segredos:** nenhum segredo passa por agente de IA. `DATABASE_URL`, a service role/secret key, `CRON_SECRET` e os `PIX_*` o usuário cola direto no painel da Vercel (e, pros scripts, no `.env.production.local` da própria máquina). Um agente só grava variáveis públicas (`NEXT_PUBLIC_*`).

## Variáveis de ambiente

| Variável | Pública? | Onde vive em produção | Quem grava | Pra quê |
| --- | --- | --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | sim | Vercel (Production) + `.env.production.local` | agente ou usuário | URL do projeto Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | sim | Vercel + `.env.production.local` | agente ou usuário | anon/publishable key (`sb_publishable_…` nos projetos novos) |
| `NEXT_PUBLIC_SITE_URL` | sim | Vercel | agente ou usuário | origem do QR da TV (ex.: `https://family-battle.vercel.app`) |
| `DATABASE_URL` | **não** | Vercel + `.env.production.local` | **usuário** | conexão do servidor: **pooler em modo transação, porta 6543** (o código usa `prepare: false`) |
| `SUPABASE_SERVICE_ROLE_KEY` | **não** | Vercel + `.env.production.local` | **usuário** | service role JWT **ou** secret key nova (`sb_secret_…`); Storage e aviso do Realtime |
| `CRON_SECRET` | **não** | Vercel | **usuário** | segredo do ping diário (`openssl rand -hex 32`); a Vercel manda sozinha no `Authorization` do cron |
| `PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_AMOUNT_CENTS` | **não** | Vercel | **usuário** | Pix copia-e-cola do cozinheiro (D9/D10) |
| `ORG_WHATSAPP` | **não** | Vercel | **usuário** | contato do organizador |
| `ADMIN_PIN` | **não** | só no terminal, na hora do script | **usuário** | PIN de 6 dígitos do admin do ensaio/evento; nunca salvo em arquivo |

- **Nunca** pôr `NEXT_PUBLIC_` na frente de `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` ou `CRON_SECRET`.
- `.env.production.local` fica só na máquina do usuário (o `.env*` do `.gitignore` já cobre). O `.env.local` é o de dev (Supabase local) e nunca aponta pra nuvem.
- Sem `CRON_SECRET` o `/api/health` recusa tudo (401) — o app funciona, mas o ping não segura o projeto acordado.
- **Secret key nova:** o aviso do Realtime (`lib/realtime/emit.ts`) manda a chave como `Bearer` só se for JWT (`eyJ…`); `sb_secret_…` vai só no `apikey`. Se o projeto vier só com as chaves novas, use a secret key em `SUPABASE_SERVICE_ROLE_KEY` e confira, no ensaio, que os avisos chegam.

## Parte E — Supabase Cloud

1. Criar o projeto `family-battle` na organização **CodeSwift Org**, região `sa-east-1`, plano Free (custo US$ 0). Pelo MCP do Supabase (`create_project`) ou pelo painel.
2. Aplicar as migrations `0001`…`0015`, **sem seed**, na máquina do usuário:
   ```bash
   npx supabase link --project-ref <ref>
   ```
   ```bash
   npx supabase db push
   ```
   O `db push` só aplica migrations novas (aditivo, não dropa dados) e registra as versões. **Nunca** rodar `db reset` nem `seed` contra a nuvem.
3. Conferir (MCP: `list_tables`, `list_migrations`, `get_advisors`): RLS ligada em todas as tabelas, 15 migrations, nenhum alerta novo de segurança/performance, bucket `event-media` **privado**, policy `event_topic_read` em `realtime.messages`.

## Parte F — Painel do Supabase (usuário)

- Authentication → Sign In / Providers: **ligar logins anônimos**.
- Authentication → Rate Limits: logins anônimos para **~100 por hora por IP** (todo mundo no Wi-Fi da casa sai pelo mesmo IP; R2).
- Authentication → URL Configuration: Site URL = URL da Vercel.
- Realtime → Settings: **desligar "Allow public access"** (só canais privados; fecha R12 na nuvem).
- Database: definir a senha do banco e copiar a connection string do **pooler em modo transação (porta 6543)** → `DATABASE_URL`.
- API Keys: copiar a service role key (ou secret key) → `SUPABASE_SERVICE_ROLE_KEY`; a anon/publishable key → `NEXT_PUBLIC_SUPABASE_ANON_KEY`.

## Parte G — Vercel

1. Criar o projeto `family-battle` ligado ao GitHub `trickaugusto/family-battle`, framework Next.js, branch de produção `main` (MCP `create_git_project` ou importar no painel).
2. Variáveis públicas (agente pode gravar): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `NEXT_PUBLIC_SITE_URL`.
3. Segredos (usuário, no painel, ambiente Production): `DATABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `CRON_SECRET`, `PIX_KEY`, `PIX_MERCHANT_NAME`, `PIX_MERCHANT_CITY`, `PIX_AMOUNT_CENTS`, `ORG_WHATSAPP`.
4. O `vercel.json` já fixa `regions: ["gru1"]` e o cron diário (`/api/health`, `0 12 * * *` = 9h em Brasília; o Hobby permite 1 execução por dia).
5. Deploy de produção e conferência:
   - build verde, região `gru1`, `get_runtime_errors` vazio;
   - `GET /api/health` **sem** header → `401`;
   - cron listado em Settings → Cron Jobs (dá pra disparar um "Run" manual e ver `200`).
6. Domínio: o `*.vercel.app` gratuito.

## Parte H — Ensaio em produção

Com o `.env.production.local` preenchido (mesmos valores de banco/chaves da Vercel):

```bash
ADMIN_PIN=<6 dígitos> npm run rehearsal -- create
```

Cria o evento `TEST` (família, evento e admin "Ensaio"), config canônica com as janelas de aposta de **1 min**, PIN do admin e pools de exemplo. As pessoas do ensaio entram pelo link, como no Natal.

Checklist do ensaio (spec §9): TV conecta, QR lê com a luz da sala, Pix copia-e-cola, sorteio, janelas de 1 min, revelação, leilão, encerramento; **um client sem sessão não recebe avisos do canal** (prova de que o canal público não existe). Ajustes que surgirem viram mini-plano.

Ao final:

```bash
npm run rehearsal -- delete
```

Apaga as fotos do `TEST` no bucket e a família "Ensaio" (a cascata leva o resto). O script **recusa** qualquer código que não seja `TEST`. Conferir no MCP que não sobrou linha do `TEST`.

## Evento de verdade

Quando a data estiver decidida:

```bash
npm run event:create:prod -- --family "Família ..." --event "Natal 2026" --code <4 letras> --admin <nome>
```

```bash
npm run admin:pin:prod -- --event <código>
```

(O `admin:pin:prod` pede o PIN duas vezes, sem eco.) O mock `NTAU`/Patrick nunca chega à nuvem.

## Como refazer / manter

- **Migration nova:** commit em `supabase/migrations/`, merge na `main`, `npx supabase db push` (projeto já linkado). Nunca reset.
- **Deploy novo:** todo push na `main` publica em produção pela integração Git da Vercel.
- **Trocar um segredo:** editar no painel da Vercel e fazer redeploy (variável nova só vale em deploy novo); atualizar o `.env.production.local` se os scripts usam.
- **Véspera do evento:** conferir que o projeto Supabase está **ativo** (não pausado) e que o cron rodou nos últimos dias (Vercel → Cron Jobs → logs).
