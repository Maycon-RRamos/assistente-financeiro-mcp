import { createFileRoute } from "@tanstack/react-router";

// Resposta do assistente em texto contínuo, lida pelo chat do painel.
export const Route = createFileRoute("/api/chat")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        const { handleChat } = await import("@/lib/chat.server");
        return handleChat(request);
      },
    },
  },
});
