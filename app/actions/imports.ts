"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { parseChatExportFile } from "@/lib/import-parser";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";

const allowedTypes = [
  "application/json",
  "application/zip",
  "application/x-zip-compressed",
];
const allowedExtensions = ["json", "zip"];

function getFileExtension(filename: string) {
  return filename.split(".").pop()?.toLowerCase() ?? "";
}

export async function uploadChatImport(formData: FormData) {
  const file = formData.get("file");
  const project = await getDefaultProject();

  const schema = z.instanceof(File);
  const parsed = schema.safeParse(file);

  if (!parsed.success) {
    return { ok: false, message: "Envie um arquivo conversations.json ou .zip." };
  }

  const uploadedFile = parsed.data;
  const extension = getFileExtension(uploadedFile.name);

  if (
    !allowedExtensions.includes(extension) &&
    !allowedTypes.includes(uploadedFile.type)
  ) {
    return { ok: false, message: "Formato inválido. Use conversations.json ou .zip." };
  }

  const chatImport = await prisma.chatImport.create({
    data: {
      filename: uploadedFile.name,
      fileType: uploadedFile.type || extension,
      status: "PROCESSING",
      projectId: project.id,
    },
  });

  try {
    const messages = await parseChatExportFile(uploadedFile);

    if (messages.length === 0) {
      await prisma.chatImport.update({
        where: { id: chatImport.id },
        data: {
          status: "ERROR",
          errorMessage:
            "Nenhuma conversa foi encontrada. No ZIP precisa existir um conversations.json ou conversations-000.json válido do ChatGPT.",
        },
      });

      revalidatePath("/imports");
      return {
        ok: false,
        message:
          "Não encontrei mensagens nesse arquivo. Se for ZIP, confira se ele veio da exportação do ChatGPT e contém conversations.json ou conversations-000.json.",
      };
    }

    await prisma.importedMessage.createMany({
      data: messages.map((message) => ({
        ...message,
        projectId: project.id,
        importId: chatImport.id,
      })),
      skipDuplicates: true,
    });

    await prisma.chatImport.update({
      where: { id: chatImport.id },
      data: { status: "COMPLETED" },
    });

    revalidatePath("/imports");
    revalidatePath("/brain");
    return { ok: true, message: `${messages.length} exemplos/mensagens importados.` };
  } catch (error) {
    await prisma.chatImport.update({
      where: { id: chatImport.id },
      data: {
        status: "ERROR",
        errorMessage:
          error instanceof Error ? error.message : "Erro ao processar arquivo.",
      },
    });

    revalidatePath("/imports");
    return { ok: false, message: "Não foi possível processar o arquivo." };
  }
}
