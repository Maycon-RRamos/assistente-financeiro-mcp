import { Bar, BarChart, CartesianGrid, XAxis, YAxis } from "recharts";
import { CalendarDays, Layers, Repeat } from "lucide-react";
import {
  ChartContainer,
  ChartTooltip,
  ChartTooltipContent,
  type ChartConfig,
} from "@/components/ui/chart";
import {
  formatMoney,
  spendingByCategory,
  spendingByWeek,
  spendingPatterns,
  type Transaction,
} from "@/lib/finance";

type Props = { transactions: Transaction[]; referenceDate: string; days: number; currency: string };

const chartConfig = {
  total: { label: "Gastos", color: "var(--chart-1)" },
} satisfies ChartConfig;

const PATTERN_ICONS = [Layers, Repeat, CalendarDays];

export function SpendingPatterns({ transactions, days }: Pick<Props, "transactions" | "days">) {
  const patterns = spendingPatterns(transactions);
  return (
    <section aria-labelledby="padroes">
      <h2 id="padroes" className="font-display text-xl font-semibold">
        Três padrões de gastos
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Calculados a partir das transações de teste dos últimos {days} dias.
      </p>
      {patterns.length === 0 ? (
        <p className="mt-4 rounded-2xl border border-dashed bg-card p-6 text-sm text-muted-foreground">
          Não há gastos neste período para identificar padrões.
        </p>
      ) : (
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {patterns.map((pattern, index) => {
            const Icon = PATTERN_ICONS[index] ?? Layers;
            return (
              <li key={pattern.title} className="shadow-soft rounded-2xl border bg-card p-5">
                <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                  <span className="flex size-7 items-center justify-center rounded-lg bg-highlight text-highlight-foreground">
                    <Icon className="size-3.5" aria-hidden="true" />
                  </span>
                  {pattern.title}
                </div>
                <p className="mt-3 font-display text-xl font-semibold leading-tight first-letter:uppercase">
                  {pattern.highlight}
                </p>
                <p className="mt-2 text-sm text-muted-foreground">{pattern.description}</p>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

export function SpendingCharts({ transactions, referenceDate, days, currency }: Props) {
  const categories = spendingByCategory(transactions);
  const weeks = spendingByWeek(transactions, referenceDate, days);
  const hasSpending = categories.length > 0;

  return (
    <section aria-label="Gráficos de gastos" className="grid gap-3 lg:grid-cols-2">
      <div className="shadow-soft rounded-2xl border bg-card p-5">
        <h3 className="font-display text-base font-semibold">Gastos por semana</h3>
        <p className="text-xs text-muted-foreground">Semanas de 7 dias, terminando na data de referência</p>
        {hasSpending ? (
          <ChartContainer config={chartConfig} className="mt-4 aspect-auto h-52 w-full">
            <BarChart data={weeks} margin={{ left: 0, right: 0, top: 4, bottom: 0 }}>
              <CartesianGrid vertical={false} strokeDasharray="3 3" />
              <XAxis dataKey="label" tickLine={false} axisLine={false} tickMargin={8} fontSize={11} />
              <YAxis hide />
              <ChartTooltip
                cursor={false}
                content={
                  <ChartTooltipContent
                    labelFormatter={(label) => `Semana de ${String(label)}`}
                    formatter={(value) => formatMoney(Number(value), currency)}
                  />
                }
              />
              <Bar dataKey="total" fill="var(--color-total)" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ChartContainer>
        ) : (
          <EmptyChart />
        )}
      </div>
      <div className="shadow-soft rounded-2xl border bg-card p-5">
        <h3 className="font-display text-base font-semibold">Gastos por categoria</h3>
        <p className="text-xs text-muted-foreground">Participação no total gasto do período</p>
        {hasSpending ? (
          <ul className="mt-4 space-y-3">
            {categories.slice(0, 6).map((c) => (
              <li key={c.category}>
                <div className="flex items-baseline justify-between gap-3 text-sm">
                  <span className="min-w-0 truncate font-medium">{c.label}</span>
                  <span className="tabular shrink-0 text-muted-foreground">
                    {formatMoney(c.total, currency)} · {Math.round(c.share * 100)}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div
                    className="h-full rounded-full bg-primary"
                    style={{ width: `${Math.max(c.share * 100, 2)}%` }}
                  />
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <EmptyChart />
        )}
      </div>
    </section>
  );
}

function EmptyChart() {
  return (
    <p className="mt-4 flex h-52 items-center justify-center rounded-xl border border-dashed text-sm text-muted-foreground">
      Nenhum gasto neste período.
    </p>
  );
}
