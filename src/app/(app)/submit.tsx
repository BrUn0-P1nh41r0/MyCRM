"use client";

import { useFormStatus } from "react-dom";

// Submit button that turns itself off while its form's action runs, so a slow click cannot be sent twice.
export function Submit({ className = "", ...props }: React.ComponentProps<"button">) {
  const { pending } = useFormStatus();
  return <button {...props} disabled={pending || props.disabled} className={`${className} disabled:opacity-50`} />;
}
