"use server";

import { eq } from "drizzle-orm";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { db } from "@/db";
import { organization } from "@/db/schema";
import { OrganizationTypeSchema } from "@/lib/contracts";
import { getStaffIdentity } from "./session";

// Coordinator (admin) actions on organizations. Role is checked on the server every time.

export type OrganizationFormState = { error?: "invalid" | "forbidden"; ok?: boolean };

const addSchema = z.object({
  nameEn: z.string().trim().min(2).max(120),
  nameAm: z.string().trim().max(120).optional(),
  nameOm: z.string().trim().max(120).optional(),
  type: OrganizationTypeSchema,
});

export async function addOrganization(_: OrganizationFormState, form: FormData): Promise<OrganizationFormState> {
  const staff = await getStaffIdentity();
  if (staff?.role !== "admin") return { error: "forbidden" };
  const parsed = addSchema.safeParse({
    nameEn: form.get("nameEn"),
    nameAm: form.get("nameAm") || undefined,
    nameOm: form.get("nameOm") || undefined,
    type: form.get("type"),
  });
  if (!parsed.success) return { error: "invalid" };
  const { nameEn, nameAm, nameOm, type } = parsed.data;
  await db.insert(organization).values({ name: { en: nameEn, am: nameAm, om: nameOm }, type, verified: false });
  revalidatePath("/staff/admin");
  return { ok: true };
}

export async function setOrganizationVerified(form: FormData): Promise<void> {
  const staff = await getStaffIdentity();
  if (staff?.role !== "admin") return;
  const id = z.string().min(1).max(64).safeParse(form.get("id"));
  const verified = form.get("verified") === "true";
  if (!id.success) return;
  await db.update(organization).set({ verified }).where(eq(organization.id, id.data));
  revalidatePath("/staff/admin");
}
