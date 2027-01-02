# Decision log

Choices that are hard to reverse, or whose reasons are easy to forget. Add new entries at the top. To change a decision, add a new entry that says which one it replaces, and keep the old entry.

Template:

```md
## YYYY-MM-DD: Title

- **Decision:** …
- **Reason:** …
- **Trade-off:** …
```

## 2027-01-02: Money that arrives after the tenant left is given back by a person

- **Decision:** it is shown as a task until somebody says that it went back. That adds an entry of the kind `refund` below zero, which can be undone. The app never sends money itself.
- **Reason:** there is no next bill that could use it, and it would otherwise count as income for ever.
- **Trade-off:** nothing proves that the tenant got it.

## 2027-01-02: ID numbers are deleted twelve months after the tenant left

- **Decision:** the API checks once a day and deletes the encrypted number, its last four digits and the time of the consent. The audit log keeps that it happened, without a user.
- **Reason:** the number is only needed to register a tenant who lives there, and what is not kept cannot leak.
- **Trade-off:** the number cannot be brought back, also when a move-out is undone after a year. Backups still hold it until they expire.

## 2027-01-02: Rent in advance, everything else afterwards

- **Decision:** the bill of a month holds the rent of that month, and electricity, water, trash and internet of the month before. It is due on the 5th, or five days after it is made when that is later. A new tenant gets a bill with the rent for the days that are left. Who leaves gets the rent for the other days back with the last bill, which is the one of the next month. This replaces "rent is paid after living" in "A bill never changes".
- **Reason:** the owner collects this way, and tenants know it from other houses.
- **Trade-off:** the last bill can be below zero. Money that goes back pays older debts first, with two entries of the kind `offset` that add up to zero. Income and use in the overview count by the month of the bill, so the use shown for a month is the use of the month before.

## 2027-01-02: The AI copies numbers and never works them out

- **Decision:** the API works out every number, also each difference, and the AI gets them as finished texts. An answer with another number, or without the amount to pay, is thrown away for the template. Links are a placeholder that the web app fills in.
- **Reason:** a wrong amount in a message costs trust. Without a key the same buttons still work.
- **Trade-off:** a sentence with right numbers and a wrong meaning is not noticed, so a person reads every text.

## 2027-01-02: The file with full ID numbers asks for the password

- **Decision:** any account of the house can download the list of tenants for the police, but types its password again. The number of tries is limited, each download is recorded, and the browser builds the file.
- **Reason:** registering tenants is a duty of the family, and a phone that lies around signed in must not give away all ID numbers.
- **Trade-off:** the file itself is not protected once it is on a device. The page asks to delete it.

## 2027-01-02: One function adds up all figures

- **Decision:** the `overview` module reads the tables of other features itself, and `summarize` is the only function that adds up income. A month counts by the month of the bill or expense, and chosen days count by the day the money moved.
- **Reason:** sums across features would otherwise need a query in each of them, and two places that add up would differ one day. A test compares the result with SQL that shares no code with it.
- **Trade-off:** this module depends on the tables of others, so a migration of them must check its queries. It only reads.

## 2027-01-02: The deposit pays the last bills, and a preview is the real thing

- **Decision:** moving out ends the lease, makes the missing bills and pays them from the deposit in one transaction. The preview runs the same code and rolls it back. A move-out can be undone as a whole until somebody else moves in.
- **Reason:** two separate calculations would differ one day, and a wrong date must not need help from a developer.
- **Trade-off:** the preview locks the room for a moment, and parts of a move-out cannot be undone alone.

## 2027-01-02: Random payment codes, and money is never guessed

- **Decision:** each bill has a random code of fixed length with a check character, such as `NTK7M4QXR3`. Only a code records a transfer. Everything else waits for a person. Payments are never deleted, and what was paid too much becomes a line of the next bill.
- **Reason:** room names differ in length and change, and a match by amount would sooner or later pay the bill of a neighbour.
- **Trade-off:** the code does not say which room it is for, and tenants who type their own text create work.

## 2027-01-02: The page of the tenant is plain HTML from the API

