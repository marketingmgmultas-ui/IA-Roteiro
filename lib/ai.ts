import OpenAI from "openai";
import { ChatRole, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type PreparedAttachmentForAI = {
  filename: string;
  mimeType: string;
  kind: "IMAGE" | "DOCUMENT" | "AUDIO" | "OTHER";
  textContent?: string;
  dataUrl?: string;
};

export type GeneratedVideoSuggestion = {
  title: string;
  templateName?: string;
  hook: string;
  angle: string;
  structure: string;
  cta?: string;
  rationale?: string;
};


type ResponsesInputPart =
  | { type: "input_text"; text: string }
  | { type: "input_image"; image_url: string }
  | { type: "input_file"; filename: string; file_data: string };

type ResponsesInputMessage = {
  role: "developer" | "system" | "user" | "assistant";
  content: string | ResponsesInputPart[];
};

type ResponsesCreateCapableClient = OpenAI & {
  responses: {
    create: (args: Record<string, unknown>) => Promise<unknown>;
  };
};

type ResponseOutputContent = { text?: unknown };
type ResponseOutputItem = { content?: ResponseOutputContent[] };
type ResponseLike = {
  output_text?: unknown;
  output?: ResponseOutputItem[];
};

type ViralVideoForAI = {
  title: string;
  sourceUrl?: string | null;
  platform?: string | null;
  description?: string | null;
  transcript?: string | null;
  hook?: string | null;
  whyPerformed?: string | null;
  views?: number | null;
  likes?: number | null;
  comments?: number | null;
  shares?: number | null;
  saves?: number | null;
};

function normalizeForSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

const SEARCH_STOPWORDS = new Set([
  "para",
  "como",
  "quando",
  "onde",
  "isso",
  "esse",
  "essa",
  "aquele",
  "aquela",
  "sobre",
  "roteiro",
  "video",
  "vídeo",
  "legenda",
  "texto",
  "fazer",
  "ficou",
  "melhor",
  "muito",
  "mais",
  "menos",
  "voce",
  "você",
  "chat",
  "wesley",
  "dani",
]);

function getStyleSearchTerms(templateName?: string | null) {
  const normalized = normalizeForSearch(templateName ?? "");

  if (normalized.includes("encenacao")) {
    return ["Dani", "Wesley", "abordagem", "fé pública", "recorrer", "auto de infração", "procedimento"];
  }

  if (normalized.includes("react")) {
    return ["reagindo", "tela dividida", "texto grande", "Wesley no final", "cenas impressionam"];
  }

  if (normalized.includes("informativo")) {
    return ["Wesley", "legislação", "CTB", "infração", "opinião nos comentários"];
  }

  if (normalized.includes("legenda")) {
    return ["Legenda pronta", "Foi multado", "WhatsApp", "link fixado no perfil"];
  }

  return [];
}

function extractSearchTerms(prompt?: string, templateName?: string | null) {
  const normalizedPrompt = normalizeForSearch(prompt ?? "");
  const promptTerms = normalizedPrompt
    .split(/[^a-z0-9ç]+/i)
    .map((term) => term.trim())
    .filter((term) => term.length >= 4 && !SEARCH_STOPWORDS.has(term))
    .slice(0, 10);

  return Array.from(new Set([...getStyleSearchTerms(templateName), ...promptTerms])).slice(0, 16);
}

const MAX_RULES_IN_PROMPT = 8;
const MAX_EXAMPLES_IN_PROMPT = 3;
const MAX_LEARNINGS_IN_PROMPT = 6;

function buildContainsWhere(terms: string[]) {
  return terms.map((term) => ({
    content: { contains: term, mode: "insensitive" as const },
  }));
}

async function getRelevantImportedExamples(
  projectId: string,
  prompt?: string,
  templateName?: string | null,
) {
  const terms = extractSearchTerms(prompt, templateName);
  const baseWhere: Prisma.ImportedMessageWhereInput = {
    projectId,
    role: { startsWith: "approved_example:" },
  };
  const relevantWhere: Prisma.ImportedMessageWhereInput = terms.length
    ? { AND: [baseWhere, { OR: buildContainsWhere(terms) }] }
    : baseWhere;

  const [relevant, latestApproved] = await Promise.all([
    prisma.importedMessage.findMany({
      where: relevantWhere,
      orderBy: [{ sourceCreatedAt: "desc" }, { createdAt: "desc" }],
      take: MAX_EXAMPLES_IN_PROMPT,
    }),
    prisma.importedMessage.findMany({
      where: {
        projectId,
        role: { startsWith: "approved_example:" },
      },
      orderBy: { createdAt: "desc" },
      take: 2,
    }),
  ]);

  const byId = new Map<string, (typeof relevant)[number]>();
  for (const message of [...relevant, ...latestApproved]) byId.set(message.id, message);

  return Array.from(byId.values()).slice(0, MAX_EXAMPLES_IN_PROMPT);
}

async function getRelevantAutoLearnings(
  projectId: string,
  prompt?: string,
  templateName?: string | null,
) {
  const terms = extractSearchTerms(prompt, templateName);
  const baseWhere: Prisma.ImportedMessageWhereInput = {
    projectId,
    role: { startsWith: "auto_learning:" },
  };
  const relevantWhere: Prisma.ImportedMessageWhereInput = terms.length
    ? { AND: [baseWhere, { OR: buildContainsWhere(terms) }] }
    : baseWhere;

  const [relevant, latest] = await Promise.all([
    prisma.importedMessage.findMany({
      where: relevantWhere,
      orderBy: { createdAt: "desc" },
      take: MAX_LEARNINGS_IN_PROMPT,
    }),
    prisma.importedMessage.findMany({
      where: baseWhere,
      orderBy: { createdAt: "desc" },
      take: 2,
    }),
  ]);

  const byId = new Map<string, (typeof relevant)[number]>();
  for (const message of [...relevant, ...latest]) byId.set(message.id, message);

  return Array.from(byId.values()).slice(0, MAX_LEARNINGS_IN_PROMPT);
}

export async function buildBrainContext(
  projectId: string,
  templateId?: string,
  prompt?: string,
) {
  const template = templateId
    ? await prisma.scriptTemplate.findUnique({ where: { id: templateId } })
    : null;

  const [rules, examples, autoLearnings] = await Promise.all([
    prisma.styleRule.findMany({
      where: { projectId },
      orderBy: { updatedAt: "desc" },
      take: MAX_RULES_IN_PROMPT,
    }),
    getRelevantImportedExamples(projectId, prompt, template?.name),
    getRelevantAutoLearnings(projectId, prompt, template?.name),
  ]);

  return {
    rules: rules.map((rule) => ({ title: rule.title, content: rule.content })),
    template: template
      ? {
          name: template.name,
          description: template.description,
          structure: template.structure,
        }
      : null,
    examples: examples.map((example) => ({
      role: example.role,
      content: example.content,
    })),
    autoLearnings: autoLearnings.map((learning) => ({
      role: learning.role,
      content: learning.content,
    })),
  };
}

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;

  return new OpenAI({ apiKey });
}

