"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";

const styleRuleSchema = z.object({
  title: z.string().min(2, "Informe um título."),
  content: z.string().min(5, "Informe o conteúdo da regra.")
});

export async function createStyleRule(formData: FormData) {
  const project = await getDefaultProject();
  const parsed = styleRuleSchema.safeParse({
    title: formData.get("title"),
    content: formData.get("content")
  });

  if (!parsed.success) {
    return { ok: false, message: parsed.error.issues[0]?.message ?? "Dados inválidos." };
  }

  await prisma.styleRule.create({
    data: {
      ...parsed.data,
      projectId: project.id
    }
  });

  revalidatePath("/brain");
  return { ok: true, message: "Regra adicionada." };
}

export async function deleteStyleRule(id: string) {
  await prisma.styleRule.delete({ where: { id } });
  revalidatePath("/brain");
}
