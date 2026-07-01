import type { ChatMode } from "@prisma/client";

const CORRECTION_TERMS = [
  "refaz",
  "corrige",
  "corrija",
  "corrigir",
  "melhora",
  "melhore",
  "ajusta",
  "ajuste",
  "muda",
  "troca",
  "retira",
  "tira",
  "coloca",
  "acrescenta",
  "diminui",
  "encurta",
  "resume",
  "maior",
  "menor",
  "curto",
  "curta",
  "grande",
  "fraco",
  "forte",
  "polêmico",
  "polemico",
  "sensacionalista",
  "técnico",
  "tecnico",
  "jurídico",
  "juridico",
  "genérico",
  "generico",
  "robótico",
  "robotico",
  "cara de ia",
  "parece ia",
  "cta",
  "gancho",
  "igual esse",
  "exatamente assim",
  "não é isso",
  "nao é isso",
  "não gostei",
  "nao gostei",
  "ficou ruim",
];

function normalize(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function compact(value: string, max = 1200) {
  return value.replace(/\s+/g, " ").trim().slice(0, max);
}

export function isLikelyCorrectionPrompt(content: string) {
  const text = normalize(content);
  if (!text.trim()) return false;

  return CORRECTION_TERMS.some((term) => text.includes(normalize(term)));
}

export function buildAutoLearningContent(input: {
  templateName?: string | null;
  mode: ChatMode | string;
  userCorrection: string;
  previousAnswer?: string | null;
  correctedAnswer: string;
}) {
  return [
    "Aprendizado automático a partir de correção feita no chat.",
    `Modelo: ${input.templateName ?? input.mode}`,
    `Correção/pedido do chefe: ${compact(input.userCorrection, 700)}`,
    input.previousAnswer
      ? `Resposta anterior que precisou ajuste: ${compact(input.previousAnswer, 900)}`
      : "Resposta anterior que precisou ajuste: não localizada no histórico.",
    `Nova versão ajustada pela IA: ${compact(input.correctedAnswer, 1400)}`,
    "Regra prática para próximas respostas: quando aparecer pedido parecido, aplicar a intenção da correção sem repetir o erro anterior.",
  ].join("\n");
}