function getModeInstruction(mode: "SCRIPT" | "CAPTION" | "VIDEO_SCRIPT") {
  if (mode === "CAPTION") {
    return "O usuário quer SOMENTE UMA LEGENDA para Instagram de um vídeo que já foi feito, transcrito, descrito ou anexado. Não gere roteiro, cenas, falas, texto na tela, estrutura de gravação ou sugestões de vídeo, a menos que o usuário peça explicitamente.";
  }

  if (mode === "VIDEO_SCRIPT") {
    return "O usuário quer um ROTEIRO COM VÍDEO DE REFERÊNCIA. Use a transcrição/link/anexo como referência, mas o estilo vem do modelo selecionado. Não copie literalmente.";
  }

  return "O usuário quer um ROTEIRO. Ele pode ou não ter vídeo de referência. Entregue em formato claro de slides, cenas ou fala contínua, seguindo o modelo selecionado.";
}


function getSelectedStyleHardRules(templateName?: string | null) {
  const normalized = normalizeForSearch(templateName ?? "");

  if (normalized.includes("encenacao")) {
    return `REGRAS DURAS DO ESTILO ENCENAÇÃO:
- A entrega deve parecer uma cena gravável, não uma explicação escolar.
- Formato preferido: Roteiro:, Vídeo do começo:, Cena em falas:, Texto na tela:, Legenda:.
- Evite blocos separados como "Personagens da encenação", "Virada técnica" e "Fechamento" quando eles deixarem o roteiro robótico. A virada deve acontecer dentro das falas.
- Dani fala como agente/guarda na cena, de forma direta. Ela pode dizer "vou fazer sua multa". Não transformar Dani em narradora educativa com frases genéricas de segurança pública.
- Wesley fala como condutor bem informado. A frase "Seu guarda, com todo respeito, mas não é bem assim" só deve aparecer quando houver contestação real de abordagem, multa, retenção, pátio ou ameaça de consequência. Não force essa frase em toda encenação.
- O foco da MG Multas é proteger/orientar o condutor, não julgar o condutor. A cena deve revelar direito, orientação prática, excesso, falha de procedimento ou necessidade de analisar o auto.
- Não use fala genérica como "Então o que eu devo fazer?" para Wesley. Ele deve argumentar, puxar a virada técnica e mostrar uma saída prática ou direito de defesa.
- Não encerrar com frases genéricas como "respeitar as regras é fundamental para a segurança de todos" ou "procure sempre um local permitido" quando soar moralista. Feche no tom MG Multas: dúvida, recurso, análise, condutor bem informado ou seguir MG Multas.
- O diálogo precisa ter conflito rápido: agente afirma, Wesley contesta com respeito, agente insiste, Wesley explica a brecha/virada sem prometer cancelamento.`;
  }

  if (normalized.includes("informativo")) {
    return `REGRAS DURAS DO ESTILO INFORMATIVO:
- A entrega deve ter uma fala pronta do Wesley, não uma lista de tópicos jurídicos.
- Formato preferido: Roteiro:, Vídeo do começo:, Fala do Wesley:, Texto na tela:, Legenda:.
- A fala do Wesley deve seguir: situação real do vídeo, termo técnico correto, interpretação prática, virada e pergunta/CTA.
- Não criar blocos frios chamados "Consequência", "Regularização" ou "Responsabilidade", salvo se o usuário pedir.
- Não preencher com valor de multa, pontos, suspensão ou pátio só para parecer completo. Use somente quando estiver seguro ou quando o usuário informou.
- O Wesley não fala como professor. Ele fala como alguém que mostra o detalhe que muda a interpretação da abordagem.`;
  }

  if (normalized.includes("react")) {
    return `REGRAS DURAS DO ESTILO REACT:
- Não transformar React em roteiro de aula.
- Formato preferido: Roteiro:, Vídeo em cima:, Reação do Wesley embaixo:, Texto grande entre as telas:, Fala final do Wesley:, Legenda:.
- A maior parte do vídeo é reação visual e texto grande. A fala final deve ser curta, com ironia, dúvida ou virada.
- React não deve virar diálogo de abordagem. Se houver condutor questionando guarda/agente no vídeo, Wesley apenas reage visualmente e comenta no final; não crie falas Dani/Wesley nem force bordão de encenação.
- Não repetir o roteiro de outro estilo. O mesmo tema em React precisa sair com estrutura de React, não como Encenação ou Informativo.`;
  }

  if (normalized.includes("legenda")) {
    return `REGRAS DURAS DO MODELO LEGENDA:
- Gere somente Legenda:.
- Não escreva roteiro, cena, fala, texto na tela, introdução, lista de gravação ou sugestões rápidas.
- A legenda pode ter poucos emojis naturais quando parecer padrão MG Multas, mas não pode ter Markdown, hashtag ou título decorativo.`;
  }

  return `REGRAS DURAS DO MODELO:
- O mesmo texto do usuário em estilos diferentes deve gerar respostas diferentes, com estrutura e tom do estilo selecionado.
- Não reaproveite a última resposta se o modelo selecionado mudou.`;
}

