"use client";

// The few Mini App calls we need, sent straight to the Telegram client, so no third-party
// script is loaded (https://core.telegram.org/api/web-events).

type Proxy = { postEvent: (type: string, data: string) => void };

function proxy(): Proxy | null {
  const candidate = (window as unknown as { TelegramWebviewProxy?: unknown }).TelegramWebviewProxy;
  return typeof candidate === "object" && candidate !== null && "postEvent" in candidate ? (candidate as Proxy) : null;
}

export function postEvent(type: "web_app_ready" | "web_app_expand" | "web_app_close", data: Record<string, unknown> = {}) {
  const native = proxy();
  if (native) return native.postEvent(type, JSON.stringify(data));
  if (window.parent !== window) {
    window.parent.postMessage(JSON.stringify({ eventType: type, eventData: data }), "https://web.telegram.org");
  }
}

/**
 * Telegram passes the signed launch data in the URL hash. Read it once, then remove it from
 * the address bar and history: it names her Telegram account.
 */
export function takeInitData(): string | null {
  const hash = new URLSearchParams(window.location.hash.slice(1));
  const initData = hash.get("tgWebAppData");
  if (window.location.hash) window.history.replaceState(null, "", window.location.pathname);
  return initData;
}
