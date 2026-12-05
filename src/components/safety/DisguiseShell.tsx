"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { DISGUISES, readDisguise } from "./disguise";

function applyDisguise() {
  const { title, icon } = DISGUISES[readDisguise()];
  if (document.title !== title) document.title = title;
  const links = document.querySelectorAll<HTMLLinkElement>('link[rel~="icon"]');
  if (links.length === 0) {
    const link = document.createElement("link");
    link.rel = "icon";
    document.head.appendChild(link);
    link.href = icon;
  } else {
    links.forEach((link) => {
      if (!link.href.endsWith(icon)) link.href = icon;
    });
  }
}

/** Keeps the tab title and favicon on the disguise app, on every navigation. */
export function DisguiseShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    applyDisguise();
    // Re-apply if anything (metadata updates, a library) changes the title.
    const titleEl = document.querySelector("title");
    if (!titleEl) return;
    const observer = new MutationObserver(applyDisguise);
    observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [pathname]);

  return <>{children}</>;
}
