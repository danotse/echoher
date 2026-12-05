"use client";

import { randomBytes } from "@/lib/crypto/encoding";
import { privateDb, type SealedPhoto } from "./private-db";
import { emptyVault, photoMimeSchema, vaultSchema, type VaultItem } from "./private-tools";
import { readValue, saveValue, usePrivateValue, type Access } from "./private-value";

const MAX_PHOTO = 8 * 1024 * 1024;
type Vault = typeof emptyVault;
type MediaUpdate = { id: string; photo: SealedPhoto } | { id: string; photo: null };

async function changeVault(access: Access, change: (previous: Vault) => Vault, media?: MediaUpdate) {
  await privateDb.transaction("rw", privateDb.state, privateDb.media, async () => {
    const previous = await readValue("d", vaultSchema, access) ?? emptyVault;
    const next = change(previous);
    if (media) {
      if (media.photo) await privateDb.media.add(media.photo, media.id);
      else await privateDb.media.delete(media.id);
    }
    await saveValue("d", vaultSchema, access, next);
  });
}

const parameters = (id: string, iv: Uint8Array<ArrayBuffer>) =>
  ({ name: "AES-GCM", iv, additionalData: new TextEncoder().encode(id) });

export function useVault() {
  const store = usePrivateValue("d", vaultSchema);
  return {
    ...store,
    vault: store.value ?? emptyVault,
    addNote(text: string, tags: VaultItem["tags"]) {
      const item: VaultItem = { kind: "note", id: crypto.randomUUID(), createdAt: new Date().toISOString(), text, tags };
      return changeVault(store.unlocked(), (previous) => ({ ...previous, items: [item, ...previous.items] }));
    },
    async addPhoto(file: File) {
      const { data: mime } = photoMimeSchema.safeParse(file.type);
      if (!mime || file.size < 1 || file.size > MAX_PHOTO) return false;
      const access = store.unlocked();
      const id = crypto.randomUUID();
      const iv = randomBytes(12);
      const bytes = await file.arrayBuffer();
      let data: ArrayBuffer;
      try {
        access.ensureOpen();
        data = await crypto.subtle.encrypt(parameters(id, iv), access.encryption.key, bytes);
      } finally {
        new Uint8Array(bytes).fill(0);
      }
      access.ensureOpen();
      const item: VaultItem = { kind: "photo", id, createdAt: new Date().toISOString(), mime, tags: [] };
      await changeVault(access, (previous) => ({ ...previous, items: [item, ...previous.items] }), { id, photo: { iv, data } });
      return true;
    },
    async photoBlob(item: Extract<VaultItem, { kind: "photo" }>) {
      const access = store.unlocked();
      const sealed = await privateDb.media.get(item.id);
      if (!sealed) throw new Error("Photo unavailable");
      access.ensureOpen();
      const bytes = await crypto.subtle.decrypt(parameters(item.id, sealed.iv), access.encryption.key, sealed.data);
      try {
        access.ensureOpen();
        return new Blob([bytes], { type: item.mime });
      } finally {
        new Uint8Array(bytes).fill(0);
      }
    },
    remove(id: string) {
      return changeVault(store.unlocked(), (previous) => {
        const ids = previous.draft?.itemIds.filter((itemId) => itemId !== id);
        return {
          items: previous.items.filter((item) => item.id !== id),
          draft: previous.draft && ids?.length ? { ...previous.draft, itemIds: ids } : null,
        };
      }, { id, photo: null });
    },
    saveDraft(ids: string[]) {
      return changeVault(store.unlocked(), (previous) => {
        const selected = previous.items.filter(({ id }) => ids.includes(id)).map(({ id }) => id);
        return {
          ...previous,
          draft: selected.length ? { recipient: "ewla", itemIds: selected, savedAt: new Date().toISOString() } : null,
        };
      });
    },
  };
}
