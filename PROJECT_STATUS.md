# IELTS Academy — Project Status

_Last updated: 2026-12-05 — all 10 phases complete_

## Stack decisions
- Next.js 16.5 (App Router, Turbopack), React 19.3, TypeScript, Tailwind v4, Radix (`radix-ui`) primitives in shadcn style (`src/components/ui`).
- `cacheComponents` **disabled** (per-user dynamic app; see next.config.ts comment). `middleware` is now `src/proxy.ts`.
- Supabase (Postgres + Auth + Storage) via `@supabase/ssr` 0.12; `getClaims()` for verified sessions.
- Gemini via `@google/genai` 3.7, default model `gemini-3.8-flash` (env `GEMINI_MODEL`, overridable in admin).
- Tests: Vitest (unit + DB tests on PGlite with Supabase auth/storage stubs), Playwright (E2E).

## Phase checklist
- [x] Phase 1: init, design system, DB migrations (0001–0006), auth, landing + marketing pages
- [x] Phase 2: onboarding (wizard + diagnostic), dashboard shell + overview
- [x] Phase 3: test engine (listening/reading/full mock), exam runner, results review, seed content + audio
- [x] Phase 4: writing (list, editor with timer/autosave/version history, AI evaluation view, retry) + speaking (AI examiner sessions, recording upload, transcription, evaluation, playback)
- [x] Phase 5: Atlas tutor (streaming, EN/UZ/RU, conversation history rename/delete, learner context, quota) + safe Markdown renderer
- [x] Phase 6: vocabulary (SM-2 flashcards, quiz, favourites, custom lists, AI explain; XP from server-recorded reviews, capped 100/day), grammar (11 lessons, server-graded quiz with hidden keys, AI mistake explanations; XP once per lesson per 24 h), study-plan page (day-by-day tasks, weekly goals, reschedule missed, regenerate)
- [x] Phase 7: /dashboard/progress (band trend, daily/monthly activity, question-type accuracy, criteria averages, vocabulary, focus areas, results history; detailed sections gated by plan `fullAnalytics`), /dashboard/achievements (level, streak, badges with progress, XP log), /dashboard/notifications (filter, mark read, delete), /dashboard/settings (profile, preferences incl. tutor/explanation language + timezone + notification toggles, password change with current-password check, subscription view, account deletion), hourly reminder cron `/api/cron/daily-reminders` (CRON_SECRET)
- [x] Phase 8: admin panel — overview stats (admin_platform_stats), users (search/filter, suspend with reason, grant/revoke admin [super admin only], manual plan with end date), tests (create/edit/publish with readiness checks/archive/delete, sections, JSON section editor validated against the seed format and saved atomically via admin_replace_section_content, answer-key corrections, audio upload to private bucket + transcript, writing prompt linking; structure locked once attempts exist), content CRUD (writing prompts with visual JSON, speaking topics, vocabulary, grammar lessons with separate answer keys; delete refused when students have used an item), announcements (publish → one notification per student + overview banner), AI settings/prompt overrides (super admin) + usage + request log, contact inbox, audit log (migration 0008). Super-admin bootstrap: `npm run admin:bootstrap` (SUPER_ADMIN_EMAIL; no passwords).
- [x] Phase 9: security review — every API route authenticates (requireApiViewer / cron Bearer secret, timing-safe), every server action checks the session (public auth/contact actions are rate-limited by IP), admin actions re-check roles from the DB, no service-role/AI secrets in client bundles, single JSON-LD sink escaped, CSP added (frame-ancestors/object-src none, Supabase-only external origin), rate limits added to attempt submit/advance. Playwright E2E (desktop + mobile): public pages render with an h1 and no console errors, 404s, security headers, register validation, honest not-configured login, protected-route redirects, anonymous API 401s.
- [x] Phase 10: sitemap.xml, robots.txt, Open Graph image, web manifest, icon, README, .env.example, docs/DEPLOYMENT.md, final verification

## Commands
- `npm run dev` · `npm run typecheck` · `npm run lint` · `npm test` · `npm run test:e2e` · `npm run build`
- `npm run seed:audio` (Windows only; synthesises listening MP3s into public/audio/seed) · `npm run seed:sql` (regenerates supabase/seed.sql from supabase/seed/content)

