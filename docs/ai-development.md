# How this was built with AI

Family Battle was built by one developer and AI coding agents, mainly [Kiro](https://kiro.dev) and Claude Code, between October 9 and December 25, 2026. The developer decided what to build, approved every spec and plan, tested by hand and merged every pull request. The agents wrote most of the code, the tests and the docs.

The numbers: 384 commits, 32 pull requests, 16 SQL migrations and about 1,100 tests.

Everything the agents used to stay on track is committed in this repo, in Portuguese. It's the most useful part to read if you're interested in the process.

| File                                                            | What it is                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------- |
| [`AGENTS.md`](../AGENTS.md)                                     | Instructions shared by every agent: workflow, code rules, security rules        |
| [`.kiro/steering/progresso.md`](../.kiro/steering/progresso.md) | Kiro-specific steering that points back to `AGENTS.md`                          |
| [`docs/regras-de-negocio.md`](regras-de-negocio.md)             | Business rules, written before any code                                         |
| [`docs/revisao-geral.md`](revisao-geral.md)                     | Review of the rules and spec before implementation started                      |
| [`docs/superpowers/specs/`](superpowers/specs/)                 | Architecture spec                                                               |
| [`docs/superpowers/DECISOES.md`](superpowers/DECISOES.md)       | Decisions log (D), accepted risks (R) and known bugs (B)                        |
| [`docs/superpowers/ROADMAP.md`](superpowers/ROADMAP.md)         | Progress: current state, plan table and a dated history of every session        |
| [`docs/superpowers/plans/`](superpowers/plans/)                 | One implementation plan per subsystem, with checkboxes ticked as tasks finished |

## The workflow

The project followed the [superpowers](https://github.com/obra/superpowers) skills, which turn good engineering habits into steps an agent must follow.

1. **Brainstorm, then spec.** The business rules and the architecture spec were written and reviewed before any code existed.
2. **One plan per subsystem.** Foundation, game logic, identity, pre-event, event day, auction, TV, deploy. Each plan lists small tasks with exact files, tests and commands, and is approved by the developer before implementation starts.
3. **Test-driven development is mandatory.** Write the test, watch it fail, write the minimum code to pass. The rule is in `AGENTS.md`, so every agent and every tool sees it.
4. **One branch and one pull request per plan.** The developer reviews and tests every PR by hand before merging.
5. **Independent review.** Before each PR, a reviewer agent with a fresh context reads the whole branch and reports Critical, Important and Minor issues. One multi-model review of the event-day plan found 22 issues, including hidden seeds that were readable through a public grant. All the High and Important ones were fixed test-first before merge.
6. **State lives in files, not in the chat.** Every session starts by reading the ROADMAP and continues from the first unchecked box of the active plan. That made it possible to switch tools, survive context limits and pick up a half-finished plan days later.

## Parallel agents

The TV, sponsorship and photos plan (Plan 7) was large, so it ran in waves of parallel workers orchestrated with Orca. Each worker was a Kiro agent in its own git worktree, owning a fixed set of files. A coordinator session dispatched tasks, answered questions and merged the results. In the busiest wave, four workers built the TV auction scene, the closing scene, the sponsors admin and the photo input at the same time.

Rules that made this work:

- **Contracts first.** Shared types and component signatures were committed before dispatch, so parallel workers didn't collide.
- **Clear file ownership.** Shared folders were read-only for workers.
- **No integration tests in workers.** There is one local Postgres, shared by dev and tests, and the test suite resets it. Workers ran pure unit tests, and the coordinator ran the full suite after each merge.

## What went wrong and what we learned

- **A shell update broke orchestration.** A CLI update wrapped every interactive shell in a nested terminal, which swallowed the command that launched each worker agent. Workers came up as empty shells. The root cause was found by comparing timestamps: the wave before the update worked, the one after didn't.
- **The coordinator's inbox is pull-based.** Messages from workers don't interrupt the coordinator mid-turn, so the coordinator has to poll between steps. Workers sat blocked on questions until this was understood.
- **Typecheck and tests don't catch everything.** `next build` caught a Server Component imported from a Client Component that passed every test. The TV scaling used a CSS expression that was invalid and cut the screen outside 1920×1080, which only a manual layout review found.
- **Manual testing finds product bugs.** Several "bugs" reported during testing were correct math with unclear UI. For example, a pari-mutuel odd includes your own bet, so the slip had to explain it. Others were real: the TV's top-3 odds were sorted by highest odd, showing the longshots instead of the favorites.
- **Context limits are real.** Long sessions hit the limit mid-plan. The ROADMAP's "where it stopped" notes are written for the next session, which might be a different tool.

## Security rules for agents

- **No secret goes through an agent.** The developer pasted database URLs, service keys and Pix data straight into Vercel and a local `.env.production.local`. Agents could only write public `NEXT_PUBLIC_*` values.
- **The security model is in `AGENTS.md`:** server authority, no client writes, RLS on every table and no write policies. Agents can't quietly drop these rules, because RLS tests fail when they do.
- **Production is additive only.** Agents never run `db reset` or the seed against the cloud. Migrations reach production only through `supabase db push`.

## Design

The screens were designed first as a single canvas file with every artboard (`Family Battle — Natal 2026.html`, 7 MB). It's too large to give to an agent, so `npm run artboard -- "<title>"` extracts one screen's markup into a readable file. Agents implemented each screen against its artboard.