- **Decision:** `/h/<token>` with 128 random bits, no name, no phone number, and a QR code that the API draws itself. The address is hidden in the log.
- **Reason:** it opens fast inside Zalo, works without the web app, and no QR website learns who pays what.
- **Trade-off:** anyone who gets the link sees the amounts of that bill, and some texts exist twice.

## 2027-01-02: A bill never changes

- **Decision:** a discount, an extra charge or a wrong number voids the bill and makes a new one that points to it. Rent is paid after living, a part month counts the first and the last day, and the total is rounded to 1,000 VND with a line for the difference.
- **Reason:** what the tenant saw stays traceable, and the total always equals the lines.
- **Trade-off:** several rows for one month, and every query has to leave out the voided ones. The family still has to confirm the rules for the part month and the rounding.

## 2027-01-02: Typed meter numbers wait on the device

- **Decision:** numbers go to the local storage of the browser first and then to the API, with a revision that catches two devices typing different numbers. No full offline mode.
- **Reason:** the signal in the corridors is weak, and reading 20 meters twice is worse than any conflict.
- **Trade-off:** numbers that were not sent are lost when the data of the browser is cleared.

## 2027-01-02: Imported files are read in the browser

- **Decision:** Excel, Word and PDF files are opened in the browser and never uploaded. Only the rows that a person checked are sent to the API. No AI reads them.
- **Reason:** the files hold phone numbers and citizen ID numbers of tenants, and a file that never arrives cannot leak or be kept by mistake.
- **Trade-off:** scanned PDF files and photos cannot be read, and the person may have to choose the right columns.

## 2027-01-02: Citizen ID numbers are encrypted by the API

- **Decision:** AES-256-GCM with a key from `ID_NUMBER_KEY`. Pages show the last four digits only, and the number is stored only with the consent of the tenant.
- **Reason:** a copy of the database or a backup alone does not reveal the numbers.
- **Trade-off:** losing the key loses the numbers, and the database cannot search by them.

## 2027-01-02: Sessions in the database, passwords with the built-in Argon2id

- **Decision:** a random token in an `HttpOnly` cookie, with only its hash in the database. Passwords use the Argon2id of Node, without another dependency. Every route is closed unless it is marked `@Public()`.
- **Reason:** losing a phone must be solved by ending its session at once, which a self-contained token such as a JWT cannot do.
- **Trade-off:** one more query per request, and the hashing code is ours to keep up to date.

## 2027-01-01: Four API layers, registered in one place

- **Decision:** every feature has a route, a controller, a service and a repository. Only `app.module.ts` registers them.
- **Reason:** each file has one clear job, and there is a single place to see what the API contains.
- **Trade-off:** one more file per feature than usual in NestJS, and `app.module.ts` grows with the API.

## 2027-01-01: English in the repository, Vietnamese in the product

- **Decision:** documents, code and pull requests are in English. The interface and messages to tenants are in Vietnamese.
- **Reason:** one language for all engineering work, while the people who use the product read Vietnamese.
- **Trade-off:** terms must be translated consistently between the two.

## 2027-01-01: Only `main` and short-lived branches

- **Decision:** no `dev` branch and no staging environment.
- **Reason:** one person works on the project, so an extra branch only adds merging.
- **Trade-off:** CI has to catch problems before they reach `main`.

## 2027-01-01: Self-managed PostgreSQL instead of Supabase

- **Decision:** PostgreSQL, NestJS and TypeORM, with migrations written by hand.
- **Reason:** full control of the database structure and no dependence on one platform.
- **Trade-off:** sign-in, backups and server updates are our own work.

## 2027-01-01: AI only writes drafts

- **Decision:** OpenAI sits behind its own layer, and there is always a template as a fallback.
- **Reason:** AI can get an amount wrong, and the product must keep working when the AI fails.
- **Trade-off:** a person has to read each text before sending it.

## 2027-01-01: Manual deployment

- **Decision:** the owner starts each deployment in GitHub. A failed release returns to the previous version.
- **Reason:** the owner picks the time and avoids busy hours.
- **Trade-off:** merging code does not update the live product.
