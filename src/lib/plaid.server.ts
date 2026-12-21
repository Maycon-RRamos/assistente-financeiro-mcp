import { HISTORY_DAYS, shiftDate, type Account, type FinancialData, type Transaction } from "./finance";

// Somente o ambiente de testes da Plaid: este app nunca consulta dados bancários reais.
const PLAID_SANDBOX_URL = "https://sandbox.plaid.com";
const SANDBOX_INSTITUTION = "ins_109508";

export class PlaidError extends Error {
  constructor(
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

type PlaidAccount = {
  account_id: string;
  name: string;
  official_name: string | null;
  mask: string | null;
  type: string;
  subtype: string | null;
  balances: {
    available: number | null;
    current: number | null;
    limit: number | null;
    iso_currency_code: string | null;
    unofficial_currency_code: string | null;
  };
};

type PlaidTransaction = {
  transaction_id: string;
  account_id: string;
  date: string;
  name: string;
  merchant_name: string | null;
  amount: number;
  iso_currency_code: string | null;
  unofficial_currency_code: string | null;
  pending: boolean;
  personal_finance_category: { primary: string } | null;
};

async function plaidPost<T>(path: string, body: Record<string, unknown>): Promise<T> {
  const clientId = process.env["PLAID_CLIENT_ID"];
  const secret = process.env["PLAID_SECRET"];
  if (!clientId || !secret) {
    throw new PlaidError("MISSING_CREDENTIALS", "Plaid Sandbox keys are not configured");
  }
  const response = await fetch(`${PLAID_SANDBOX_URL}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ client_id: clientId, secret, ...body }),
  });
  const json = (await response.json()) as T & { error_code?: string; error_message?: string };
  if (!response.ok) {
    throw new PlaidError(json.error_code ?? `HTTP_${response.status}`, json.error_message ?? "");
  }
  return json;
}

let cachedToken: string | undefined;

async function createSandboxItem(): Promise<string> {
  const { public_token } = await plaidPost<{ public_token: string }>(
    "/sandbox/public_token/create",
    { institution_id: SANDBOX_INSTITUTION, initial_products: ["transactions"] },
  );
  const { access_token } = await plaidPost<{ access_token: string }>(
    "/item/public_token/exchange",
    { public_token },
  );
  return access_token;
}

async function getAccessToken(): Promise<string> {
  const stored = process.env["PLAID_ACCESS_TOKEN"];
  if (stored) return stored;
  cachedToken ??= await createSandboxItem();
  return cachedToken;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

async function fetchTransactions(
  accessToken: string,
  startDate: string,
  endDate: string,
): Promise<PlaidTransaction[]> {
  type Page = { transactions: PlaidTransaction[]; total_transactions: number };
  const all: PlaidTransaction[] = [];
  let attempts = 0;
  for (;;) {
    try {
      const page = await plaidPost<Page>("/transactions/get", {
        access_token: accessToken,
        start_date: startDate,
        end_date: endDate,
        options: { count: 500, offset: all.length },
      });
      all.push(...page.transactions);
      if (all.length >= page.total_transactions || page.transactions.length === 0) return all;
    } catch (error) {
      // Um item recém-criado leva alguns segundos para liberar as transações.
      if (error instanceof PlaidError && error.code === "PRODUCT_NOT_READY" && attempts < 6) {
        attempts += 1;
        await sleep(2000);
        continue;
      }
      throw error;
    }
  }
}

export async function loadFinancialData(): Promise<FinancialData> {
  const accessToken = await getAccessToken();
  const referenceDate = new Date().toISOString().slice(0, 10);
  const startDate = shiftDate(referenceDate, -(HISTORY_DAYS - 1));

  const [accountsResponse, plaidTransactions] = await Promise.all([
    plaidPost<{ accounts: PlaidAccount[] }>("/accounts/get", { access_token: accessToken }),
    fetchTransactions(accessToken, startDate, referenceDate),
  ]);

  const accounts: Account[] = accountsResponse.accounts.map((a) => ({
    id: a.account_id,
    name: a.name,
    officialName: a.official_name,
    mask: a.mask,
    type: a.type,
    subtype: a.subtype,
    current: a.balances.current,
    available: a.balances.available,
    limit: a.balances.limit,
    currency: a.balances.iso_currency_code ?? a.balances.unofficial_currency_code ?? "USD",
  }));

  const transactions: Transaction[] = plaidTransactions
    .map((t) => ({
      id: t.transaction_id,
      date: t.date,
      name: t.name,
      merchant: t.merchant_name,
      amount: t.amount,
      currency: t.iso_currency_code ?? t.unofficial_currency_code ?? "USD",
      accountId: t.account_id,
      category: t.personal_finance_category?.primary ?? "OTHER",
      pending: t.pending,
    }))
    .sort((a, b) => b.date.localeCompare(a.date));

  return { accounts, transactions, referenceDate, startDate };
}

export function plaidErrorMessage(error: unknown): string {
  if (error instanceof PlaidError && error.code === "MISSING_CREDENTIALS") {
    return "As chaves da Plaid Sandbox não estão configuradas neste projeto.";
  }
  if (error instanceof PlaidError && error.code === "INVALID_API_KEYS") {
    return "A Plaid Sandbox recusou as chaves de teste configuradas. Confira o client_id e o secret de Sandbox.";
  }
  return "Não foi possível obter os dados da Plaid Sandbox agora. Tente novamente em instantes.";
}
