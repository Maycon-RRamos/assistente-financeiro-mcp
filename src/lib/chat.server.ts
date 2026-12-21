import { GatewayError, streamResponse } from "@lovable.dev/ai-gateway";
import { z } from "zod";
import {
  accountTypeLabel,
  categoryLabel,
  filterByPeriod,
  formatDate,
  formatMoney,
  isDebtAccount,
  isExpense,
  normalizePeriod,
  primaryCurrency,
  spendingByCategory,
  spendingPatterns,
  topExpenses,
  totalBalance,
  totalDebt,
  totalInflow,
  totalSpent,
  type FinancialData,
} from "./finance";
import { loadFinancialData, plaidErrorMessage } from "./plaid.server";

const requestSchema = z.object({
  dias: z.number().optional(),
  messages: z
    .array(z.object({ role: z.enum(["user", "assistant"]), content: z.string().min(1).max(4000) }))
    .min(1)
    .max(40),
});

const INSTRUCTIONS = `Você é o Assistente Financeiro Inteligente, um aplicativo demonstrativo em português brasileiro.

Regras:
- Responda somente com base nos DADOS abaixo, que são fictícios e vêm do ambiente de testes da Plaid (Plaid Sandbox). Nunca os apresente como consultas bancárias reais.
- Quando a informação pedida não estiver nos DADOS (por exemplo, datas fora do intervalo, investimentos detalhados, previsões), diga claramente que ela não está disponível. Nunca invente valores.
- Use os totais já calculados nos DADOS em vez de refazer as contas, a menos que a pergunta peça outro recorte.
- "Período" significa o período selecionado no painel, salvo se o usuário indicar outro dentro do intervalo disponível.
- Mostre os valores na moeda em que aparecem nos DADOS, no formato brasileiro, sem converter para outra moeda.
- Nunca peça senhas, credenciais nem dados bancários reais. Se o usuário os enviar, oriente a não compartilhar.
- Não dê recomendações de investimento. Fora de finanças pessoais sobre estes dados, diga que não pode ajudar.
- Seja direto e cordial. Texto simples, sem Markdown: use quebras de linha e listas com "- " quando ajudar.`;

export function buildContext(data: FinancialData, days: number): string {
  const currency = primaryCurrency(data);
  const money = (v: number, c = currency) => formatMoney(v, c);
  const accountName = new Map(data.accounts.map((a) => [a.id, a.name]));
  const period = filterByPeriod(data.transactions, data.referenceDate, days);
  const line = (t: (typeof period)[number]) =>
    `${formatDate(t.date)} | ${t.name} | ${accountName.get(t.accountId) ?? "conta desconhecida"} | ${categoryLabel(t.category)} | ${t.amount > 0 ? "saída" : "entrada"} ${money(Math.abs(t.amount), t.currency)}${t.pending ? " | pendente" : ""}`;

  const accounts = data.accounts.map(
    (a) =>
      `- ${a.name}${a.mask ? ` (final ${a.mask})` : ""} | ${accountTypeLabel(a)} | ${isDebtAccount(a) ? "saldo devedor" : "saldo atual"}: ${a.current === null ? "indisponível" : money(a.current, a.currency)} | disponível: ${a.available === null ? "indisponível" : money(a.available, a.currency)}${a.limit === null ? "" : ` | limite: ${money(a.limit, a.currency)}`}`,
  );
  const categories = spendingByCategory(period).map(
    (c) => `- ${c.label}: ${money(c.total)} (${Math.round(c.share * 100)}%)`,
  );
  const patterns = spendingPatterns(period).map(
    (p, i) => `${i + 1}. ${p.title}: ${p.highlight}. ${p.description}`,
  );

  return [
    `DADOS (fictícios, Plaid Sandbox)`,
    `Data de referência: ${formatDate(data.referenceDate)}. Transações disponíveis de ${formatDate(data.startDate)} a ${formatDate(data.referenceDate)}.`,
    `Período selecionado no painel: últimos ${days} dias.`,
    ``,
    `CONTAS (${data.accounts.length}):`,
    ...accounts,
    `Saldo total (contas que guardam dinheiro; não inclui cartões e empréstimos): ${money(totalBalance(data.accounts))}`,
    `Dívidas (cartões de crédito e empréstimos): ${money(totalDebt(data.accounts))}`,
    ``,
    `RESUMO DO PERÍODO (últimos ${days} dias):`,
    `Total gasto (saídas, sem contar transferências entre contas): ${money(totalSpent(period))} em ${period.filter(isExpense).length} lançamentos`,
    `Total de entradas: ${money(totalInflow(period))}`,
    `Maiores despesas do período:`,
    ...(topExpenses(period, 5).map((t) => `- ${line(t)}`) || []),
    `Gastos por categoria no período:`,
    ...(categories.length ? categories : ["- nenhum gasto no período"]),
    `Três principais padrões de gastos do período:`,
    ...(patterns.length ? patterns : ["não há gastos suficientes para identificar padrões"]),
    ``,
    `TODAS AS TRANSAÇÕES DISPONÍVEIS (${data.transactions.length}, da mais recente para a mais antiga; data | descrição | conta | categoria | valor):`,
    ...data.transactions.map(line),
  ].join("\n");
}

function jsonError(message: string, status: number): Response {
  return Response.json({ error: message }, { status });
}

function gatewayMessage(error: unknown): { message: string; status: number } {
  if (error instanceof GatewayError) {
    if (error.code === "payment_required") {
      return {
        message: "Os créditos de IA deste projeto acabaram. O assistente volta quando houver saldo.",
        status: 402,
      };
    }
    if (error.code === "rate_limited") {
      return {
        message: "Muitas perguntas ao mesmo tempo. Aguarde um instante e tente de novo.",
        status: 429,
      };
    }
  }
  return { message: "O assistente não conseguiu responder agora. Tente novamente.", status: 502 };
}

export async function handleChat(request: Request): Promise<Response> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return jsonError("Pedido inválido.", 400);
  }
  const parsed = requestSchema.safeParse(body);
  if (!parsed.success) return jsonError("Pedido inválido.", 400);

  let data: FinancialData;
  try {
    data = await loadFinancialData();
  } catch (error) {
    console.error("Plaid Sandbox request failed", error);
    return jsonError(plaidErrorMessage(error), 503);
  }

  const context = buildContext(data, normalizePeriod(parsed.data.dias));

  let stream: Awaited<ReturnType<typeof startStream>>;
  try {
    stream = await startStream(context, parsed.data.messages);
  } catch (error) {
    console.error("AI gateway request failed", error);
    const { message, status } = gatewayMessage(error);
    return jsonError(message, status);
  }

  const encoder = new TextEncoder();
  const text = new ReadableStream<Uint8Array>({
    async start(controller) {
      try {
        for await (const event of stream) {
          if (event.type === "response.output_text.delta") {
            controller.enqueue(encoder.encode(event.delta));
          }
        }
      } catch (error) {
        console.error("AI gateway stream failed", error);
        controller.enqueue(encoder.encode(`\n\n(${gatewayMessage(error).message})`));
      }
      controller.close();
    },
  });

  return new Response(text, {
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });
}

function startStream(context: string, messages: { role: "user" | "assistant"; content: string }[]) {
  return streamResponse({
    model: "openai/gpt-6-astra",
    instructions: `${INSTRUCTIONS}\n\n${context}`,
    input: messages.map((m) => ({ role: m.role, content: m.content })),
  });
}
