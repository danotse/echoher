"use client";

import { useFormatter, useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button, Card, CheckCircle, Chip, Eyebrow, ScreenColumn } from "@/components/ui";
import { registerSensitiveState } from "@/components/safety/quick-exit";
import { ADDIS_TIME_ZONE } from "@/lib/ethiopian-date";
import { noteTextSchema, vaultTags, type VaultItem, type VaultTag } from "@/lib/local/private-tools";
import { useVault } from "@/lib/local/vault";
import { cn } from "@/lib/utils";
import { inputStyle, PrivateHeading, quietPill } from "../_private/ui";
import { OfflineBootstrap, useSupportDate } from "../_support/ui";

type Notice = "saved" | "saveError" | "invalidPhoto" | "draftSaved" | "draftCleared";

export function VaultScreen() {
  const t = useTranslations("pantry");
  const formatDate = useSupportDate();
  const local = useVault();
  const { items, draft } = local.vault;
  const fileInput = useRef<HTMLInputElement>(null);
  const [composer, setComposer] = useState(false);
  const [editingDraft, setEditingDraft] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<Notice | null>(null);

  async function saveNote(text: string, tags: VaultTag[]) {
    setBusy(true);
    try {
      await local.addNote(text, tags);
      setComposer(false);
      setNotice("saved");
    } catch {
      setNotice("saveError");
    } finally {
      setBusy(false);
    }
  }

  async function savePhoto(file: File) {
    setBusy(true);
    try {
      setNotice(await local.addPhoto(file) ? "saved" : "invalidPhoto");
    } catch {
      setNotice("saveError");
    } finally {
      setBusy(false);
    }
  }

  async function deleteItem(id: string) {
    setBusy(true);
    try {
      await local.remove(id);
      setSelected((ids) => ids.filter((itemId) => itemId !== id));
      setNotice(null);
    } catch {
      setNotice("saveError");
    } finally {
      setBusy(false);
    }
  }

  async function saveAttachment(ids: string[]) {
    setBusy(true);
    try {
      await local.saveDraft(ids);
      setEditingDraft(false);
      setSelected([]);
      setNotice(ids.length ? "draftSaved" : "draftCleared");
    } catch {
      setNotice("saveError");
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenColumn>
      <OfflineBootstrap />
      <PrivateHeading eyebrow={t("eyebrow")} title={t("headline")} intro={t("intro")} tone="slate" />
      <div className="grid grid-cols-2 gap-2.5">
        <Button type="button" disabled={!local.ready || busy} onClick={() => { setComposer(!composer); setNotice(null); }}>
          {t("addNote")}
        </Button>
        <button type="button" disabled={!local.ready || busy} className="min-h-[52px] rounded-full bg-surface px-4 font-semibold text-accent-ink disabled:opacity-50"
          onClick={() => fileInput.current?.click()}>{t("addPhoto")}</button>
        <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,image/heic,image/heif" hidden
          onChange={(event) => {
            const file = event.currentTarget.files?.[0];
            event.currentTarget.value = "";
            if (file && !busy) void savePhoto(file);
          }} />
      </div>

      {composer && <NoteForm busy={busy} onSave={saveNote} onClose={() => setComposer(false)} />}
      {notice && <p role="status" className="px-2 text-sm text-muted">{t(notice)}</p>}
      <Card className="py-3">
        {items.length > 0 ? (
          <ul className="divide-y divide-line">
            {items.map((item) => (
              <Entry key={item.id} item={item} selected={selected.includes(item.id)} editingDraft={editingDraft} busy={busy}
                onSelect={() => setSelected((ids) => ids.includes(item.id) ? ids.filter((id) => id !== item.id) : [...ids, item.id])}
                onDelete={() => void deleteItem(item.id)} photoBlob={local.photoBlob} />
            ))}
          </ul>
        ) : (
          <p className="py-3 text-sm text-muted">{t(local.failed ? "loadError" : local.ready ? "empty" : "loading")}</p>
        )}
      </Card>
      <div className="mt-auto flex flex-col gap-2.5 pt-4">
        {/* NOTE(design-conflict): the vault attachment stays in the encrypted on-device draft. */}
        <p className="px-2 text-center text-sm text-muted">{t("share")}</p>
        <p className="px-2 text-center text-xs text-muted">{t("draftLocal")}</p>
        {draft && !editingDraft && (
          <Card className="py-3">
            <Eyebrow tone="slate">{t("draftLabel")}</Eyebrow>
            <p className="mt-1 text-sm">{t("attached", { count: draft.itemIds.length })}</p>
            <ul className="mt-2 divide-y divide-line text-sm text-muted">
              {items.filter((item) => draft.itemIds.includes(item.id)).map((item) => (
                <li key={item.id} className="py-1.5">
                  {t(item.kind)} · {formatDate(item.createdAt)}
                </li>
              ))}
            </ul>
            <button className="mt-1 min-h-11 text-sm font-semibold text-accent-ink" type="button" disabled={busy}
              onClick={() => void saveAttachment([])}>{t("clearDraft")}</button>
          </Card>
        )}
        {editingDraft ? (
          <div className="flex gap-2">
            <Button type="button" disabled={busy || selected.length === 0} onClick={() => void saveAttachment(selected)}>{t("saveDraft", { count: selected.length })}</Button>
            <button type="button" className={quietPill} disabled={busy} onClick={() => { setEditingDraft(false); setSelected([]); }}>{t("cancel")}</button>
          </div>
        ) : (
          <button type="button" className={quietPill} disabled={busy || items.length === 0}
            onClick={() => { setSelected(draft?.itemIds ?? []); setEditingDraft(true); setNotice(null); }}>
            {t(draft ? "editDraft" : "prepareDraft")}
          </button>
        )}
      </div>
    </ScreenColumn>
  );
}

function NoteForm({ busy, onSave, onClose }: {
  busy: boolean;
  onSave: (text: string, tags: VaultTag[]) => Promise<void>;
  onClose: () => void;
}) {
  const t = useTranslations("pantry");
  const [text, setText] = useState("");
  const [tags, setTags] = useState<VaultTag[]>([]);
  useEffect(() => registerSensitiveState(() => { setText(""); setTags([]); }), []);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = noteTextSchema.safeParse(text);
    if (parsed.success && !busy) void onSave(parsed.data, tags);
  }
  return (
    <Card>
      <form onSubmit={submit} className="grid gap-3">
        <label className="grid gap-1.5 text-sm font-semibold">
          {t("write")}
          <textarea value={text} onChange={(event) => setText(event.target.value)}
            rows={4} spellCheck={false} autoComplete="off" maxLength={4000} required
            className={inputStyle} />
        </label>
        <fieldset>
          <legend className="mb-1 text-sm text-muted">{t("optionalTags")}</legend>
          <div className="flex flex-wrap gap-1.5">
            {vaultTags.map((tag) => (
              <Chip key={tag} type="button" className="px-3 text-xs" selected={tags.includes(tag)} disabled={busy}
                onClick={() => setTags((current) => current.includes(tag) ? current.filter((item) => item !== tag) : [...current, tag])}>
                {t(`tags.${tag}`)}
              </Chip>
            ))}
          </div>
        </fieldset>
        <div className="flex gap-2">
          <Button type="submit" disabled={busy || !text.trim()}>{t("save")}</Button>
          <button type="button" className={quietPill} disabled={busy} onClick={onClose}>{t("cancel")}</button>
        </div>
      </form>
    </Card>
  );
}

