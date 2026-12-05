import type { Service } from "@/content/schema";

export function getDemoCapacity(service: Service): "exampleAvailable" | "exampleWait" | undefined {
  if (service.categories.includes("shelter")) return "exampleWait";
  if (service.categories.includes("legal") || service.categories.includes("support")) {
    return "exampleAvailable";
  }
}
