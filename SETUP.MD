# EchoHer — setup checklist (finish before Dec 5)

**Rule from the organizers: prepare everything, but write no code before the event.** Accounts, keys, designs, content, audio and prompt text are fine. An empty GitHub repo and an empty Neon database are fine; the app itself starts at 10:15 on Dec 5.

## 1. Decisions

- **Database: Neon.** It works with Vercel Hobby, fits Drizzle and Better Auth well, and plain Postgres keeps us portable for hosting in Ethiopia later. We don't need Supabase's realtime (we poll). Create it through the **Vercel Marketplace → Neon** integration so `DATABASE_URL` is added to Vercel automatically.
- **AI: OpenRouter for thinking, Addis AI for listening.** OpenRouter ($7 credit) runs the listener, triage, story cleaning and moderation, with a fallback model. A personal free Gemini key is the emergency backup. Addis AI generates Amharic and Afaan Oromo audio ahead of time.
- **Voice:** listening (pre-generated audio) is in the MVP. A "read aloud" button is a stretch goal. Voice conversation with the AI is roadmap only.
- **Hosting: Vercel.** If teammates' commits don't deploy on Hobby, start the Pro trial for the week.

## 2. Accounts to create

| Account | Who | Why |
|---|---|---|
| GitHub repo (private), both builders added | Nova | Code |
| Vercel project linked to the repo | Nova | Hosting, preview links |
| Neon (via Vercel Marketplace) — one `dev` branch, one `prod` branch | Nova | Database |
| OpenRouter key ($7 credit) | Nova | Main AI gateway. Set a credit alert and check the privacy settings (allow only providers that don't train on your data). |
| Gemini API key from Google AI Studio (free tier, personal account) | Nova | Emergency backup only. Not the work key. |
| Addis AI platform account + API key (platform.addisassistant.com) | Nova | TTS/STT. Check pricing, free credits and rate limits; generate audio before the day. |
| Upstash Redis (free) | Either | Rate limiting |
| Claude Code (Nova), Codex (friend) | Both | Agents |
| Shared password manager or secure note | Both | Secrets. Never the group chat. |

## 3. Environment variables

```
# Database
DATABASE_URL=                    # Neon pooled connection string

# Auth
BETTER_AUTH_SECRET=              # openssl rand -base64 32
BETTER_AUTH_URL=                 # http://localhost:3000 locally, the Vercel URL in production

# AI (OpenRouter is the main gateway)
OPENROUTER_API_KEY=
AI_LISTENER_MODEL=               # winner of today's native-speaker test (OpenRouter model id)
AI_FAST_MODEL=                   # for triage, cleaning, moderation; must handle structured JSON
AI_FALLBACK_MODEL=               # a different model, used if the primary fails
AI_PROVIDER=openrouter           # openrouter (default) | google (emergency backup)
GOOGLE_GENERATIVE_AI_API_KEY=    # backup only, personal free Gemini key
ADDIS_AI_API_KEY=
ADDIS_AI_BASE_URL=               # https://api.addisassistant.com (check the docs)
AI_LISTENER_PROVIDER=openrouter  # openrouter (default) | addis

# Telegram (optional)
TELEGRAM_BOT_TOKEN=

# Rate limiting
UPSTASH_REDIS_REST_URL=
UPSTASH_REDIS_REST_TOKEN=

# Referrals
REFERRAL_CODE_PEPPER=            # openssl rand -base64 32

# Seed / demo accounts (synthetic; share with judges in the submission notes, never commit)
SEED_ADMIN_EMAIL=
SEED_ADMIN_PASSWORD=
SEED_COUNSELOR_EMAIL=
SEED_COUNSELOR_PASSWORD=
SEED_PROVIDER_EMAIL=
SEED_PROVIDER_PASSWORD=
SEED_DEMO_PHRASE=                # recovery phrase for demo survivor "buna-4821"
```

Add every variable in Vercel for Preview and Production. Keep a `.env.example` with the names only.

## 4. Local tools

- Node 20+, pnpm, Git
- Claude Code (Nova), Codex CLI (friend), both logged in
- Drizzle Kit (installed as a dev dependency)
- A phone with Chrome for the PWA demo

## 5. Content (biggest job, no code)

- [ ] 5 lessons × 3 languages (am, om, en)
- [ ] 10 "Is this okay?" scenarios × 3 languages
- [ ] Journey maps: police, one-stop centre, women's affairs office, workplace, legal aid
- [ ] ~30 synthetic directory services with localized names
- [ ] Safety plan template (staying and leaving)
- [ ] Helper mode script
- [ ] Confidentiality notice and crisis card text
- [ ] 10 synthetic community stories and comments
- [ ] Real recipes for the disguise (and harmless decoy content)
- [ ] Word lists for handles and recovery phrases in am, om, en
- [ ] Fail-safe keyword lists (Ge'ez Amharic, Latin-letter Amharic, Afaan Oromo, English)
- [ ] Afaan Oromo reviewed by a native speaker (machine drafts are not enough)
- [ ] Legal content reviewed (mentor or EWLA); crisis numbers checked by calling them
- [ ] Lesson audio generated in the Addis AI platform (web interface, no script), saved as MP3s named by content id

## 6. Design handoff

- [ ] Download the Claude Design project (all `*.dc.html` screens and the `ds/echomind/` folder) into `docs/design/` in the repo on Dec 5, keeping the file names. They are reference only: agents read the HTML and CSS, but the design's own scripts (`_ds_bundle.js`, `.jsx`) are never imported into the app.
- [ ] Apply the design changes from the review (handle in comments, city on stories, chat-encryption copy, Afaan Oromo toggle, distances, extra journey tabs).
- [ ] Design the missing screens if time allows: PIN setup/unlock, recovery phrase, navigation to all features, staff login/apply/admin, weekly check-in, offline state, under-18 path.

## 7. AI preparation

- [ ] Listener, triage, story-cleaning and moderation prompts drafted
- [ ] 50+ labelled synthetic test messages in `scripts/eval-data.json`
- [ ] Keys checked in the OpenRouter playground, Google AI Studio and the Addis AI playground (no code needed)
- [ ] Models chosen: listener, fast and fallback, from today's test

## 8. Questions for the organizers (ethiopia@alxafrica.com)

- [x] Can we prepare code before Dec 5? **No.** Prepare designs, content, audio and prompts only.
- [ ] Who owns the IP of what we build?

## 9. Day-of logistics

- [ ] Mobile hotspot as a Wi-Fi backup
- [ ] Demo phone with the PWA installed and the demo survivor ready
- [ ] Chargers and an extension cord
- [ ] Open the live app a few minutes before presenting (Neon sleeps after 5 minutes idle)