import { neon } from "@neondatabase/serverless";
import { drizzle } from "drizzle-orm/neon-http";
import * as schema from "./schema";

// Neon pooled connection string. The client connects lazily, so a missing
// value only fails when a query runs, not at build time.
const sql = neon(process.env.DATABASE_URL ?? "");

export const db = drizzle({ client: sql, schema });
export type Db = typeof db;
