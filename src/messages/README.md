# UI strings

One file per feature: `src/messages/<locale>/<feature>.json`. The namespace is the file name.
Register new feature files in `src/i18n/config.ts` (`messageFeatures`).

Fallback: `om` → `am` → `en` (a warning is logged in development).

- `en`: draft.
- `am`: draft, needs review by a native speaker.
- `om`: intentionally empty until written or reviewed by a native Afaan Oromo speaker.
