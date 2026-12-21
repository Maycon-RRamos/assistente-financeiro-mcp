import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute, type ErrorComponentProps } from "@tanstack/react-router";
import { FlaskConical, Info } from "lucide-react";
import { ChatPanel } from "@/components/finance/chat-panel";
import { SpendingCharts, SpendingPatterns } from "@/components/finance/insights";
import { LogoMark } from "@/components/finance/logo";
import { AccountCards, BalanceOverview } from "@/components/finance/summary";
import { TransactionsTable } from "@/components/finance/transactions-table";
import { Button } from "@/components/ui/button";
import {
  filterByPeriod,
  formatDate,
  normalizePeriod,
  primaryCurrency,
  totalInflow,
  totalSpent,
  PERIODS,
} from "@/lib/finance";
import { financeQueryOptions } from "@/lib/finance.queries";

const TITLE = "Assistente Financeiro Inteligente";
const DESCRIPTION =
  "Converse com um assistente sobre contas, saldos e gastos fictícios da Plaid Sandbox. Aplicativo demonstrativo.";

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { dias?: number } => {
    const dias = Number(search["dias"]);
    return PERIODS.includes(dias) ? { dias } : {};
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(financeQueryOptions),
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
  errorComponent: IndexError,
  notFoundComponent: () => <Shell>Página não encontrada.</Shell>,
});

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-background">
      <div
        role="note"
        className="sticky top-0 z-30 border-b border-notice-border bg-notice px-4 py-2.5 text-notice-foreground"
      >
        <p className="mx-auto flex max-w-[92rem] items-start gap-2 text-sm font-medium">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          Aplicativo demonstrativo. Todas as informações financeiras utilizadas são fictícias e
          provenientes de ambiente de testes.
        </p>
      </div>
      <header className="mx-auto grid max-w-[92rem] grid-cols-[minmax(0,1fr)_auto] items-center gap-3 px-4 py-5 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <LogoMark className="size-10 shrink-0" />
          <h1 className="font-display text-base font-semibold leading-tight tracking-tight sm:text-xl">
            {TITLE}
          </h1>
        </div>
        <span className="flex shrink-0 items-center gap-1.5 rounded-full border bg-card px-3 py-1.5 text-xs font-medium text-muted-foreground">
          <FlaskConical className="size-3.5" aria-hidden="true" />
          Plaid Sandbox
        </span>
      </header>
      {children}
    </div>
  );
}

function IndexError({ error }: ErrorComponentProps) {
  console.error(error);
  return (
    <Shell>
      <Unavailable message="Não foi possível carregar o painel agora." />
    </Shell>
  );
}

function Unavailable({ message }: { message: string }) {
  const queryClient = useQueryClient();
  return (
    <main className="mx-auto max-w-xl px-4 py-16 text-center">
      <h2 className="font-display text-2xl font-semibold">Dados indisponíveis</h2>
      <p className="mt-2 text-muted-foreground">{message}</p>
      <Button
        className="mt-6"
        onClick={() => void queryClient.invalidateQueries({ queryKey: financeQueryOptions.queryKey })}
      >
        Tentar novamente
      </Button>
    </main>
  );
}

function Index() {
  const { data: result } = useSuspenseQuery(financeQueryOptions);
  const days = normalizePeriod(Route.useSearch().dias);

  if (!result.ok) {
    return (
      <Shell>
        <Unavailable message={result.error} />
      </Shell>
    );
  }

  const data = result.data;
  const currency = primaryCurrency(data);
  const period = filterByPeriod(data.transactions, data.referenceDate, days);

  return (
    <Shell>
      <main className="mx-auto grid max-w-[92rem] gap-6 px-4 pb-12 sm:px-6 lg:grid-cols-[minmax(0,1fr)_26rem] lg:items-start">
        <div className="min-w-0">
          <BalanceOverview
            accounts={data.accounts}
            currency={currency}
            days={days}
            spent={totalSpent(period)}
            inflow={totalInflow(period)}
          />
        </div>
        <div className="lg:sticky lg:top-16 lg:col-start-2 lg:row-span-2 lg:row-start-1 lg:h-[calc(100vh-5.5rem)]">
          <ChatPanel days={days} />
        </div>
        <div className="min-w-0 space-y-8 lg:col-start-1">
          <AccountCards accounts={data.accounts} />
          <SpendingPatterns transactions={period} days={days} />
          <SpendingCharts
            transactions={period}
            referenceDate={data.referenceDate}
            days={days}
            currency={currency}
          />
          <TransactionsTable transactions={period} accounts={data.accounts} days={days} />
          <p className="text-xs text-muted-foreground">
            Dados de teste obtidos da Plaid Sandbox em {formatDate(data.referenceDate)}, cobrindo
            de {formatDate(data.startDate)} a {formatDate(data.referenceDate)}. Valores na moeda
            informada pela Plaid ({currency}), sem conversão.
          </p>
        </div>
      </main>
    </Shell>
  );
}
