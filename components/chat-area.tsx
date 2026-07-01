"use client";

import type { ChatModeValue } from "@/components/prompt-input";
import type { ScriptTemplate } from "@prisma/client";
import type { ChatSessionWithMessages } from "@/types";
import { BrainCircuit, Plus, Trash2 } from "lucide-react";
import { useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { deleteChatSession } from "@/app/actions/chat";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MessageBubble } from "@/components/message-bubble";
import { PromptInput } from "@/components/prompt-input";
import { useAutoScroll } from "@/hooks/use-auto-scroll";
import { cn, formatDate } from "@/lib/utils";

type ChatAreaProps = {
  sessions: ChatSessionWithMessages[];
  templates: ScriptTemplate[];
  initialSessionId?: string;
};

function normalizeTemplateName(value?: string | null) {
  return (value ?? "")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .trim();
}

function inferModeFromTemplate(
  template?: ScriptTemplate | null,
): ChatModeValue {
  const name = normalizeTemplateName(template?.name);

  if (name === "legenda" || name === "caption") return "CAPTION";

  return "SCRIPT";
}

function getSessionModeLabel(mode: string) {
  if (mode === "CAPTION") return "Legenda";
  if (mode === "VIDEO_SCRIPT") return "Roteiro por vídeo";
  return "Roteiro";
}

function getSessionModelLabel(session: ChatSessionWithMessages) {
  return session.template?.name ?? getSessionModeLabel(session.mode);
}

