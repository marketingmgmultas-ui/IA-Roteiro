import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

async function main() {
  const project = await prisma.project.upsert({
    where: { id: "default-project" },
    update: {
      name: "MG Multas IA Roteiro",
      description: "IA personalizada da MG Multas para aprender e gerar roteiros.",
    },
    create: {
      id: "default-project",
      name: "MG Multas IA Roteiro",
      description: "IA personalizada da MG Multas para aprender e gerar roteiros.",
    },
  });

  await prisma.styleRule.deleteMany({ where: { projectId: project.id } });
  await prisma.importedMessage.deleteMany({ where: { projectId: project.id } });
  await prisma.chatImport.deleteMany({ where: { projectId: project.id } });

  console.log("Cérebro limpo: regras, exemplos, importações e aprendizados automáticos foram removidos.");
  console.log("Modelos e chats foram preservados.");
}

main()
  .then(async () => {
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
