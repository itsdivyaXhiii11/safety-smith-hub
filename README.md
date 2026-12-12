# Safety Smith Hub (Mine Mithra)

A safety-management platform for coal-mine operations: workers report hazards, track daily
checklists, and view training videos; managers monitor reports, SOS alerts, and analytics.

## Tech Stack

- Vite + React 18 + TypeScript
- Tailwind CSS + shadcn/ui
- Supabase (auth, Postgres, storage)
- TanStack Query

## Getting Started

```sh
git clone <YOUR_GIT_URL>
cd safety-smith-hub
cp .env.example .env   # fill in your Supabase credentials
npm install
npm run dev
```

### Environment variables

See `.env.example`. Never commit a real `.env` — it is git-ignored.
The Supabase anon key in the repo's git history must be considered compromised; rotate it
in the Supabase dashboard before deploying.

## Database setup

Apply the migrations in `supabase/migrations/` (e.g. via the Supabase CLI) to create the
profiles, checklist, hazard-report, SOS, and safety-video tables with RLS policies.

## Features

- Role-based auth: workers and managers (route guards enforced in `src/components/guards.tsx`)
- Daily safety checklists per worker
- Hazard reporting with photo upload, voice notes, geolocation, and a local AI triage
  engine (`src/lib/ai-triage.ts`) that suggests severity, category, and recommended actions
- Manager dashboard: reports, SOS alerts, compliance analytics

## Scripts

- `npm run dev` — start dev server
- `npm run build` — production build
- `npm run lint` — lint
- `npm run preview` — preview production build
