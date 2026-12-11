"use client";

import { useState } from "react";

type Company = { id: string; name: string };
type Contact = { id: string; full_name: string; company_id: string | null };

// Company and contact pickers that belong together: with a company chosen, only its contacts are offered.
// Picking a contact first fills in its company. With no company chosen, every contact is offered.
export function CompanyContact({ companies, contacts, company: c0 = "", contact: p0 = "", labels, className, requiredCompany = false }: {
  companies: Company[]; contacts: Contact[]; company?: string; contact?: string;
  labels: { company: string; contact: string; none: string }; className: string; requiredCompany?: boolean;
}) {
  const [company, setCompany] = useState(c0);
  const [contact, setContact] = useState(p0);
  // The current contact stays listed even if it belongs elsewhere (an old deal), so it is never dropped silently.
  const shown = company ? contacts.filter((c) => c.company_id === company || c.id === contact) : contacts;
  return (
    <>
      <select name="company_id" value={company} onChange={(e) => { setCompany(e.target.value); if (contacts.find((c) => c.id === contact)?.company_id !== e.target.value) setContact(""); }} required={requiredCompany} aria-label={labels.company} className={className}>
        <option value="">{requiredCompany ? labels.company : `${labels.company}: ${labels.none}`}</option>
        {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <select name="contact_id" value={contact} onChange={(e) => { setContact(e.target.value); const own = contacts.find((c) => c.id === e.target.value)?.company_id; if (own && !company) setCompany(own); }} aria-label={labels.contact} className={className}>
        <option value="">{labels.contact}: {labels.none}</option>
        {shown.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
      </select>
    </>
  );
}

type Deal = { id: string; title: string; contact_id: string | null };

// Contact and deal pickers for tasks: with a contact chosen only that contact's deals are offered; picking a deal first fills in its contact.
export function ContactDeal({ contacts, deals, labels, className }: {
  contacts: { id: string; full_name: string }[]; deals: Deal[];
  labels: { contact: string; deal: string; none: string }; className: string;
}) {
  const [contact, setContact] = useState("");
  const [deal, setDeal] = useState("");
  const shown = contact ? deals.filter((d) => d.contact_id === contact) : deals;
  return (
    <>
      <select name="contact_id" value={contact} onChange={(e) => { setContact(e.target.value); if (deals.find((d) => d.id === deal)?.contact_id !== e.target.value) setDeal(""); }} aria-label={labels.contact} className={className}>
        <option value="">{labels.contact}: {labels.none}</option>
        {contacts.map((c) => <option key={c.id} value={c.id}>{c.full_name}</option>)}
      </select>
      <select name="deal_id" value={deal} onChange={(e) => { setDeal(e.target.value); const own = deals.find((d) => d.id === e.target.value)?.contact_id; if (own && !contact) setContact(own); }} aria-label={labels.deal} className={className}>
        <option value="">{labels.deal}: {labels.none}</option>
        {shown.map((d) => <option key={d.id} value={d.id}>{d.title}</option>)}
      </select>
    </>
  );
}
