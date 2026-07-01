"use client";

import type { ChatMode } from "@prisma/client";
import {
  Bot,
  Download,
  FileText,
  Image,
  Link2,
  Pencil,
  RotateCw,
  User,
  X,
} from "lucide-react";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { updateChatMessage } from "@/app/actions/chat";
import { Textarea } from "@/components/ui/textarea";
import type { ChatMessageWithAttachments } from "@/types";
import { cn, formatDate } from "@/lib/utils";

const modeLabels: Record<ChatMode, string> = {
  SCRIPT: "Roteiro",
  CAPTION: "Legenda",
  VIDEO_SCRIPT: "Vídeo",
};

function formatFileSize(size: number) {
  if (size < 1024) return `${size} B`;
  if (size < 1024 * 1024) return `${Math.round(size / 1024)} KB`;
  return `${(size / 1024 / 1024).toFixed(1)} MB`;
}

export function MessageBubble({
  message,
}: {
  message: ChatMessageWithAttachments;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [isEditing, setIsEditing] = useState(false);
  const [draft, setDraft] = useState(message.content);
  const [error, setError] = useState("");
  const [isExporting, setIsExporting] = useState(false);
  const isUser = message.role === "USER";
  const mode = message.mode ? modeLabels[message.mode] : null;
  const visibleAttachments = message.attachments.filter(
    (attachment) => attachment.kind !== "AUDIO",
  );

  function cancelEdit() {
    setDraft(message.content);
    setError("");
    setIsEditing(false);
  }

  function saveEdit() {
    startTransition(async () => {
      const result = await updateChatMessage(message.id, draft);
      if (!result.ok) {
        setError(result.message);
        return;
      }
      setError("");
      setIsEditing(false);
      router.refresh();
    });
  }

  async function exportDocx() {
    setIsExporting(true);
    try {
      const response = await fetch("/api/export/docx", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: "Roteiro MG Multas",
          content: message.content,
        }),
      });

      if (!response.ok) throw new Error("Falha ao exportar DOCX.");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `roteiro-mg-multas-${message.id.slice(0, 6)}.docx`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
    } catch {
      setError("Não consegui exportar o DOCX agora.");
    } finally {
      setIsExporting(false);
    }
  }

  return (
    <article className={cn("group flex gap-3", isUser && "justify-end")}>
      {!isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900 text-red-100">
          <Bot className="h-4 w-4" />
        </div>
      )}

      <div className="flex w-full max-w-[min(680px,calc(100vw-7rem))] flex-col gap-2 lg:max-w-[640px] xl:max-w-[680px]">
        <div
          className={cn(
            "rounded-2xl border px-4 py-3 text-sm leading-6 shadow-sm",
            isUser
              ? "border-neutral-800 bg-neutral-900 text-neutral-50"
              : "border-neutral-900 bg-neutral-950 text-neutral-100",
          )}
        >
          {mode && (
            <span className="mb-2 inline-flex rounded-full bg-neutral-900 px-2 py-0.5 text-[11px] font-medium text-red-100">
              {mode}
            </span>
          )}

          {isEditing ? (
            <div className="space-y-2">
              <Textarea
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                className="min-h-28 resize-none border-neutral-800 bg-black/40 text-sm text-neutral-50 placeholder:text-neutral-500 focus-visible:ring-1"
                autoFocus
              />
              <p className="text-xs text-muted-foreground">
                Ao reenviar, a resposta antiga abaixo dessa mensagem é refeita
                pela IA.
              </p>
              {error && <p className="text-xs text-red-200">{error}</p>}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelEdit}
                  className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs opacity-80 transition hover:bg-white/10 hover:opacity-100"
                >
                  <X className="h-3.5 w-3.5" /> Cancelar
                </button>
                <button
                  type="button"
                  onClick={saveEdit}
                  disabled={pending}
                  className="inline-flex items-center gap-1 rounded-lg bg-neutral-900 px-2 py-1 text-xs transition hover:bg-neutral-800 disabled:opacity-60"
                >
                  <RotateCw className="h-3.5 w-3.5" /> Reenviar
                </button>
              </div>
            </div>
          ) : (
            <p className="whitespace-pre-wrap break-words [overflow-wrap:anywhere]">
              {message.content}
            </p>
          )}

          {message.sourceVideoUrl && !isEditing && (
            <div className="mt-3 flex items-center gap-2 rounded-xl border border-neutral-800 bg-black/40 px-3 py-2 text-xs text-neutral-400">
              <Link2 className="h-4 w-4 shrink-0" />
              <span className="line-clamp-1 break-all">
                {message.sourceVideoUrl}
              </span>
            </div>
          )}

          {visibleAttachments.length > 0 && !isEditing && (
            <div className="mt-3 grid gap-2 sm:grid-cols-2">
              {visibleAttachments.map((attachment) => {
                const Icon = attachment.kind === "IMAGE" ? Image : FileText;

                return (
                  <div
                    key={attachment.id}
                    className="flex items-center gap-2 rounded-xl border border-neutral-800 bg-black/40 px-3 py-2 text-xs text-neutral-400"
                  >
                    <Icon className="h-4 w-4 shrink-0 text-red-200" />
                    <div className="min-w-0">
                      <p className="truncate font-medium text-neutral-200">
                        {attachment.filename}
                      </p>
                      <p>{formatFileSize(attachment.sizeBytes)}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!isEditing && (
            <time className="mt-2 block text-[11px] text-neutral-500">
              {formatDate(message.createdAt)}
            </time>
          )}
        </div>

        {!isEditing && (
          <div
            className={cn(
              "flex opacity-0 transition group-hover:opacity-100",
              isUser ? "justify-end" : "justify-start",
            )}
          >
            {isUser ? (
              <button
                type="button"
                onClick={() => setIsEditing(true)}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition hover:bg-neutral-900 hover:text-foreground"
                title="Editar e reenviar"
              >
                <Pencil className="h-3.5 w-3.5" /> Editar
              </button>
            ) : (
              <button
                type="button"
                onClick={exportDocx}
                disabled={isExporting}
                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-muted-foreground transition hover:bg-neutral-900 hover:text-foreground disabled:opacity-60"
                title="Exportar resposta para Word"
              >
                <Download className="h-3.5 w-3.5" />{" "}
                {isExporting ? "Exportando" : "Exportar DOCX"}
              </button>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <div className="mt-1 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-neutral-900">
          <User className="h-4 w-4" />
        </div>
      )}
    </article>
  );
}