const trafficLawTechnicalReference = `
- Use o termo técnico do CTB/MBFT quando souber e traduza em linguagem simples.
- Não invente artigo, enquadramento, valor, pontos, suspensão, medida administrativa ou resultado.
- Se faltar dado, escreva que precisa analisar o auto/notificação para confirmar.
- Se o usuário enviar descrição oficial, preserve as palavras do auto/notificação.
- No tema chinelo/calçado, use: "calçado que não se firme nos pés ou que comprometa a utilização dos pedais". Não diga que a lei obriga tênis.
- O foco é orientar/proteger o condutor, sem sermão moralista.
`;

function sanitizeAssistantOutput(
  text: string,
  mode: "SCRIPT" | "CAPTION" | "VIDEO_SCRIPT",
) {
  let cleaned = text.trim();

  cleaned = cleaned
    .replace(/```[\s\S]*?```/g, (block) =>
      block.replace(/```(?:\w+)?/g, "").replace(/```/g, ""),
    )
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/(^|\s)\*(?=\S)/g, "$1")
    .replace(/(?<=\S)\*(\s|$)/g, "$1")
    .replace(/(^|\s)#[\p{L}\p{N}_-]+/gu, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (mode !== "CAPTION") {
    cleaned = cleaned.replace(/[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\uFE0F\u200D]/gu, "");
  }

  if (mode === "CAPTION") {
    const captionMatch = cleaned.match(/(?:^|\n)Legenda:\s*([\s\S]*)/i);
    if (captionMatch?.[1]) cleaned = `Legenda:\n${captionMatch[1].trim()}`;
  }

  return cleaned || text.trim();
}

