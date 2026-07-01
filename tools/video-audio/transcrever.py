#!/usr/bin/env python3
"""Transcreve audio em texto usando a API de audio da OpenAI."""

from __future__ import annotations

import argparse
import json
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path

from config import get_api_key, get_transcribe_model, get_transcribe_prompt
from openai import OpenAI

# Limite da API (25 MB). Usamos margem de seguranca.
MAX_BYTES = 24 * 1024 * 1024
SEGMENT_SECONDS = 600  # 10 minutos por parte
PROMPT_TAIL_CHARS = 800  # contexto entre partes


def find_ffmpeg() -> str:
    path = shutil.which("ffmpeg")
    if path:
        return path
    sys.exit("FFmpeg nao encontrado.")


def to_wav_mono_16k(source: Path, dest: Path) -> Path:
    """Converte para WAV 16 kHz mono — melhor formato para a API ouvir."""
    cmd = [
        find_ffmpeg(),
        "-y",
        "-i",
        str(source),
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(dest),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        sys.exit("Erro ao preparar audio para a API.")
    return dest


def split_wav(wav: Path, tmp_dir: Path) -> list[Path]:
    pattern = tmp_dir / "parte_%03d.wav"
    cmd = [
        find_ffmpeg(),
        "-y",
        "-i",
        str(wav),
        "-f",
        "segment",
        "-segment_time",
        str(SEGMENT_SECONDS),
        "-acodec",
        "pcm_s16le",
        "-ar",
        "16000",
        "-ac",
        "1",
        str(pattern),
    ]
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        sys.exit("Erro ao dividir audio grande.")

    parts = sorted(tmp_dir.glob("parte_*.wav"))
    if not parts:
        sys.exit("Nao foi possivel dividir o audio.")
    return parts


def build_prompt(base_prompt: str, context: str | None) -> str:
    if not context:
        return base_prompt
    tail = context.strip()[-PROMPT_TAIL_CHARS:]
    if not tail:
        return base_prompt
    return f"{base_prompt}\n\nContinuacao do trecho anterior:\n{tail}"


def transcribe_diarized(client: OpenAI, audio: Path) -> str:
    with audio.open("rb") as f:
        result = client.audio.transcriptions.create(
            model="gpt-4o-transcribe-diarize",
            file=f,
            response_format="diarized_json",
            chunking_strategy="auto",
        )

    if hasattr(result, "model_dump"):
        data = result.model_dump()
    elif isinstance(result, dict):
        data = result
    else:
        data = json.loads(result)

    segments = data.get("segments") or []
    if not segments:
        return (data.get("text") or "").strip()

    lines: list[str] = []
    for seg in segments:
        speaker = seg.get("speaker", "?")
        text = (seg.get("text") or "").strip()
        if text:
            lines.append(f"[{speaker}] {text}")
    return "\n".join(lines)


def transcribe_file(
    client: OpenAI,
    audio: Path,
    model: str,
    language: str | None,
    prompt: str,
) -> str:
    if model == "gpt-4o-transcribe-diarize":
        return transcribe_diarized(client, audio)

    kwargs: dict = {
        "model": model,
        "response_format": "text",
    }
    if language:
        kwargs["language"] = language
    if prompt and model != "whisper-1":
        kwargs["prompt"] = prompt

    with audio.open("rb") as f:
        kwargs["file"] = f
        if model == "whisper-1":
            return client.audio.transcriptions.create(**kwargs).strip()
        return client.audio.transcriptions.create(**kwargs).strip()


def transcribe(
    audio: Path,
    language: str | None = "pt",
    output: Path | None = None,
    model: str | None = None,
    prompt: str | None = None,
) -> Path:
    if not audio.is_file():
        sys.exit(f"Arquivo nao encontrado: {audio}")

    client = OpenAI(api_key=get_api_key())
    model = model or get_transcribe_model()
    base_prompt = prompt if prompt is not None else get_transcribe_prompt()
    out = output or audio.with_suffix(".txt")

    print(f"Transcrevendo: {audio.name}")
    print(f"Modelo: {model} (OpenAI ouve o audio diretamente)")

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        wav = to_wav_mono_16k(audio, tmp_dir / "api_audio.wav")

        if wav.stat().st_size <= MAX_BYTES:
            text = transcribe_file(client, wav, model, language, base_prompt)
        else:
            size_mb = wav.stat().st_size / (1024 * 1024)
            print(f"Audio longo ({size_mb:.1f} MB). Dividindo em partes...")
            parts = split_wav(wav, tmp_dir)
            chunks: list[str] = []
            context: str | None = None
            for i, part in enumerate(parts, 1):
                print(f"  Parte {i}/{len(parts)}...")
                part_prompt = build_prompt(base_prompt, context)
                chunk = transcribe_file(
                    client, part, model, language, part_prompt
                )
                chunks.append(chunk)
                context = chunk

            text = "\n\n".join(chunks)

    out.write_text(text.strip(), encoding="utf-8")
    print(f"Pronto: {out}")
    print("-" * 40)
    preview = text[:500] + ("..." if len(text) > 500 else "")
    print(preview)
    return out


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Transcreve audio via API OpenAI (modelo ouve o audio)."
    )
    parser.add_argument("audio", type=Path, help="Arquivo de audio (MP3, WAV, etc.)")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Arquivo TXT de saida (padrao: mesmo nome do audio)",
    )
    parser.add_argument(
        "-l",
        "--language",
        default="pt",
        help="Idioma do audio (padrao: pt). Use 'auto' para detectar.",
    )
    parser.add_argument(
        "-m",
        "--model",
        default=None,
        choices=[
            "gpt-4o-transcribe",
            "gpt-4o-mini-transcribe",
            "gpt-4o-transcribe-diarize",
            "whisper-1",
        ],
        help="Modelo de transcricao (padrao: gpt-4o-transcribe)",
    )
    parser.add_argument(
        "-p",
        "--prompt",
        default=None,
        help="Contexto extra para melhorar nomes/termos (opcional)",
    )
    args = parser.parse_args()

    language = None if args.language == "auto" else args.language
    transcribe(args.audio, language, args.output, args.model, args.prompt)


if __name__ == "__main__":
    main()
