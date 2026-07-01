import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import OpenAI from "openai";
import { NextResponse } from "next/server";

export const runtime = "nodejs";
export const maxDuration = 120;

const execFileAsync = promisify(execFile);

type ProcessVideoBody = {
  url?: string;
  templateId?: string;
};

function getOpenAIClient() {
  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) return null;
  return new OpenAI({ apiKey });
}

function isValidVideoUrl(value: string) {
  try {
    const url = new URL(value);
    return ["http:", "https:"].includes(url.protocol);
  } catch {
    return false;
  }
}

async function extractAudioFromUrl(url: string, directory: string) {
  const outputPattern = path.join(directory, "video-audio.%(ext)s");

  await execFileAsync(
    "yt-dlp",
    [
      "-x",
      "--audio-format",
      "mp3",
      "--audio-quality",
      "5",
      "--no-playlist",
      "-o",
      outputPattern,
      url
    ],
    { timeout: 90_000, maxBuffer: 1024 * 1024 * 10 }
  );

  const files = fs.readdirSync(directory);
  const audioFile = files.find((file) => file.startsWith("video-audio") && file.endsWith(".mp3"));

  if (!audioFile) {
    throw new Error("Áudio não foi gerado pelo yt-dlp.");
  }

  return path.join(directory, audioFile);
}

export async function POST(request: Request) {
  const client = getOpenAIClient();

  if (!client) {
    return NextResponse.json(
      { ok: false, message: "OPENAI_API_KEY não configurada no .env." },
      { status: 400 }
    );
  }

  const body = (await request.json()) as ProcessVideoBody;
  const url = body.url?.trim() ?? "";

  if (!isValidVideoUrl(url)) {
    return NextResponse.json({ ok: false, message: "Cole um link de vídeo válido." }, { status: 400 });
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "mg-video-"));

  try {
    const audioPath = await extractAudioFromUrl(url, tmpDir);

    const transcript = await client.audio.transcriptions.create({
      file: fs.createReadStream(audioPath),
      model: process.env.OPENAI_TRANSCRIBE_MODEL || "gpt-4o-mini-transcribe",
      language: "pt",
      response_format: "text"
    });

    const transcriptText = typeof transcript === "string" ? transcript.trim() : String(transcript ?? "").trim();

    return NextResponse.json({ ok: true, transcript: transcriptText });
  } catch (error) {
    console.error(error);
    return NextResponse.json(
      {
        ok: false,
        message:
          "Não consegui processar o link. Confira se OPENAI_API_KEY está no .env e se FFmpeg + yt-dlp estão instalados."
      },
      { status: 500 }
    );
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}
