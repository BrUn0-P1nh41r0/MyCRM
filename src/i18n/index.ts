import { cookies } from "next/headers";

const en = {
  appName: "MyCRM", signIn: "Sign in", signOut: "Sign out", email: "Email", password: "Password",
  welcome: "Welcome", invalid: "Invalid email or password.", language: "Language",
  home: "Home", contacts: "Contacts", companies: "Companies",
  save: "Save", delete: "Delete", search: "Search", create: "Create", name: "Name", phone: "Phone",
  website: "Website", address: "Address", country: "Country", nif: "NIF (tax number)", company: "Company",
  jobTitle: "Job title", source: "Source", none: "None", noResults: "Nothing here yet.",
  previous: "Previous", next: "Next", confirm: "Are you sure?", invalidNif: "Invalid NIF.", saved: "Saved.",
  newContact: "New contact", newCompany: "New company", importCsv: "Import CSV", exportCsv: "Export CSV",
  importResult: "Import finished",
  created: "created", updated: "updated", skipped: "skipped",
  notes: "Timeline", addNote: "Add entry", tags: "Tags", addTag: "Add tag",
  note: "Note", call: "Call", meeting: "Meeting", whatsapp: "WhatsApp",
  gdpr: "Privacy (GDPR)", legalBasis: "Legal basis", consentAt: "Consent given on", consentSource: "Consent source",
  consent: "Consent", contract: "Contract", legitimate_interest: "Legitimate interest",
  exportData: "Export this person's data", deleteContact: "Delete contact and all data",
  linkedContacts: "Linked contacts", contactsCount: "Contacts",
} as const;

export type Dict = { [K in keyof typeof en]: string };

const ptPT: Dict = {
  appName: "MyCRM", signIn: "Entrar", signOut: "Sair", email: "Email", password: "Palavra-passe",
  welcome: "Bem-vindo", invalid: "Email ou palavra-passe inválidos.", language: "Idioma",
  home: "Início", contacts: "Contactos", companies: "Empresas",
  save: "Guardar", delete: "Eliminar", search: "Pesquisar", create: "Criar", name: "Nome", phone: "Telefone",
  website: "Website", address: "Morada", country: "País", nif: "NIF", company: "Empresa",
  jobTitle: "Cargo", source: "Origem", none: "Nenhuma", noResults: "Ainda não há nada aqui.",
  previous: "Anterior", next: "Seguinte", confirm: "Tem a certeza?", invalidNif: "NIF inválido.", saved: "Guardado.",
  newContact: "Novo contacto", newCompany: "Nova empresa", importCsv: "Importar CSV", exportCsv: "Exportar CSV",
  importResult: "Importação concluída",
  created: "criados", updated: "atualizados", skipped: "ignorados",
  notes: "Histórico", addNote: "Adicionar entrada", tags: "Etiquetas", addTag: "Adicionar etiqueta",
  note: "Nota", call: "Chamada", meeting: "Reunião", whatsapp: "WhatsApp",
  gdpr: "Privacidade (RGPD)", legalBasis: "Base legal", consentAt: "Consentimento dado em", consentSource: "Origem do consentimento",
  consent: "Consentimento", contract: "Contrato", legitimate_interest: "Interesse legítimo",
  exportData: "Exportar os dados desta pessoa", deleteContact: "Eliminar contacto e todos os dados",
  linkedContacts: "Contactos associados", contactsCount: "Contactos",
};

const dictionaries: Record<"pt-PT" | "en", Dict> = { "pt-PT": ptPT, en };

export type Locale = keyof typeof dictionaries;
export const locales = Object.keys(dictionaries) as Locale[];

export async function getLocale(): Promise<Locale> {
  const value = (await cookies()).get("lang")?.value;
  return locales.includes(value as Locale) ? (value as Locale) : "pt-PT";
}

export async function getT() {
  return dictionaries[await getLocale()];
}
