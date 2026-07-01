import { prisma } from "@/lib/prisma";

export async function getDefaultProject() {
  const project = await prisma.project.findFirst({
    orderBy: {
      createdAt: "asc"
    }
  });

  if (project) return project;

  return prisma.project.create({
    data: {
      name: "MG Multas IA Roteiro",
      description: "IA personalizada da MG Multas para aprender e gerar roteiros."
    }
  });
}
