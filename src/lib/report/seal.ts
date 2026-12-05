import "server-only";

// Secure Report at-rest encryption (AES-256-GCM, REPORT_ENCRYPTION_KEY). See ./seal-core.
export { openReport, sealReport } from "./seal-core";
