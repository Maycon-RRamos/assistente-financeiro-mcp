import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { categoryLabel, formatDate, formatMoney, type Account, type Transaction } from "@/lib/finance";
import { cn } from "@/lib/utils";

type Props = { transactions: Transaction[]; accounts: Account[]; days: number };

export function TransactionsTable({ transactions, accounts, days }: Props) {
  const accountName = new Map(accounts.map((a) => [a.id, a.name]));
  return (
    <section aria-labelledby="transacoes">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="transacoes" className="font-display text-xl font-semibold">
          Transações
        </h2>
        <p className="text-sm text-muted-foreground">
          {transactions.length} lançamentos nos últimos {days} dias
        </p>
      </div>
      <div className="shadow-soft mt-4 overflow-hidden rounded-2xl border bg-card">
        {transactions.length === 0 ? (
          <p className="p-6 text-sm text-muted-foreground">
            Nenhuma transação disponível neste período.
          </p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/60 hover:bg-muted/60">
                <TableHead>Data</TableHead>
                <TableHead>Descrição</TableHead>
                <TableHead>Conta</TableHead>
                <TableHead>Categoria</TableHead>
                <TableHead className="text-right">Valor</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {transactions.map((t) => (
                <TableRow key={t.id}>
                  <TableCell className="tabular whitespace-nowrap text-muted-foreground">
                    {formatDate(t.date)}
                  </TableCell>
                  <TableCell className="min-w-44 font-medium">
                    {t.name}
                    {t.pending && (
                      <span className="ml-2 rounded-full bg-notice px-2 py-0.5 text-xs font-medium text-notice-foreground">
                        pendente
                      </span>
                    )}
                  </TableCell>
                  <TableCell className="whitespace-nowrap">
                    {accountName.get(t.accountId) ?? "Não informada"}
                  </TableCell>
                  <TableCell>
                    <span className="whitespace-nowrap rounded-full bg-secondary px-2.5 py-1 text-xs font-medium text-secondary-foreground">
                      {categoryLabel(t.category)}
                    </span>
                  </TableCell>
                  <TableCell
                    className={cn(
                      "tabular whitespace-nowrap text-right font-semibold",
                      t.amount < 0 ? "text-positive" : "text-foreground",
                    )}
                  >
                    {t.amount < 0 ? "+ " : "− "}
                    {formatMoney(Math.abs(t.amount), t.currency)}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </div>
    </section>
  );
}
