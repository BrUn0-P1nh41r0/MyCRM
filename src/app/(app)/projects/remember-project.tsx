"use client";

import { useEffect } from "react";

// Remembers the open project so /projects can reopen it next time. A plain cookie: it holds an id only, and the server checks the id is still a project you can see.
export function RememberProject({ id }: { id: string }) {
  useEffect(() => { document.cookie = `last_project=${id}; path=/; max-age=31536000; samesite=lax`; }, [id]);
  return null;
}
