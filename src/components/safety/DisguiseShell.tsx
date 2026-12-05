"use client";

import { usePathname } from "next/navigation";
import { useEffect, type ReactNode } from "react";
import { DISGUISES, readDisguise, subscribeDisguise } from "./disguise";

function setLink(rel: string, href: string) {
  const links = document.querySelectorAll<HTMLLinkElement>(`link[rel~="${rel}"]`);
  if (links.length === 0) {
    const link = document.createElement("link");
    link.rel = rel;
    link.href = href;
    document.head.appendChild(link);
    return;
  }
  links.forEach((link) => {
    if (link.getAttribute("href") !== href) link.href = href;
  });
}

function applyDisguise() {
  const { title, icon, manifest } = DISGUISES[readDisguise()];
  if (document.title !== title) document.title = title;
  setLink("icon", icon);
  setLink("manifest", manifest);
}

/** Keeps the tab title, favicon and manifest on the disguise app, on every navigation. */
export function DisguiseShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();

  useEffect(() => {
    applyDisguise();
    const unsubscribe = subscribeDisguise(applyDisguise);
    // Re-apply if anything (metadata updates, a library) changes the title.
    const titleEl = document.querySelector("title");
    const observer = new MutationObserver(applyDisguise);
    if (titleEl) observer.observe(titleEl, { childList: true, characterData: true, subtree: true });
    return () => {
      unsubscribe();
      observer.disconnect();
    };
  }, [pathname]);

  return <>{children}</>;
}
