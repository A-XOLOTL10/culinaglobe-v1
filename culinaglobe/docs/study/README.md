# CulinaGlobe: study guide

These files explain how CulinaGlobe works and why it was built this way: the
design, the data, the algorithms, the security and the process. Each claim
names the file that implements it, so you can open the code and check it.

Read them in order. Each one assumes the previous ones.

| #   | File                                              | What you learn                                                                                      |
| --- | ------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| 01  | [Architecture](01-architecture.md)                | The parts of the system, how they talk, the folder rules, how pages are rendered, the key decisions |
| 02  | [Tech stack](02-tech-stack.md)                    | Every tool and library: where it is used, why, and what it replaced                                 |
| 03  | [Data](03-data.md)                                | Every piece of data: its shape, where it lives, who can read it, how long it is kept                |
| 04  | [Algorithms](04-algorithms.md)                    | The logic behind each feature: formulas, data structures, edge cases                                |
| 05  | [API](05-api.md)                                  | Route handlers, Server Actions, the error format, OpenAPI, outside APIs                             |
| 06  | [Auth, sessions and cookies](06-auth-sessions.md) | Sign-in flows step by step, tokens, cookies, the age check, account deletion, staff access          |
| 07  | [PWA](07-pwa.md)                                  | The installable app: manifest, service worker, install flow, app sign-in gate                       |
| 08  | [SDLC and security](08-sdlc-security.md)          | Each phase of the life cycle: what a security reviewer checks, what this project does and how       |
| 09  | [Interview questions](09-interview-qa.md)         | Questions an interviewer is likely to ask about this project, with answers                          |
| 10  | [How it was built with AI](10-built-with-ai.md)   | What you did, what the AI did, and how to talk about it honestly                                    |

## The project in one paragraph

CulinaGlobe is a recipe website and installable app for popular dishes from
around the world. Anyone can browse recipes, scale servings, convert units,
check allergens and watch tutorial videos. A free account adds saved recipes
and a shopping list that follow you between devices. A personal feed engine is
built and tested but not yet shown on the home page. Health
data (allergies, diets) never leaves the device. It is built with Next.js 16
(React 19, TypeScript) on Vercel, with Supabase for sign-in and the database.

## Numbers to remember

| Fact                                | Value                                                                         |
| ----------------------------------- | ----------------------------------------------------------------------------- |
| Unit and component tests            | 309 in 34 files (Vitest)                                                      |
| Database security tests             | 84 checks over 5 suites, on a real Postgres (PGlite)                          |
| Database tables in use              | 7 (profiles, visit_sessions, activity_events, dish_videos, 3 kitchen tables)  |
| Admin reports (SQL views)           | 7 in a private `admin` schema                                                 |
| Seed catalogue                      | 96 dishes across 8 kitchens; 16 full recipes                                  |
| Outside scripts the browser may run | 2 (Google sign-in, Cloudflare Turnstile), enforced by Content-Security-Policy |
