# betting-ledger

Personal betting ledger: Next.js (App Router, JavaScript), Tailwind v4, Supabase (Postgres + passkey edge function), deployed on Vercel from `main`.

## Skills

- `ponytail` (`.claude/skills/ponytail`): on every code change. Smallest complete change, reuse what exists.
- `impeccable` (`.claude/skills/impeccable`): on every UI change, including its audit before finishing.

## Commands

- `npm ci`, `npm test` (Vitest, `lib/*.test.js`), then `npm run build` before every push. Do not push a failing build.
- A local build needs `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_KEY`; placeholders are fine for checking the build.
- Money and date logic in `lib/stats.js` and `lib/format.js` changes only with a test. Dates are Sydney time; weeks start on Monday.

## Rules

- Senior-level, simple code: small components, clear names, shared logic in `lib/`, no dead code, no new dependency without a reason.
- Data access goes through `lib/supabase.js`; every table keeps row-level security on. Schema changes go in a new file in `supabase/migrations/`, never by editing an old one.
- Validate input before writing to the database; show errors to the user, never fail silently.
- Never commit secrets. Keys live in Vercel environment variables.
- Never mention AI assistance. Commit as "Aman Chhetri <amanchhetri.aus@gmail.com>".
