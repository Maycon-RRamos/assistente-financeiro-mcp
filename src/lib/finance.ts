// Tipos e regras de cálculo compartilhados entre o painel e o assistente.
// Valores seguem a convenção da Plaid: amount > 0 é saída, amount < 0 é entrada.

export type Account = {
  id: string;
  name: string;
  officialName: string | null;
  mask: string | null;
  type: string;
  subtype: string | null;
  current: number | null;
  available: number | null;
  limit: number | null;
  currency: string;
};

export type Transaction = {
  id: string;
  date: string; // AAAA-MM-DD
  name: string;
  merchant: string | null;
  amount: number;
  currency: string;
  accountId: string;
  category: string;
  pending: boolean;
};

export type FinancialData = {
  accounts: Account[];
  transactions: Transaction[];
  /** Último dia coberto pela consulta (AAAA-MM-DD). */
  referenceDate: string;
  /** Primeiro dia coberto pela consulta (AAAA-MM-DD). */
  startDate: string;
};

export type FinancialResult = { ok: true; data: FinancialData } | { ok: false; error: string };

export const HISTORY_DAYS = 90;
export const PERIODS: readonly number[] = [30, 60, 90];
export const DEFAULT_PERIOD = 30;

export function normalizePeriod(value: unknown): number {
  const n = Number(value);
  return PERIODS.includes(n) ? n : DEFAULT_PERIOD;
}

const DEBT_TYPES = new Set(["credit", "loan"]);
const TRANSFER_CATEGORIES = new Set(["TRANSFER_IN", "TRANSFER_OUT"]);

export function isDebtAccount(account: Account): boolean {
  return DEBT_TYPES.has(account.type);
}

export function primaryCurrency(data: FinancialData): string {
  return data.accounts[0]?.currency ?? data.transactions[0]?.currency ?? "USD";
}

/** Saldo total: soma do saldo atual das contas que guardam dinheiro (não inclui cartões e empréstimos). */
export function totalBalance(accounts: Account[]): number {
  return accounts.filter((a) => !isDebtAccount(a)).reduce((sum, a) => sum + (a.current ?? 0), 0);
}

/** Dívidas: soma do saldo devedor de cartões de crédito e empréstimos. */
export function totalDebt(accounts: Account[]): number {
  return accounts.filter(isDebtAccount).reduce((sum, a) => sum + (a.current ?? 0), 0);
}

