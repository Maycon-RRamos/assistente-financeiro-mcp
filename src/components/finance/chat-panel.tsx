import { useEffect, useRef, useState, type FormEvent } from "react";
import { History, Plus, SendHorizontal, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type Message = { role: "user" | "assistant"; content: string; failed?: boolean };
type Conversation = { id: number; messages: Message[] };

const SUGGESTIONS = [
  "Qual é o meu saldo?",
  "Quais são minhas contas?",
  "Quanto gastei no período?",
  "Quais foram minhas maiores despesas?",
  "Quais são os três principais padrões de gastos?",
  "Quais transações ocorreram recentemente?",
];

const GENERIC_ERROR = "O assistente não conseguiu responder agora. Tente novamente.";

function conversationTitle(conversation: Conversation): string {
  return conversation.messages.find((m) => m.role === "user")?.content ?? "Nova conversa";
}

export function ChatPanel({ days }: { days: number }) {
  const [conversations, setConversations] = useState<Conversation[]>([{ id: 1, messages: [] }]);
  const [activeId, setActiveId] = useState(1);
  const [draft, setDraft] = useState("");
  const [pendingId, setPendingId] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const nextId = useRef(2);
  const endRef = useRef<HTMLDivElement>(null);

  const active = conversations.find((c) => c.id === activeId) ?? conversations[0];
  const messages = active?.messages ?? [];
  const busy = pendingId !== null;

  useEffect(() => setReady(true), []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "nearest" });
  }, [messages]);

  function updateConversation(id: number, update: (messages: Message[]) => Message[]) {
    setConversations((all) =>
      all.map((c) => (c.id === id ? { ...c, messages: update(c.messages) } : c)),
    );
  }

  function setLastAssistant(id: number, patch: Partial<Message>) {
    updateConversation(id, (list) =>
      list.map((m, i) => (i === list.length - 1 ? { ...m, ...patch } : m)),
    );
  }

  function startConversation() {
    const empty = conversations.find((c) => c.messages.length === 0);
    if (empty) {
      setActiveId(empty.id);
      return;
    }
    const id = nextId.current++;
    setConversations((all) => [{ id, messages: [] }, ...all]);
    setActiveId(id);
  }

  async function ask(question: string) {
    const text = question.trim();
    if (!text || busy || !active) return;
    const id = active.id;
    const history: Message[] = [
      ...active.messages.filter((m) => !m.failed && m.content),
      { role: "user", content: text },
    ];
    updateConversation(id, (list) => [
      ...list,
      { role: "user", content: text },
      { role: "assistant", content: "" },
    ]);
    setDraft("");
    setPendingId(id);

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          dias: days,
          messages: history.map(({ role, content }) => ({ role, content })),
        }),
      });
      if (!response.ok || !response.body) {
        const body: unknown = await response.json().catch(() => null);
        const message =
          body && typeof body === "object" && "error" in body && typeof body.error === "string"
            ? body.error
            : GENERIC_ERROR;
        setLastAssistant(id, { content: message, failed: true });
        return;
      }
      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let answer = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setLastAssistant(id, { content: answer });
      }
      if (!answer.trim()) setLastAssistant(id, { content: GENERIC_ERROR, failed: true });
    } catch {
      setLastAssistant(id, { content: GENERIC_ERROR, failed: true });
    } finally {
      setPendingId(null);
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(draft);
  }

  const history = conversations.filter((c) => c.messages.length > 0);

  return (
    <section
      aria-labelledby="chat"
      data-ready={ready}
      className="shadow-soft flex h-[36rem] flex-col overflow-hidden rounded-3xl border bg-card lg:h-full"
    >
      <header className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 border-b px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary text-highlight">
            <Sparkles className="size-4" aria-hidden="true" />
          </span>
          <div className="min-w-0">
            <h2 id="chat" className="truncate font-display text-base font-semibold">
              Assistente
            </h2>
            <p className="truncate text-xs text-muted-foreground">
              Responde com os dados de teste dos últimos {days} dias
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button variant="ghost" size="sm" className="gap-1.5">
                <History className="size-4" aria-hidden="true" />
                Histórico
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-72">
              <DropdownMenuLabel>Conversas desta visita</DropdownMenuLabel>
              <DropdownMenuSeparator />
              {history.length === 0 ? (
                <p className="px-2 py-3 text-sm text-muted-foreground">Nenhuma conversa ainda.</p>
              ) : (
                history.map((c) => (
                  <DropdownMenuItem
                    key={c.id}
                    onSelect={() => setActiveId(c.id)}
                    className={cn("flex-col items-start gap-0.5", c.id === activeId && "bg-accent")}
                  >
                    <span className="w-full truncate text-sm font-medium">
                      {conversationTitle(c)}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {c.messages.filter((m) => m.role === "user").length} pergunta(s)
                    </span>
                  </DropdownMenuItem>
                ))
              )}
            </DropdownMenuContent>
          </DropdownMenu>
          <Button
            variant="outline"
            size="icon"
            onClick={startConversation}
            disabled={busy}
            aria-label="Nova conversa"
          >
            <Plus className="size-4" aria-hidden="true" />
          </Button>
        </div>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
        {messages.length === 0 ? (
          <div className="flex h-full flex-col justify-end gap-4">
            <div>
              <p className="font-display text-lg font-semibold">Como posso ajudar?</p>
              <p className="mt-1 text-sm text-muted-foreground">
                Pergunte sobre contas, saldos e movimentações. Tudo aqui é fictício: não informe
                senhas nem dados bancários reais.
              </p>
            </div>
            <ul className="flex flex-wrap gap-2">
              {SUGGESTIONS.map((s) => (
                <li key={s}>
                  <button
                    type="button"
                    onClick={() => void ask(s)}
                    className="rounded-full border bg-background px-3 py-1.5 text-left text-sm transition-colors hover:border-primary hover:bg-accent"
                  >
                    {s}
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : (
          <ol className="space-y-3">
            {messages.map((m, i) => (
              <li key={i} className={cn("flex", m.role === "user" ? "justify-end" : "justify-start")}>
                <div
                  data-role={m.role}
                  className={cn(
                    "max-w-[88%] whitespace-pre-wrap break-words rounded-2xl px-4 py-2.5 text-sm leading-relaxed",
                    m.role === "user"
                      ? "rounded-br-md bg-primary text-primary-foreground"
                      : "rounded-bl-md bg-muted text-foreground",
                    m.failed && "bg-notice text-notice-foreground",
                  )}
                >
                  {m.content || (
                    <span className="flex items-center gap-1 py-1" aria-label="Assistente digitando">
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.3s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground [animation-delay:-0.15s]" />
                      <span className="size-1.5 animate-bounce rounded-full bg-muted-foreground" />
                    </span>
                  )}
                </div>
              </li>
            ))}
          </ol>
        )}
        <div ref={endRef} />
      </div>

      <form onSubmit={onSubmit} className="flex gap-2 border-t p-3">
        <Input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="Digite sua pergunta"
          aria-label="Pergunta para o assistente"
          maxLength={500}
          className="h-11 rounded-xl"
        />
        <Button
          type="submit"
          size="icon"
          disabled={busy || !draft.trim()}
          aria-label="Enviar pergunta"
          className="size-11 shrink-0 rounded-xl"
        >
          <SendHorizontal className="size-4" aria-hidden="true" />
        </Button>
      </form>
    </section>
  );
}
