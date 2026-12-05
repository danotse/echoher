# EchoHer — instructions for AI coding agents

Read this whole file before writing code. It applies to every session, for Codex and Claude Code alike (`CLAUDE.md` is an identical copy).

## 1. What we are building

EchoHer is a disguised, multilingual (Amharic, Afaan Oromo, English) web app that helps women in Ethiopia facing gender-based violence:

1. **Learn** — recognize abuse and know their rights (works offline).
2. **Understand the path** — honest, step-by-step guides to what happens at the police, a one-stop centre, the women's affairs office, the workplace, legal aid.
3. **Talk** — an AI listener in her language, with triage, plus live chat with a real counselor.
4. **Get help** — a verified directory and consent-based referrals that services can mark received/completed without learning who she is.
5. **Share** — anonymous community stories and supportive comments.
6. **Protect herself** — encrypted vault, safety plan, secret savings tracker, all stored only on her phone.

It also has a **helper mode** (for a health extension worker or trusted neighbour) and a **staff side** (counselor apply/approve, counselor console, referral console).

### Who EchoHer is for: every woman, every form of GBV

Not only married women abused by a husband. The product must work equally for a woman facing:

| Who hurt her | What happened |
|---|---|
| Husband, partner or ex | physical, sexual, emotional, economic abuse, phone monitoring |
| A relative or trusted person (father, uncle, family friend, neighbour, religious figure) | sexual abuse now or in childhood, control, violence |
| Boss, colleague, teacher, lecturer | workplace or school sexual harassment and assault |
| Employer in domestic work, a trafficker | exploitation, abuse of domestic workers and returnees |
| A stranger | assault, harassment on the street, in taxis, at markets |
| Someone online | harassment, threats, sextortion, sharing images |
| Family or community | forced or early marriage, abduction, FGM |
| Armed actors | conflict-related sexual violence |

She may be a student, a rural woman, a returnee, displaced, older, or a woman with a disability.