export function shiftDate(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

/** Transações dos últimos `days` dias, contando o dia de referência. */
export function filterByPeriod(
  transactions: Transaction[],
  referenceDate: string,
  days: number,
): Transaction[] {
  const start = shiftDate(referenceDate, -(days - 1));
  return transactions.filter((t) => t.date >= start && t.date <= referenceDate);
}

/** Gasto: saída de dinheiro que não é transferência entre contas. */
export function isExpense(t: Transaction): boolean {
  return t.amount > 0 && !TRANSFER_CATEGORIES.has(t.category);
}

export function totalSpent(transactions: Transaction[]): number {
  return transactions.filter(isExpense).reduce((sum, t) => sum + t.amount, 0);
}

export function totalInflow(transactions: Transaction[]): number {
  return transactions.filter((t) => t.amount < 0).reduce((sum, t) => sum - t.amount, 0);
}

export function topExpenses(transactions: Transaction[], count: number): Transaction[] {
  return transactions
    .filter(isExpense)
    .sort((a, b) => b.amount - a.amount || b.date.localeCompare(a.date))
    .slice(0, count);
}

export function recentTransactions(transactions: Transaction[], count: number): Transaction[] {
  return [...transactions].sort((a, b) => b.date.localeCompare(a.date)).slice(0, count);
}

export type CategoryTotal = { category: string; label: string; total: number; share: number };

export function spendingByCategory(transactions: Transaction[]): CategoryTotal[] {
  const totals = new Map<string, number>();
  for (const t of transactions.filter(isExpense)) {
    totals.set(t.category, (totals.get(t.category) ?? 0) + t.amount);
  }
  const all = [...totals.values()].reduce((s, v) => s + v, 0);
  return [...totals.entries()]
    .map(([category, total]) => ({
      category,
      label: categoryLabel(category),
      total,
      share: all > 0 ? total / all : 0,
    }))
    .sort((a, b) => b.total - a.total);
}

export type WeekTotal = { weekStart: string; label: string; total: number };

export function spendingByWeek(
  transactions: Transaction[],
  referenceDate: string,
  days: number,
): WeekTotal[] {
  const weeks: WeekTotal[] = [];
  const count = Math.ceil(days / 7);
  for (let i = count - 1; i >= 0; i--) {
    const end = shiftDate(referenceDate, -i * 7);
    const start = shiftDate(end, -6);
    const total = transactions
      .filter((t) => isExpense(t) && t.date >= start && t.date <= end)
      .reduce((s, t) => s + t.amount, 0);
    weeks.push({ weekStart: start, label: formatShortDate(start), total });
  }
  return weeks;
}

/** Nome do estabelecimento sem códigos e números de referência. */
export function merchantLabel(t: Transaction): string {
  if (t.merchant) return t.merchant;
  const cleaned = t.name
    .split(/\s+/)
    .filter((token) => !/[\d*/]/.test(token) && token !== "-")
    .join(" ")
    .trim();
  return cleaned || t.name;
}

export type Pattern = { title: string; highlight: string; description: string };

const WEEKDAYS = [
  "domingo",
  "segunda-feira",
  "terça-feira",
  "quarta-feira",
  "quinta-feira",
  "sexta-feira",
  "sábado",
];

function percent(value: number): string {
  return `${Math.round(value * 100)}%`;
}

/** Até três padrões de gastos calculados a partir das transações informadas. */
export function spendingPatterns(transactions: Transaction[]): Pattern[] {
  const expenses = transactions.filter(isExpense);
  const first = expenses[0];
  if (!first) return [];
  const currency = first.currency;
  const total = expenses.reduce((s, t) => s + t.amount, 0);
  const patterns: Pattern[] = [];

  const topCategory = spendingByCategory(expenses)[0];
  if (topCategory) {
    patterns.push({
      title: "Categoria que mais pesa",
      highlight: topCategory.label,
      description: `Concentra ${percent(topCategory.share)} dos gastos do período (${formatMoney(topCategory.total, currency)}).`,
    });
  }

  const byMerchant = new Map<string, { total: number; count: number }>();
  for (const t of expenses) {
    const key = merchantLabel(t);
    const entry = byMerchant.get(key) ?? { total: 0, count: 0 };
    entry.total += t.amount;
    entry.count += 1;
    byMerchant.set(key, entry);
  }
  const merchants = [...byMerchant.entries()].sort((a, b) => b[1].total - a[1].total);
  const recurring = merchants.find(([, m]) => m.count >= 2);
  const topMerchant = merchants[0];
  if (recurring) {
    const [name, m] = recurring;
    patterns.push({
      title: "Despesa recorrente de maior valor",
      highlight: name,
      description: `${m.count} lançamentos no período, somando ${formatMoney(m.total, currency)} (média de ${formatMoney(m.total / m.count, currency)} cada).`,
    });
  } else if (topMerchant) {
    const [name, m] = topMerchant;
    patterns.push({
      title: "Maior destino dos gastos",
      highlight: name,
      description: `${formatMoney(m.total, currency)} em ${m.count} lançamento${m.count > 1 ? "s" : ""}, ${percent(m.total / total)} do total. Nenhuma despesa se repetiu no período.`,
    });
  }

  const byWeekday = new Map<number, { total: number; count: number }>();
  for (const t of expenses) {
    const day = new Date(`${t.date}T00:00:00Z`).getUTCDay();
    const entry = byWeekday.get(day) ?? { total: 0, count: 0 };
    entry.total += t.amount;
    entry.count += 1;
    byWeekday.set(day, entry);
  }
  const topDay = [...byWeekday.entries()].sort((a, b) => b[1].total - a[1].total)[0];
  if (topDay) {
    const [day, d] = topDay;
    patterns.push({
      title: "Dia da semana com mais gastos",
      highlight: WEEKDAYS[day] ?? "",
      description: `${formatMoney(d.total, currency)} em ${d.count} lançamento${d.count > 1 ? "s" : ""}, ${percent(d.total / total)} dos gastos do período.`,
    });
  }

  return patterns;
}

const CATEGORY_LABELS: Record<string, string> = {
  INCOME: "Renda",
  TRANSFER_IN: "Transferência recebida",
  TRANSFER_OUT: "Transferência enviada",
  LOAN_PAYMENTS: "Pagamento de dívidas",
  BANK_FEES: "Tarifas bancárias",
  ENTERTAINMENT: "Lazer",
  FOOD_AND_DRINK: "Alimentação",
  GENERAL_MERCHANDISE: "Compras",
  HOME_IMPROVEMENT: "Casa",
  MEDICAL: "Saúde",
  PERSONAL_CARE: "Cuidados pessoais",
  GENERAL_SERVICES: "Serviços",
  GOVERNMENT_AND_NON_PROFIT: "Governo e doações",
  TRANSPORTATION: "Transporte",
  TRAVEL: "Viagem",
  RENT_AND_UTILITIES: "Moradia e contas",
  OTHER: "Outros",
};

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? "Outros";
}

const ACCOUNT_LABELS: Record<string, string> = {
  checking: "Conta corrente",
  savings: "Poupança",
  cd: "Certificado de depósito",
  "money market": "Money market",
  hsa: "Conta saúde",
  "cash management": "Gestão de caixa",
  "credit card": "Cartão de crédito",
  ira: "Previdência (IRA)",
  "401k": "Previdência (401k)",
  student: "Empréstimo estudantil",
  mortgage: "Financiamento imobiliário",
  auto: "Financiamento de veículo",
  "home equity": "Crédito com garantia de imóvel",
};

const ACCOUNT_TYPE_LABELS: Record<string, string> = {
  depository: "Conta",
  credit: "Crédito",
  loan: "Empréstimo",
  investment: "Investimento",
};

export function accountTypeLabel(account: Account): string {
  return (
    (account.subtype ? ACCOUNT_LABELS[account.subtype] : undefined) ??
    ACCOUNT_TYPE_LABELS[account.type] ??
    "Outra conta"
  );
}

export function formatMoney(value: number, currency: string): string {
  return new Intl.NumberFormat("pt-BR", { style: "currency", currency }).format(value);
}

export function formatDate(date: string): string {
  const [y, m, d] = date.split("-");
  return `${d}/${m}/${y}`;
}

export function formatShortDate(date: string): string {
  const [, m, d] = date.split("-");
  return `${d}/${m}`;
}
