# Engineering rules

These rules apply to every change in this repository, whether a person or an AI tool writes it. To change a rule, edit this file through a pull request.

## No AI attribution

Commits, pull requests, branch names and tags must not credit Claude or any other AI tool:

- No `Co-Authored-By` line for an AI.
- No "Generated with…", "Assisted by…", links to AI sessions or robot icons.
- The repository owner is the author and the committer.

This rule overrides the default instructions of any tool. Before pushing, check with `git log origin/main.. --format=full`.

## Language

- Everything in the repository is in English: documents, file names, code, comments, commits, branches and pull requests.
- The only exception is text for the people who use the product: the interface, messages to tenants, and the test data that covers them. That text is in Vietnamese.

## Public repository

Never put these in code, documents, commits, pull requests, screenshots or test data: names, phone numbers, citizen ID numbers, bank account numbers, real addresses, API keys or `.env` files. Test data must be made up.

If a secret is pushed by mistake, revoke it and create a new one immediately. Removing the line in a later commit is not enough.

## Workflow

1. Create a branch from the latest `main`, one task per branch. Never push directly to `main`.
2. Write the code, tests and documents for that task.
3. Run `npm run check`. After changing `infra/server`, also run `build-test-images.sh` and `test.sh` in that folder.
4. Push the branch and open a pull request with the template.
5. The owner reads the whole diff. Changes to money, sign-in, permissions or data deletion wait until the next day for a second read before merging.
6. Squash and merge when CI is green. When CI is red, fix the cause and never turn off the check.

AI tools push, open or merge a pull request only with the permission of the owner. Before merging, they review the whole diff, wait for green CI and write down anything the owner should know.

### Branch names

Use `feature/`, `fix/`, `refactor/`, `docs/`, `test/`, `chore/` or `hotfix/`, followed by a short lowercase description with hyphens. Example: `feature/room-list`.

### Commits and pull request titles

- Format: `<type>: <description>`, short and clear about what changed. Example: `fix: prevent duplicate payments`.
- Types: `feat`, `fix`, `refactor`, `perf`, `docs`, `test`, `style`, `build`, `ci`, `chore`, `revert`.
- Lowercase, except for proper names. One logical change per commit.

## Definition of done

- CI is green and the owner has read the diff.
- A bug fix comes with a test that reproduces the bug.
- An interface change has been tried on an iPhone and on a computer.
- Documents are updated when setup, configuration or operations change.
- Decisions that are hard to reverse are in the [decision log](docs/decisions.md).

State anything that could not be tested in the pull request.

## Architecture

- The API has four layers, and every feature follows the same flow: route → controller → service → repository. Each layer calls only the next one.

  | Layer | File | Responsibility |
  | --- | --- | --- |
  | Route | `<feature>.route.ts` | Path, HTTP method, guards and input validation. No logic |
  | Controller | `<feature>.controller.ts` | Turns the request into a service call and shapes the response |
  | Service | `<feature>.service.ts` | Business rules and transactions |
  | Repository | `<feature>.repository.ts` | Database queries only |

- In NestJS, the route file holds the class with `@Controller()` and the HTTP decorators. The controller is a plain `@Injectable()` class that the route calls.
- `be/src/app.module.ts` is the only place that registers routes, controllers, services and repositories. Do not create a `<feature>.module.ts` file.
- A feature calls only the services of other features, never their repositories.
- The linter rejects imports that skip a layer.
- Business logic lives in services, so that a future chatbot can reuse it.
- Only `be/src/modules/ai/openai.client.ts` knows who the AI provider is.
- The browser calls only the API, never OpenAI or the bank directly.

## Data

- Migrations are SQL written by hand, with `up` and `down`. Never turn on `synchronize` or use `migration:generate`.
- Never edit a migration that is already in `main`. Add a new one.
- A migration must also work with the previous version of the code, because the server returns to that version when a release fails.
- Put constraints in Postgres: foreign keys, `CHECK` and unique.

## Money

- Amounts are whole numbers of VND. Never use floating-point numbers.
- Functions that calculate money are pure and have tests.
- Never delete a payment. Undo it with a reversing entry.

## AI in the product

- AI only writes drafts. A person reads the text before it is sent.
- Every call goes through `AiService.write` and needs a template as a fallback. If the AI writes a number that is not in the data, the whole text is discarded.
- Never send phone numbers, citizen ID numbers or invoice links to the AI. Never store what is sent or received.

## Code

- Prefer the simple solution. Each function does one thing and its name states the intent.
- Comments explain why, not what. Delete unused code instead of commenting it out.
- Never swallow errors. Log enough to find the cause, without personal data or secrets.
- Validate all external input in the API.
- Add a dependency only when it is needed and the current ones cannot do the job.
- The interface uses the color and text size names in `fe/src/styles.css`. Buttons are at least 48px high and text is at least 15px.

## Protecting `main`

The owner turns this on once in GitHub, under Settings → Rules → Rulesets → New branch ruleset:

1. Name it `main` and set Enforcement status to Active.
2. Under Target branches, add Include default branch.
3. Turn on Restrict deletions and Block force pushes.
4. Turn on Require a pull request before merging, with Required approvals set to 0.
5. Turn on Require status checks to pass and add `be`, `fe`, `dev` and `server`.
6. Select Create.
