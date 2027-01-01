# Plan

## Done

| Part | How it works |
| --- | --- |
| Repository | One repository. `be` and `fe` have their own dependencies. `main` is the reference branch |
| API | NestJS, environment variables checked at startup, JSON logs with cookies hidden, `/api/health` |
| Data | PostgreSQL 17, TypeORM, migrations written by hand. The only table so far is `ai_runs`, the log of AI calls |
| Web app | React and Tailwind with the colors and text sizes of the design, and a system check page |
| AI | `AiService.write` is the single entry point. It calls OpenAI and uses a template when there is no key, the call fails, or the AI writes a wrong number |
| Docker | `npm run dev` runs the database, the API and the web app |
| Server | Release script that returns to the previous version on failure, encrypted backups, restore |
| CI | Four parallel jobs: API, web app, development environment, server installation |

## Roadmap

| Milestone | Scope | Done when |
| --- | --- | --- |
| M0 | Server, domain, HTTPS, error tracking, one test transfer received | A real transfer shows in the web app, and a backup has been restored |
| M1 | Sign-in, permissions, rooms, tenants, leases, prices, import of existing files | All rooms are entered, and other accounts cannot read them |
| M2 | Meter readings, charge calculation, invoices | One month matches the paper records exactly |
| M3 | Sending invoices, automatic payment matching, cash | A bank notification sent three times records one payment |
| M4 | Deposits, move-out, income and expenses, temporary residence registration, overview | The figures match an independent calculation |
| M5 | AI payment reminders, room listings, monthly summary | A text with an unknown amount is blocked |

M0 is waiting for a server and a domain. M1 is in progress.

## Later, and why

| Item | Add it when |
| --- | --- |
| Routing, data fetching and interface component libraries | Building the first real screen in M1 |
| Browser tests (Playwright) | The sign-in flow exists in M1 |
| Error tracking (Sentry), alerts when the site is down or a backup fails | A server exists in M0 |
| Request ID on error screens, to find the matching log | Real screens exist in M1 |
| Prompt version in the AI log, and sample cases to compare AI results | Building the AI features in M5 |
| Installing the web app on the home screen, offline entry | Building meter readings in M2 |
| Chatbot, `pgvector` | The main flow is stable |

## Working alone

Follow [ENGINEER.md](../ENGINEER.md). The reasons for the main choices are in the [decision log](decisions.md).
