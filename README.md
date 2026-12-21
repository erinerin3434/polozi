# Polozi.mk

Driving-theory exam preparation for North Macedonia: Macedonian (default), Albanian and English.
Next.js 16 (App Router) · TypeScript · Tailwind CSS v4 · Supabase (Postgres, Auth, Storage) · next-intl · Recharts.

> **Content notice.** The questions, exam configuration and intersection scenarios in `supabase/seed.sql` are
> **development content written for testing**. They are flagged `is_dev_seed`, are not official, and must be
> replaced or verified by a qualified instructor before launch. The admin overview warns while any are published.

## Architecture

| Layer | Where |
|---|---|
| Public site (static/ISR, 3 languages) | `src/app/[locale]/(marketing)`, `(auth)` |
| Student app (dynamic, `noindex`) | `src/app/[locale]/app/*` |
| Admin panel (separate root layout, English) | `src/app/admin/*` |
| Locale routing + session refresh + auth redirects | `src/proxy.ts` (Next 16 "proxy", formerly middleware) |
| Server actions | `src/lib/actions/*` |
| Database schema, RLS, RPCs | `supabase/migrations/*` |
| Payment providers | `src/lib/payments/*` (bank transfer, CaSys cPay) |
| Translations | `src/messages/{mk,sq,en}.json` (parity enforced by tests) |

Security model in short:
- **Students never read questions or answers tables.** Questions are served and graded by `SECURITY DEFINER` RPCs, so correct answers are never sent before an answer is submitted (and in exams, not before submission).
- RLS on every table; staff roles are hierarchical (`student < editor < reviewer < admin`) and checked in the database (`has_role`) as well as in server code.
- Only reviewers can approve content; publishing requires approval (DB constraint); editors' edits to approved questions send them back to review.
- Database triggers write an audit log of every staff change.
- Premium is derived from `subscriptions` with an expiry; payments are activated only by an admin confirmation or a verified provider callback (`activate_payment` is callable only with the service-role key, server-side). No card data is ever stored.
- Database rate limits (`check_rate_limit`) on the contact form, question reports, practice/exam starts and payment creation; login and sign-up rely on Supabase Auth's built-in rate limits.

### Readiness score
Shown only after 50 answers. `A` = accuracy over the last 100 answers; `C` = share of topics with ≥10 answers; `E` = average of the last 3 mock exams.
Score = `0.5·A + 0.2·C + 0.3·E` (or `0.7·A + 0.3·C` without exams). High ≥85, medium ≥60. See `src/lib/readiness.ts`.

## Local setup

Requirements: Node 22+, Docker (for the local Supabase stack).

```bash
npm install
npx supabase start            # prints the local URL and keys
cp .env.example .env.local    # fill NEXT_PUBLIC_SUPABASE_URL, publishable key, service-role key (local values)
npm run db:reset              # migrations + DEV seed
npm run seed:users            # local-only test accounts (refuses non-local URLs)
npm run dev
```

Dev accounts (local only): `admin@polozi.test / Polozi-admin-2026`, `reviewer@…/Polozi-review-2026`,
`editor@…/Polozi-editor-2026`, `student@…/Polozi-student-2026`, `premium@…/Polozi-premium-2026`.

## Tests

```bash
npm run lint
npm run typecheck
npm test                      # unit tests (readiness, validation, CSV, CaSys checksum, translation parity)
npm run test:integration      # RLS / RPC / RBAC tests against the local Supabase stack
npm run build && npm start    # then, in another terminal:
node tests/e2e/flows.mjs http://127.0.0.1:3000 ./e2e-screenshots   # Playwright end-to-end flows
```

## Deploy (Vercel + Supabase)

1. Create a Supabase project (EU region). Link and push migrations: `npx supabase link --project-ref …` then `npx supabase db push`.
   **Do not run `seed.sql` in production.** Create categories, exam configuration and content in the admin panel (or import CSV).
2. Supabase Auth settings: Site URL = your domain; add `https://YOUR-DOMAIN/auth/callback` and `/auth/confirm` to redirect URLs;
   enable email confirmations; set minimum password length 8; configure SMTP; update the email templates to link to `/auth/confirm?token_hash={{ .TokenHash }}&type=…`.
3. Create the first admin: sign up normally, then in the SQL editor `update profiles set role = 'admin' where email = '…';`.
4. Vercel: import the repo, set the environment variables from `.env.example` (service-role key **not** `NEXT_PUBLIC_`), deploy.
5. In Admin → Settings set price, limits and bank transfer details; in Admin → Exam setup create and activate a configuration.
