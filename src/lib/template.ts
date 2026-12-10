// Plain-text templates with {{name}}-style placeholders. Unknown placeholders are left visible so a typo is noticed.
export const renderTemplate = (text: string, vars: Record<string, string | null | undefined>) =>
  text.replace(/\{\{\s*(\w+)\s*\}\}/g, (m, k: string) => vars[k] ?? (k in vars ? "" : m));
