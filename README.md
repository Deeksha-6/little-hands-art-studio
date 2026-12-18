# Little Hands Art Studio

Attendance, payments and family pages for a small after-school art studio, with plain-English updates powered by Claude.

I run Little Hands Art Studio on my own: about a dozen children across Tuesday and Thursday classes, paying per class or in packages, by Zelle, Venmo or cash. I was tracking it in notes and spreadsheets, and parents kept asking what they owed. This app replaced that.

- **For me (the teacher):** take attendance in two taps, record payments, and see who owes what. Or type *"Aria and Theo came yesterday. Daniel paid $50 by Zelle."* and approve the changes Claude proposes.
- **For parents:** sign in with an emailed link and see only their own children: what's due and for which classes, the next class dates, and their payment history.
- **On phones:** it installs to the home screen like an app (a Progressive Web App), on iPhone and Android, with no app store fees.

| Teacher, desktop | Parent, phone (dark mode) |
|---|---|
| ![Teacher view](docs/screenshots/teacher-desktop.png) | ![Parent view](docs/screenshots/parent-phone-dark.png) |

*Screenshots use made-up demo families.*

## Try it

```bash
npm install
npm run dev:demo        # demo mode: made-up families, no backend needed
```

Open the printed address and choose to sign in as the teacher or as a parent.

## How it's built

| Layer | Choice |
|---|---|
| App | React 19 + TypeScript, built with Vite, installable as a PWA (manifest + service worker) |
| Data and sign-in | Supabase: Postgres with row-level security, passwordless email sign-in |
| AI updates | Supabase Edge Function (Deno) calling Claude with a forced tool call; every proposal is validated before the teacher sees it |
| Hosting | Any static host (Vercel or Netlify) |
| Checks | Vitest unit tests, SQL access-rule tests, GitHub Actions |

```mermaid
flowchart LR
  T[Teacher's phone] -->|signed-in requests| DB[(Postgres + row-level security)]
  P[Parent's phone] -->|read only| DB
  T -->|"note: 'Aria came yesterday…'"| F[Edge function ai-update]
  F -->|reads records as the teacher| DB
  F -->|tool call| C[Claude]
  F -->|checked proposal| T
  T -->|approves → writes| DB
```

More detail: **[Architecture](docs/architecture.md)** · **[Design decisions](docs/decisions.md)** · **[Setup guide](docs/setup.md)**

### Things worth a look

- **Balances are derived, never stored.** [`src/domain/ledger.ts`](src/domain/ledger.ts) works out which classes each payment paid for from attendance and payments, so a balance can't drift from its records. A payment can name the classes it's for; otherwise it pays the oldest unpaid class first, and leftovers become prepaid credit.
- **Parents can only ever see their own children,** enforced in the database, not the UI. [`supabase/migrations/0001_init.sql`](supabase/migrations/0001_init.sql) has the rules; [`supabase/tests/rls_test.sql`](supabase/tests/rls_test.sql) proves them against real Postgres in CI.
- **The AI proposes; the teacher decides.** Claude must answer through a JSON-schema tool. [`proposal.ts`](supabase/functions/_shared/proposal.ts) checks every proposed change against the real records (unknown children, impossible or future dates, duplicates, out-of-range amounts) on the server, and again in the browser before saving. Nothing is written without the teacher's approval, and writes go through the same database rules as manual edits.
- **One validator, two runtimes.** The same TypeScript file runs in the Deno edge function and the browser.
- **Swappable storage.** Screens talk to a `DataSource` interface. `SupabaseSource` is production; `DemoSource` mirrors the same access rules in memory, which is how demo mode works with no backend.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Run against your Supabase project (needs `.env.local`) |
| `npm run dev:demo` | Run with made-up demo data |
| `npm test` | Unit tests for the ledger and the AI proposal checks |
| `npm run typecheck` | TypeScript |
| `scripts/test-rls.sh` | Access-rule tests against a local Postgres |
| `npm run import:ledger -- data/ledger-export.json > import.sql` | Move records from the first version of the app |

## Background

The first version was a single-page app I built with Claude inside claude.ai. It worked, but parents needed a Claude account to see their page, and I wanted something I fully own. This version keeps the same ideas (derived balances, per-family privacy, plain-English updates) on a standard stack I host myself.
