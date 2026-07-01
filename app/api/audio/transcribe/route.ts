import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 60;

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

export async function POST(request: Request) {
  const client = getOpenAIClient();

  if (!client) {
    return NextResponse.json(
      { ok: false, message: "OPENAI_API_KEY não configurada no .env." },
      { status: 400 }
    );
  }

  const formData = await request.formData();
  const file = formData.get("audio");

  if (!(file instanceof File) || file.size === 0) {
    return NextResponse.json({ ok: false, message: "Envie um áudio válido." }, { status: 400 });
  }

  try {
    const transcription = await client.audio.transcriptions.create({
      file,
      model: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
      language: "pt",
      response_format: "text"
    });

    const text = typeof transcription === "string" ? transcription : String(transcription ?? "");

    return NextResponse.json({ ok: true, text: text.trim() });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      { ok: false, message: "Não consegui transcrever o áudio agora." },
      { status: 500 }
    );
  }
}
