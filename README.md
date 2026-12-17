# Our Little World ❤️ — عالمنا الصغير

A private, real-time, two-player game for **Mahmoud & Maryoma** to discover each other: ten conversation games, a shared discovery journal, a daily moment, love notes, a timeline and a dreams list. Arabic (RTL, Egyptian dialect) by default, with English.

➡️ **Setup steps (Arabic): [SETUP.md](SETUP.md)**

## Architecture

| Part | Choice | Why |
|---|---|---|
| Frontend | React 18 + Vite, plain CSS | Static build, fast on phones, hosts anywhere |
| Backend | Supabase (Postgres + Auth + Realtime) | Free tier, real-time, row-level security in the database |
| Identity | Supabase **anonymous sign-in** per device + a private seat key | No email/password; refresh keeps you signed in |
| Sync | Realtime channel per room: presence (online), broadcast (typing, hearts, “I answered”), Postgres changes (RLS-filtered); polling fallback + auto rebuild | Survives refreshes, sleep and network drops |
| Hosting | GitHub Pages via Actions (`.github/workflows/deploy.yml`) | Free, HTTPS |

### Security model (enforced in Postgres, not in the browser)
- A room has exactly two seats (`members` primary key = room + player). The 8-character code (32⁸ ≈ 10¹² combinations) only claims an **empty** seat; once both are taken, nobody else can join.
- Every table has RLS: only the two members can read anything.
- **Simultaneous reveal:** an answer is readable by the partner only after *both* answers for that round exist (`answers_read` policy + `round_count()`). Answers lock after the reveal. `round_status()` reveals *who* answered, never the content.
- You can only write as yourself; you can only edit/delete your own entries.
- **Consent:** a discovery saved about your partner stays `pending` until they approve it (`subject_action()`).
- Moving to a new phone uses a private seat key (stored hashed with SHA-256).
- Only the public anon/publishable key is in the client. Never put the `service_role`/secret key in `config.js`.

### Content
`src/data/g1..g10.json` — **1,021** original questions (≥100 per game), each with an English translation, organized in 5 progressive levels. Gender-aware Arabic templates: `{masc|fem}` follows the reader, `[masc|fem]` follows the partner, `{P}` is the partner's name. `extras.json` holds follow-ups by topic, discussion prompts, surprise-box cards, compliments, moods and “open when…” labels.

## Run locally
```bash
npm install
npx supabase start                    # local Supabase in Docker (anonymous sign-ins are enabled in supabase/config.jsonc)
psql postgresql://postgres:postgres@127.0.0.1:54322/postgres -f supabase/schema.sql
# put the local URL + anon key in public/config.js, then:
npm run dev
```
Tip: open a second tab with `?p=2` to play as the other person on the same computer.

## Tests
- `SB_KEY=<anon key> npm run test:db` — 29 checks against a real Supabase: room limits, outsiders, private answers, reveal, locking, consent, seat moving, realtime.
- `npm run build && npx vite preview` then `npm run test:e2e` — two separate browser sessions play every game end-to-end (43 checks), including offline/reconnect.
