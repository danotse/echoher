import { auth } from "@/lib/auth";

/**
 * Runs a Better Auth endpoint through its real HTTP handler (so the anonymous-link hook,
 * cookies and Better Auth's own rate limits all apply), carrying her cookies along.
 * Returns the parsed JSON and the Set-Cookie headers to pass back to her browser.
 */
export async function forwardToAuth(request: Request, path: string, body: unknown, options: { withoutCookies?: boolean } = {}) {
  const url = new URL(`/api/auth${path}`, request.url);
  const headers = new Headers({ "content-type": "application/json" });
  const names = ["cookie", "origin", "x-forwarded-for", "x-real-ip", "user-agent"].filter((n) => !(options.withoutCookies && n === "cookie"));
  for (const name of names) {
    const value = request.headers.get(name);
    if (value) headers.set(name, value);
  }
  if (!headers.has("origin")) headers.set("origin", url.origin);
  const res = await auth.handler(new Request(url, { method: "POST", headers, body: JSON.stringify(body) }));
  const json: unknown = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, json, setCookies: res.headers.getSetCookie() };
}

export function withCookies(response: Response, setCookies: string[]): Response {
  for (const cookie of setCookies) response.headers.append("set-cookie", cookie);
  return response;
}
