# Job Board

A job board that tracks tech companies hiring in Australia. It reads 50 companies' public job feeds every day, keeps only the Australian roles, and shows what is new, changed or closed. The jobs page lists internships and grad roles only; `src/lib/early.ts` holds that rule.

**Built with:** Next.js, TypeScript, Tailwind CSS, Supabase (Postgres), GitHub Actions and Vercel.

## What it does

- **Collects jobs daily** from three hiring systems (Greenhouse, Lever and Ashby), turning three different formats into one.
- **Adds a company from its name or careers link.** It works out which hiring system the company uses and shows sample jobs to confirm before saving.
- **Searches** open roles by title, city and company.

Planned next: an application tracker, matching each job to my resume, and suggesting which of my projects to feature.

## How it works

```
GitHub Actions (daily) -> company job feeds -> Supabase -> Next.js app on Vercel
```

Some decisions worth a look:

- **A bad feed never wipes good data.** A job closes only after a successful check no longer lists it, and a board that suddenly lists nothing needs a second empty check. See `src/lib/collect.ts`.
- **Locations are messy.** "Perth, Scotland" and "Sydney, Nova Scotia" are not Australian jobs. See `src/lib/ats/location.ts`.
- **Access is enforced in the database.** Row-level security limits every read and write to the owner's account, and the tests run the real migration. See `supabase/migrations`.
- **Careers links are checked before fetching**, so the server can't be pointed at private network addresses. See `src/lib/ats/detect.ts`.

## Set up your own

1. **Database:** create a project in [Supabase](https://supabase.com/dashboard). In its SQL editor, run the contents of `supabase/migrations/0001_init.sql`.
2. **Your login:** in Supabase under Authentication, add a user with your email and a password, and turn off new sign-ups. Then run `insert into allowed_users values ('you@example.com');` in the SQL editor with that email. Any other account sees nothing.
3. **Daily check:** in this GitHub repository, open Settings > Secrets and variables > Actions. Add `SUPABASE_URL` (the project URL) and `SUPABASE_SECRET_KEY` (a secret key from Supabase's API keys page). Then open the Actions tab and run "Daily job check" once. The first run loads 50 companies.
4. **Web app:** import this repository in [Vercel](https://vercel.com/new). Add `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, then deploy. Never give Vercel the secret key.

## Work on it from your computer

Copy `.env.example` to `.env.local`, fill in the two `NEXT_PUBLIC_` values, then run `npm install` and `npm run dev`. It uses the same cloud database.

## How it behaves

- **Hiring systems:** it reads Greenhouse, Lever and Ashby so far.
- **Closed jobs:** a job closes when the company stops listing it. If a feed fails, nothing closes. If a board suddenly lists nothing, jobs stay open until a second empty check.
- **Left out:** "Remote, APAC" jobs that don't name Australia.
- **Companies:** `data/companies.json` loads only when the company list is empty. After that you manage the list in the app.

## Commands

`npm test`, `npm run lint`, `npm run build`, and `npm run collect`, which needs `SUPABASE_URL` and `SUPABASE_SECRET_KEY` in the environment.
