import { readFile } from "node:fs/promises";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { getDefaultProject } from "@/lib/project";

type BossRule = {
  title: string;
  content: string;
};

type BossExample = {
  title: string;
  style?: string;
  topic?: string;
  sourceTitle?: string;
  sourceDate?: string | null;
  content: string;
};

type BossRulesFile = {
  rules: BossRule[];
};

type BossExamplesFile = {
  examples: BossExample[];
};

async function readJsonFile<T>(relativePath: string) {
  const fullPath = path.join(process.cwd(), relativePath);
  const raw = await readFile(fullPath, "utf8");
  return JSON.parse(raw) as T;
}

function trimForDb(value: string, max = 5000) {
  const clean = value.replace(/\s+$/g, "").trim();
  if (clean.length <= max) return clean;
  return `${clean.slice(0, max).trim()}...`;
}

async function main() {
  const project = await getDefaultProject();
  const rulesPayload = await readJsonFile<BossRulesFile>("data/boss-style-rules.json");
  const examplesPayload = await readJsonFile<BossExamplesFile>("data/boss-approved-examples.json");

  await prisma.styleRule.deleteMany({
    where: {
      projectId: project.id,
      title: { startsWith: "Estilo do chefe" },
    },
  });

  await prisma.importedMessage.deleteMany({
    where: {
      projectId: project.id,
      OR: [
        { role: { startsWith: "approved_example:chefe_export_" } },
        { externalConversationId: "boss-chat-export" },
      ],
    },
  });

  if (rulesPayload.rules.length > 0) {
    await prisma.styleRule.createMany({
      data: rulesPayload.rules.map((rule) => ({
        projectId: project.id,
        title: rule.title,
        content: trimForDb(rule.content, 2500),
      })),
    });
  }

  if (examplesPayload.examples.length > 0) {
    await prisma.importedMessage.createMany({
      data: examplesPayload.examples.map((example, index) => ({
        projectId: project.id,
        externalConversationId: "boss-chat-export",
        externalMessageId: `boss-example-${index + 1}`,
        role: `approved_example:chefe_export_${String(index + 1).padStart(3, "0")}_${example.style ?? "Geral"}`,
        content: trimForDb(
          [
            `Título: ${example.title}`,
            example.topic ? `Tema: ${example.topic}` : null,
            example.sourceTitle ? `Origem: ${example.sourceTitle}` : null,
            "",
            example.content,
          ]
            .filter(Boolean)
            .join("\n"),
          5000,
        ),
        sourceCreatedAt: example.sourceDate ? new Date(example.sourceDate) : undefined,
      })),
    });
  }

  console.log(`Cérebro do chefe importado com sucesso.`);
  console.log(`Regras adicionadas: ${rulesPayload.rules.length}`);
  console.log(`Exemplos aprovados adicionados: ${examplesPayload.examples.length}`);
}

main()
  .catch((error) => {
    console.error("Erro ao importar cérebro do chefe:", error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
