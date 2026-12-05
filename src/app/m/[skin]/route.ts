import { DISGUISES, isDisguiseId } from "@/components/safety/disguise";

// Web app manifest per disguise (safety rule 4). DisguiseShell points <link rel="manifest">
// at the one she chose, so an installed app is named and drawn as the disguise.
export async function GET(_req: Request, ctx: RouteContext<"/m/[skin]">) {
  const { skin } = await ctx.params;
  const { title, icon } = DISGUISES[isDisguiseId(skin) ? skin : "calendar"];
  return Response.json(
    {
      id: "/",
      name: title,
      short_name: title,
      start_url: "/",
      scope: "/",
      display: "standalone",
      // Mirrors --color-bg in src/styles/tokens.css (JSON cannot read CSS variables).
      background_color: "#f2f0ec",
      theme_color: "#f2f0ec",
      icons: [{ src: icon, sizes: "any", type: "image/svg+xml", purpose: "any" }],
    },
    { headers: { "content-type": "application/manifest+json" } },
  );
}