function Entry({ item, selected, editingDraft, busy, onSelect, onDelete, photoBlob }: {
  item: VaultItem;
  selected: boolean;
  editingDraft: boolean;
  busy: boolean;
  onSelect: () => void;
  onDelete: () => void;
  photoBlob: ReturnType<typeof useVault>["photoBlob"];
}) {
  const t = useTranslations("pantry");
  const formatter = useFormatter();
  const formatDate = useSupportDate();
  const [confirming, setConfirming] = useState(false);
  const time = formatter.dateTime(new Date(item.createdAt), { timeStyle: "short", timeZone: ADDIS_TIME_ZONE });
  const date = formatDate(item.createdAt);

  return (
    <li className="flex gap-3 py-3">
      <span className={cn("grid size-12 shrink-0 place-items-center rounded-2xl text-[10px] font-bold uppercase tracking-wide",
        item.kind === "note" ? "bg-accent-soft text-accent-ink" : "bg-slate-soft text-slate")}>{t(item.kind)}</span>
      <div className="min-w-0 flex-1">
        <time dateTime={item.createdAt} className="text-xs text-muted">{date} · {time}</time>
        {item.kind === "note"
          ? <p className="mt-1 wrap-anywhere whitespace-pre-wrap text-[15px]">{item.text}</p>
          : <Photo item={item} openPhoto={photoBlob} />}
        {item.tags.length > 0 && <ul aria-label={t("optionalTags")} className="mt-2 flex flex-wrap gap-1.5">
          {item.tags.map((tag) => <li key={tag} className="rounded-full bg-sunken px-2.5 py-1 text-xs text-muted">{t(`tags.${tag}`)}</li>)}
        </ul>}
        {editingDraft ? (
          <button type="button" aria-pressed={selected} onClick={onSelect} className="flex min-h-11 items-center gap-2 text-sm">
            <CheckCircle checked={selected} />{t(selected ? "selected" : "select")}
          </button>
        ) : confirming ? (
          <div className="mt-2 flex flex-wrap items-center gap-x-3 text-sm">
            <span className="w-full text-muted">{t("confirmDelete")}</span>
            <button type="button" disabled={busy} className="min-h-11 font-semibold text-accent-ink" onClick={() => { setConfirming(false); onDelete(); }}>{t("delete")}</button>
            <button type="button" className="min-h-11" onClick={() => setConfirming(false)}>{t("cancel")}</button>
          </div>
        ) : (
          <button type="button" className="min-h-11 text-sm font-semibold text-muted" onClick={() => setConfirming(true)}>{t("remove")}</button>
        )}
      </div>
    </li>
  );
}

