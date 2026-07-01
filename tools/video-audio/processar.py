#!/usr/bin/env python3
"""Pipeline completo: video -> MP3 (local) -> texto (API OpenAI)."""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

from transcrever import transcribe
from video_para_audio import convert


def process(
    video: Path,
    mp3_output: Path | None = None,
    txt_output: Path | None = None,
    language: str | None = "pt",
    bitrate: str = "192k",
    skip_transcribe: bool = False,
    model: str | None = None,
    prompt: str | None = None,
) -> tuple[Path, Path | None]:
    mp3 = convert(video, mp3_output, bitrate)
    if skip_transcribe:
        return mp3, None

    txt = transcribe(
        mp3,
        language,
        txt_output or mp3.with_suffix(".txt"),
        model,
        prompt,
    )
    return mp3, txt


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Converte video em MP3 e transcreve com API OpenAI."
    )
    parser.add_argument("video", type=Path, help="Caminho do video (ex: aula.mp4)")
    parser.add_argument(
        "-o",
        "--output-mp3",
        type=Path,
        default=None,
        help="Arquivo MP3 de saida",
    )
    parser.add_argument(
        "-t",
        "--output-txt",
        type=Path,
        default=None,
        help="Arquivo TXT de saida",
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
        help="Contexto extra (nomes, termos tecnicos, assunto do video)",
    )
    parser.add_argument(
        "-b",
        "--bitrate",
        default="192k",
        help="Qualidade do MP3 (padrao: 192k)",
    )
    parser.add_argument(
        "--so-audio",
        action="store_true",
        help="So converte para MP3, sem chamar a API",
    )
    args = parser.parse_args()

    language = None if args.language == "auto" else args.language

    try:
        mp3, txt = process(
            args.video,
            args.output_mp3,
            args.output_txt,
            language,
            args.bitrate,
            args.so_audio,
            args.model,
            args.prompt,
        )
    except SystemExit as exc:
        if exc.code:
            sys.exit(exc.code)
        raise

    print()
    print("Concluido:")
    print(f"  MP3: {mp3}")
    if txt:
        print(f"  TXT: {txt}")


if __name__ == "__main__":
    main()
