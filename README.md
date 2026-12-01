# Growth Cockpit

App owners enter the numbers they already have in **GA4, Google Search Console and Semrush**. Growth Cockpit
interprets them with a rule engine and tells you what to do this week. Premium: an AI growth report (Claude).

**Stack:** Next.js 16 (App Router) · React 19 · TypeScript · Tailwind v4 · shadcn/ui (Base UI) · Recharts ·
Supabase (magic-link Auth + Postgres, RLS) · react-hook-form + zod · Anthropic SDK · Vitest.

## Setup

1. `npm install`
2. Copy `.env.example` to `.env.local` and fill it in.
3. Run `supabase/migrations/0001_init.sql` in your Supabase project (SQL editor or `supabase db push`).
4. Supabase → Authentication:
   - URL configuration: Site URL = your app URL; add `http://localhost:3001/auth/callback` and
     `https://<your-domain>/auth/callback` to Redirect URLs.
   - Providers: only Email (magic link) is used, and it is on by default.
5. `npm run dev` → http://localhost:3001

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Dev server |
| `npm run build` / `npm start` | Production build / server |
| `npm run lint` | ESLint |
| `npm test` | Vitest (rule engine) |
| `npm run seed:demo -- you@example.com` | Creates the ChessVolt demo project for an existing user (needs `SUPABASE_SECRET_KEY`) |

The dashboard and projects page also have a **Load demo data** button that does the same with your session.

## Premium

`profiles.is_premium` can't be changed by users (RLS). Set it by hand:

```sql
update public.profiles set is_premium = true where email = 'someone@example.com';
```

Free users get one AI report (`ai_reports_used`, only incremented via a security-definer function).
Set `AI_MOCK=true` to get a fixed sample report without calling the API.

## Code map

- `lib/metrics/catalog.ts` — every metric: where to find it, what it means, level, conditions. The entry form is generated from it.
- `lib/metrics/derived.ts` — 7-day windows, rates, channel shares, week-over-week changes.
- `lib/rules.ts` + `lib/thresholds.ts` — the rule engine and the weekly focus picker (tests in `lib/rules.test.ts`).
- `lib/ai/` — context builder, prompt, output schema (zod), Claude call, mock, Markdown export.
- `lib/demo.ts` — deterministic 12-week demo data.
- `supabase/migrations/0001_init.sql` — schema, RLS, triggers, upsert function.
