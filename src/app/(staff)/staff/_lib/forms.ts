import { z } from "zod";
import { locales } from "@/i18n/config";

const email = z.string().trim().max(254).toLowerCase().pipe(z.email())
  .refine((value) => !value.endsWith("@anon.invalid"));

export const staffLoginSchema = z.object({
  email,
  password: z.string().min(1).max(128),
});

export const staffApplicationSchema = z.object({
  email,
  password: z.string().min(8).max(128),
  fullName: z.string().trim().min(2).max(120),
  organization: z.string().trim().min(2).max(160),
  languages: z.array(z.enum(locales)).min(1).max(locales.length)
    .transform((languages) => [...new Set(languages)]),
  credentials: z.string().trim().min(1).max(1500),
});

export const staffDecisionSchema = z.object({
  applicationId: z.uuid(),
  decision: z.enum(["counselor", "provider", "reject"]),
});

export type StaffLoginState = { error?: "invalid" | "denied" | "unavailable" | "rateLimited" };
export type StaffApplicationState = { submitted?: true; error?: "invalid" | "unavailable" | "rateLimited" };
export type StaffDecisionState = { error?: "invalid" | "denied" | "changed" | "unavailable" };