function buildSystemPrompt(
  context: Awaited<ReturnType<typeof buildBrainContext>>,
  mode: "SCRIPT" | "CAPTION" | "VIDEO_SCRIPT",
) {
  const rules = context.rules
    .map((rule) => `- ${rule.title}: ${rule.content.slice(0, 900)}`)
    .join("\n");
  const template = context.template
    ? `Modelo selecionado: ${context.template.name}\nDescrição: ${context.template.description ?? ""}\nEstrutura obrigatória:\n${context.template.structure}`
    : "Sem modelo específico selecionado.";
  const selectedStyleHardRules = getSelectedStyleHardRules(context.template?.name);

  const importedExamples = context.examples
    .slice(0, MAX_EXAMPLES_IN_PROMPT)
    .map((example) => `${example.role}: ${example.content.slice(0, 1200)}`)
    .join("\n\n---\n\n");

  const autoLearnings = context.autoLearnings
    .slice(0, MAX_LEARNINGS_IN_PROMPT)
    .map((learning) => learning.content.slice(0, 800))
    .join("\n\n---\n\n");

  const captionOnlyRules =
    mode === "CAPTION"
      ? `\nModo Legenda: entregue somente "Legenda:". Não escreva roteiro, cenas, falas, texto na tela ou sugestões rápidas.`
      : "";

  return `Você é a MG Multas IA Roteiro.

Objetivo:
Criar roteiros e legendas no estilo da MG Multas: simples, direto, didático, humano, com gancho forte, medo controlado, virada prática, autoridade técnica e fechamento claro.

Posição editorial:
Orientar e proteger o condutor. Não julgar, não dar sermão e não prometer resultado.

Comportamento:
- Se a mensagem atual for ajuste curto, edite a última resposta em vez de repetir.
- Se o usuário mudar o estilo/modelo, recrie do zero no novo formato.
- Em roteiro completo, inclua Texto na tela e Legenda quando o modelo permitir.
- No modo Legenda, entregue só Legenda.

Formato:
- Não use Markdown, hashtag, asterisco, título decorativo ou emoji no roteiro/texto na tela.
- Use títulos simples: Roteiro:, Texto na tela:, Legenda:.
- Entregue texto pronto para copiar/exportar.

Técnica de trânsito:
${trafficLawTechnicalReference}

Modo atual:
${getModeInstruction(mode)}${captionOnlyRules}

Regras cadastradas no Cérebro:
${rules || "Nenhuma regra cadastrada ainda. Siga apenas o modelo selecionado e as regras fixas."}

${template}

Regras duras do estilo selecionado:
${selectedStyleHardRules}

Exemplos aprovados/importados relevantes:
${importedExamples || "Nenhum exemplo relevante encontrado."}

Aprendizados automáticos de correções anteriores:
${autoLearnings || "Nenhuma correção aprendida ainda."}

Checklist antes de responder:
- Parece fala do Wesley, não aula genérica?
- Começa pela situação real?
- Usa termo técnico só quando seguro?
- Tem virada prática?
- Segue exatamente o modelo selecionado?
- Não inventa dado jurídico?
- Está limpo, sem Markdown decorativo?

Responda sempre em português do Brasil.`;
}

function buildAttachmentText(attachments: PreparedAttachmentForAI[]) {
  if (attachments.length === 0) return "";

  return attachments
    .map((attachment) => {
      if (attachment.textContent) {
        return `Arquivo: ${attachment.filename}\nTipo: ${attachment.mimeType}\nConteúdo extraído:\n${attachment.textContent.slice(0, 7000)}`;
      }

      if (attachment.kind === "IMAGE") {
        return `Imagem anexada: ${attachment.filename}. Analise visualmente a imagem e use como referência para o roteiro/legenda.`;
      }

      return `Anexo recebido: ${attachment.filename} (${attachment.mimeType}). Use o nome e o contexto informado pelo usuário como referência.`;
    })
    .join("\n\n---\n\n");
}

export type InsightUploadFileForAI = {
  filename: string;
  mimeType: string;
  base64: string;
};

export type InsightUploadAnalysisItem = {
  title: string;
  sourceUrl?: string;
  description?: string;
  transcript?: string;
  commentSamples?: string;
  hook?: string;
  whyPerformed?: string;
  views?: number;
  likes?: number;
  comments?: number;
  shares?: number;
  saves?: number;
  reach?: number;
  postedAt?: string;
  keepAsReference?: boolean;
};

function parseNumberFromUnknown(value: unknown) {
  if (typeof value === "number" && Number.isFinite(value))
    return Math.round(value);
  if (typeof value === "string") {
    const lower = value.toLowerCase().replace(/\s/g, "");
    const match = lower.match(/([0-9]+(?:[,.][0-9]+)?)(mi|mil|k|m)?/i);
    if (!match) return undefined;

    const base = Number(match[1].replace(",", "."));
    if (!Number.isFinite(base)) return undefined;

    const suffix = match[2]?.toLowerCase();
    if (suffix === "mi" || suffix === "m") return Math.round(base * 1_000_000);
    if (suffix === "mil" || suffix === "k") return Math.round(base * 1_000);
    return Math.round(base);
  }

  return undefined;
}

function normalizeInsightItems(
  raw: unknown,
): InsightUploadAnalysisItem[] | null {
  if (!Array.isArray(raw)) return null;

  return raw
    .map((item): InsightUploadAnalysisItem | null => {
      if (!item || typeof item !== "object") return null;
      const value = item as Record<string, unknown>;
      const title = String(
        value.title ??
          value.titulo ??
          value.theme ??
          value.tema ??
          "Conteúdo detectado nos prints",
      ).trim();

      return {
        title: title.slice(0, 140) || "Conteúdo detectado nos prints",
        sourceUrl: value.sourceUrl ? String(value.sourceUrl).trim() : undefined,
        description: value.description
          ? String(value.description).trim()
          : undefined,
        transcript: value.transcript
          ? String(value.transcript).trim()
          : undefined,
        commentSamples: value.commentSamples
          ? String(value.commentSamples).trim()
          : undefined,
        hook: value.hook ? String(value.hook).trim() : undefined,
        whyPerformed: value.whyPerformed
          ? String(value.whyPerformed).trim()
          : undefined,
        views: parseNumberFromUnknown(
          value.views ?? value.visualizacoes ?? value.plays,
        ),
        likes: parseNumberFromUnknown(value.likes ?? value.curtidas),
        comments: parseNumberFromUnknown(value.comments ?? value.comentarios),
        shares: parseNumberFromUnknown(value.shares ?? value.compartilhamentos),
        saves: parseNumberFromUnknown(value.saves ?? value.salvamentos),
        reach: parseNumberFromUnknown(value.reach ?? value.alcance),
        postedAt: value.postedAt ? String(value.postedAt).trim() : undefined,
        keepAsReference: Boolean(value.keepAsReference),
      };
    })
    .filter((item): item is InsightUploadAnalysisItem => Boolean(item?.title))
    .slice(0, 12);
}