export function ChatArea({
  sessions,
  templates,
  initialSessionId,
}: ChatAreaProps) {
  const router = useRouter();
  const [isDeleting, startDeleteTransition] = useTransition();
  const initialSession =
    initialSessionId &&
    sessions.some((session) => session.id === initialSessionId)
      ? initialSessionId
      : (sessions[0]?.id ?? "");
  const [activeSessionId, setActiveSessionId] = useState(initialSession);
  const activeSession = activeSessionId
    ? sessions.find((session) => session.id === activeSessionId)
    : undefined;
  const [templateId, setTemplateId] = useState(
    activeSession?.templateId ?? templates[0]?.id ?? "",
  );
  const messages = activeSession?.messages ?? [];
  const bottomRef = useAutoScroll(messages.length);

  const selectedTemplate = useMemo(
    () => templates.find((template) => template.id === templateId),
    [templateId, templates],
  );

  const chatMode = useMemo(
    () => inferModeFromTemplate(selectedTemplate),
    [selectedTemplate],
  );

  function handleNewConversation() {
    setActiveSessionId("");
    setTemplateId(templates[0]?.id ?? "");
    router.replace("/chat");
  }

  function handleDeleteSession(sessionId: string) {
    const confirmed = window.confirm(
      "Deseja excluir este chat? Essa ação remove a conversa e as mensagens salvas.",
    );
    if (!confirmed) return;

    const nextSession = sessions.find((session) => session.id !== sessionId);

    startDeleteTransition(async () => {
      if (activeSession?.id === sessionId) {
        setActiveSessionId(nextSession?.id ?? "");
        setTemplateId(nextSession?.templateId ?? templates[0]?.id ?? "");
      }

      await deleteChatSession(sessionId);
      router.refresh();
    });
  }

  return (
    <div className="flex h-screen min-h-0 flex-col">
      <header className="flex flex-col gap-3 border-b border-neutral-800 bg-black/90 p-4 backdrop-blur lg:flex-row lg:items-center lg:justify-between">
        <div>
          <h1 className="text-lg font-semibold">Chat</h1>
          <p className="text-sm text-muted-foreground">
            Gere roteiros, textos na tela e legendas. Use vídeo como referência
            em qualquer estilo; Legenda gera só legenda.
          </p>
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
          <Select value={templateId} onValueChange={setTemplateId}>
            <SelectTrigger className="w-full sm:w-64">
              <SelectValue placeholder="Selecionar modo/modelo" />
            </SelectTrigger>
            <SelectContent>
              {templates.map((template) => (
                <SelectItem key={template.id} value={template.id}>
                  {template.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          <Button
            type="button"
            variant="secondary"
            onClick={handleNewConversation}
          >
            <Plus className="mr-2 h-4 w-4" /> Nova conversa
          </Button>
        </div>
      </header>

      <div className="grid min-h-0 flex-1 lg:grid-cols-[280px_1fr]">
        <aside className="hidden border-r border-neutral-800 bg-black/90 p-3 lg:block">
          <p className="mb-2 px-2 text-xs font-medium uppercase tracking-wide text-muted-foreground">
            Histórico
          </p>
          <div className="space-y-1">
            {sessions.length === 0 && (
              <p className="px-2 py-3 text-sm text-muted-foreground">
                Nenhum chat salvo ainda.
              </p>
            )}

            {sessions.map((session) => (
              <div
                key={session.id}
                className={cn(
                  "group/session flex items-start gap-1 rounded-xl transition hover:bg-neutral-900 data-[active=true]:bg-neutral-900",
                  session.id === activeSession?.id && "text-foreground",
                )}
                data-active={session.id === activeSession?.id}
              >
                <button
                  type="button"
                  onClick={() => {
                    setActiveSessionId(session.id);
                    setTemplateId(session.templateId ?? templates[0]?.id ?? "");
                    router.replace(`/chat?session=${session.id}`);
                  }}
                  className="min-w-0 flex-1 px-3 py-2 text-left text-sm text-muted-foreground transition hover:text-foreground data-[active=true]:text-foreground"
                  data-active={session.id === activeSession?.id}
                >
                  <span className="line-clamp-1">{session.title}</span>
                  <span className="mt-1 block text-[11px] text-muted-foreground">
                    {getSessionModelLabel(session)}
                  </span>
                  <span className="mt-0.5 block text-[10px] text-muted-foreground/75">
                    Aberto em {formatDate(session.createdAt)}
                  </span>
                </button>

                <button
                  type="button"
                  aria-label="Excluir chat"
                  title="Excluir chat"
                  onClick={() => handleDeleteSession(session.id)}
                  disabled={isDeleting}
                  className="mr-1 mt-1 rounded-lg p-2 text-muted-foreground opacity-0 transition hover:bg-neutral-900 hover:text-red-200 group-hover/session:opacity-100 disabled:opacity-50"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </aside>

        <section className="flex min-h-0 flex-col">
          <div className="flex-1 overflow-y-auto p-4 lg:p-8">
            <div className="mx-auto flex w-full max-w-4xl flex-col gap-6">
                      {messages.length === 0 ? (
                <div className="mx-auto mt-16 max-w-xl text-center">
                  <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-neutral-900">
                    <BrainCircuit className="h-7 w-7 text-primary" />
                  </div>
                  <h2 className="text-2xl font-semibold">
                    {activeSession
                      ? `Continuar ${activeSession.title}`
                      : "Nova conversa"}
                  </h2>
                  <p className="mt-3 text-sm leading-6 text-muted-foreground">
                    Escolha o modelo no topo. Use o botão Anexar vídeo quando
                    quiser transcrever uma referência; o estilo continua sendo o
                    modelo selecionado. No modelo Legenda, a IA gera somente a
                    legenda.
                  </p>
                </div>
              ) : (
                messages.map((message) => (
                  <MessageBubble key={message.id} message={message} />
                ))
              )}
              <div ref={bottomRef} />
            </div>
          </div>

          <div className="border-t border-neutral-800 bg-background/80 p-4 backdrop-blur">
            <PromptInput
              sessionId={activeSession?.id}
              templateId={templateId}
              mode={chatMode}
              selectedTemplateName={selectedTemplate?.name}
              onSessionSaved={(sessionId) => {
                setActiveSessionId(sessionId);
                router.replace(`/chat?session=${sessionId}`);
                router.refresh();
              }}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
