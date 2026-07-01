import JSZip from "jszip";

type ChatGPTNode = {
  id?: string;
  message?: {
    id?: string;
    author?: {
      role?: string;
    };
    create_time?: number | null;
    content?: {
      parts?: unknown[];
      text?: string;
    };
  } | null;
};

type ChatGPTConversation = {
  id?: string;
  conversation_id?: string;
  title?: string;
  create_time?: number;
  mapping?: Record<string, ChatGPTNode>;
};

export type ParsedImportedMessage = {
  externalConversationId?: string;
  externalMessageId?: string;
  role: string;
  content: string;
  sourceCreatedAt?: Date;
};

type OrderedMessage = {
  role: string;
  content: string;
  createdAtNumber: number;
  messageId?: string;
};

const TRAFFIC_TERMS = [
  "multa",
  "multas",
  "trânsito",
  "transito",
  "condutor",
  "cnh",
  "ctb",
  "contran",
  "mbft",
  "radar",
  "bafômetro",
  "bafometro",
  "capacete",
  "viseira",
  "insulfilm",
  "farol",
  "led",
  "placa",
  "motocicleta",
  "moto",
  "prf",
  "agente",
  "guarda",
  "auto de infração",
  "autuação",
  "autuacao",
  "suspensão",
  "suspensao",
  "cassação",
  "cassacao",
  "recorrer",
  "recurso",
  "notificação",
  "notificacao",
  "pátio",
  "patio",
  "remoção",
  "remocao",
];

const CONTENT_TERMS = [
  "roteiro",
  "legenda",
  "reels",
  "story",
  "stories",
  "post",
  "carrossel",
  "slide",
  "video",
  "vídeo",
  "gancho",
  "hook",
  "cta",
  "texto na tela",
  "narração",
  "narracao",
  "fala",
];

const CORRECTION_TERMS = [
  "melhore",
  "melhora",
  "corrija",
  "corrigir",
  "fluidez",
  "persuasivo",
  "persuasiva",
  "mantenha",
  "sem mudar",
  "mais objetivo",
  "mais forte",
  "viral",
  "curiosidade",
  "sensacionalista",
  "transforme",
  "adeque",
  "reescreva",
  "ajuste",
];

