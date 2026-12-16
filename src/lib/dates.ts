// European dates everywhere in the UI and on quotes, in both languages.
export const fmtDate = (iso: string) => iso.slice(0, 10).split("-").reverse().join("/");

export const fmtDateTime = (ts: string) =>
  new Intl.DateTimeFormat("en-GB", { dateStyle: "short", timeStyle: "short", timeZone: "Europe/Lisbon" }).format(new Date(ts)).replace(/\/(\d\d),/, "/20$1,");
