// Portuguese NIF: 9 digits, the last one a mod-11 check digit.
export function isValidNif(nif: string): boolean {
  if (!/^\d{9}$/.test(nif)) return false;
  const sum = [...nif.slice(0, 8)].reduce((s, d, i) => s + Number(d) * (9 - i), 0);
  const check = 11 - (sum % 11);
  return Number(nif[8]) === (check >= 10 ? 0 : check);
}

// Stored as digits only; empty means "no NIF".
export function cleanNif(value: string): string | null {
  const digits = value.replace(/[\s.-]/g, "").replace(/^PT/i, "");
  return digits || null;
}
