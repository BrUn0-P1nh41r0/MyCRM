"use client";

import { useState } from "react";

type Company = { id: string; name: string };
type Contact = { id: string; full_name: string; company_id: string | null };

// Company and contact pickers that belong together: with a company chosen, only its contacts are offered.
// Picking a contact first fills in its company. With no company chosen, every contact is offered.
export function CompanyContact({ companies, contacts, company: c0 = "", contact: p0 = "", labels, className }: {
  companies: Company[]; contacts: Contact[]; company?: string; contact?: string;
  labels: { company: string; contact: string; none: string }; className: string;
}) {
  const [company, setCompany] = useState(c0);
  const [contact, setContact] = useState(p0);
  // The current contact stays listed even if it belongs elsewhere (an old deal), so it is never dropped silently.
  const shown = company ? contacts.filter((c) => c.company_id === company || c.id === contact) : contacts;
  return (
    <>
      <select name="company_id" value={company} onChange={(e) => { setCompany(e.target.value); if (contacts.find((c) => c.id === contact)?.company_id !== e.target.value) setContact(""); }} aria-label={labels.company} className={className}>
        <option value="">{labels.company}: {labels.none}</option>
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select name="contact_id" value={contact} onChange={(e) => { setContact(e.target.value); const own = contacts.find((c) => c.id === e.target.value)?.company_id; if (own && !company) setCompany(own); }} aria-label={labels.contact} className={className}>
        <option value="">{labels.contact}: {labels.none}</option>
        {shown.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
      </select>
    </>
  );
}
