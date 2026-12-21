import { createServerFn } from "@tanstack/react-start";
import type { FinancialResult } from "./finance";
import { loadFinancialData, plaidErrorMessage } from "./plaid.server";

export const getFinancialData = createServerFn({ method: "GET" }).handler(
  async (): Promise<FinancialResult> => {
    try {
      return { ok: true, data: await loadFinancialData() };
    } catch (error) {
      console.error("Plaid Sandbox request failed", error);
      return { ok: false, error: plaidErrorMessage(error) };
    }
  },
);