## Seed content (all original)
- Tests: Listening Practice 1, Academic Reading Practice 1, General Reading Practice 1, Academic Full Mock 1 (Listening Test 2 + Academic Reading Test 2 + writing), General Full Mock 1 (Listening Test 2 + General Reading 1 + writing). 280 questions with answer keys and explanations.
- Known limitation: General Full Mock 1 reuses the General Reading Practice 1 texts; both full mocks share Listening Test 2.
- Listening audio is synthetic speech (Windows System.Speech, one English voice, speakers distinguished by pitch). Replace with human recordings via the admin panel when available.
- 22 writing prompt rows (Academic Task 1 for all 6 visual types, 6 Task 2 prompts on both tracks, 4 GT letters); Task 1 data is about fictional places.
- 26 speaking topics, 100 vocabulary items (EN/UZ/RU), 11 grammar lessons (EN/UZ) with separate answer keys, 13 achievements.
- Tests: `tests/db/seed.test.ts` (loads seed in PGlite, checks RLS hides keys, idempotency) and `tests/unit/seed-content.test.ts` (answer keys within word limits).

## Verification log
- Phase 3: typecheck ✓, lint ✓ (0 problems), vitest 84/84 ✓.
- Phase 4–5: typecheck ✓, lint ✓, vitest 93/93 ✓ (adds speaking-flow and markdown tests).
- Phase 10 (final): typecheck ✓, lint ✓ (0 problems), vitest 126/126 ✓, `next build` ✓, Playwright 52/52 ✓ (desktop + mobile; adds sitemap/robots/OG/manifest checks). OG image rendered and inspected.
- Phase 9: lint ✓, vitest 126/126 ✓, `next build` ✓, Playwright 46/46 ✓ (run against `next start` without Supabase env). Fixed: five marketing pages (features, pricing, about, contact, faq) had no <h1>.
- Phase 8: typecheck ✓, lint ✓, vitest 126/126 ✓ (adds section-content format tests run against all seed sections, admin schema tests, plan-expiry tests, DB tests for atomic section replace + audit log RLS), `next build` ✓. Fixed: (1) authenticated pages were prerendered as static when Supabase env was absent at build → `connection()` in getSessionUser; (2) subscription `current_period_end` was ignored → `effectivePlan()` used by session and evaluators; (3) ambiguous PostgREST embeds (user_roles/subscriptions have two FKs to profiles) → explicit FK names.
- Phase 7: typecheck ✓, lint ✓, vitest 111/111 ✓ (adds settings-validation, reminder scheduling and 2 RLS tests). Fixed: notifications DELETE privilege was revoked despite a delete-own policy → migration 0007.
- Phase 6: typecheck ✓, lint ✓, vitest 101/101 ✓ (adds SM-2 and grammar-grading tests). Dead-link scan: only Phase 7–8 routes outstanding.
- Not verified at runtime: authenticated pages and AI calls. This machine has no Supabase project, Docker or Gemini key. DB logic is covered by PGlite tests; pages are covered by typecheck and the production build.

## Known limitations
- vercel.json schedules the reminder cron hourly. Vercel Hobby only allows daily crons; on Hobby change the schedule to daily (reminders then fire once a day for anyone past their reminder time).

## Not verified on this machine (needs real credentials)
No Supabase project, Docker or Gemini key was available while building, so the following were **not** exercised end to end:
- Signing in, onboarding and every authenticated page against a live Supabase project. DB logic, RLS and seed data were tested on PGlite; the pages typecheck and build.
- Gemini calls: writing/speaking evaluation, transcription, examiner follow-ups, Atlas tutor, assistants and coach notes. Request/response schemas and fallbacks are unit-tested; real model output is not.
- Storage uploads (speaking recordings, admin audio) and Vercel Cron delivery.
- The production deployment itself. No deployment credentials were provided, so docs/DEPLOYMENT.md gives the exact steps.

## Next steps (after deployment)
1. Follow docs/DEPLOYMENT.md, then run its post-deploy checklist.
2. Replace the synthetic listening audio with human recordings via Admin → Tests.
3. Add more original tests (only 2 full mocks ship; they share Listening Test 2).
4. Connect a payment provider when ready (see README → Payments).