function parseInsightUploadJson(
  content: string,
): InsightUploadAnalysisItem[] | null {
  try {
    const cleaned = content.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    const jsonText =
      start >= 0 && end >= start ? cleaned.slice(start, end + 1) : cleaned;
    return normalizeInsightItems(JSON.parse(jsonText));
  } catch {
    return null;
  }
}

function fallbackInsightUploadAnalysis(
  files: InsightUploadFileForAI[],
): InsightUploadAnalysisItem[] {
  return files.map((file) => ({
    title: `Print de Insights: ${file.filename}`.slice(0, 140),
    description: `Arquivo enviado para análise manual de performance: ${file.filename}.`,
    hook: "Identificar o gancho principal visível no print.",
    whyPerformed:
      "Sugestão criada a partir de print/manual. Revise os números visíveis e peça ajustes se necessário.",
    keepAsReference: false,
  }));
}

async function getResponseText(response: unknown) {
  const responseLike = response as ResponseLike;
  if (typeof responseLike.output_text === "string") return responseLike.output_text;

  const firstText = responseLike.output
    ?.flatMap((item) => item.content ?? [])
    .find((content) => typeof content.text === "string")?.text;

  return typeof firstText === "string" ? firstText : "";
}

async function createTextResponse(input: {
  client: OpenAI;
  instructions?: string;
  messages: ResponsesInputMessage[];
  maxOutputTokens: number;
  reasoningEffort?: "none" | "low" | "medium" | "high";
  verbosity?: "low" | "medium" | "high";
}) {
  const responsesClient = input.client as ResponsesCreateCapableClient;
  const response = await responsesClient.responses.create({
    model: process.env.OPENAI_MODEL || "gpt-5.5",
    instructions: input.instructions,
    input: input.messages,
    reasoning: { effort: input.reasoningEffort ?? "low" },
    text: { verbosity: input.verbosity ?? "medium" },
    max_output_tokens: input.maxOutputTokens,
  });

  return (await getResponseText(response)).trim();
}

function getOpenAIErrorDetails(error: unknown) {
  const value = error as {
    status?: unknown;
    code?: unknown;
    type?: unknown;
    message?: unknown;
    error?: { code?: unknown; type?: unknown; message?: unknown };
  };

  return {
    status: value?.status,
    code: value?.code ?? value?.error?.code,
    type: value?.type ?? value?.error?.type,
    message: value?.message ?? value?.error?.message ?? String(error),
  };
}

export async function analyzeInsightsUpload(input: {
  projectId: string;
  files: InsightUploadFileForAI[];
}): Promise<InsightUploadAnalysisItem[]> {
  const client = getOpenAIClient();
  if (!client || input.files.length === 0)
    return fallbackInsightUploadAnalysis(input.files);

  const context = await buildBrainContext(input.projectId);
  const rules = context.rules
    .map((rule) => `- ${rule.title}: ${rule.content}`)
    .join("\n");

  const prompt = `Você vai analisar prints ou PDFs de Insights do Instagram da MG Multas.

Objetivo:
- Ler somente o que estiver visível nos arquivos.
- Identificar conteúdos/posts/reels que performaram melhor.
- Extrair métricas visíveis: views/plays, curtidas, comentários, compartilhamentos, salvamentos e alcance, quando aparecerem.
- Identificar o tema, gancho provável, motivo provável da performance e oportunidade criativa.
- Não invente números. Se não aparecer, deixe ausente.
- Se um conteúdo estiver muito fora do padrão, marque keepAsReference como true.

Regras de estilo da MG Multas:
${rules || "Frases curtas, gancho forte, medo controlado, virada, autoridade técnica e CTA."}

Responda SOMENTE com JSON válido no formato abaixo:
[
  {
    "title": "tema ou identificação curta do conteúdo",
    "description": "o que aparece no print e qual é o conteúdo",
    "hook": "gancho provável do vídeo/post",
    "whyPerformed": "por que provavelmente performou",
    "views": 0,
    "likes": 0,
    "comments": 0,
    "shares": 0,
    "saves": 0,
    "reach": 0,
    "commentSamples": "comentários/dúvidas visíveis, se existirem",
    "keepAsReference": false
  }
]`;

  const content = [
    { type: "input_text", text: prompt },
    ...input.files.map((file) => {
      const dataUrl = `data:${file.mimeType};base64,${file.base64}`;
      if (
        file.mimeType === "application/pdf" ||
        file.filename.toLowerCase().endsWith(".pdf")
      ) {
        return {
          type: "input_file",
          filename: file.filename,
          file_data: dataUrl,
        };
      }

      return {
        type: "input_image",
        image_url: dataUrl,
      };
    }),
  ];

  try {
    const text = await createTextResponse({
      client,
      instructions:
        "Você é analista de conteúdo da MG Multas. Leia apenas o que estiver nos arquivos e responda com JSON válido, sem inventar métricas.",
      messages: [{ role: "user", content: content as ResponsesInputPart[] }],
      reasoningEffort: "low",
      verbosity: "low",
      maxOutputTokens: 4000,
    });

    return (
      parseInsightUploadJson(text) ?? fallbackInsightUploadAnalysis(input.files)
    );
  } catch (error) {
    console.error("Erro OpenAI ao analisar insights:", getOpenAIErrorDetails(error));
    return fallbackInsightUploadAnalysis(input.files);
  }
}