const NEGATIVE_TERMS = [
  "código",
  "codigo",
  "programação",
  "programacao",
  "python",
  "next.js",
  "api",
  "supabase",
  "hostinger",
  "excel",
  "contrato",
  "passaporte",
  "cachorro",
  "proteção veicular",
  "protecao veicular",
  "blog",
  "artigo",
  "youtube",
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function normalizeContent(parts: unknown[] | undefined, text: string | undefined) {
  if (text && text.trim()) return text.trim();

  if (!parts?.length) return "";

  return parts
    .map((part) => {
      if (typeof part === "string") return part;
      if (typeof part === "object" && part !== null) {
        const value = part as Record<string, unknown>;
        if (typeof value.text === "string") return value.text;
        return "";
      }
      return String(part ?? "");
    })
    .filter(Boolean)
    .join("\n")
    .trim();
}

function cleanImportedText(value: string, max = 2800) {
  let text = value
    .replace(/[^\n]+?/g, "")
    .replace(/```(?:\w+)?/g, "")
    .replace(/```/g, "")
    .replace(/^\s*#{1,6}\s+/gm, "")
    .replace(/\*\*/g, "")
    .replace(/^\s*[>•]\s*/gm, "")
    .replace(/^\s*[-–]\s+/gm, "")
    .replace(/[\u{1F000}-\u{1FAFF}\u2600-\u27BF\uFE0F\u200D]/gu, "")
    .replace(/^\s*Claro!\s*/i, "")
    .replace(/^\s*Perfeito[.!\s]*/i, "")
    .replace(/^\s*Aqui está[^\n]*:\s*/i, "")
    .replace(/^\s*Segue[^\n]*:\s*/i, "")
    .replace(/\n?Quer que eu[^\n]*(?:[\s\S]*)?$/i, "")
    .replace(/\n?Se quiser,[^\n]*(?:[\s\S]*)?$/i, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();

  if (text.length > max) text = `${text.slice(0, max).trim()}...`;
  return text;
}

function parseConversationsPayload(raw: string): ChatGPTConversation[] {
  const payload = JSON.parse(raw) as unknown;
  return Array.isArray(payload) ? (payload as ChatGPTConversation[]) : [];
}

function getOrderedMessages(conversation: ChatGPTConversation): OrderedMessage[] {
  const nodes = Object.values(conversation.mapping ?? {});
  const messages: OrderedMessage[] = [];

  for (const node of nodes) {
    const message = node.message;
    if (!message) continue;

    const role = message.author?.role ?? "unknown";
    const content = normalizeContent(message.content?.parts, message.content?.text);
    if (!content || !["user", "assistant", "system"].includes(role)) continue;

    messages.push({
      role,
      content,
      createdAtNumber: message.create_time ?? conversation.create_time ?? 0,
      messageId: message.id ?? node.id,
    });
  }

  return messages.sort((a, b) => a.createdAtNumber - b.createdAtNumber);
}

export function parseConversationsJson(raw: string): ParsedImportedMessage[] {
  const conversations = parseConversationsPayload(raw);
  const messages: ParsedImportedMessage[] = [];

  for (const conversation of conversations) {
    for (const message of getOrderedMessages(conversation)) {
      messages.push({
        externalConversationId: conversation.id ?? conversation.conversation_id,
        externalMessageId: message.messageId,
        role: message.role,
        content: message.content,
        sourceCreatedAt: message.createdAtNumber
          ? new Date(message.createdAtNumber * 1000)
          : undefined,
      });
    }
  }

  return messages;
}

function includesAny(value: string, terms: string[]) {
  const text = normalize(value);
  return terms.some((term) => text.includes(normalize(term)));
}

function scorePair(input: {
  userPrompt: string;
  assistantAnswer: string;
  conversationTitle: string;
  createdAtNumber: number;
}) {
  const user = normalize(input.userPrompt);
  const answer = normalize(input.assistantAnswer);
  const title = normalize(input.conversationTitle);
  let score = 0;

  for (const term of CONTENT_TERMS) {
    const normalized = normalize(term);
    if (user.includes(normalized)) score += 4;
    if (answer.includes(normalized)) score += 1;
  }

  for (const term of TRAFFIC_TERMS) {
    const normalized = normalize(term);
    if (user.includes(normalized)) score += 3;
    if (answer.includes(normalized)) score += 1;
    if (title.includes(normalized)) score += 2;
  }

  for (const term of CORRECTION_TERMS) {
    if (user.includes(normalize(term))) score += 5;
  }

  for (const term of NEGATIVE_TERMS) {
    const normalized = normalize(term);
    if (user.includes(normalized) || title.includes(normalized)) score -= 10;
  }

  if (input.assistantAnswer.length < 250) score -= 12;
  if (input.assistantAnswer.length > 6500) score -= 3;
  if (answer.includes("clique aqui para baixar") || answer.includes("sandbox:/mnt/data")) score -= 20;
  if ((user.includes("aula") || user.includes("curso") || user.includes("mentoria")) && !user.includes("roteiro") && !user.includes("legenda") && !user.includes("carrossel")) score -= 12;

  return score;
}

function inferStyle(userPrompt: string, assistantAnswer: string, title: string) {
  const text = normalize(`${userPrompt} ${assistantAnswer} ${title}`);
  if (text.includes("carrossel") || text.includes("slide")) return "Carrossel";
  if (text.includes("legenda")) return "Legenda";
  if (text.includes("dialogo") || text.includes("condutor:") || text.includes("agente:") || text.includes("guarda:")) return "Encenação";
  if (text.includes("react")) return "React";
  if (text.includes("story") || text.includes("stories")) return "Story";
  return "Informativo";
}

function extractApprovedExamples(conversations: ChatGPTConversation[]) {
  const candidates: Array<ParsedImportedMessage & { score: number }> = [];
  const seen = new Set<string>();

  for (const conversation of conversations) {
    const ordered = getOrderedMessages(conversation).filter((message) =>
      ["user", "assistant"].includes(message.role),
    );
    let lastUser: OrderedMessage | null = null;

    for (const message of ordered) {
      if (message.role === "user") {
        lastUser = message;
        continue;
      }

      if (!lastUser || message.role !== "assistant") continue;

      const score = scorePair({
        userPrompt: lastUser.content,
        assistantAnswer: message.content,
        conversationTitle: conversation.title ?? "Conversa importada",
        createdAtNumber: message.createdAtNumber,
      });

      if (score < 17) continue;
      if (!includesAny(lastUser.content, [...TRAFFIC_TERMS, ...CONTENT_TERMS])) continue;

      const userPrompt = cleanImportedText(lastUser.content, 1800);
      const assistantAnswer = cleanImportedText(message.content, 2800);
      if (!userPrompt || !assistantAnswer || assistantAnswer.length < 220) continue;

      const fingerprint = normalize(`${userPrompt.slice(0, 700)} ${assistantAnswer.slice(0, 1000)}`);
      if (seen.has(fingerprint)) continue;
      seen.add(fingerprint);

      const style = inferStyle(userPrompt, assistantAnswer, conversation.title ?? "");
      candidates.push({
        externalConversationId: conversation.id ?? conversation.conversation_id,
        externalMessageId: message.messageId,
        role: `approved_example:importado_${style}`,
        content: [
          `Origem: ${conversation.title ?? "Conversa importada"}`,
          `Estilo provável: ${style}`,
          "",
          "Resposta aprovada como referência de estilo:",
          assistantAnswer,
          "",
          "Pedido original do chefe:",
          userPrompt,
        ].join("\n"),
        sourceCreatedAt: message.createdAtNumber
          ? new Date(message.createdAtNumber * 1000)
          : undefined,
        score,
      });
    }
  }

  return candidates
    .sort((a, b) => b.score - a.score)
    .slice(0, 80)
    .map(({ score, ...message }) => message);
}

function isChatGptConversationsPath(path: string) {
  const lower = path.toLowerCase();
  return /(^|\/)conversations(?:-\d+)?\.json$/.test(lower);
}

async function parseZipExport(buffer: ArrayBuffer) {
  const zip = await JSZip.loadAsync(buffer);
  const entries = Object.values(zip.files).filter(
    (entry) => !entry.dir && entry.name.toLowerCase().endsWith(".json"),
  );

  const conversationEntries = entries.filter((entry) =>
    isChatGptConversationsPath(entry.name),
  );

  if (conversationEntries.length > 0) {
    const conversations: ChatGPTConversation[] = [];

    for (const entry of conversationEntries) {
      try {
        conversations.push(...parseConversationsPayload(await entry.async("string")));
      } catch {
        // Continua procurando outros arquivos do mesmo export.
      }
    }

    const approvedExamples = extractApprovedExamples(conversations);
    if (approvedExamples.length > 0) return approvedExamples;
  }

  for (const entry of entries) {
    try {
      const messages = parseConversationsJson(await entry.async("string"));
      if (messages.length > 0) return messages;
    } catch {
      // Continua procurando outro JSON dentro do ZIP.
    }
  }

  return [];
}

export async function parseChatExportFile(file: File) {
  const filename = file.name.toLowerCase();
  const extension = filename.split(".").pop() ?? "";

  if (extension === "zip" || file.type.includes("zip")) {
    return parseZipExport(await file.arrayBuffer());
  }

  const raw = await file.text();
  const conversations = parseConversationsPayload(raw);
  const approvedExamples = extractApprovedExamples(conversations);
  return approvedExamples.length > 0 ? approvedExamples : parseConversationsJson(raw);
}
