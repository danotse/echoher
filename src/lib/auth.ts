import { eq } from "drizzle-orm";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { admin, anonymous, username } from "better-auth/plugins";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import { nextCookies } from "better-auth/next-js";
import { db } from "@/db";
import * as schema from "@/db/schema";

export const ROLES = ["survivor", "counselor", "provider", "admin"] as const;
export type Role = (typeof ROLES)[number];

// Generated handles look like her-7c1a (CLAUDE.md §7).
const HANDLE_PATTERN = /^[a-z]+-[0-9a-f]{4}$/;

// On Vercel, use the deployment's own address (system env vars) so a stale
// BETTER_AUTH_URL can't lock sign-in out; locally, BETTER_AUTH_URL applies.
const vercelHost =
  process.env.VERCEL_ENV === "production"
    ? process.env.VERCEL_PROJECT_PRODUCTION_URL
    : process.env.VERCEL_URL;
const baseURL = vercelHost ? `https://${vercelHost}` : process.env.BETTER_AUTH_URL;
const trustedOrigins = [process.env.VERCEL_URL, process.env.VERCEL_BRANCH_URL]
  .filter((host): host is string => Boolean(host))
  .map((host) => `https://${host}`);

export const auth = betterAuth({
  baseURL,
  trustedOrigins,
  database: drizzleAdapter(db, {
    provider: "pg",
    schema: {
      user: schema.user,
      session: schema.session,
      account: schema.account,
      verification: schema.verification,
    },
  }),
  // Staff sign in with email + password. Survivors who "keep my space" sign in with
  // handle + recovery phrase through the username plugin, which uses this too.
  emailAndPassword: { enabled: true, minPasswordLength: 8 },
  databaseHooks: {
    session: {
      create: {
        // Safety rule 1: never store device identifiers.
        before: async (session) => ({
          data: { ...session, ipAddress: null, userAgent: null },
        }),
      },
    },
  },
  plugins: [
    anonymous({
      // A random, non-routable address so the required email column holds nothing personal.
      generateRandomEmail: () => `${crypto.randomUUID()}@anon.invalid`,
      generateName: () => "anon",
      // "Keep my space" / "come back with my phrase": the anonymous user is deleted after
      // linking, so move her conversations and referrals to the kept account first.
      onLinkAccount: async ({ anonymousUser, newUser }) => {
        const from = anonymousUser.user.id;
        const to = newUser.user.id;
        if (from === to) return;
        await db.update(schema.conversation).set({ survivorUserId: to }).where(eq(schema.conversation.survivorUserId, from));
        await db.update(schema.referral).set({ survivorUserId: to }).where(eq(schema.referral.survivorUserId, from));
      },
    }),
    username({
      minUsernameLength: 6,
      maxUsernameLength: 24,
      usernameValidator: (value) => HANDLE_PATTERN.test(value),
    }),
    admin({
      defaultRole: "survivor",
      adminRoles: ["admin"],
      roles: {
        admin: adminAc,
        survivor: userAc,
        counselor: userAc,
        provider: userAc,
      },
    }),
    nextCookies(),
  ],
});

export type Session = typeof auth.$Infer.Session;