type GenerateResponseInput = {
  projectId: string;
  templateId?: string;
  mode: "SCRIPT" | "CAPTION" | "VIDEO_SCRIPT";
  prompt: string;
  sourceVideoUrl?: string;
  attachments?: PreparedAttachmentForAI[];
  history?: Array<{
    role: "USER" | "ASSISTANT" | "SYSTEM";
    content: string;
  }>;
  styleChanged?: boolean;
};

export async function generateAssistantResponse(input: GenerateResponseInput) {
  const client = getOpenAIClient();

  if (!client) {
    return "A mensagem foi salva, mas a IA ainda não respondeu porque falta configurar a OPENAI_API_KEY no arquivo .env. Depois de colocar a chave, reinicie o servidor com npm run dev.";
  }

  const context = await buildBrainContext(
    input.projectId,
    input.templateId,
    input.prompt,
  );
  const attachmentText = buildAttachmentText(input.attachments ?? []);
  const usableHistory = input.styleChanged ? [] : (input.history ?? []);
  const hasHistory = usableHistory.some((message) => message.content.trim());
  const styleChangeInstruction = input.styleChanged
    ? "O usuário mudou o modelo/estilo selecionado. Recrie do zero no estilo atual. Não reutilize a resposta anterior e não mantenha a estrutura do estilo anterior."
    : "";
  const currentUserInstruction = hasHistory
    ? `Mensagem atual do usuário. Trate como continuação do chat. Se for um ajuste, aplique na última resposta em vez de repetir:
${input.prompt}`
    : input.prompt;

  const userText = [
    context.template?.name ? `Modelo selecionado nesta geração: ${context.template.name}` : "Modelo selecionado nesta geração: nenhum",
    input.sourceVideoUrl ? `Link do vídeo: ${input.sourceVideoUrl}` : "",
    styleChangeInstruction,
    currentUserInstruction,
    attachmentText ? `\nAnexos/contexto extraído:\n${attachmentText}` : "",
  ]
    .filter(Boolean)
    .join("\n\n")
    .trim();

  const userContent: ResponsesInputPart[] = [
    { type: "input_text", text: userText },
  ];

  for (const attachment of input.attachments ?? []) {
    if (attachment.kind === "IMAGE" && attachment.dataUrl) {
      userContent.push({
        type: "input_image",
        image_url: attachment.dataUrl,
      });
    }
  }

  const historyMessages: ResponsesInputMessage[] = usableHistory
    .filter((message) => message.content.trim())
    .slice(-6)
    .map((message) => ({
      role:
        message.role === "ASSISTANT"
          ? "assistant"
          : message.role === "SYSTEM"
            ? "system"
            : "user",
      content: message.content.slice(0, 1200),
    }));

  try {
    const assistantText = await createTextResponse({
      client,
      instructions: buildSystemPrompt(context, input.mode),
      messages: [...historyMessages, { role: "user", content: userContent }],
      reasoningEffort: "low",
      verbosity: input.mode === "CAPTION" ? "low" : "medium",
      maxOutputTokens: input.mode === "CAPTION" ? 1400 : 3200,
    });

    return sanitizeAssistantOutput(
      assistantText || "Não consegui gerar uma resposta agora. Tente novamente.",
      input.mode,
    );
  } catch (error) {
    const details = getOpenAIErrorDetails(error);
    console.error("Erro OpenAI ao gerar roteiro:", details);
    return `Não consegui responder agora. Erro da OpenAI: ${details.code ?? details.type ?? details.status ?? "desconhecido"}. Confira o terminal do servidor para ver a mensagem completa.`;
  }
}

function buildMetricsText(video: ViralVideoForAI) {
  return [
    video.views ? `${video.views} visualizações` : "",
    video.likes ? `${video.likes} curtidas` : "",
    video.comments ? `${video.comments} comentários` : "",
    video.shares ? `${video.shares} compartilhamentos` : "",
    video.saves ? `${video.saves} salvamentos` : "",
  ]
    .filter(Boolean)
    .join(" | ");
}

