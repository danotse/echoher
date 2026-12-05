import type { MetadataRoute } from "next";
import { DISGUISES, DEFAULT_DISGUISE } from "@/components/safety/disguise";

// Safety rule 4: the installed app is the disguise. Serwist (owner B) handles caching.
export default function manifest(): MetadataRoute.Manifest {
  const { title, icon } = DISGUISES[DEFAULT_DISGUISE];
  return {
    name: title,
    short_name: title,
    start_url: "/",
    display: "standalone",
    icons: [{ src: icon, sizes: "any", type: "image/svg+xml" }],
  };
}
