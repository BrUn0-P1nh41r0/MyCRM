"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Re-reads the page's data every few seconds so changes made elsewhere (another tab, an assistant through the API) show up.
// It never refreshes while you might be working: tab hidden, cursor in a field, a pop-up window or "add" panel open, a drag in progress, or the server unreachable.
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    let dragging = false;
    const down = () => { dragging = true; }, up = () => { dragging = false; };
    document.addEventListener("dragstart", down);
    document.addEventListener("dragend", up);
    document.addEventListener("drop", up);
    const idle = () => {
      const el = document.activeElement;
      const typing = el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
      return document.visibilityState === "visible" && navigator.onLine && !dragging && !typing && !document.querySelector("dialog[open], details[open], [role=dialog]");
    };
    const id = setInterval(async () => {
      if (!idle()) return;
      // A refresh that fails makes Next load the whole page again, which offline leaves a blank screen: ask the server first.
      try { if (!(await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store", signal: AbortSignal.timeout(4000) })).ok) return; } catch { return; }
      if (idle()) router.refresh();
    }, seconds * 1000);
    return () => { clearInterval(id); document.removeEventListener("dragstart", down); document.removeEventListener("dragend", up); document.removeEventListener("drop", up); };
  }, [router, seconds]);
  return null;
}