function fallbackSuggestions(
  video: ViralVideoForAI,
): GeneratedVideoSuggestion[] {
  const subject = video.title || "vídeo que performou";
  const baseHook =
    video.hook ||
    video.description ||
    "Um detalhe que muita gente ignora no trânsito pode mudar tudo.";

  return [
    {
      title: `React: o detalhe escondido em ${subject}`,
      templateName: "React",
      hook: `🚨 Olha isso aqui. Muita gente vê essa cena e acha normal, mas tem um detalhe que pode virar multa.`,
      angle:
        `Reagir ao vídeo destacando o mesmo mecanismo de atenção: surpresa visual + explicação simples + alerta jurídico.`.trim(),
      structure: `1. Mostrar a cena ou referência\n2. Fazer uma pergunta direta\n3. Explicar o risco de forma simples\n4. Trazer a virada: nem toda multa se sustenta\n5. Fechar com orientação para analisar a notificação`,
      cta: "Se recebeu uma notificação parecida, envie no WhatsApp para análise.",
      rationale: `A ideia aproveita o que performou no vídeo original: ${baseHook.slice(0, 220)}`,
    },
    {
      title: `Encenação: motorista acha que não dá nada`,
      templateName: "Encenação",
      hook: `Motorista: “Isso aí não dá multa não...”\nMG Multas: “Depende. E é aí que muita gente se complica.”`,
      angle:
        "Transformar o tema viral em diálogo curto, com conflito e virada didática.",
      structure: `1. Personagem minimiza o problema\n2. Outro personagem mostra a consequência\n3. Aparece a dúvida principal\n4. Explicação objetiva\n5. Fechamento com moral da história`,
      cta: "Antes de pagar, veja se o enquadramento está correto.",
      rationale:
        "Encenação costuma segurar atenção porque cria conflito rápido e identificação.",
    },
    {
      title: `Informativo: o que essa cena pode causar na CNH`,
      templateName: "Informativo",
      hook: "Olha o detalhe dessa cena. O problema não é só a multa: é o que isso pode gerar na CNH.",
      angle:
        "Usar a cena viral como ponto de partida para Wesley explicar consequência, responsabilidade e dúvida comum.",
      structure: `1. Mostrar a cena de referência
2. Wesley explica o que aconteceu
3. Apontar a consequência principal
4. Dizer de quem pode ser a responsabilidade
5. Fechar com pergunta para comentários e CTA leve`,
      cta: "Comenta aqui: nessa situação, você acha justo a responsabilidade cair sobre quem?",
      rationale:
        "O formato informativo funciona bem quando a cena já prende atenção e Wesley transforma a curiosidade em orientação prática.",
    },
  ];
}

function parseJsonArray(content: string): GeneratedVideoSuggestion[] | null {
  try {
    const cleaned = content.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("[");
    const end = cleaned.lastIndexOf("]");
    const jsonText =
      start >= 0 && end >= start ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(jsonText) as unknown;
    if (!Array.isArray(parsed)) return null;

    return parsed
      .map((item): GeneratedVideoSuggestion | null => {
        if (!item || typeof item !== "object") return null;
        const value = item as Record<string, unknown>;
        return {
          title: String(value.title ?? "Ideia de roteiro viral").slice(0, 140),
          templateName: String(
            value.templateName ?? value.template ?? "React",
          ).slice(0, 80),
          hook: String(value.hook ?? "").trim(),
          angle: String(value.angle ?? "").trim(),
          structure: String(value.structure ?? "").trim(),
          cta: value.cta ? String(value.cta).trim() : undefined,
          rationale: value.rationale
            ? String(value.rationale).trim()
            : undefined,
        };
      })
      .filter((item): item is GeneratedVideoSuggestion =>
        Boolean(item?.hook && item.angle && item.structure),
      )
      .slice(0, 6);
  } catch {
    return null;
  }
}

export async function generateVideoSuggestions(input: {
  projectId: string;
  video: ViralVideoForAI;
}): Promise<GeneratedVideoSuggestion[]> {
  const client = getOpenAIClient();
  if (!client) return fallbackSuggestions(input.video);

  const context = await buildBrainContext(input.projectId);
  const rules = context.rules
    .map((rule) => `- ${rule.title}: ${rule.content}`)
    .join("\n");
  const examples = context.examples
    .slice(0, 5)
    .map((example) => example.content.slice(0, 700))
    .join("\n\n---\n\n");

  const prompt = `Analise este vídeo que performou no perfil da MG Multas e crie ideias novas no mesmo sentido, sem copiar o texto original.

Vídeo de referência:
Título: ${input.video.title}
Link: ${input.video.sourceUrl ?? "não informado"}
Plataforma: ${input.video.platform ?? "Instagram"}
Métricas: ${buildMetricsText(input.video) || "não informado"}
Descrição: ${input.video.description ?? ""}
Gancho identificado: ${input.video.hook ?? ""}
Por que performou: ${input.video.whyPerformed ?? ""}
Transcrição: ${(input.video.transcript ?? "").slice(0, 5000)}

Regras de estilo da MG Multas:
${rules || "Frases curtas, linguagem simples, didática, gancho forte, virada e CTA."}

Exemplos aprovados:
${examples || "Sem exemplos cadastrados."}

Responda SOMENTE com JSON válido no formato abaixo, com 4 a 6 sugestões:
[
  {
    "title": "nome da ideia",
    "templateName": "React | Encenação | Informativo | Storytelling | Comparativo | Explicativo",
    "hook": "gancho inicial pronto",
    "angle": "ângulo criativo da ideia",
    "structure": "estrutura em passos/slides/cenas",
    "cta": "CTA final",
    "rationale": "por que essa ideia aproveita o que viralizou"
  }
]`;

  try {
    const content = await createTextResponse({
      client,
      instructions:
        "Você é estrategista de conteúdo para Instagram da MG Multas. Gere ideias virais com segurança jurídica, sem inventar caso real, e responda somente com JSON válido.",
      messages: [{ role: "user", content: prompt }],
      reasoningEffort: "low",
      verbosity: "low",
      maxOutputTokens: 4000,
    });

    return parseJsonArray(content) ?? fallbackSuggestions(input.video);
  } catch (error) {
    console.error(
      "Erro OpenAI ao gerar sugestões:",
      getOpenAIErrorDetails(error),
    );
    return fallbackSuggestions(input.video);
  }
}

