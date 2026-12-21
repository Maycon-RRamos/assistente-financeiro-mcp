import { queryOptions } from "@tanstack/react-query";
import { getFinancialData } from "./finance.functions";

export const financeQueryOptions = queryOptions({
  queryKey: ["finance"],
  queryFn: () => getFinancialData(),
  staleTime: 60_000,
});
