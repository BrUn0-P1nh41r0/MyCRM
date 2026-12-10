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
  pipeline: "Pipeline", newDeal: "New deal", dealTitle: "Deal title", valueOnce: "One-off price (EUR)", valueMonthly: "Monthly hosting/maintenance (EUR)",
  expectedClose: "Expected close", stage: "Stage", lostReason: "Lost reason", moveTo: "Move to", cancel: "Cancel", contact: "Contact",
  openDeals: "Open deals", openValue: "Open pipeline", weightedForecast: "Weighted forecast", wonRecurring: "Won recurring (monthly)", perMonth: "/month",
  lead: "Lead", contacted: "Contacted", discovery_call: "Discovery call", proposal_sent: "Proposal sent", negotiation: "Negotiation",
  won: "Won", lost: "Lost", in_production: "In production", delivered: "Delivered", lostReasonRequired: "A reason is required to mark a deal as lost.",
  tasks: "Tasks", calendar: "Calendar", newTask: "New task", taskTitle: "What needs doing", dueDate: "Date", dueTime: "Time", task: "Task", deal: "Deal",
  markDone: "Done", reopen: "Reopen", overdue: "Overdue", today: "Today", upcoming: "Upcoming", completed: "Completed", dealCloses: "closes",
  nothingDue: "Nothing due today.", dueToday: "Due today and overdue", previousMonth: "Previous month", nextMonth: "Next month", notesLabel: "Notes",
  quotes: "Quotes", quote: "Quote", newQuote: "New quote", settings: "Settings", companyDetails: "Your company details", legalName: "Legal name", iban: "IBAN",
  issueDate: "Issue date", validUntil: "Valid until", draft: "Draft", sent: "Sent", accepted: "Accepted", rejected: "Rejected",
  addLine: "Add line", description: "Description", quantity: "Qty", unitPrice: "Unit price", discountPct: "Discount %", vatRate: "VAT %",
  subtotal: "Subtotal", vat: "VAT", total: "Total", downloadPdf: "Download PDF", emailQuote: "Email quote", markSent: "Mark as sent", markAccepted: "Mark accepted",
  markRejected: "Mark rejected", backToDraft: "Back to draft", settingsIncomplete: "Your company details are incomplete, so the PDF will show them empty.", createQuote: "Create quote",
  quoteLocked: "This quote has been sent, so it is locked to match what the customer has. Use \"Back to draft\" to edit it.", noItems: "No lines yet.", quoteFromDeal: "Quotes for this deal", quoteNotOk: "Could not save. Check the values.",
  mailbox: "Mailbox", connectMailbox: "Connect Gmail", disconnectMailbox: "Disconnect mailbox", connectedAs: "Connected as", syncNow: "Sync mail now",
  lastSynced: "Last synced", never: "never", imported: "emails imported", moreToImport: "More to import, press again.", mailNotConnected: "Connect your mailbox in Settings first.",
  mailReconnect: "The mailbox login expired. Connect it again.", mailError: "Could not connect the mailbox.", mailConnected: "Mailbox connected.", mailDisconnected: "Mailbox disconnected.",
  mailSent: "Email sent.", mailFailed: "Could not send the email.", mailInvalid: "Check the address, subject and message.", sendEmail: "Send email", sendQuoteEmail: "Send quote by email",
  to: "To", subject: "Subject", message: "Message", templates: "Message templates", templateName: "Template name", newTemplate: "Add template", useTemplate: "Use template",
  templateHint: "Placeholders: {{name}} (contact), {{company}}. Plain text. The subject is only used for email.", syncNote: "Sync imports emails to or from your contacts (last 30 days on first run).",
  openWhatsApp: "Open WhatsApp", whatsappStarted: "WhatsApp chat started", noPhoneForWhatsApp: "Add a valid phone number to use WhatsApp.", templatePick: "Template",
  whatsappHint: "Opens WhatsApp with the message below. Nothing is sent until you press send there.", whatsappMessage: "WhatsApp message",
  channel: "Channel",
  team: "Team", owner: "Owner", staffRole: "Staff", tempPassword: "Temporary password (min. 8)", createStaff: "Create staff account", newPassword: "New password (min. 8)", changePassword: "Change my password",
  staffHint: "Share the email and temporary password with them; they can change it here after logging in. Staff see all CRM data but cannot manage the team or company details.",
  staffNotConfigured: "To create staff accounts, add SUPABASE_SERVICE_ROLE_KEY to the server environment.",
  staff_created: "Account created.", staff_removed: "Account removed.", staff_pwchanged: "Password changed.", staff_invalid: "Enter a valid email and a password of at least 8 characters.",
  staff_exists: "That email already has an account.", staff_forbidden: "Only the owner can do that.", staff_error: "Something went wrong.",
  automations: "Automations", autoHelp: "Create a follow-up task automatically.", trigEnter: "When a deal enters the stage", trigStale: "When a deal stays in the stage",
  autoDays: "Days (task due in N days / waiting N days)", autoWhat: "Task to create",
  reports: "Reports", mrr: "MRR (monthly recurring)", arr: "Annual run rate", wonThisMonth: "Won this month", winRate: "Win rate, last 90 days", avgDeal: "Average deal size",
  avgCycle: "Average sales cycle", days: "days", quoteAcceptance: "Quote acceptance", overdueTasks: "Overdue tasks", dealsByStage: "Deals by stage", wonPerMonth: "One-off value won per month",
  lostReasons: "Lost reasons", noData: "Not enough data yet.", wonOf: "won of", closedWord: "closed", mrrNote: "MRR adds up the monthly value of every won deal. Cancellations are not tracked yet.",
  openPipelineOnce: "Open pipeline (one-off)", acceptedOf: "accepted of", answered: "answered",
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
  pipeline: "Pipeline", newDeal: "Novo negócio", dealTitle: "Título do negócio", valueOnce: "Preço único (EUR)", valueMonthly: "Alojamento/manutenção mensal (EUR)",
  expectedClose: "Fecho previsto", stage: "Fase", lostReason: "Motivo da perda", moveTo: "Mover para", cancel: "Cancelar", contact: "Contacto",
  openDeals: "Negócios em aberto", openValue: "Pipeline em aberto", weightedForecast: "Previsão ponderada", wonRecurring: "Recorrente ganho (mensal)", perMonth: "/mês",
  lead: "Lead", contacted: "Contactado", discovery_call: "Chamada de descoberta", proposal_sent: "Proposta enviada", negotiation: "Negociação",
  won: "Ganho", lost: "Perdido", in_production: "Em produção", delivered: "Entregue", lostReasonRequired: "É necessário indicar o motivo para marcar como perdido.",
  tasks: "Tarefas", calendar: "Calendário", newTask: "Nova tarefa", taskTitle: "O que é preciso fazer", dueDate: "Data", dueTime: "Hora", task: "Tarefa", deal: "Negócio",
  markDone: "Concluir", reopen: "Reabrir", overdue: "Em atraso", today: "Hoje", upcoming: "Próximas", completed: "Concluídas", dealCloses: "fecho previsto",
  nothingDue: "Nada para hoje.", dueToday: "Para hoje e em atraso", previousMonth: "Mês anterior", nextMonth: "Mês seguinte", notesLabel: "Notas",
  quotes: "Orçamentos", quote: "Orçamento", newQuote: "Novo orçamento", settings: "Definições", companyDetails: "Dados da sua empresa", legalName: "Designação social", iban: "IBAN",
  issueDate: "Data de emissão", validUntil: "Válido até", draft: "Rascunho", sent: "Enviado", accepted: "Aceite", rejected: "Recusado",
  addLine: "Adicionar linha", description: "Descrição", quantity: "Qtd", unitPrice: "Preço unitário", discountPct: "Desconto %", vatRate: "IVA %",
  subtotal: "Total sem IVA", vat: "IVA", total: "Total", downloadPdf: "Descarregar PDF", emailQuote: "Enviar por email", markSent: "Marcar como enviado", markAccepted: "Marcar como aceite",
  markRejected: "Marcar como recusado", backToDraft: "Voltar a rascunho", settingsIncomplete: "Os dados da sua empresa estão incompletos, por isso o PDF vai mostrá-los vazios.", createQuote: "Criar orçamento",
  quoteLocked: "Este orçamento já foi enviado e está bloqueado para coincidir com o que o cliente tem. Use \"Voltar a rascunho\" para o editar.", noItems: "Ainda sem linhas.", quoteFromDeal: "Orçamentos deste negócio", quoteNotOk: "Não foi possível guardar. Verifique os valores.",
  mailbox: "Caixa de correio", connectMailbox: "Ligar Gmail", disconnectMailbox: "Desligar caixa de correio", connectedAs: "Ligada como", syncNow: "Sincronizar email agora",
  lastSynced: "Última sincronização", never: "nunca", imported: "emails importados", moreToImport: "Há mais para importar, carregue outra vez.", mailNotConnected: "Ligue primeiro a sua caixa de correio nas Definições.",
  mailReconnect: "O acesso à caixa de correio expirou. Ligue-a de novo.", mailError: "Não foi possível ligar a caixa de correio.", mailConnected: "Caixa de correio ligada.", mailDisconnected: "Caixa de correio desligada.",
  mailSent: "Email enviado.", mailFailed: "Não foi possível enviar o email.", mailInvalid: "Verifique o endereço, o assunto e a mensagem.", sendEmail: "Enviar email", sendQuoteEmail: "Enviar orçamento por email",
  to: "Para", subject: "Assunto", message: "Mensagem", templates: "Modelos de mensagem", templateName: "Nome do modelo", newTemplate: "Adicionar modelo", useTemplate: "Usar modelo",
  templateHint: "Campos: {{name}} (contacto), {{company}}. Texto simples. O assunto só é usado no email.", syncNote: "A sincronização importa os emails de e para os seus contactos (últimos 30 dias na primeira vez).",
  openWhatsApp: "Abrir WhatsApp", whatsappStarted: "Conversa WhatsApp iniciada", noPhoneForWhatsApp: "Adicione um telefone válido para usar o WhatsApp.", templatePick: "Modelo",
  whatsappHint: "Abre o WhatsApp com a mensagem abaixo. Nada é enviado até carregar em enviar lá.", whatsappMessage: "Mensagem de WhatsApp",
  channel: "Canal",
  team: "Equipa", owner: "Proprietário", staffRole: "Colaborador", tempPassword: "Palavra-passe temporária (mín. 8)", createStaff: "Criar conta de colaborador", newPassword: "Nova palavra-passe (mín. 8)", changePassword: "Alterar a minha palavra-passe",
  staffHint: "Partilhe o email e a palavra-passe temporária com o colaborador; pode alterá-la aqui depois de entrar. Os colaboradores veem todos os dados do CRM, mas não gerem a equipa nem os dados da empresa.",
  staffNotConfigured: "Para criar contas de colaboradores, adicione SUPABASE_SERVICE_ROLE_KEY ao ambiente do servidor.",
  staff_created: "Conta criada.", staff_removed: "Conta removida.", staff_pwchanged: "Palavra-passe alterada.", staff_invalid: "Indique um email válido e uma palavra-passe com pelo menos 8 caracteres.",
  staff_exists: "Esse email já tem conta.", staff_forbidden: "Só o proprietário pode fazer isto.", staff_error: "Algo correu mal.",
  automations: "Automações", autoHelp: "Cria uma tarefa de acompanhamento automaticamente.", trigEnter: "Quando um negócio entra na fase", trigStale: "Quando um negócio fica parado na fase",
  autoDays: "Dias (tarefa para daqui a N dias / parado há N dias)", autoWhat: "Tarefa a criar",
  reports: "Relatórios", mrr: "MRR (recorrente mensal)", arr: "Recorrente anual", wonThisMonth: "Ganho este mês", winRate: "Taxa de sucesso, últimos 90 dias", avgDeal: "Valor médio por negócio",
  avgCycle: "Ciclo de venda médio", days: "dias", quoteAcceptance: "Aceitação de orçamentos", overdueTasks: "Tarefas em atraso", dealsByStage: "Negócios por fase", wonPerMonth: "Valor único ganho por mês",
  lostReasons: "Motivos de perda", noData: "Ainda sem dados suficientes.", wonOf: "ganhos em", closedWord: "fechados", mrrNote: "O MRR soma o valor mensal de todos os negócios ganhos. Os cancelamentos ainda não são registados.",
  openPipelineOnce: "Pipeline em aberto (valor único)", acceptedOf: "aceites em", answered: "respondidos",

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