function Photo({ item, openPhoto }: {
  item: Extract<VaultItem, { kind: "photo" }>;
  openPhoto: ReturnType<typeof useVault>["photoBlob"];
}) {
  const t = useTranslations("pantry");
  const current = useRef<string | null>(null);
  const version = useRef(0);
  const [url, setUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const release = () => {
      version.current++;
      if (current.current) URL.revokeObjectURL(current.current);
      current.current = null;
    };
    const unregister = registerSensitiveState(() => {
      release();
      setUrl(null);
    });
    return () => { unregister(); release(); };
  }, []);

  async function toggle() {
    if (url) {
      URL.revokeObjectURL(url);
      current.current = null;
      setUrl(null);
      return;
    }
    setBusy(true);
    setFailed(false);
    const token = ++version.current;
    try {
      const blob = await openPhoto(item);
      if (token !== version.current) return;
      const next = URL.createObjectURL(blob);
      current.current = next;
      setUrl(next);
    } catch {
      if (token === version.current) setFailed(true);
    } finally {
      if (token === version.current) setBusy(false);
    }
  }

  return (
    <div>
      <button type="button" disabled={busy} aria-expanded={Boolean(url)} className="min-h-11 text-sm font-semibold text-accent-ink" onClick={() => void toggle()}>
        {t(url ? "hidePhoto" : "viewPhoto")}
      </button>
      {url && !failed && (
        // eslint-disable-next-line @next/next/no-img-element -- Decrypted blob URL stays on her device.
        <img src={url} alt={t("photo")} className="max-h-72 w-full rounded-xl object-contain"
          onError={() => {
            URL.revokeObjectURL(url);
            current.current = null;
            setUrl(null);
            setFailed(true);
          }} />
      )}
      {failed && <p role="status" className="text-sm text-muted">{t("photoError")}</p>}
    </div>
  );
}