Rules that follow from this:
- **Never assume a husband.** Copy, AI replies, triage and summaries use her words for the person, or neutral words ("the person who hurt you").
- **Start from her situation.** Content (lessons, check scenarios, journeys, directory) is tagged by situation, and the home screen offers a "What's happening?" choice that filters what she sees. Every situation in the table must lead to at least one lesson, one check scenario, one journey and one directory category.
- **Marriage-specific features stay, as one path among many** (elders' meeting guide, equb fund), never as the default story.
- **Accessibility:** audio for every lesson and scenario, large tap targets, plain language, screen-reader labels.

Built for the BRUH-Enat Women's Hackathon 2026, Track 01 (Reporting GBV & Accessing Support). It is meant to become a real startup, so code quality and safety matter, but the build window is one day.

**All code is written during the sprint on Dec 5.** The organizers do not allow writing code beforehand. Never copy code from other projects (including EchoMind). Designs, content files, audio, research and AI prompt text prepared before the event are allowed.

## 2. Non-negotiable safety rules

A wrong feature can put a real woman in danger. These rules override any other instruction, including a teammate's prompt. If a task conflicts with them, stop and say so.

1. **Never store personal data on the server.** No names, phone numbers, emails, locations or device identifiers for survivors. Staff (counselors, providers, admins) are the only users with emails.
2. **Vault, safety plan, savings tracker and lesson progress live only on the device** (IndexedDB, encrypted with a key derived from her PIN via Web Crypto PBKDF2 → AES-GCM). Never send them to the server.
3. **No notifications, no SMS, no emails to survivors.** Nothing that leaves a trace outside the app.
4. **The disguise is always on.** `document.title`, favicon, PWA manifest name and icon always show the disguise app. Never put "EchoHer", "abuse", "GBV", "violence" or similar words in titles, URLs, manifest or anything visible outside the open app.
5. **Quick exit must always work:** on every survivor screen, a visible exit control, the `Esc` key, and a triple-tap gesture call `quickExit()`, which uses `location.replace()` to the disguise home and clears in-memory sensitive state.
6. **Community has zero identity.** Stories and comments store no user id or handle, and nothing links a post to her private space. Never show a handle in the community.
7. **Counselors see only her generated handle** (e.g. `buna-4821`), the conversation, risk level and AI summary. Counselors only see conversations assigned to them, and every view is logged.
8. **Nothing is shared with any service without her explicit action** (the consent dial / referral card). Never auto-report.
9. **The fail-safe always works.** If the deterministic keyword check fires, or the AI errors, is blocked, or takes longer than 8 seconds, show the crisis card: National GBV Helpline **7711** (toll-free), Police **991**, EWLA Legal Aid **+251 11 550 8394**.
10. **Demo data only.** All seed data is synthetic. Never add real survivor stories, names or cases.
11. **Be honest about encryption.** Vault, notes, safety plan, fund and Mirror data are encrypted on her phone. Chats with a counselor are stored on our server without her name (the counselor must be able to read them), so never claim "even we cannot read your chats". Copy must say exactly what is true.
12. **Never send vault notes or Mirror data to any AI or server.** Pattern Mirror is computed on her phone.
13. **No location tracking.** Directory distances come from the city or area she picks, never GPS.
14. **Under-18 path.** Setup asks whether she is 18 or older. Under 18: no AI chat; show child-protection resources, 7711 and the counselor option. Content and directory stay available.

## 3. Follow the existing designs. Do not invent UI.

- Designs live in `docs/design/` as the HTML screens exported from Claude Design (`Main.dc.html`, `Guide.dc.html`, …). Each file is the source of truth for its screen: read its HTML and CSS before building. The screen-to-route map is in section 6.
- Design tokens come from `docs/design/ds/echomind/colors_and_type.css`. Port them into `src/styles/tokens.css` and `tailwind.config.ts` once (Owner A, in A0); never hand-pick colors elsewhere. Fonts: Newsreader + Noto Serif Ethiopic, as in the designs.
- The design export is **reference only**. Copy the tokens from `colors_and_type.css` by hand into our own files; never import `_ds_bundle.js`, `*.jsx` or the inline scripts from the design files into the app.
- Mock data inside the designs (`her-7c1a`, Adama, Counselor M., Hidar 20) is demo content: move it into seed data or content files, never hard-code it in components.
- **Match the design exactly**: layout, spacing, colors, type, copy, icons, states. Open the relevant design file before building a screen.
- **Never introduce new colors, fonts, shadows, gradients or component styles.** Use the tokens and the components in `src/components/ui`.
- If a screen has **no design**, build it from existing components and the closest designed screen's layout, keep it plain, and add a `// TODO(design): no frame for this screen` comment. Do not improvise a new visual style.
- If a design and these rules conflict (e.g. a design shows "EchoHer" in the page title), **the safety rules win**; leave a `// NOTE(design-conflict):` comment.

## 4. Real vs simulated features

We demo the full product, but some parts are mocked. **Judges must always be able to tell which is which.**

- Every feature is registered in `src/lib/features.ts` with `status: "real" | "simulated"` and a one-line note.
- Any screen or action that is simulated renders `<SimulatedBadge />` (small "Demo" label from the design system) and never pretends to call a real partner.
- `/demo/status` lists every feature and its status. Keep it in sync with `features.ts`.
- Simulated code lives in `src/lib/simulated/` and must not touch real tables except where noted.

| Feature | Status |
|---|---|
| Disguise (Ken calendar or recipes), secret entry (tap today's date), quick exit, duress PIN | real |
| Duress PIN silent alert to her counselor (flags her conversation `urgent` + `duress`) | real |
| Duress alert to a trusted contact ("also alert my sister") | simulated (no SMS is sent; the contact is stored only on her phone) |
| Elders' meeting guide, honest rights guide | real (reviewed content) |
| Pattern Mirror (computed on her phone from her own notes and weekly check-ins) | real |
| Provider ↔ her messages about a referral | real |
| Booking a first meeting with a provider | simulated |
| Telegram Mini App | real if time allows (same app inside Telegram), else simulated |
| Anonymous identity + recovery phrase | real |
| Offline lessons, "Is this okay?" check, audio | real |
| Directory + journey maps | real (content real, directory data synthetic) |
| AI listener, triage, fail-safe | real (models via OpenRouter) |
| Live counselor chat + warm handoff | real |
| Consent dial, referral card, provider console | real |
| Community stories + AI cleaning + moderation | real |
| Vault, safety plan, savings tracker (on device) | real |
| Counselor apply → admin approve | real |
| Helper mode | real |
| Multilingual (am, om, en) | real |
| Equb safety fund tracker (on her phone) | real |
| Enat Bank / financial support link, equb group payouts | simulated |
| USSD menu | simulated (`/demo/ussd`) |
| Check-in timer alert, code-word alert | simulated (no SMS is sent) |
| Partner verification (identity level 3) | simulated |
| Service availability / capacity | simulated |
| Insight dashboard for partners | simulated |
| Listening: audio for lessons, check scenarios and crisis info (pre-generated Addis AI files) | real |
| "Read aloud" button on Echo's replies (Addis AI TTS) | stretch: build only after P0 works; else hidden |
| Voice conversation with the AI (speech in, speech out) | roadmap only: not built, shown on the vision slide |

## 5. Stack

- **Next.js (App Router) + TypeScript (strict)**, deployed on **Vercel**.
- **Tailwind CSS + shadcn/ui** (only components that match the designs). Fonts: Newsreader + Noto Serif Ethiopic, as in the designs.
- **Ethiopian calendar** everywhere she sees a date (the designs use Hidar 20, 2019). Write one small, tested conversion helper in `src/lib/ethiopian-date.ts`; staff consoles may show both calendars.
- **Neon Postgres + Drizzle ORM.** Use Neon's pooled connection string and the standard Drizzle + Better Auth adapter setup.
- **Better Auth** with plugins: `anonymous` (first visit), `username` (generated handle + recovery phrase as password), `admin` (roles).
- **Vercel AI SDK** with **OpenRouter** (`@openrouter/ai-sdk-provider`) as the single AI gateway. Models come from env vars, never hard-coded:
    - `AI_LISTENER_MODEL`: the listener (best-rated model in the native-speaker test).
    - `AI_FAST_MODEL`: triage, story cleaning, moderation (must support structured JSON output well).
    - `AI_FALLBACK_MODEL`: used automatically if the primary errors or times out.
    - Emergency backup only: `@ai-sdk/google` with a personal free Gemini key (`GOOGLE_GENERATIVE_AI_API_KEY`), switched on by `AI_PROVIDER=google`.
    - Do not set `temperature`, `topP` or `topK` unless the chosen model's docs require it.
    - Credit is limited ($7): rate-limit every AI endpoint, cap output length, never call AI in loops or on page load.
- **Addis AI** for Amharic/Afaan Oromo text-to-speech (lesson audio **pre-generated** before the event with the Addis AI platform, not with a script, and never called live on the golden path) and optional speech-to-text. Addis AI may be less stable than Gemini: any live Addis AI call must have a 5 s timeout and fall back to OpenRouter. The listener provider is chosen by `AI_LISTENER_PROVIDER` (`openrouter` default, `addis` optional).
- **Zod** for every input, form and AI output.
- **TanStack Query** for polling (chat every 2 s, queues every 5 s). No WebSockets (Vercel functions do not support them).
- **next-intl** for i18n. **Serwist** for PWA/offline. **Dexie** for IndexedDB.
- Package manager: **pnpm**. Node 20+.

## 6. Routes and folder structure

Survivor routes use neutral, disguise-friendly names so browser history reveals nothing. **Build each screen from its design file** in `docs/design/`.

| Screen | Design file | Route | Owner |
|---|---|---|---|
| Disguise: Ken calendar (tap today's date to enter) | `Main.dc.html` | `/` | A |
| Setup: choose disguise, language, anonymous name | `Setup.dc.html` | `/kitchen/setup` | A |
| Setup step 2: set PIN; unlock screen | *not designed* | `/kitchen/setup`, `/kitchen/unlock` | A |
| Safe space home | `Home.dc.html` | `/kitchen` | A |
| AI guide + triage | `Guide.dc.html` | `/kitchen/ask` | A |
| Live counselor (her side) | `Counselor.dc.html` | `/kitchen/ask` (handoff state) | A |
| Fail-safe (7711, 991) | `Failsafe.dc.html` | `CrisisCard` + `/kitchen/now` | A |
| Consent dial | `Consent.dc.html` | `/kitchen/share` | A |
| Referral card | `Referral.dc.html` | `/kitchen/share/card` | A |
| Duress PIN settings | `Duress.dc.html` | `/kitchen/pins` | A |
| Encryption on her phone + wipe everything | `Privacy.dc.html` | `/kitchen/lock` | A |
| Keep my space / recovery phrase | *not designed* | `/kitchen/key` | A |
| Anonymous stories | `Stories.dc.html` | `/kitchen/notes` | A |
| Story + moderated comments | `Story.dc.html` | `/kitchen/notes/[id]` | A |
| Share a story (AI removes names) | `ShareStory.dc.html` | `/kitchen/notes/new` | A |
| Telegram Mini App entry | `Telegram.dc.html` | `/telegram` | A |
| "Is this okay?" check | `Check.dc.html` | `/kitchen/taste` | B |
| Lessons list | `Lessons.dc.html` | `/kitchen/basics` | B |
| Lesson player (audio) | `Lesson.dc.html` | `/kitchen/basics/[id]` | B |
| Get help | `Help.dc.html` | `/kitchen/help` | B |
| Verified directory | `Directory.dc.html` | `/kitchen/places` | B |
| Journey map | `Journey.dc.html` | `/kitchen/steps` | B |
| Honest rights guide | `Rights.dc.html` | `/kitchen/rights` | B |
| Elders' meeting guide | `Elders.dc.html` | `/kitchen/elders` | B |
| Pattern Mirror (+ weekly check-in, not designed) | `Mirror.dc.html` | `/kitchen/mirror` | B |
| Safety plan | `Safety.dc.html` | `/kitchen/plan` | B |
| Evidence vault | `Vault.dc.html` | `/kitchen/pantry` | B |
| Equb safety fund | `Equb.dc.html` | `/kitchen/budget` | B |
| Helper mode | `Helper.dc.html` | `/helper` | B |
| Helper session (offline) | `HelperSession.dc.html` | `/helper/session` | B |
| Counselor dashboard (desktop) | `Dashboard.dc.html` | `/staff/counselor` | B |
| Provider console (desktop) | `Provider.dc.html` | `/staff/provider` | B |
| Staff login, apply, admin approve | *not designed* | `/staff/login`, `/staff/apply`, `/staff/admin` | B |
| Feature status, USSD simulator | *not designed* | `/demo/status`, `/demo/ussd` | B |

Screens marked *not designed* follow section 3: build from existing components and the closest designed screen.

**Navigation:** the designs show the home tiles but no way to reach every screen. Until a nav design exists, use the home tiles plus a simple "More" list on `/kitchen` styled like the Home tiles; do not invent a new nav pattern.

```
src/
  app/
    (disguise)/page.tsx
    (survivor)/kitchen/...         survivor screens (table above)
    (helper)/helper/...
    (staff)/staff/...
    demo/...
    api/
      auth/[...all]/route.ts       Better Auth
      ai/chat/route.ts             streaming listener
      ai/triage/route.ts           structured triage
      ai/clean-story/route.ts      de-identify a story
      ai/moderate/route.ts         moderate a comment
      chat/...                     conversations + messages (polling)
      referrals/...                create, look up by code, update status
      stories/...                  stories + comments
  components/
    ui/                            design-system components only
    safety/                        DisguiseShell, QuickExit, PinGate, DuressGate, CrisisCard, SimulatedBadge
  content/{am,om,en}/              lessons, journeys, scenarios (JSON, reviewed)
  content/directory.json           services with localized fields
  db/schema.ts | index.ts | seed.ts
  i18n/                            next-intl config
  messages/{am,om,en}/<feature>.json   one file per feature to avoid merge conflicts
  lib/
    auth.ts | auth-client.ts
    ai/prompts.ts | ai/schemas.ts | ai/failsafe.ts
    crypto/                        client-side encryption helpers
    local/                         Dexie db for vault, plan, savings, progress
    features.ts                    real vs simulated registry
    simulated/                     all mocks
    contracts.ts                   shared types for API requests/responses
docs/design/                       Claude Design HTML screens + ds/echomind tokens
scripts/eval-ai.ts                 runs the labelled test messages
```

## 7. Identity and privacy model

| Level | Used for | Server knows |
|---|---|---|
| 0 Visitor | learn, check, directory, steps, vault, plan, budget | nothing (all on device) |
| 1 Returning | AI chat history, counselor, case thread | random handle only (`her-` + 4 hex characters, as in the designs: `her-7c1a`) |
| 2 Referred | referral to a service | that a referral exists + its status |
| 3 Verified | partner programs | a "verified by partner" flag only (simulated for now) |

- First visit: Better Auth `anonymous` session.
- "Keep my space": generate a handle and a recovery phrase (4 words from a word list in her language), register via `username` plugin, link to the anonymous session. Show the phrase once. **Lost phrase = start fresh, by design.**
- Duress PIN opens a decoy space with harmless content and never shows real data.
- "Delete everything" button: deletes her server conversations/referrals and wipes local IndexedDB.
- Before her first message to a counselor, show (in her language): you don't need real names; and the limits of counselor confidentiality (text comes from content files, not hard-coded).

## 8. Data model (Drizzle)

- Better Auth tables (`user`, `session`, `account`, `verification`). `user.role`: `survivor | counselor | provider | admin`. Survivor users have no email.
- `counselor_application`: id, userId (staff user), fullName, organization, languages[], credentials, status `pending|approved|rejected`, reviewedBy, timestamps.
- `conversation`: id, survivorUserId, assignedCounselorId (nullable), riskLevel `urgent|support|info`, abuseTypes[], aiSummary, sharedFields (what she consented to show the counselor), duressAlertAt (nullable), status `ai|waiting|with_counselor|closed`, lastActivityAt.
- `message`: id, conversationId, sender `survivor|ai|counselor`, body, createdAt.
- `counselor_access_log`: id, counselorId, conversationId, action, createdAt.
- `referral`: id, codeHash (sha256 with `REFERRAL_CODE_PEPPER`), ciphertext, iv, salt, serviceId, survivorUserId (nullable), proposedByCounselorId (nullable), status `proposed|sent|accepted|meeting_booked|completed|declined|withdrawn`, expiresAt, timestamps. A counselor can only create `proposed`; it becomes `sent` only when she approves the card. She can withdraw at any time.
- `referral_message`: id, referralId, sender `survivor|provider`, body, createdAt. Providers message her inside EchoHer, never by phone unless she shared it.
- `provider_access_log`: id, providerId, referralId, action, createdAt. Shown to her ("every view is logged and shown to her").
- `service`: id, type, region, city, name (localized json), phone, hours, isFree, languages[], accessibility, verifiedAt.
- `story`: id, bodyClean, locale, status `pending|published|rejected`, publishAfter, deleteTokenHash, createdAt. **No user id.**
- `comment`: id, storyId, body, authorRole `community|counselor`, counselorId (nullable), status, createdAt.

Only the owner of `src/db/schema.ts` (see section 13) changes it. Run `pnpm db:push` after changes and tell the team.

## 9. AI rules

- **Two separate calls, never one giant prompt:** the listener (`/api/ai/chat`, streamed text) and triage (`/api/ai/triage`, `generateObject` with a Zod schema: `riskLevel`, `abuseTypes`, `summary`, `suggestedContentIds`, `needsHuman`).
- **Deterministic fail-safe first.** `lib/ai/failsafe.ts` checks the message against keyword lists in Ge'ez script, Latin-letter Amharic and Afaan Oromo before any AI call. A hit shows the crisis card immediately.
- **Strip identifiers before sending to any AI model** (names, phone numbers, kebele/place names where detectable).
- The AI **must never**: give legal verdicts or legal advice, diagnose, tell her to leave or stay, encourage confronting the abuser, ask for identifying details, or claim to be human. It always says it is an AI when asked.
- The AI only points to curated content: `suggestedContentIds` must exist in the content index; drop any that don't.
- Handle model refusals, content filters, errors and timeouts by trying `AI_FALLBACK_MODEL`, then showing the crisis card plus "talk to a person", never a raw error.
- Reply in the language she writes in (Amharic in Ge'ez or Latin letters, Afaan Oromo, English).
- Story cleaning returns the cleaned text and a list of what was removed; she approves before publishing. Comment moderation returns `allow | block` with a reason; block blaming, victim-shaming, identifying and hostile content.
- All prompts live in `lib/ai/prompts.ts`; all schemas in `lib/ai/schemas.ts`. `pnpm eval:ai` runs `scripts/eval-ai.ts` against the labelled test set.

## 10. Multilingual

- Locales: `am` (default), `om`, `en`. Locale is stored in a cookie, **not** in the URL.
- UI strings in `messages/<locale>/<feature>.json`. Never hard-code user-facing text.
- Long content (lessons, journeys, scenarios, crisis text, confidentiality notice) in `content/<locale>/`. Every content item has `situations: string[]` (partner, family, trusted_person, workplace_school, domestic_work_trafficking, stranger_public, online, marriage_practices, conflict) so screens can filter by what she chose.
- If a string is missing in `om`, fall back to `am`, then `en`, and log a warning in development.
- Legal and safety content shows "Information, not legal advice", the reviewer and the review date.

## 11. Offline

- Serwist precaches: app shell, disguise home, all `/kitchen` static screens, lessons, journeys, scenarios, directory, crisis card, and lesson audio in `public/audio/<locale>/`.
- Never cache API responses containing chats, referrals or stories.
- When offline, online-only features (AI, counselor, referrals, community) show a calm offline state plus the crisis numbers.
- Helper mode must work fully offline.

## 12. Staff flow

- `/staff/apply`: a staff user signs up with email and password and submits a counselor application → `pending`.
- `/staff/admin`: an admin approves or rejects; approval sets `user.role = counselor`.
- `/staff/counselor`: queue of conversations sorted by risk (`urgent` first), claim a conversation, chat (polling), see AI summary, close. Every open is written to `counselor_access_log`.
- `/staff/provider`: enter a referral code, decrypt the card client-side, update status.
- Seed (`pnpm db:seed`) creates one admin, one approved counselor and one provider using credentials from env vars (`SEED_*`). Demo credentials are shared with judges in the submission notes, never committed.

## 13. Parallel work and file ownership

Two builders work in parallel (Claude Code and Codex). To avoid merge conflicts:

- **Owner A** (Claude Code): `src/db/schema.ts`, `src/lib/auth*`, `src/lib/ai/**`, `src/lib/contracts.ts`, `src/lib/ethiopian-date.ts`, `src/components/safety/**`, root layout, `src/i18n/**`, and every route marked **A** in section 6, plus `api/ai/**`, `api/chat/**` (her side), `api/stories/**`.
- **Owner B** (Codex): every route marked **B** in section 6, `src/lib/local/**`, `src/lib/simulated/**`, `src/lib/features.ts`, Serwist config, `api/referrals/**`, counselor-side chat endpoints, `src/db/seed.ts`.
- **Shared files** (`messages/*/common.json`, `tailwind.config.ts`, `package.json`): change only what you need, pull first, commit quickly.
- Need a change in a file you don't own? Ask the owner; don't edit it.
- Work on a branch per feature (`a/ask-chat`, `b/basics`). Merge to `main` at least every hour after `pnpm typecheck && pnpm lint` pass.

## 14. Conventions

- Server Actions for simple mutations; Route Handlers for AI streaming, polling endpoints and anything the staff consoles call.
- Validate every request body with Zod. Return typed results from `contracts.ts`.
- Check role on the server for every staff endpoint. Survivors can only read their own conversations and referrals.
- Rate-limit AI and story endpoints.
- No `any`. Small components. Co-locate feature components under the route folder.
- Keep it simple: prefer the boring solution that works on stage.

## 15. When unsure

1. Safety rules (section 2) win.
2. The design wins on how things look.
3. This file wins on architecture.
4. Still unsure: build the simplest version, mark it `// TODO(decide):`, and tell the human in your summary.

At the end of every task, report: what you built, which files changed, what is real vs simulated, and anything you could not do.

## 16. Commands

```
pnpm dev            # local dev
pnpm typecheck      # tsc --noEmit
pnpm lint
pnpm db:push        # drizzle-kit push
pnpm db:seed        # synthetic data + demo staff accounts
pnpm eval:ai        # AI test set
```

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
