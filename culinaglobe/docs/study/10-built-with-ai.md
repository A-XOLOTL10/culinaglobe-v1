# 10. How CulinaGlobe was built with AI

Files 01 to 09 describe the system as it is. This one describes how it was made.

## 1. The setup

| Part                     | What was used                                                                                                                            |
| ------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| Coding assistant         | Claude Code (Anthropic) inside VS Code, working directly in the repository                                                               |
| Project rules for the AI | `CLAUDE.md` / `AGENTS.md` in the repo: e.g. "This is NOT the Next.js you know — read `node_modules/next/dist/docs/` before writing code" |
| Persistent memory        | Short notes the assistant keeps between sessions: the product vision, how you like to work, "update docs in the same change"             |
| Skills                   | Supabase and Postgres best-practice skills installed in `.claude/skills/`, loaded when database work starts                              |
| Images                   | ChatGPT image generation for dish illustrations, linked automatically by `pnpm images:prepare`                                           |
| Planning documents       | `docs/IDEAS.md` (checklist you approve), `docs/STATUS.md` (what is built and what you must do)                                           |

The first commit, "My First AI dev project", is dated 2026-09-08.

## 2. Who did what

| You (product owner, operator, reviewer)                                                    | The AI assistant (implementer)                                                   |
| ------------------------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Product idea and direction: popular dishes, kitchens, videos, PWA, accounts                | Proposed designs as checklists; wrote the code, tests, migrations and docs       |
| Approved or rejected each idea on the IDEAS.md checklist                                   | Built only ticked items                                                          |
| Created and configured the accounts: Supabase, Google Cloud OAuth, YouTube API key, Vercel | Wrote step-by-step dashboard instructions; never asked for secret values in chat |
| Ran migrations on the live database; ran the scripts; generated images                     | Wrote database tests so migrations were proven before you ran them               |
| Tested in the browser and reported problems ("the 404s are wrong", "no one signs up")      | Diagnosed, fixed, re-ran the full test suite and production build                |
| Set the security rules the AI had to follow                                                | Followed them, and documented each security layer                                |
| Decided when to commit and push                                                            | Committed only when asked                                                        |

## 3. The working loop

```
1. You describe the goal in plain words
2. AI reads the relevant code and the bundled Next.js docs, then proposes a plan or checklist
3. You approve (or change) the plan
4. AI implements: pure logic in lib/ with unit tests → UI → migrations with database tests
5. AI verifies: type check, lint, format, 309 tests, 84 database checks, production build,
   sometimes a curl check against `next start`
6. AI updates STATUS.md, security/video docs and the privacy notice in the same change
7. You check in the browser and dashboards; you commit
```

## 4. Guardrails that made AI output trustworthy

These are the habits to describe when someone asks how you kept AI-written code safe:

1. **Tests as the referee.** Nothing was "done" until tests, the type checker and a
   production build passed. Database rules were tested on a real Postgres engine
   (PGlite), not assumed.
2. **An architecture test** stops the AI (or anyone) importing across layers or
   touching localStorage outside the one allowed module.
3. **Standing security rules** in memory and project files: never print `.env.local`
   values; secrets never get `NEXT_PUBLIC_`; health data never leaves the device; confirm
   before destructive or outward-facing actions; never commit secrets.
4. **Version-correct docs.** Next.js 16 changed many APIs, so the AI had to read the
   docs shipped with the installed version instead of relying on memory.
5. **Small approved steps** via the checklist, instead of large unreviewed changes.
6. **Docs in the same change**, so documentation never drifts from the code.

## 5. Mistakes AI made, and how verification caught them

Being able to name these is valuable: it shows you reviewed the work instead of just accepting it.

| Mistake                                                                              | Caught by                                        | Fix                                                                   |
| ------------------------------------------------------------------------------------ | ------------------------------------------------ | --------------------------------------------------------------------- |
| Missing pages returned HTTP 200 ("soft 404")                                         | Checking status codes on a production build      | Per-route loading files, `dynamicParams = false`, layout `notFound()` |
| The staff page was built as a static page, which would have baked in a permanent 404 | Reading the build output (○ static vs ƒ dynamic) | `await connection()` to force request-time rendering                  |
| The image matcher nearly linked "Ghanaian Jollof" to "Tandoori Chicken"              | Running it on the real ChatGPT file names        | Penalty when a file names a different kitchen; refuse close calls     |
| The video finder rejected popular videos because it required the full long dish name | Reviewing the candidate counts                   | Match on identifying words only; ignore generic words                 |
| A test kept checking the old event list after the database allowed new types         | The full test run                                | Test now reads the migration that defines the current rule            |
| JSON-LD on recipe pages did not escape `<`                                           | Reviewing the code while writing these docs      | Escape `<` as `<`, as the Next.js guide recommends                    |
| A wrong icon name in a notification                                                  | Type check                                       | Corrected to the defined name                                         |

## 6. How to talk about it honestly

Interviewers increasingly expect AI use, and they test understanding. A strong answer:

> "I built CulinaGlobe as the product owner and lead, using Claude Code as my
> implementation partner. I defined the features, approved each design, set the security
> constraints, configured Supabase, Google OAuth and Vercel myself, and verified every
> change through tests and production builds. The AI wrote most of the code. I made sure
> I understand all of it: for example, I can explain why time-on-site is clamped in SQL,
> why the health profile never leaves the device, and how PKCE protects the sign-in
> redirect."

Things to avoid:

- Claiming you typed every line from scratch: one follow-up question about a detail exposes it.
- Saying "the AI did it" without being able to explain the design.

Things that make you stand out:

- Knowing the **trade-offs** (static vs dynamic, CSP nonces, per-instance rate limits).
- Knowing the **gaps** (Next.js upgrade, monitoring, `test:db` in CI) and their order of priority.
- Showing **verification discipline**: the table in §5.

## 7. Skills you exercised

Product thinking and prioritisation · requirements written as checklists · cloud setup
(Supabase, Google Cloud, Vercel, YouTube API) · reading and running database migrations ·
testing and reading test output · privacy and compliance reasoning (GDPR, NDPA, Google
Limited Use) · directing and reviewing an AI coding agent · Git workflow.

## 8. Study plan

1. Read 01 and draw the architecture diagram from memory.
2. Read 06 and trace one Google sign-in through the code: `SignInPanel.tsx` → `/auth/callback/route.ts` → `supabaseServer.ts` → `proxy.ts`.
3. Read 04 §1, §7 and §9, open the files and run their tests: `pnpm test src/lib/scaling`.
4. Read one migration line by line (`20261203010000_user_kitchen.sql`) and its test.
5. Practise the answers in 09 aloud, without notes.
6. Fix one gap yourself (e.g. add `pnpm test:db` to `.github/workflows/ci.yml`) to show
   you can work on the code, not just describe it.
