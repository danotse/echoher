import { createHash } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { build } from "esbuild";

const locales = ["am", "om", "en"];
const readContent = (locale, type) =>
  JSON.parse(readFileSync(`src/content/${locale}/${type}.json`, "utf8"));

const lessons = readContent("en", "lessons");
const pages = [
  "/", "/kitchen", "/kitchen/unlock", "/kitchen/setup", "/kitchen/basics",
  "/kitchen/taste", "/kitchen/help", "/kitchen/now",
  "/kitchen/places", "/kitchen/steps", "/kitchen/rights", "/kitchen/elders",
  "/kitchen/mirror", "/kitchen/plan", "/kitchen/pantry", "/kitchen/budget",
  "/helper", "/helper/session",
  ...lessons.map(({ id }) => `/kitchen/basics/${id}`),
];
const audio = locales.flatMap((locale) =>
  [...readContent(locale, "lessons"), ...readContent(locale, "scenarios"), ...readContent(locale, "helper").questions]
    .map(({ audio }) => audio)
    .filter((path) => path && existsSync(`public${path}`)),
);
const assets = readdirSync(".next/static", { recursive: true, withFileTypes: true })
  .filter((entry) => entry.isFile() && /\.(?:js|css|woff2?)$/.test(entry.name))
  .map(({ parentPath, name }) => `/_next/${parentPath.slice(".next/".length)}/${name}`);
const icons = ["/icons/calendar.svg", "/icons/recipes.svg"];
const files = [...assets, ...audio, ...icons];
const entries = files.map((url) => ({
  url,
  revision: createHash("sha256")
    .update(readFileSync(url.startsWith("/_next/") ? url.replace("/_next/", ".next/") : `public${url}`))
    .digest("hex"),
}));
const revision = readFileSync(".next/BUILD_ID", "utf8").trim();

await build({
  entryPoints: ["src/lib/offline/worker.ts"],
  outfile: "public/sw.js",
  bundle: true,
  minify: true,
  target: "es2022",
  define: {
    "process.env.NODE_ENV": JSON.stringify("production"),
    PRECACHE_ENTRIES: JSON.stringify(entries),
    OFFLINE_PAGES: JSON.stringify(pages),
    OFFLINE_REVISION: JSON.stringify(revision),
  },
});
