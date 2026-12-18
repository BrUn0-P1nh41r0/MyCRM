export type QuoteLine = { quantity: number; unit_price: number; discount_pct: number; vat_rate: number };

const cents = (n: number) => Math.round(n * 100);

export const lineNet = (l: QuoteLine) => Math.round((l.quantity * cents(l.unit_price) * (100 - l.discount_pct)) / 100);

// All amounts in integer cents; VAT is computed per rate on the summed base, as on Portuguese documents.
export function quoteTotals(lines: QuoteLine[]) {
  const byRate = new Map<number, number>();
  let net = 0;
  for (const l of lines) {
    const n = lineNet(l);
    net += n;
    byRate.set(l.vat_rate, (byRate.get(l.vat_rate) ?? 0) + n);
  }
  const vat = [...byRate].sort((a, b) => b[0] - a[0]).map(([rate, base]) => ({ rate, base, amount: Math.round((base * rate) / 100) }));
  const vatTotal = vat.reduce((s, v) => s + v.amount, 0);
  return { net, vat, vatTotal, total: net + vatTotal };
}

// Manual EUR format: Intl uses U+202F/U+00A0, which the PDF's built-in font cannot draw.
export function eur(c: number, locale: "pt-PT" | "en") {
  const abs = Math.abs(c);
  const whole = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+$)/g, locale === "en" ? "," : " ");
  const frac = String(abs % 100).padStart(2, "0");
  return `${c < 0 ? "-" : ""}${whole}${locale === "en" ? "." : ","}${frac} €`;
}

// Colours of the status badge on the Quotes list.
export const QUOTE_BADGE: Record<string, string> = {
  draft: "bg-zinc-700/60 text-zinc-200",
  sent: "bg-sky-500/20 text-sky-300",
  accepted: "bg-green-500/20 text-green-300",
  rejected: "bg-red-500/20 text-red-300",
};
