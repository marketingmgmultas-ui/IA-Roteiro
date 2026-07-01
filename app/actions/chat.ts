"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AttachmentKind, ChatMode, ChatRole } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";
import { buildAutoLearningContent, isLikelyCorrectionPrompt } from "@/lib/learning";
import {
  generateAssistantResponse,
  type PreparedAttachmentForAI,
} from "@/lib/ai";

const messageSchema = z.object({
  sessionId: z.string().optional(),
  templateId: z.string().optional(),
  content: z.string().optional(),
  mode: z.nativeEnum(ChatMode).default(ChatMode.SCRIPT),
  sourceVideoUrl: z
    .string()
    .url("Cole um link de vídeo válido.")
    .optional()
    .or(z.literal("")),
});

function isUploadFile(value: FormDataEntryValue): value is File {
  return typeof value !== "string" && value.size > 0;
}

function getAttachmentKind(file: File): AttachmentKind {
  if (file.type.startsWith("image/")) return AttachmentKind.IMAGE;
  if (file.type.startsWith("audio/")) return AttachmentKind.AUDIO;
  if (
    file.type.includes("pdf") ||
    file.type.includes("text") ||
    file.type.includes("document") ||
    file.type.includes("zip")
  ) {
    return AttachmentKind.DOCUMENT;
  }

  return AttachmentKind.OTHER;
}

function isTextLikeFile(file: File) {
  const filename = file.name.toLowerCase();
  return (
    file.type.startsWith("text/") ||
    file.type.includes("json") ||
    file.type.includes("csv") ||
    filename.endsWith(".txt") ||
    filename.endsWith(".md") ||
    filename.endsWith(".json") ||
    filename.endsWith(".csv")
  );
}

async function prepareAttachmentForAI(
  file: File,
): Promise<PreparedAttachmentForAI> {
  const kind = getAttachmentKind(file);
  const base = {
    filename: file.name,
    mimeType: file.type || "application/octet-stream",
    kind: kind as PreparedAttachmentForAI["kind"],
  };

  if (kind === AttachmentKind.IMAGE && file.size <= 7 * 1024 * 1024) {
    const buffer = Buffer.from(await file.arrayBuffer());
    return {
      ...base,
      dataUrl: `data:${base.mimeType};base64,${buffer.toString("base64")}`,
    };
  }

  if (isTextLikeFile(file) && file.size <= 2 * 1024 * 1024) {
    return {
      ...base,
      textContent: (await file.text()).slice(0, 20000),
    };
  }

  return base;
}

function buildFallbackContent(
  mode: ChatMode,
  sourceVideoUrl?: string,
  files: File[] = [],
) {
  if (sourceVideoUrl)
    return `Usar este vídeo como referência e criar o conteúdo seguindo o modelo selecionado: ${sourceVideoUrl}`;
  if (mode === ChatMode.CAPTION)
    return "Gerar somente a legenda do vídeo já feito a partir dos anexos, transcrição ou instruções enviadas.";
  if (files.length > 0)
    return `Criar conteúdo a partir de ${files.length} anexo(s).`;
  return "Nova solicitação";
}

function buildSessionTitle(content: string, mode: ChatMode) {
  const prefix =
    mode === ChatMode.CAPTION
      ? "Legenda"
      : mode === ChatMode.VIDEO_SCRIPT
        ? "Vídeo"
        : "Roteiro";
  return `${prefix}: ${content.replace(/\s+/g, " ")}`.slice(0, 80);
}

async function saveAutoLearningIfCorrection(input: {
  projectId: string;
  templateId?: string | null;
  mode: ChatMode;
  userContent: string;
  previousMessages: Array<{ role: ChatRole; content: string }>;
  assistantText: string;
}) {
  if (!isLikelyCorrectionPrompt(input.userContent)) return;

  const lastAssistant = [...input.previousMessages]
    .reverse()
    .find((message) => message.role === ChatRole.ASSISTANT);

  if (!lastAssistant && input.userContent.length > 800) return;

  const template = input.templateId
    ? await prisma.scriptTemplate.findUnique({
        where: { id: input.templateId },
        select: { name: true },
      })
    : null;

  await prisma.importedMessage.create({
    data: {
      projectId: input.projectId,
      role: `auto_learning:${template?.name ?? input.mode}`,
      content: buildAutoLearningContent({
        templateName: template?.name,
        mode: input.mode,
        userCorrection: input.userContent,
        previousAnswer: lastAssistant?.content,
        correctedAnswer: input.assistantText,
      }),
    },
  });
}

export async function createChatSession(templateId?: string) {
  const project = await getDefaultProject();
  const template = templateId
    ? await prisma.scriptTemplate.findUnique({ where: { id: templateId } })
    : null;

  const session = await prisma.chatSession.create({
    data: {
      projectId: project.id,
      templateId: template?.id,
      title: template ? `Roteiro ${template.name}` : "Nova conversa",
    },
  });

  revalidatePath("/chat");
  return session.id;
}

