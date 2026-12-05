// Real vs simulated registry (CLAUDE.md §4). /demo/status renders this list; keep them in sync.
// Notes are judge-facing English, shown only on /demo/status.

export type FeatureStatus = "real" | "simulated";
export type Feature = {
  id: string;
  name: string;
  status: FeatureStatus;
  note: string;
};

export const FEATURES: readonly Feature[] = [
  { id: "disguise", name: "Disguise, secret entry, quick exit, duress PIN", status: "real", note: "Ken calendar or recipes; tap today's date to enter; quick exit via button, Esc or triple tap." },
  { id: "duress-counselor-alert", name: "Duress PIN silent alert to her counselor", status: "real", note: "Flags her conversation urgent + duress." },
  { id: "duress-contact-alert", name: "Duress alert to a trusted contact", status: "simulated", note: "No SMS is sent; the contact is stored only on her phone." },
  { id: "elders-rights", name: "Elders' meeting guide, honest rights guide", status: "real", note: "Offline guides. Local legal and language review pending." },
  { id: "pattern-mirror", name: "Pattern Mirror", status: "real", note: "Weekly check-in ratings and note tags are processed on her phone with local copy templates." },
  { id: "provider-messages", name: "Provider ↔ her messages about a referral", status: "real", note: "Inside the app; providers never get her phone unless she shares it." },
  { id: "provider-booking", name: "Booking a first meeting with a provider", status: "simulated", note: "No real calendar is contacted." },
  { id: "telegram", name: "Telegram Mini App", status: "real", note: "Ken Calendar bot (grammY webhook) opens the same app; initData checked on the server, Telegram ID never stored. Outside Telegram, /telegram shows a labelled preview." },
  { id: "anonymous-identity", name: "Anonymous identity + recovery phrase", status: "real", note: "Random handle only; lost phrase means starting fresh." },
  { id: "offline-learning", name: "Offline lessons, \"Is this okay?\" check, audio", status: "real", note: "Precached for offline use." },
  { id: "directory-journeys", name: "Directory + journey maps", status: "real", note: "Offline guides and area filters. Directory listings, distances and check dates are synthetic. Journey progress reflects actual referral status." },
  { id: "ai-listener", name: "AI listener, triage, fail-safe", status: "real", note: "Models via OpenRouter; keyword fail-safe runs first." },
  { id: "live-counselor", name: "Live counselor chat + warm handoff", status: "real", note: "Counselor queue polls every 5 s and chats every 2 s. Partner proposals require survivor approval." },
  { id: "consent-referral", name: "Consent dial, referral card, provider console", status: "real", note: "Providers open cards with her code. The card decrypts in their browser and each opening is logged." },
  { id: "community", name: "Community stories + AI cleaning + moderation", status: "real", note: "No identity stored on stories or comments." },
  { id: "on-device-stores", name: "Vault, safety plan, savings tracker", status: "real", note: "Encrypted on her phone only, including notes, photos, and EWLA attachment drafts." },
  { id: "counselor-approval", name: "Staff application and admin review", status: "real", note: "Staff sign in with email and password after an administrator approves counselor or provider access." },
  { id: "helper-mode", name: "Helper mode", status: "real", note: "Works fully offline: six spoken Amharic questions, answers held in memory only, End & wipe clears everything. The optional referral card is shown on screen, never sent or saved." },
  { id: "multilingual", name: "Multilingual (am, om, en)", status: "real", note: "Locale stored in a cookie." },
  { id: "equb-fund", name: "Equb safety fund tracker", status: "real", note: "On her phone." },
  { id: "financial-link", name: "Enat Bank / financial support link, equb group payouts", status: "simulated", note: "No bank is contacted." },
  { id: "ussd", name: "USSD menu", status: "simulated", note: "See /demo/ussd." },
  { id: "checkin-alerts", name: "Check-in timer alert, code-word alert", status: "simulated", note: "No SMS is sent." },
  { id: "partner-verification", name: "Partner verification (identity level 3)", status: "simulated", note: "" },
  { id: "service-capacity", name: "Service availability / capacity", status: "simulated", note: "Example capacity labels. No live availability is read or promised." },
  { id: "partner-insights", name: "Insight dashboard for partners", status: "simulated", note: "" },
  { id: "audio", name: "Listening: audio for lessons, scenarios and crisis info", status: "real", note: "Pre-generated Addis AI files." },
  { id: "read-aloud", name: "\"Read aloud\" on Echo's replies", status: "simulated", note: "Stretch goal: hidden until P0 works." },
  { id: "voice-conversation", name: "Voice conversation with the AI", status: "simulated", note: "Roadmap only: not built, shown on the vision slide." },
  { id: "secure-report", name: "Secure Report", status: "real", note: "She picks one verified organization and switches each field on or off; contents AES-GCM encrypted at rest; case code kept as a peppered hash. No name, phone or vault contents are ever sent. Draft and police report pack stay on her phone." },
  { id: "partner-console", name: "Partner console (organization inbox)", status: "real", note: "Staff see only their own organization's reports, checked on the server. Opening decrypts server-side and is logged; accept, decline with reason and suggestion, in progress, complete, message her." },
  { id: "report-timeline", name: "Report status timeline she can see", status: "real", note: "Sent, delivered, opened by <organization>, accepted/declined, messages, completed; withdraw removes the organization's access. In-app badge only: no notifications or SMS." },
  { id: "coordinator-dashboard", name: "Coordinator dashboard", status: "real", note: "Counts by status and organization only, never contents; manage and verify organizations." },
  { id: "overdue-flag", name: "Overdue flag", status: "real", note: "A report not opened within OVERDUE_MINUTES (demo: 10) shows as overdue for the coordinator and her counselor. Computed on read, no cron." },
  { id: "report-meeting-booking", name: "Booking a meeting from a report", status: "simulated", note: "Writes a timeline event only; no real calendar is contacted." },
  { id: "partner-7711", name: "7711 as a report recipient", status: "simulated", note: "Demo partner in the seed data; 7711 does not receive anything." },
];

export function featureStatus(id: string): FeatureStatus | undefined {
  return FEATURES.find((f) => f.id === id)?.status;
}
