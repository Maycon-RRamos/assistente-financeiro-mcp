import { describe, expect, it } from "vitest";
import {
  filterByPeriod,
  spendingPatterns,
  topExpenses,
  totalBalance,
  totalDebt,
  totalSpent,
  type Account,
  type Transaction,
} from "@/lib/finance";

const account = (type: string, current: number): Account => ({
  id: `${type}-${current}`,
  name: type,
  officialName: null,
  mask: null,
  type,
  subtype: null,
  current,
  available: null,
  limit: null,
  currency: "USD",
});

const tx = (date: string, name: string, amount: number, category = "FOOD_AND_DRINK"): Transaction => ({
  id: `${date}-${name}-${amount}`,
  date,
  name,
  merchant: null,
  amount,
  currency: "USD",
  accountId: "a",
  category,
  pending: false,
});

describe("saldo total", () => {
  it("soma só as contas que guardam dinheiro e separa as dívidas", () => {
    const accounts = [
      account("depository", 110),
      account("investment", 320.76),
      account("credit", 410),
      account("loan", 1000),
    ];
    expect(totalBalance(accounts)).toBeCloseTo(430.76);
    expect(totalDebt(accounts)).toBe(1410);
  });
});

describe("gastos do período", () => {
  const transactions = [
    tx("2026-12-20", "KFC", 500),
    tx("2026-12-10", "Uber", 5.4, "TRANSPORTATION"),
    tx("2026-12-09", "CD DEPOSIT", 1000, "TRANSFER_OUT"),
    tx("2026-12-08", "United Airlines", -500, "TRAVEL"),
    tx("2026-11-01", "KFC", 500),
  ];

  it("não conta transferências nem entradas como gasto", () => {
    expect(totalSpent(transactions)).toBeCloseTo(1005.4);
  });

  it("considera apenas os últimos N dias, incluindo o dia de referência", () => {
    const period = filterByPeriod(transactions, "2026-12-20", 30);
    expect(period.map((t) => t.date)).toEqual([
      "2026-12-20",
      "2026-12-10",
      "2026-12-09",
      "2026-12-08",
    ]);
  });

  it("lista as maiores despesas da maior para a menor", () => {
    expect(topExpenses(transactions.slice(0, 4), 5).map((t) => t.name)).toEqual(["KFC", "Uber"]);
  });

  it("identifica três padrões quando há gastos e nenhum quando não há", () => {
    expect(spendingPatterns(transactions)).toHaveLength(3);
    expect(spendingPatterns([tx("2026-12-08", "Estorno", -10)])).toEqual([]);
  });
});
