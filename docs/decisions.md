# Design decisions

Short records of the choices that shaped the app, and what I traded off.

## 1. A Progressive Web App, not App Store apps

**Decision:** one web app, installable to the home screen.
**Why:** parents use iPhone and Android. Native apps mean two builds, store review on every change, an Apple developer fee of $99 a year, and parents hunting for it in a store. A PWA is one codebase, updates instantly, and installs from a link.
**Trade-off:** fewer device features. Push notifications work on installed iPhone PWAs only from iOS 16.4.

## 2. Supabase (Postgres) over a spreadsheet backend

**Decision:** Postgres with row-level security and Supabase Auth.
**Why:** privacy between families is the core requirement. Enforcing it in the database means a bug in the UI can't leak another family's data, and it can be tested directly (`supabase/tests/rls_test.sql`). The free plan covers a studio this size.
**Trade-off:** less approachable than a Google Sheet to edit by hand.

## 3. Passwordless email sign-in

**Decision:** parents sign in with a link emailed to them.
**Why:** no passwords to forget or reset. The email doubles as the identity the access rules use, so adding a parent is just adding their email to a family.
**Trade-off:** a parent needs their email on the device. In the first version, parents needed a Claude account to see their page, which was the main reason for rebuilding.

## 4. Balances derived from records, never stored

**Decision:** compute balances from attendance and payments on every read.
**Why:** before any app, I tracked balances by hand, and the totals in my notes didn’t always match what had happened. Deriving them makes the records the single source of truth. A tiny studio has a few hundred rows, so computing it in the browser is instant.
**Trade-off:** at much larger scale this would move into a database view.

## 5. Payments can name the classes they're for

**Decision:** an optional `covers` list on each payment; otherwise pay the oldest unpaid class first.
**Why:** one family paid for a later class before an earlier one. Paying oldest-first, the app showed the later class as unpaid, which wasn’t true. First-in-first-out is still the right default for packages.

## 6. AI proposes, the teacher approves

**Decision:** Claude never writes to the database. It returns a structured proposal, which is validated, shown in plain words, and saved only when the teacher approves.
**Why:** this is money and children's records. The model can misread a date or a name; the validator catches what it can, and the teacher catches the rest. Writing with the teacher's own session means AI changes obey the same rules as manual ones.
**Trade-off:** one extra tap per update.

## 7. Forced tool call with a shared validator

**Decision:** `tool_choice` forces a `propose_changes` call. The JSON schema and the validator live in one plain TypeScript file used by both the Deno function and the browser.
**Why:** no fragile text parsing, and the schema can't drift from the checks. Validating twice also covers records that change between preview and save.

## 8. Storage behind an interface

**Decision:** screens use a `DataSource` interface, with Supabase and in-memory implementations.
**Why:** demo mode runs with no backend, which makes the app easy to show in an interview and to screenshot, and keeps screens free of database code. The demo source applies the same per-family filtering as the database rules.

## 9. Real data stays out of the repository

**Decision:** demo data is made up. Imported records go straight into the database and are git-ignored on the way.
**Why:** these are children's names and their families' payments. The repository is public.
