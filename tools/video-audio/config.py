"""Carrega configuracao da OpenAI a partir de .env ou variaveis de ambiente."""

from __future__ import annotations

import os
from pathlib import Path

from dotenv import load_dotenv

ROOT = Path(__file__).resolve().parent
load_dotenv(ROOT / ".env")

DEFAULT_MODEL = "gpt-4o-transcribe"
DEFAULT_PROMPT = (
    "Transcricao em portugues do Brasil. "
    "Inclua pontuacao, acentuacao e nomes proprios corretamente."
)


def get_api_key() -> str:
    key = os.getenv("OPENAI_API_KEY", "").strip()
    if key:
        return key

    env_file = ROOT / ".env"
    raise SystemExit(
        "OPENAI_API_KEY nao configurada.\n\n"
        f"Crie o arquivo: {env_file}\n"
        "Com o conteudo:\n"
        "  OPENAI_API_KEY=sk-sua-chave-aqui\n"
    )


def get_transcribe_model() -> str:
    return os.getenv("OPENAI_TRANSCRIBE_MODEL", DEFAULT_MODEL).strip() or DEFAULT_MODEL


def get_transcribe_prompt() -> str:
    return os.getenv("OPENAI_TRANSCRIBE_PROMPT", DEFAULT_PROMPT).strip()
