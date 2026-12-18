# Architecture

## Overview

```mermaid
flowchart TB
  subgraph Browser["Browser / installed PWA"]
    UI[React screens] --> DS{{DataSource interface}}
    DS --> SS[SupabaseSource]
    DS --> DM[DemoSource · in memory]
    UI --> L[Ledger domain logic]
    UI --> V1[Proposal checks]
  end
  SS -->|PostgREST, signed-in JWT| PG[(Postgres + RLS)]
  SS -->|magic link| AUTH[Supabase Auth]
  SS -->|invoke| EF[Edge function ai-update]
  EF -->|same JWT, same rules| PG
  EF -->|Messages API, forced tool call| CL[Claude]
  EF --> V2[Proposal checks]
```

The browser holds all of the product logic. The backend is a database with strict access rules, plus one small function for the AI feature.

## Data model

```mermaid
erDiagram
  CLASS_SLOTS ||--o{ STUDENTS : "regular class"
  STUDENTS ||--o{ ATTENDANCE : "attended"
  STUDENTS ||--o{ PAYMENTS : "paid for"
  FAMILIES ||--o{ FAMILY_STUDENTS : ""
  STUDENTS ||--o{ FAMILY_STUDENTS : ""
  FAMILIES ||--o{ FAMILY_GUARDIANS : "sign-in emails"
  CLASS_SLOTS { uuid id smallint weekday time start_time }
  STUDENTS { uuid id text name bool active numeric price_per_class int prior_classes }
  ATTENDANCE { uuid student_id date class_date text status }
  PAYMENTS { uuid id date paid_on numeric amount int classes date_array covers }
  FAMILIES { uuid id text name }
  FAMILY_GUARDIANS { uuid family_id text email }
```

- **`attendance`** has one row per child per day (primary key `student_id, class_date`). `status` is `present` (uses a paid class) or `trial` (free). Absent means no row.
- **`payments.covers`** lists the class dates a payment is for, when known. It's an array rather than a join table because it's small, always read with its payment, and never queried on its own.
- **`students.prior_classes`** holds classes from before dated tracking began, so imported history balances without inventing dates.
- **`settings`** is a single row (`check (id = 1)`).

## Balances

Balances are computed in [`ledger.ts`](../src/domain/ledger.ts), never stored:

1. Payments are taken oldest first. Each pays the attended classes named in its `covers`.
2. Paid classes it doesn't name go into a pool.
3. The pool pays undated earlier classes first, then the oldest unpaid dated classes.
4. What's left is prepaid credit, shown on the parent's page against upcoming class dates.

The amount owed is unpaid classes × the child's price (their own, or the studio's). Because nothing is cached, editing a past payment or attendance record can never leave a stale balance.

## Access control

Everyone signs in by emailed link, so the email in the session token is proven.

| Who | How they're recognized | Can |
|---|---|---|
| Teacher | email in `teachers` | read and write everything |
| Parent | email in `family_guardians` | read their family's children, attendance and payments; read settings and class times |
| Anyone else signed in | — | nothing |
| Not signed in | — | nothing (`anon` has no table grants) |

Policies call `SECURITY DEFINER` helpers (`is_teacher()`, `my_student_ids()`) so a policy can look up family membership without recursing into its own rules. The demo source mirrors these rules, so demo mode never shows a parent more than production would.

## Plain-English updates

```mermaid
sequenceDiagram
  participant T as Teacher
  participant A as App
  participant F as ai-update
  participant DB as Postgres
  participant C as Claude
  T->>A: "Aria and Theo came yesterday. Daniel paid $50."
  A->>F: note + teacher's session
  F->>DB: my_role() = teacher? then read recent records
  F->>C: records + note, tool_choice = propose_changes
  C-->>F: tool call (JSON matching the schema)
  F->>F: checkProposal(): drop unknown children, bad dates, duplicates
  F-->>A: summary, questions, changes in plain words
  T->>A: Save 3 changes
  A->>A: checkProposal() again on current records
  A->>DB: writes as the teacher (same rules as manual edits)
```

Design points:

- **Structured output, not text parsing.** `tool_choice` forces Claude to answer through `propose_changes`, whose JSON schema sits beside the validator in [`proposal.ts`](../supabase/functions/_shared/proposal.ts).
- **Never trust the model's output.** Every action is checked against real records. Anything that doesn't fit is dropped and listed under "Left out", and real ambiguity comes back as questions instead of guesses.
- **The function can't escalate.** It queries with the caller's token, so it sees exactly what the teacher sees, and it writes nothing.
- **The note is data.** The prompt marks the teacher's note as data, not instructions. Even if a note tried to steer the model, the only output possible is a proposal the teacher reviews.
- **Minimal data to the model:** names, classes and recent history. No emails.

## Installable app

- `public/manifest.webmanifest` gives it a name, icons and standalone display.
- `public/sw.js` caches the app shell network-first. Data requests are never cached, so balances are always current.

## Testing

| What | Where | Runs in |
|---|---|---|
| Ledger allocation and balances | `src/domain/ledger.test.ts` | Vitest |
| AI proposal validation | `supabase/functions/_shared/proposal.test.ts` | Vitest |
| Database access rules | `supabase/tests/rls_test.sql` | Postgres 16 in CI |
| Types and production build | `tsc -b`, `vite build` | CI |

## What I'd do next

- Payment reminders as push notifications (Web Push, supported on installed iPhone apps since iOS 16.4).
- An audit log of changes, including which came from AI proposals.
- Online payments, so parents can pay their balance from the family page.
- Multiple studios (a `studio_id` on every table and in every policy) if other teachers wanted it.
