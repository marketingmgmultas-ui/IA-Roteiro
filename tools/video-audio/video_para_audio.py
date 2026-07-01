#!/usr/bin/env python3
"""Converte video (MP4, etc.) em audio MP3 para uso com IA."""

from __future__ import annotations

import argparse
import shutil
import subprocess
import sys
from pathlib import Path


def find_ffmpeg() -> str:
    path = shutil.which("ffmpeg")
    if path:
        return path
    sys.exit(
        "FFmpeg nao encontrado. Instale com: winget install Gyan.FFmpeg\n"
        "Depois feche e abra o terminal novamente."
    )


def convert(video: Path, output: Path | None = None, bitrate: str = "192k") -> Path:
    if not video.is_file():
        sys.exit(f"Arquivo nao encontrado: {video}")

    out = output or video.with_suffix(".mp3")
    out.parent.mkdir(parents=True, exist_ok=True)

    cmd = [
        find_ffmpeg(),
        "-y",
        "-i",
        str(video),
        "-vn",
        "-acodec",
        "libmp3lame",
        "-ab",
        bitrate,
        "-ar",
        "44100",
        str(out),
    ]

    print(f"Convertendo: {video.name}")
    result = subprocess.run(cmd, capture_output=True, text=True)
    if result.returncode != 0:
        print(result.stderr, file=sys.stderr)
        sys.exit(f"Erro na conversao (codigo {result.returncode})")

    size_mb = out.stat().st_size / (1024 * 1024)
    print(f"Pronto: {out}")
    print(f"Tamanho: {size_mb:.1f} MB")
    return out


def main() -> None:
    parser = argparse.ArgumentParser(
        description="Extrai audio MP3 de um video para enviar ao ChatGPT ou transcrever."
    )
    parser.add_argument("video", type=Path, help="Caminho do video (ex: aula.mp4)")
    parser.add_argument(
        "-o",
        "--output",
        type=Path,
        default=None,
        help="Arquivo MP3 de saida (padrao: mesmo nome do video)",
    )
    parser.add_argument(
        "-b",
        "--bitrate",
        default="192k",
        help="Qualidade do MP3 (padrao: 192k)",
    )
    args = parser.parse_args()
    convert(args.video, args.output, args.bitrate)


if __name__ == "__main__":
    main()
