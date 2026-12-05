import Dexie, { type Table } from "dexie";
import type { Sealed } from "@/lib/crypto";

export type PrivateSlot = "a" | "b" | "c" | "d" | "e" | "f" | "g";
export type SealedPhoto = { iv: Uint8Array<ArrayBuffer>; data: ArrayBuffer };

export const privateDb = new Dexie("ken-local") as Dexie & {
  state: Table<Sealed, PrivateSlot>;
  media: Table<SealedPhoto, string>;
};

privateDb.version(1).stores({ state: "" });
privateDb.version(2).stores({ state: "", media: "" });
