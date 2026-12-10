"use client";

// Opens the chat in a new tab (must happen inside the click so popup blockers allow it) and logs that it was started.
export function WhatsAppButton({ href, label, log }: { href: string; label: string; log: () => Promise<void> }) {
  return (
    <button
      type="button"
      onClick={() => { window.open(href, "_blank", "noopener,noreferrer"); void log(); }}
      className="w-fit rounded border border-green-700 px-3 py-2 text-green-700"
    >
      {label}
    </button>
  );
}
