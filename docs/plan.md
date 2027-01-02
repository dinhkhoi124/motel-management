# Plan

## Done

| Part | How it works |
| --- | --- |
| Repository | One repository. `be` and `fe` have their own dependencies. `main` is the reference branch |
| API | NestJS, environment variables checked at startup, JSON logs with cookies hidden, `/api/health` |
| Data | PostgreSQL 17, TypeORM, migrations written by hand |
| Web app | React and Tailwind with the colors and text sizes of the design, and a system check page |
| Accounts | Sign-in by phone number, temporary passwords, each account sees one property, a log of who changed what |
| Rooms | Rooms with their first meter readings, tenants, leases with renewal and end, amounts that one tenant pays every month, prices that start in a chosen month |
| Import | Reads Excel, Word and PDF files in the browser. A person completes and checks the rows, then all of them are saved or none |
| Billing | Meter readings saved while typing, also without a network. Bills for all rooms at once after a check, discounts and corrections |
| Payments | Bills sent one by one through Zalo, a page for the tenant with a VietQR code, transfers from SePay that find their bill by a code, unclear transfers, cash, and taking payments back |
| Move-out | The last bill by days, paid from the deposit together with older debts. A preview comes first, and the whole can be undone |
| Income and expenses | Expenses by month and kind, the price of electricity next to that of the company, money received in a year next to the tax limit |
| Overview | The start page: received, profit, occupied rooms and four charts by month, quarter, year or chosen days |
| Temporary residence | A list of tenants, and an Excel file with the full ID numbers for the police after typing the password again. Each download is recorded |
| AI | `AiService.write` is the single entry point. It calls OpenAI and uses a template when there is no key, the call fails, the AI writes a wrong number or leaves the amount out, or the limit of the day is reached |
| Drafts | Payment reminders, posts for an empty room and a summary of a period, each to read and change before it is sent |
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

M0 is waiting for a server and a domain. The code of M1 to M5 is complete. M3 still needs a real transfer, a real SePay account and a real iPhone. M2 still has to be compared with a month of the paper records, and M4 with one old move-out. M5 has never talked to OpenAI, so about ten real answers must be read first. No real data is entered before M0 is done.

## Later, and why

| Item | Add it when |
| --- | --- |
| Error tracking (Sentry), alerts when the site is down or a backup fails | A server exists in M0 |
| Reading scanned PDF files and photos | The family has such files and the data may be read by an outside service |
| Sample cases to compare AI results | An OpenAI key exists |
| Opening the web app without a network | Somebody reads meters where there is no signal at all |
| Chatbot, `pgvector` | The main flow is stable |

## Working alone

Follow [ENGINEER.md](../ENGINEER.md). The reasons for the main choices are in the [decision log](decisions.md).
