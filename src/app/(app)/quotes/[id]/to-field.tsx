"use client";

import { useState } from "react";

// Recipient input with a picker when several addresses are known (the quote's contact, the deal's contact, the company's other contacts).
export function ToField({ options, defaultTo, placeholder, className }: { options: { label: string; email: string }[]; defaultTo: string; placeholder: string; className: string }) {
  const [to, setTo] = useState(defaultTo);
  return (
    <>
      {options.length > 1 && (
        <select aria-label={placeholder} value={options.some((o) => o.email === to) ? to : ""} onChange={(e) => e.target.value && setTo(e.target.value)} className={className}>
          <option value="">{placeholder}…</option>
          {options.map((o) => <option key={o.email} value={o.email}>{o.label} · {o.email}</option>)}
        </select>
      )}
      <input name="to" type="email" required value={to} onChange={(e) => setTo(e.target.value)} placeholder={placeholder} aria-label={placeholder} className={className} />
    </>
  );
}
