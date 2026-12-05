# IELTS Academy

**Your IELTS journey. Smarter.**

IELTS Academy is a web platform for IELTS Academic and General Training preparation (bands 4.0–9.0). It has these parts:

- Listening, Reading, Writing and Speaking practice.
- Full mock exams.
- AI feedback, unofficial band estimates and an AI tutor (Atlas) in English, Uzbek and Russian.
- Atlas Speak: voice conversations with seven tutor personalities (ElevenLabs voices) that start in Uzbek or Russian and move the learner into English.
- A community where learners share exam stories, tips and questions, with reporting and moderation.
- Vocabulary (spaced repetition) and grammar lessons.
- Personal study plans, progress analytics and gamification.
- An admin panel.

All test content in this repository is original. AI band scores are clearly labelled as **unofficial estimates**.

## Tech stack

| Area | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Turbopack), React 19, TypeScript |
| UI | Tailwind CSS v4, Radix primitives (shadcn-style), Lucide icons, Recharts |
| Forms | React Hook Form + Zod |
| Data / auth / storage | Supabase (Postgres with Row Level Security, Auth, Storage) |
| AI | Google Gemini via `@google/genai` (server-side only) |
| Tests | Vitest (unit + database tests on PGlite), Playwright (E2E) |
| Hosting | Vercel (with Vercel Cron) |

## Quick start (local)

Requirements: Node.js 20.9 or later, and a Supabase project (free tier is fine). A Gemini API key is optional; without one, AI features show as unavailable.

```bash
npm install
cp .env.example .env.local      # then fill in the values
```

1. **Database.** In the Supabase SQL editor, run every file in `supabase/migrations/` in filename order. Then run `supabase/seed.sql` to load the original sample content. If you use the Supabase CLI instead, run `supabase link` and then `supabase db push`.
2. **Auth URLs.** In Supabase, go to Authentication → URL Configuration:
   - Set **Site URL** to `http://localhost:3000`.
   - Add `http://localhost:3000/auth/callback` to the **Redirect URLs**.
3. **Start the app.** Run:

   ```bash
   npm run dev
   ```

4. **Become super admin.** Register an account in the app, put its email in `SUPER_ADMIN_EMAIL`, then run:

   ```bash
   npm run admin:bootstrap
   ```

   Sign out and back in, then open `/admin`.

Without Supabase variables the app still starts. Public pages work, and protected areas redirect to the login page with a "not configured" notice.

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` / `build` / `start` | Develop, build, serve |
| `npm run typecheck` | Generates route types, then `tsc --noEmit` |
| `npm run lint` | ESLint |
| `npm test` | Unit and database tests (Vitest; DB tests run migrations and seed in PGlite) |
| `npm run test:e2e` | Playwright against `next start` (run `npm run build` first; first time: `npx playwright install chromium`) |
| `npm run seed:sql` | Rebuilds `supabase/seed.sql` from `supabase/seed/content/*.mjs` (validates numbering and answer keys) |
| `npm run seed:audio` | Re-synthesises the sample listening audio (Windows only, uses System.Speech) |
| `npm run admin:bootstrap` | Grants `super_admin` to `SUPER_ADMIN_EMAIL` (`-- --revoke <email>` removes it) |

## Project layout

```
src/app/(marketing)     public pages        src/app/dashboard   student area
src/app/(auth)          sign-in flows       src/app/admin       admin panel
src/app/api             route handlers      src/app/exam        full-screen exam runner
src/features/*          domain logic (server actions, services, pure helpers)
src/lib                 auth/session, Supabase clients, AI client, quotas, rate limiting
src/components          UI by area          src/config          plans, XP, labels
supabase/migrations     schema + RLS        supabase/seed       original content source
tests/unit, tests/db, tests/e2e
```

## Security model

- **Authorisation is enforced on the server.** Every page, route handler and server action checks the session. Admin pages return 404 to non-admins, and admin actions re-read roles from the database.
- **Row Level Security everywhere.**
  - Students can only read their own rows.
  - Answer keys live in admin-only tables (`question_answers`, `grammar_answer_keys`) and are never sent before submission.
  - Scores, XP, streaks and roles are written only by server code using the secret key, never by client requests.
- **Roles.** Nobody can make themselves an admin. Only super admins can grant `admin`, and `super_admin` can be granted only by the bootstrap script.
- **Secrets.** The Supabase secret key and the Gemini key live in server-only modules and are never exposed to the browser.
- **AI input handling.** Learner content is wrapped as untrusted data in AI prompts, and a fixed security block is appended to every system prompt.
- **Limits and headers.**
  - Postgres-backed rate limiting and per-plan daily quotas.
  - CSP and other security headers.
  - An audit log of every admin change.

## Payments

Online payment processing is **not connected**. The Free, Pro and Premium plans and their limits are enforced in the app. Admins assign paid plans manually (with an optional end date) in **Admin → Users**. `PAYMENTS_ENABLED` in `src/config/plans.ts` marks where a provider would plug in.

## Deployment

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for step-by-step deployment to Vercel and Supabase.

## Status

See [PROJECT_STATUS.md](PROJECT_STATUS.md) for the phase checklist, verification log and known limitations.
