"use client";

import { createAuthClient } from "better-auth/react";
import { adminClient, anonymousClient, usernameClient } from "better-auth/client/plugins";

// Same-origin by default; NEXT_PUBLIC_BETTER_AUTH_URL only needed if the API lives elsewhere.
export const authClient = createAuthClient({
  baseURL: process.env.NEXT_PUBLIC_BETTER_AUTH_URL,
  plugins: [anonymousClient(), usernameClient(), adminClient()],
});
