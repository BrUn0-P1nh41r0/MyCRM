// Digits for a wa.me link from a free-text phone number, or null if it cannot be a valid number.
// shortcut: a bare 9-digit number is assumed Portuguese (+351); change if you start selling abroad.
export function whatsappNumber(phone: string | null | undefined) {
  const raw = (phone ?? "").trim();
  let d = raw.replace(/\D/g, "");
  if (raw.startsWith("+")) { /* already international */ }
  else if (d.startsWith("00")) d = d.slice(2);
  else if (d.length === 9) d = `351${d}`;
  return d.length >= 8 && d.length <= 15 ? d : null;
}

export const whatsappUrl = (number: string, text: string) => `https://wa.me/${number}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
