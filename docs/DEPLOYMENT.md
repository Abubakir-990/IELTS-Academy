# Deploying IELTS Academy (Vercel + Supabase)

This guide takes a fresh checkout to a production deployment. It takes about 30 minutes. You need these accounts:

- **Supabase**, for the database, auth and storage.
- **Vercel**, for hosting and cron.
- **Google AI Studio**, for a Gemini API key. This is optional, but without it the AI features are off.

## 1. Create the Supabase project

1. Create a project at <https://supabase.com/dashboard>. Choose the region closest to your learners.
2. Open **Project Settings → API** and note three values:
   - the **Project URL**,
   - the **publishable** (or anon) key,
   - the **secret** (or service_role) key.
3. Apply the schema. Use **either** option below:
   - **SQL editor:** run each file in `supabase/migrations/` **in filename order**, from `20261205000001_core.sql` to the last file.
   - **CLI:** run `npx supabase link --project-ref <ref>`, then `npx supabase db push`.

   The migrations create every table, RLS policy and database function. They also create the storage buckets `listening-audio` (private), `speaking-recordings` (private) and `question-media` (public).
4. Load the sample content by running `supabase/seed.sql` in the SQL editor. It loads only original content, and you can safely run it again.
5. Configure **Authentication**:
   - **URL Configuration:**
     - Set **Site URL** to `https://your-domain`.
     - Add `https://your-domain/auth/callback` to **Redirect URLs**. Add the `*.vercel.app` preview URL too if you use one.
   - **Providers → Email → Confirm email:** the app works either way (see [Email verification](#email-verification)).
   - **Optional, Google sign-in:**
     1. Enable the Google provider with your Google OAuth client.
     2. In Google Cloud, add Supabase's callback URL to the client.
     3. Set `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=true` in Vercel.
   - **Optional, custom SMTP:** configure it under **Auth → SMTP** so confirmation emails come from your domain. Supabase's built-in sender is rate-limited.

## 2. Deploy to Vercel

1. Import the Git repository in Vercel. Vercel detects the framework as Next.js automatically.
2. Add the environment variables from `.env.example` under **Settings → Environment Variables**:

| Variable | Value | Exposed to browser? |
|---|---|---|
| `NEXT_PUBLIC_SITE_URL` | `https://your-domain` | yes |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase Project URL | yes |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | publishable/anon key | yes (RLS applies) |
| `SUPABASE_SECRET_KEY` | secret/service_role key | **no — server only** |
| `GEMINI_API_KEY` | Google AI Studio key | **no — server only** |
| `GEMINI_MODEL` | optional, default `gemini-3.8-flash` | no |
| `ELEVENLABS_API_KEY` | ElevenLabs key with Text-to-Speech permission (Atlas Speak voices) | **no — server only** |
| `SUPER_ADMIN_EMAIL` | email of the first admin account | no |
| `CRON_SECRET` | random string, e.g. `openssl rand -hex 32` | no |
| `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` | `true` only if Google is configured | yes |

3. Deploy. The build runs `next build`. Pages that depend on a session always render per request.
4. **Cron.** `vercel.json` schedules `/api/cron/daily-reminders` **hourly**, and Vercel sends `CRON_SECRET` automatically.
   - On the **Hobby** plan, Vercel only allows daily cron jobs. Change the schedule to a daily one, for example `"0 15 * * *"`.
   - With a daily schedule, reminders go out once a day to learners past their reminder time.
5. **Function duration.** AI evaluation routes set `maxDuration` to between 60 and 180 seconds. These limits work on Pro, and on Hobby when Fluid compute is enabled (the default for new projects). If evaluations time out, check **Settings → Functions**.

## 3. Create the first super admin

1. Open the deployed site and register with the `SUPER_ADMIN_EMAIL` address. Confirm the email.
2. On a trusted machine with the production values in `.env.local`, run:

   ```bash
   npm run admin:bootstrap
   ```

   It needs only `NEXT_PUBLIC_SUPABASE_URL`, `SUPABASE_SECRET_KEY` and `SUPER_ADMIN_EMAIL`. No password is created or stored.
3. Sign out and back in, then open `/admin`. From **Admin → Users** you can grant the `admin` role to other staff.

## 4. Post-deploy checklist

- [ ] `/`, `/pricing` and `/login` load. `/dashboard` redirects to `/login` when signed out.
- [ ] Register → confirmation email → `/onboarding` → diagnostic → dashboard.
- [ ] A listening test plays its audio. A reading test submits and shows results.
- [ ] A writing submission gets an evaluation, which needs `GEMINI_API_KEY`. Check **Admin → AI → Request log** for errors.
- [ ] A speaking session records audio. This needs HTTPS and microphone permission.
- [ ] **Admin → Overview** shows no "configuration incomplete" warning.
- [ ] Response headers include `Content-Security-Policy` and `Strict-Transport-Security`.

## AI usage limits

The Gemini API **free tier** allows only a small number of requests per day per model (20 for `gemini-3.8-flash` at the time of writing), and that limit is shared by every learner and every AI feature. For real users, enable billing for the Google AI Studio project (pay-as-you-go), or the AI features will start failing once the daily free requests are used up. Errors appear in **Admin → AI → Request log**.

Atlas Speak also uses ElevenLabs characters for every spoken reply. Per-plan daily turn limits are in `src/config/plans.ts` (`atlasVoiceTurnsPerDay`).

## Email verification

The app supports both modes and needs no code change to switch between them.

**Off** (*Confirm email* disabled). Sign-up returns a session, so learners go straight to `/onboarding`. No email is sent. The downsides: anyone can register with an address they don't own, and password-reset emails to a mistyped address never arrive.

**On, with a 6-digit code.** After sign-up, learners land on `/verify-email` and enter the code from the email. Signing in with an unconfirmed account also lands there, and "Send a new code" resends it. To turn it on:

1. **Custom SMTP.** Supabase lets you edit email templates only with custom SMTP. Go to **Authentication → Emails → SMTP Settings**. With Gmail:
   - Create an app password at <https://myaccount.google.com/apppasswords>. This needs 2-step verification.
   - Host `smtp.gmail.com`, port `465`.
   - Username: the Gmail address. Password: the app password.
2. **Template.** In **Authentication → Emails → Confirm signup**, open the **Source** tab and put the code in the body:
   ```html
   <h2>IELTS Academy</h2>
   <p>Your verification code:</p>
   <p style="font-size:28px;font-weight:bold;letter-spacing:6px">{{ .Token }}</p>
   <p>Enter it on the "Verify your email" page.</p>
   ```
   You can keep `{{ .ConfirmationURL }}` as well. The link still works through `/auth/callback`.
3. **Switch on.** Turn **Confirm email** back on under **Authentication → Sign In / Providers → Email**.
4. **Rate limits (optional).** Raise the email rate limit under **Authentication → Rate Limits**.

## Updating

- **Schema changes:** add a new numbered file to `supabase/migrations/` and apply it. Don't edit migrations that have already been applied.
- **Seed content:** edit `supabase/seed/content/*.mjs`, run `npm run seed:sql`, then run the new `supabase/seed.sql`. Existing rows are left untouched (`ON CONFLICT DO NOTHING`), so new items are added.
- **Day-to-day content:** use the admin panel, at **Admin → Tests** and **Admin → Content**.

## Payments

Online payment processing is not connected. Assign Pro or Premium manually in **Admin → Users → Subscription**. To add a payment provider, implement checkout and webhooks that write the `subscriptions` table with the secret key, then set `PAYMENTS_ENABLED` in `src/config/plans.ts`.
