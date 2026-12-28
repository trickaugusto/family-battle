# Family Battle

A web app that ran our family's Christmas lunch in 2026: a blind dessert-tasting battle with live betting, followed by a mystery-gift auction, all tied together by an in-game coin economy. Everyone played from their own phone, while a TV in the living room showed live odds, reveals and the auction.

It was built in about ten weeks (October 9 to December 25, 2026) by one developer working with AI coding agents, following a plan-first, test-first workflow. The full trail of specs, plans, decisions and progress notes is in [`docs/`](docs/), and the process is described in [`docs/ai-development.md`](docs/ai-development.md).

> The product, the UI and the internal docs are in Brazilian Portuguese. Code, tests and this README are in English.

## How the game works

1. **Sign-up.** The organizer shares a link. Cooks pay a small entry fee by Pix (Brazil's instant payment) and join the cash pot. Everyone else plays for free.
2. **The draw.** About three weeks before the event, each cook draws a dessert and a secret ingredient on their own phone. Only they can see it.
3. **Blind tasting.** On the day, dishes are numbered and nobody knows who made what. Everyone rates each dish (taste, looks, creativity, faithfulness to the recipe) and guesses its secret ingredient.
4. **Betting.** People bet coins on markets such as leader, runner-up, last place and most controversial. Odds are pari-mutuel and change live on the TV, with early-bet bonuses and timed boosts.
5. **Reveals and final.** The TV reveals the two finalists, the family votes on a head-to-head final, bets are settled, and the champion wins the real cash pot.
6. **Auction.** Coins earned during the battle are spent on mystery gifts in a live auction. Buyers can then resell what they got in an in-app showcase.
7. **Closing.** The TV shows trophies, sponsors (family members who "sponsored" screens with small amounts) and final balances.

There are three surfaces in a single app:

| Surface                | Route             | Device                                      |
| ---------------------- | ----------------- | ------------------------------------------- |
| Participant            | `/e/[code]`       | Each person's phone                         |
| Organizer / auctioneer | `/e/[code]/admin` | The organizer's phone                       |
| TV                     | `/tv/[code]`      | A computer on the TV (1920×1080), read-only |

## Tech stack

- **Next.js 16** (App Router, React 19, TypeScript strict), hosted on **Vercel** (`gru1`)
- **Supabase**: Postgres, anonymous Auth, Realtime (Broadcast) and Storage, in `sa-east-1`
- **Drizzle ORM** with `postgres.js` for server-side transactions
- **TanStack Query** on the client, **Framer Motion** for the TV animations
- **zod** for input validation
- **Vitest** for unit, integration and RLS tests against a local Supabase in Docker

## Architecture

The rules that shaped everything else:

- **The server is the authority.** Draws, odds, balances, scores and payouts are computed on the server. The client only displays.
- **The browser never talks to the database.** Every write is a server action and every read goes through a route handler. There are no INSERT/UPDATE/DELETE policies for `anon` or `authenticated`. The browser's only connection to Supabase is a private Realtime channel that carries change notices, never data.
- **Notify and refetch.** After each commit, the server broadcasts a topic such as `{ "t": "bets" }`, and clients refetch what that topic affects. A lost notice costs nothing, because clients refetch everything on reconnect.
- **Game logic is pure TypeScript** (`lib/game`): odds, scoring, settlement, pot split, draws, boosts, phases, auction and resale, all without I/O and unit-tested. SQL handles atomicity and secrecy, not business rules.
- **Time is data.** Betting windows and boosts are timestamps in the database. There is no worker or cron in the game loop.

Security details:

- Identity is name + PIN, with no email or password. Each device gets an anonymous Supabase session created on the server (httpOnly cookie). PINs are hashed, rate-limited (5 attempts, then a 10-minute lock), and the hash column is excluded from the `select` grant.
- Row Level Security is on for every table. Secret data (who cooked which dish, hidden seeds, votes) lives in separate tables and only becomes readable in the phase where it is revealed. RLS tests assert what each role can and cannot read.
- Coins use an append-only ledger with a `balance >= 0` check, row locks (`SELECT … FOR UPDATE`) and idempotency keys on every action that moves coins.
- Photos live in a private bucket and are served through short-lived signed URLs.

The full design is in the [architecture spec](docs/superpowers/specs/2026-10-09-family-battle-architecture-design.md) and the [business rules](docs/regras-de-negocio.md).

## Project layout

```
app/                Next.js routes: participant (e/), TV (tv/), API route handlers
lib/game/           Pure game logic (no I/O)
lib/server/         Server actions, reads, transactions, per domain
lib/db/             Drizzle schema (mirrors the SQL migrations)
lib/realtime/       Broadcast emitter, channel subscription, topic → query map
lib/ui/             Pure view-model helpers for the screens
supabase/           SQL migrations (source of truth), local config, dev seed
tests/              Unit, integration, RLS and UI tests
scripts/            Event bootstrap, admin PIN, rehearsal, dev seeding
docs/               Business rules, spec, decisions, roadmap and every plan
```

## Running locally

Requirements: Node 24 (see `.nvmrc`) and Docker.

```bash
npm install
npm run db:start                      # local Supabase in Docker
cp .env.example .env.local            # fill in with the values from `npx supabase status -o env`
npm run dev:mock -- --fresh           # reset the local DB and create a mock event (code NTAU, admin PIN 111111)
npm run dev
```

Then open `http://localhost:3000/e/NTAU` on a phone-sized window and `http://localhost:3000/tv/NTAU` for the TV.

Quality checks:

```bash
npm run test:run     # ~1,100 tests; integration tests need the local Supabase running
npm run lint
npm run typecheck
```

Running the test suite resets the local database. Use `npm run seed` to recreate the mock data afterwards.

Deploying your own copy is described in [`docs/DEPLOY.md`](docs/DEPLOY.md). Migrations reach the cloud with `supabase db push`, and the production event is created with `npm run event:create:prod`.

## Built with AI

Most of the code was written by AI agents (Kiro and Claude Code), with the developer acting as product owner, architect and reviewer. Every subsystem went through the same loop: brainstorm, written spec, written plan, test-driven implementation, independent review, manual testing, pull request. Some phases ran several agents in parallel on separate git worktrees.

What that looked like in practice, what worked and what didn't: [`docs/ai-development.md`](docs/ai-development.md).

## Status

The event happened and went well. The project is archived as is: it was built for one family and one event (about 15 people), so simplicity and correctness came before scalability. There is no production deployment running.

## License

[MIT](LICENSE)
