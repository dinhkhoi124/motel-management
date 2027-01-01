# Motel management

[![ci](https://github.com/dinhkhoi124/motel-management/actions/workflows/ci.yml/badge.svg)](https://github.com/dinhkhoi124/motel-management/actions/workflows/ci.yml)

A web app that helps the owner of a boarding house record electricity and water readings, create and send invoices, and see which rooms have paid. It works on phones and computers, with an interface in Vietnamese.

**Status:** the whole flow works on a development computer: rooms and tenants, import from Excel, Word and PDF files, meter readings, invoices, payments, move-out, income and expenses, the overview, the temporary residence list, and drafts of messages. There is no live server yet, so real transfers, OpenAI and iPhones were not tried. See the [roadmap](docs/plan.md).

## Run locally

You need [Docker](https://docs.docker.com/get-docker/) and Node.js 24.

```sh
git clone https://github.com/dinhkhoi124/motel-management.git
cd motel-management
npm run dev
```

Open http://localhost:5370. The app reloads when you edit code in `be/src` or `fe/src`. Stop it with `npm run stop`. The data is kept.

The first time, create an account while it runs. The command shows a temporary password once:

```sh
docker compose -f infra/compose.yaml exec be npm run property:create -- "Test house" "Your name" 0900000370
```

| Service | Address |
| --- | --- |
| Web app | http://localhost:5370 |
| API | http://localhost:8370/api/health |
| PostgreSQL | `localhost:5437`. The user, password and database name are all `motel` |

To turn on AI, copy `infra/.env.example` to `infra/.env`, fill in `OPENAI_API_KEY` and `OPENAI_MODEL`, then start again. Without a key, the app uses its built-in templates.

## Check the code

```sh
npm run setup   # once, installs the dependencies
npm run db      # the API tests need PostgreSQL
npm run check   # lint, type check and tests for the API and the web app
npm run e2e     # browser tests, while npm run dev is running
```

After changing dependencies, run `npm run dev` again so that Docker installs them.

## Structure

| Folder | Contents |
| --- | --- |
| `be/` | API: NestJS, TypeORM, PostgreSQL. The AI code is in `be/src/modules/ai` |
| `fe/` | Web app: React, Vite, Tailwind. Colors and text sizes are in `fe/src/styles.css` |
| `infra/` | Docker for development and the server, and the release, backup and restore scripts |
| `.github/` | CI, deployment, monthly dependency updates |
| `docs/` | [Plan and roadmap](docs/plan.md), [server operations](docs/operations.md), [decision log](docs/decisions.md) |

Engineering rules and workflow: [ENGINEER.md](ENGINEER.md).

## Change the database structure

```sh
cd be
npm run migration:new -- src/database/migrations/name-of-the-change
```

Write the SQL for both `up` and `down`, update the entity to match, then run `npm test`. The tests fail if the entity and the table differ, or if `down` does not undo the change.

`npm run dev` applies new migrations at startup.
