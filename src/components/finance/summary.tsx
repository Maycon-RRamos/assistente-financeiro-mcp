import { Link } from "@tanstack/react-router";
import { CreditCard, Landmark, PiggyBank, TrendingUp, Wallet } from "lucide-react";
import {
  PERIODS,
  accountTypeLabel,
  formatMoney,
  isDebtAccount,
  totalBalance,
  totalDebt,
  type Account,
} from "@/lib/finance";
import { cn } from "@/lib/utils";

type Props = {
  accounts: Account[];
  currency: string;
  days: number;
  spent: number;
  inflow: number;
};

export function BalanceOverview({ accounts, currency, days, spent, inflow }: Props) {
  const assets = accounts.filter((a) => !isDebtAccount(a)).length;
  return (
    <section
      aria-labelledby="saldo-total"
      className="bg-hero shadow-soft rounded-3xl p-6 text-primary-foreground sm:p-8"
    >
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <h2 id="saldo-total" className="text-sm font-medium text-primary-foreground/70">
            Saldo total das contas
          </h2>
          <p className="tabular mt-2 font-display text-4xl font-semibold tracking-tight sm:text-5xl">
            {formatMoney(totalBalance(accounts), currency)}
          </p>
          <p className="mt-2 text-sm text-primary-foreground/70">
            Soma de {assets} contas que guardam dinheiro. Cartões e empréstimos ficam em dívidas.
          </p>
        </div>
        <nav aria-label="Período" className="flex rounded-full bg-primary-foreground/10 p-1">
          {PERIODS.map((p) => (
            <Link
              key={p}
              to="/"
              search={{ dias: p }}
              resetScroll={false}
              aria-current={p === days ? "true" : undefined}
              className={cn(
                "rounded-full px-3 py-1.5 text-sm font-medium transition-colors",
                p === days
                  ? "bg-highlight text-highlight-foreground"
                  : "text-primary-foreground/80 hover:bg-primary-foreground/10",
              )}
            >
              {p} dias
            </Link>
          ))}
        </nav>
      </div>
      <dl className="mt-8 grid gap-3 sm:grid-cols-3">
        <Stat label={`Gastos em ${days} dias`} value={formatMoney(spent, currency)} />
        <Stat label={`Entradas em ${days} dias`} value={formatMoney(inflow, currency)} />
        <Stat label="Dívidas" value={formatMoney(totalDebt(accounts), currency)} />
      </dl>
    </section>
  );
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-2xl bg-primary-foreground/10 px-4 py-3">
      <dt className="text-xs font-medium text-primary-foreground/70">{label}</dt>
      <dd className="tabular mt-1 font-display text-xl font-semibold">{value}</dd>
    </div>
  );
}

function AccountIcon({ account }: { account: Account }) {
  const Icon =
    account.type === "credit"
      ? CreditCard
      : account.type === "loan"
        ? Landmark
        : account.type === "investment"
          ? TrendingUp
          : account.subtype === "checking"
            ? Wallet
            : PiggyBank;
  return (
    <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-accent text-accent-foreground">
      <Icon className="size-4" aria-hidden="true" />
    </span>
  );
}

export function AccountCards({ accounts }: { accounts: Account[] }) {
  return (
    <section aria-labelledby="contas">
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="contas" className="font-display text-xl font-semibold">
          Contas
        </h2>
        <p className="text-sm text-muted-foreground">{accounts.length} contas de teste</p>
      </div>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {accounts.map((account) => {
          const debt = isDebtAccount(account);
          return (
            <li key={account.id} className="shadow-soft rounded-2xl border bg-card p-4">
              <div className="grid grid-cols-[auto_minmax(0,1fr)] items-center gap-3">
                <AccountIcon account={account} />
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold">{account.name}</p>
                  <p className="truncate text-xs text-muted-foreground">
                    {accountTypeLabel(account)}
                    {account.mask ? ` · final ${account.mask}` : ""}
                  </p>
                </div>
              </div>
              <p className="mt-4 text-xs text-muted-foreground">
                {debt ? "Saldo devedor" : "Saldo atual"}
              </p>
              <p
                className={cn(
                  "tabular font-display text-2xl font-semibold tracking-tight",
                  debt && "text-negative",
                )}
              >
                {account.current === null
                  ? "Indisponível"
                  : formatMoney(account.current, account.currency)}
              </p>
              <p className="tabular mt-1 text-xs text-muted-foreground">
                {account.available !== null
                  ? `Disponível: ${formatMoney(account.available, account.currency)}`
                  : account.limit !== null
                    ? `Limite: ${formatMoney(account.limit, account.currency)}`
                    : "Saldo disponível não informado"}
              </p>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
