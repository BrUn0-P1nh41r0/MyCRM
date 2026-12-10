import PDFDocument from "pdfkit";
import { eur, lineNet, quoteTotals, type QuoteLine } from "./quote.ts";

type Lang = "pt-PT" | "en";
export type PdfQuote = {
  number: string; language: Lang; issue_date: string; valid_until: string | null; notes: string | null;
  seller: { legal_name: string | null; name: string; nif: string | null; address: string | null; email: string | null; phone: string | null; website: string | null; iban: string | null };
  client: { name: string | null; nif: string | null; address: string | null; email: string | null };
  items: (QuoteLine & { description: string })[];
};

const L = {
  "pt-PT": { quote: "Orçamento", date: "Data", valid: "Válido até", client: "Cliente", desc: "Descrição", qty: "Qtd", price: "Preço", disc: "Desc.", vat: "IVA", total: "Total",
    net: "Total sem IVA", vatOn: "IVA", grand: "Total a pagar", notes: "Notas", iban: "IBAN", nif: "NIF", foot: "Este documento não serve de fatura." },
  en: { quote: "Quote", date: "Date", valid: "Valid until", client: "Client", desc: "Description", qty: "Qty", price: "Price", disc: "Disc.", vat: "VAT", total: "Total",
    net: "Subtotal", vatOn: "VAT", grand: "Total due", notes: "Notes", iban: "IBAN", nif: "VAT no.", foot: "This document is not an invoice." },
} as const;

const fmtDate = (d: string, lang: Lang) => { const [y, m, day] = d.split("-"); return lang === "en" ? `${y}-${m}-${day}` : `${day}/${m}/${y}`; };

export function renderQuotePdf(q: PdfQuote): Promise<Buffer> {
  const t = L[q.language];
  const doc = new PDFDocument({ size: "A4", margins: { top: 50, left: 50, right: 50, bottom: 30 }, info: { Title: `${t.quote} ${q.number}` } });
  const chunks: Buffer[] = [];
  doc.on("data", (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((res) => doc.on("end", () => res(Buffer.concat(chunks))));
  const lines = (...v: (string | null | undefined)[]) => v.filter(Boolean).join("\n");
  const money = (c: number) => eur(c, q.language);
  const s = q.seller;

  doc.font("Helvetica-Bold").fontSize(16).text(s.legal_name || s.name);
  doc.font("Helvetica").fontSize(9).fillColor("#444")
    .text(lines(s.nif && `${t.nif}: ${s.nif}`, s.address, s.email, s.phone, s.website));
  doc.fillColor("#000").moveDown(1.5);
  doc.font("Helvetica-Bold").fontSize(20).text(`${t.quote} ${q.number}`);
  doc.font("Helvetica").fontSize(10)
    .text(lines(`${t.date}: ${fmtDate(q.issue_date, q.language)}`, q.valid_until && `${t.valid}: ${fmtDate(q.valid_until, q.language)}`));
  const client = lines(q.client.name, q.client.nif && `${t.nif}: ${q.client.nif}`, q.client.address, q.client.email);
  if (client) { doc.moveDown().font("Helvetica-Bold").text(t.client).font("Helvetica").text(client); }
  doc.moveDown();

  const x = [50, 270, 315, 385, 430, 475]; // description, qty, price, disc, vat, total
  const row = (y: number, c: string[], bold = false) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9);
    doc.text(c[0], x[0], y, { width: 215 });
    c.slice(1).forEach((v, i) => doc.text(v, x[i + 1], y, { width: (x[i + 2] ?? 545) - x[i + 1] - 5, align: "right" }));
    return doc.y;
  };
  let y = row(doc.y, [t.desc, t.qty, t.price, t.disc, t.vat, t.total], true) + 3;
  doc.moveTo(50, y).lineTo(545, y).stroke(); y += 5;
  for (const it of q.items) {
    if (y > 740) { doc.addPage(); y = 50; }
    y = row(y, [it.description, String(it.quantity), money(Math.round(it.unit_price * 100)), it.discount_pct ? `${it.discount_pct}%` : "", `${it.vat_rate}%`, money(lineNet(it))]) + 4;
  }
  if (y > 640) { doc.addPage(); y = 50; }
  const tot = quoteTotals(q.items);
  y += 6;
  const sum = (label: string, v: number, bold = false) => {
    doc.font(bold ? "Helvetica-Bold" : "Helvetica").fontSize(9);
    doc.text(label, x[2], y, { width: x[5] - x[2] - 5, align: "right" });
    doc.text(money(v), x[5], y, { width: 70, align: "right" });
    y = doc.y + 2;
  };
  sum(t.net, tot.net);
  for (const v of tot.vat) sum(`${t.vatOn} ${v.rate}%`, v.amount);
  sum(t.grand, tot.total, true);
  doc.x = 50; doc.y = y + 10;
  if (q.notes) doc.moveDown().font("Helvetica-Bold").fontSize(10).text(t.notes, 50).font("Helvetica").fontSize(9).text(q.notes, 50, undefined, { width: 495 });
  if (s.iban) doc.moveDown().font("Helvetica").fontSize(9).text(`${t.iban}: ${s.iban}`, 50);
  doc.fontSize(8).fillColor("#666").text(t.foot, 50, 760, { width: 495, align: "center", lineBreak: false });
  doc.end();
  return done;
}
