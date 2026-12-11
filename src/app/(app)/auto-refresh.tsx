"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

// Re-reads the page's data every few seconds so changes made elsewhere (another tab, an assistant through the API) show up.
// It never refreshes while you might be working: tab hidden, cursor in a field, a pop-up window or "add" panel open, or a drag in progress.
export function AutoRefresh({ seconds = 5 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    let dragging = false;
    const down = () => { dragging = true; }, up = () => { dragging = false; };
    document.addEventListener("dragstart", down);
    document.addEventListener("dragend", up);
    document.addEventListener("drop", up);
    const id = setInterval(() => {
      const el = document.activeElement;
      const typing = el instanceof HTMLElement && (el.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
      if (document.visibilityState === "visible" && !dragging && !typing && !document.querySelector("dialog[open], details[open], [role=dialog]")) router.refresh();
    }, seconds * 1000);
    return () => { clearInterval(id); document.removeEventListener("dragstart", down); document.removeEventListener("dragend", up); document.removeEventListener("drop", up); };
  }, [router, seconds]);
  return null;
}