export async function sendChatMessage(formData: FormData) {
  const uploadedFiles = formData.getAll("attachments").filter(isUploadFile);
  const filesToPersist = uploadedFiles.filter(
    (file) => !file.type.startsWith("audio/"),
  );

  const parsed = messageSchema.safeParse({
    sessionId: formData.get("sessionId") || undefined,
    templateId: formData.get("templateId") || undefined,
    content: String(formData.get("content") ?? "").trim(),
    mode: formData.get("mode") || ChatMode.SCRIPT,
    sourceVideoUrl: String(formData.get("sourceVideoUrl") ?? "").trim(),
  });

  if (!parsed.success) {
    return {
      ok: false,
      message: parsed.error.issues[0]?.message ?? "Mensagem inválida.",
    };
  }

  const sourceVideoUrl = parsed.data.sourceVideoUrl || undefined;
  const rawContent = parsed.data.content?.trim() ?? "";
  const content =
    rawContent ||
    buildFallbackContent(parsed.data.mode, sourceVideoUrl, uploadedFiles);

  if (!rawContent && !sourceVideoUrl && uploadedFiles.length === 0) {
    return {
      ok: false,
      message:
        "Digite uma mensagem, anexe um arquivo ou cole um link de vídeo.",
    };
  }

  // O vídeo agora é opcional em qualquer modelo. O estilo vem do modelo selecionado.

  const project = await getDefaultProject();
  let sessionId = parsed.data.sessionId;
  const existingSession = sessionId
    ? await prisma.chatSession.findUnique({ where: { id: sessionId } })
    : null;
  const styleChanged = Boolean(
    existingSession &&
      (existingSession.templateId !== (parsed.data.templateId ?? null) ||
        existingSession.mode !== parsed.data.mode),
  );

  if (!sessionId || styleChanged) {
    const session = await prisma.chatSession.create({
      data: {
        projectId: project.id,
        templateId: parsed.data.templateId,
        mode: parsed.data.mode,
        sourceVideoUrl,
        title: buildSessionTitle(content, parsed.data.mode),
      },
    });
    sessionId = session.id;
  }

  const previousMessages = styleChanged
    ? []
    : (
        await prisma.chatMessage.findMany({
          where: { sessionId },
          orderBy: { createdAt: "desc" },
          take: 12,
        })
      ).reverse();

  const preparedAttachments = await Promise.all(
    filesToPersist.map(prepareAttachmentForAI),
  );

  await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "USER",
      content,
      mode: parsed.data.mode,
      sourceVideoUrl,
      attachments: {
        create: filesToPersist.map((file) => ({
          filename: file.name,
          mimeType: file.type || "application/octet-stream",
          sizeBytes: file.size,
          kind: getAttachmentKind(file),
        })),
      },
    },
  });

  await prisma.chatSession.update({
    where: { id: sessionId },
    data: {
      templateId: parsed.data.templateId,
      mode: parsed.data.mode,
      sourceVideoUrl,
      title: buildSessionTitle(content, parsed.data.mode),
    },
  });

  const assistantText = await generateAssistantResponse({
    projectId: project.id,
    templateId: parsed.data.templateId,
    mode: parsed.data.mode,
    prompt: content,
    sourceVideoUrl,
    attachments: preparedAttachments,
    history: previousMessages.map((message) => ({
      role: message.role as "USER" | "ASSISTANT" | "SYSTEM",
      content: message.content,
    })),
    styleChanged,
  });

  await prisma.chatMessage.create({
    data: {
      sessionId,
      role: "ASSISTANT",
      content: assistantText,
      mode: parsed.data.mode,
    },
  });

  await saveAutoLearningIfCorrection({
    projectId: project.id,
    templateId: parsed.data.templateId,
    mode: parsed.data.mode,
    userContent: content,
    previousMessages,
    assistantText,
  });

  revalidatePath("/chat");
  revalidatePath("/brain");
  return { ok: true, message: "Mensagem enviada.", sessionId };
}

export async function updateChatMessage(id: string, content: string) {
  const cleanContent = content.trim();

  if (!cleanContent) {
    return { ok: false, message: "A mensagem não pode ficar vazia." };
  }

  const originalMessage = await prisma.chatMessage.findUnique({
    where: { id },
    include: { session: true },
  });

  if (!originalMessage) {
    return { ok: false, message: "Mensagem não encontrada." };
  }

  const message = await prisma.chatMessage.update({
    where: { id },
    data: { content: cleanContent },
    include: { session: true },
  });

  if (message.role !== "USER") {
    revalidatePath("/chat");
    return {
      ok: true,
      message: "Mensagem atualizada.",
    };
  }

  const mode = message.mode ?? message.session.mode;

  await prisma.chatSession.update({
    where: { id: message.sessionId },
    data: {
      title: buildSessionTitle(cleanContent, mode),
      mode,
      templateId: message.session.templateId,
      sourceVideoUrl: message.sourceVideoUrl ?? message.session.sourceVideoUrl,
      updatedAt: new Date(),
    },
  });

  await prisma.chatMessage.deleteMany({
    where: {
      sessionId: message.sessionId,
      createdAt: { gt: originalMessage.createdAt },
    },
  });

  const previousMessages = (
    await prisma.chatMessage.findMany({
      where: {
        sessionId: message.sessionId,
        createdAt: { lt: originalMessage.createdAt },
      },
      orderBy: { createdAt: "desc" },
      take: 12,
    })
  ).reverse();

  const assistantText = await generateAssistantResponse({
    projectId: message.session.projectId,
    templateId: message.session.templateId ?? undefined,
    mode,
    prompt: cleanContent,
    sourceVideoUrl:
      message.sourceVideoUrl ?? message.session.sourceVideoUrl ?? undefined,
    history: previousMessages.map((historyMessage) => ({
      role: historyMessage.role as "USER" | "ASSISTANT" | "SYSTEM",
      content: historyMessage.content,
    })),
  });

  await prisma.chatMessage.create({
    data: {
      sessionId: message.sessionId,
      role: "ASSISTANT",
      content: assistantText,
      mode,
    },
  });

  await saveAutoLearningIfCorrection({
    projectId: message.session.projectId,
    templateId: message.session.templateId,
    mode,
    userContent: cleanContent,
    previousMessages,
    assistantText,
  });

  revalidatePath("/chat");
  revalidatePath("/brain");
  return {
    ok: true,
    message: "Mensagem atualizada.",
  };
}

export async function deleteChatSession(id: string) {
  await prisma.chatSession.delete({ where: { id } });
  revalidatePath("/chat");
}
