/// <reference lib="webworker" />
import { NetworkOnly, RangeRequestsPlugin, Serwist, type PrecacheEntry } from "serwist";

declare const self: ServiceWorkerGlobalScope;
declare const PRECACHE_ENTRIES: PrecacheEntry[];
declare const OFFLINE_PAGES: string[];
declare const OFFLINE_REVISION: string;
/** The crisis screen: shown for any survivor page that is not cached when she is offline. */
declare const OFFLINE_FALLBACK: string;

const cachePrefix = "ken-pages-";
const pageCache = cachePrefix + OFFLINE_REVISION;
const pages = new Set(OFFLINE_PAGES);
const flightKey = (path: string) => `${path}?_rsc`;

const serwist = new Serwist({
  precacheEntries: PRECACHE_ENTRIES,
  precacheOptions: { plugins: [new RangeRequestsPlugin()] },
  skipWaiting: true,
  clientsClaim: true,
});

// Cache full, public document and Flight responses independently. Partial Flight
// responses depend on the requesting route tree and are never written to cache.
self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(pageCache);
    await Promise.all(OFFLINE_PAGES.map(async (path) => {
      await Promise.all([
        store(cache, path, new Request(new URL(path, self.location.origin)), "text/html"),
        store(cache, flightKey(path), new Request(new URL(flightKey(path), self.location.origin), {
          headers: { RSC: "1" },
        }), "text/x-component"),
      ]);
    }));
  })());
});

async function store(cache: Cache, key: string, request: Request, contentType: string) {
  const response = await fetch(request, { cache: "reload" });
  if (!response.ok || !response.headers.get("content-type")?.includes(contentType)) {
    throw new Error(`Unexpected offline response for ${request.url}`);
  }
  await cache.put(key, response);
}

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(cachePrefix) && key !== pageCache).map((key) => caches.delete(key)),
  )));
});

// Never cache chats, referrals, stories or anything else from the API (CLAUDE.md §11).
serwist.registerCapture(({ sameOrigin, url }) => sameOrigin && url.pathname.startsWith("/api/"), new NetworkOnly());

serwist.registerCapture(
  ({ sameOrigin, request, url }) => sameOrigin && pages.has(url.pathname) &&
    (request.mode === "navigate" || request.headers.get("RSC") === "1"),
  async ({ request, url }) => {
    try {
      return await fetch(request);
    } catch {
      const cache = await caches.open(pageCache);
      const key = request.mode === "navigate" ? url.pathname : flightKey(url.pathname);
      return (await cache.match(key, { ignoreVary: true })) ?? Response.error();
    }
  },
);

// A survivor or helper page that was never cached (a story, a lesson added later): offline,
// open the crisis screen instead of the browser's error page.
serwist.registerCapture(
  ({ sameOrigin, request, url }) => sameOrigin && request.mode === "navigate" && !pages.has(url.pathname) &&
    (url.pathname.startsWith("/kitchen/") || url.pathname.startsWith("/helper/")),
  async ({ request }) => {
    try {
      return await fetch(request);
    } catch {
      const cache = await caches.open(pageCache);
      return (await cache.match(OFFLINE_FALLBACK, { ignoreVary: true })) ?? Response.error();
    }
  },
);

serwist.addEventListeners();
