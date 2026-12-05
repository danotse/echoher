"use client";

import { z } from "zod";
import { CleanStorySchema, type CleanStory } from "@/lib/ai/schemas";
import {
  CreateCommentResponseSchema,
  CreateStoryResponseSchema,
  ListStoriesResponseSchema,
  OwnStoriesResponseSchema,
  StoryDetailSchema,
  type CreateCommentResponse,
  type CreateStoryRequest,
  type CreateStoryResponse,
  type OwnStoriesResponse,
  type StoryDetail,
  type StorySummary,
} from "@/lib/contracts";
import type { Locale } from "@/i18n/config";

// Community stories in the browser. Failures come back as null, never a raw error.

const TIMEOUT_MS = 30_000;

async function postJson<T>(url: string, body: unknown, schema: z.ZodType<T>): Promise<T | null> {
  try {
    const res = await fetch(url, {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const parsed = schema.safeParse(await res.json().catch(() => null));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function listStories(locale: Locale, signal?: AbortSignal): Promise<StorySummary[]> {
  const res = await fetch(`/api/stories?locale=${locale}`, { cache: "no-store", signal });
  if (!res.ok) throw new Error("stories unavailable");
  return ListStoriesResponseSchema.parse(await res.json()).stories;
}

export async function getStory(id: string, locale: Locale, signal?: AbortSignal): Promise<StoryDetail | null> {
  const params = new URLSearchParams({ id, locale });
  const res = await fetch(`/api/stories/one?${params}`, { cache: "no-store", signal });
  if (res.status === 404) return null;
  if (!res.ok) throw new Error("story unavailable");
  return StoryDetailSchema.parse(await res.json());
}

export const cleanStory = (text: string, locale: Locale): Promise<CleanStory | null> =>
  postJson("/api/ai/clean-story", { text, locale }, CleanStorySchema);

export const createStory = (req: CreateStoryRequest): Promise<CreateStoryResponse | null> =>
  postJson("/api/stories", req, CreateStoryResponseSchema);

export const postComment = (storyId: string, body: string, locale: Locale): Promise<CreateCommentResponse | null> =>
  postJson("/api/stories/comments", { storyId, body, locale }, CreateCommentResponseSchema);

export const ownStories = (stories: Array<{ storyId: string; deleteToken: string }>): Promise<OwnStoriesResponse | null> =>
  postJson("/api/stories/own", { stories }, OwnStoriesResponseSchema);

export async function deleteStory(storyId: string, deleteToken: string): Promise<boolean> {
  try {
    const res = await fetch("/api/stories/delete", {
      method: "POST",
      credentials: "same-origin",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ storyId, deleteToken }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    return res.status === 204 || res.status === 404;
  } catch {
    return false;
  }
}
