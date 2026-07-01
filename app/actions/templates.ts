"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";

const templateSchema = z.object({
  id: z.string().optional(),
  name: z.string().min(2, "Informe o nome do modelo."),
  description: z.string().optional(),
  structure: z.string().min(5, "Informe a estrutura do modelo.")
});

export async function createTemplate(formData: FormData): Promise<void> {
  const project = await getDefaultProject();
  const parsed = templateSchema.omit({ id: true }).safeParse({
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    structure: formData.get("structure")
  });

  if (!parsed.success) {
    return;
  }

  await prisma.scriptTemplate.create({
    data: {
      ...parsed.data,
      projectId: project.id
    }
  });

  revalidatePath("/templates");
  revalidatePath("/chat");
}

export async function updateTemplate(formData: FormData): Promise<void> {
  const parsed = templateSchema.safeParse({
    id: formData.get("id"),
    name: formData.get("name"),
    description: formData.get("description") || undefined,
    structure: formData.get("structure")
  });

  if (!parsed.success || !parsed.data.id) {
    return;
  }

  await prisma.scriptTemplate.update({
    where: { id: parsed.data.id },
    data: {
      name: parsed.data.name,
      description: parsed.data.description,
      structure: parsed.data.structure
    }
  });

  revalidatePath("/templates");
  revalidatePath("/chat");
}

export async function deleteTemplate(id: string) {
  await prisma.scriptTemplate.delete({ where: { id } });
  revalidatePath("/templates");
  revalidatePath("/chat");
}