export type ViralVideoAnalysis = {
  title?: string;
  hook?: string;
  whyPerformed?: string;
  description?: string;
  transcript?: string;
};

function parseJsonObject(content: string): Record<string, unknown> | null {
  try {
    const cleaned = content.replace(/```json|```/g, "").trim();
    const start = cleaned.indexOf("{");
    const end = cleaned.lastIndexOf("}");
    const jsonText =
      start >= 0 && end >= start ? cleaned.slice(start, end + 1) : cleaned;
    const parsed = JSON.parse(jsonText) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed))
      return null;
    return parsed as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function analyzeInstagramVideoForViralSignals(input: {
  projectId: string;
  title: string;
  caption?: string | null;
  transcript?: string | null;
  commentSamples?: string | null;
  metrics?: string | null;
}): Promise<ViralVideoAnalysis> {
  const client = getOpenAIClient();
  const fallbackTitle = input.title || "Vídeo do Instagram";

  if (!client) {
    return {
      title: fallbackTitle,
      hook:
        input.caption?.split("\n")[0]?.slice(0, 180) ||
        "Gancho identificado pelo desempenho do vídeo.",
      whyPerformed:
        "Vídeo marcado como sugestão automática por ter métricas acima do restante do perfil.",
      description:
        input.caption ||
        input.transcript ||
        "Referência automática importada do Instagram.",
    };
  }

  const context = await buildBrainContext(input.projectId);
  const rules = context.rules
    .map((rule) => `- ${rule.title}: ${rule.content}`)
    .join("\n");

  const prompt = `Analise este vídeo do Instagram da MG Multas e extraia os sinais criativos que explicam por que ele pode ter performado.

Dados do vídeo:
Título atual: ${input.title}
Métricas: ${input.metrics ?? "não informado"}
Legenda/caption: ${input.caption ?? ""}
Transcrição do áudio/vídeo: ${(input.transcript ?? "").slice(0, 5000)}
Comentários do público: ${(input.commentSamples ?? "").slice(0, 5000)}

Regras de estilo da MG Multas:
${rules || "Frases curtas, gancho forte, medo controlado, virada, autoridade técnica e CTA."}

Responda SOMENTE com JSON válido:
{
  "title": "título curto para identificar o vídeo",
  "hook": "qual foi o gancho ou mecanismo de atenção",
  "whyPerformed": "por que esse vídeo performou, considerando cena, tema, comentários e métricas",
  "description": "resumo objetivo do que acontece no vídeo e qual oportunidade de roteiro ele abre"
}`;

  try {
    const content = await createTextResponse({
      client,
      instructions:
        "Você é analista de conteúdo viral para Instagram da MG Multas. Analise desempenho, comentários, gancho e oportunidade criativa sem inventar fatos jurídicos, e responda somente com JSON válido.",
      messages: [{ role: "user", content: prompt }],
      reasoningEffort: "low",
      verbosity: "low",
      maxOutputTokens: 3000,
    });

    const parsed = parseJsonObject(content);
    if (!parsed) throw new Error("JSON inválido");

    return {
      title: String(parsed.title ?? fallbackTitle).slice(0, 140),
      hook: String(parsed.hook ?? "").trim(),
      whyPerformed: String(parsed.whyPerformed ?? "").trim(),
      description: String(parsed.description ?? "").trim(),
    };
  } catch (error) {
    console.error(
      "Erro OpenAI ao analisar vídeo:",
      getOpenAIErrorDetails(error),
    );
    return {
      title: fallbackTitle,
      hook:
        input.caption?.split("\n")[0]?.slice(0, 180) ||
        "Gancho identificado pelo desempenho do vídeo.",
      whyPerformed:
        "Vídeo marcado como oportunidade por ter se destacado em relação aos demais conteúdos recentes.",
      description:
        input.caption ||
        input.transcript ||
        "Referência automática importada do Instagram.",
    };
  }
}
