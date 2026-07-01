"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";

const exampleSchema = z.object({
  title: z.string().min(2, "Informe um título."),
  content: z.string().min(5, "Informe um exemplo aprovado.")
});

export async function createApprovedExample(formData: FormData) {
  const project = await getDefaultProject();
  const parsed = exampleSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content")
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  await prisma.importedMessage.create({
    data: {
      projectId: project.id,
      role: `approved_example:${parsed.data.title}`,
      content: parsed.data.content
    }
  });

  revalidatePath("/brain");
  return { ok: true, message: "Exemplo aprovado adicionado." };
}

export async function deleteApprovedExample(id: string) {
  await prisma.importedMessage.delete({ where: { id } });
  revalidatePath("/brain");
}
