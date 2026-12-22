"""Environment-backed immutable settings for the mentor agent."""

from __future__ import annotations

from dataclasses import dataclass
import os
from typing import Mapping


def _parse_non_negative_int(raw: str | None, default: int, name: str) -> int:
    """Parse an integer environment variable and reject negative values."""
    if raw is None or raw.strip() == "":
        return default
    try:
        value = int(raw.strip())
    except ValueError as exc:
        raise ValueError(f"{name} must be an integer, got {raw!r}.") from exc
    if value < 0:
        raise ValueError(f"{name} must be non-negative, got {value}.")
    return value


@dataclass(frozen=True, slots=True)
class AgentSettings:
    """Immutable runtime configuration loaded from environment variables."""

    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""
    mentor_llm: str = "openai/gpt-4o-mini"
    mentor_stt: str = "deepgram/nova-3"
    mentor_stt_language: str = "en"
    mentor_tts: str = "cartesia/sonic-2"
    mentor_voice: str = ""
    idle_nudge_seconds: int = 45
    max_nudges_per_problem: int = 3

    @classmethod
    def from_env(cls, env: Mapping[str, str] | None = None) -> AgentSettings:
        """Build settings from a mapping or ``os.environ`` with safe defaults."""
        source = os.environ if env is None else env
        return cls(
            livekit_url=source.get("LIVEKIT_URL", "").strip(),
            livekit_api_key=source.get("LIVEKIT_API_KEY", "").strip(),
            livekit_api_secret=source.get("LIVEKIT_API_SECRET", "").strip(),
            mentor_llm=source.get("MENTOR_LLM", "openai/gpt-4o-mini").strip()
            or "openai/gpt-4o-mini",
            mentor_stt=source.get("MENTOR_STT", "deepgram/nova-3").strip()
            or "deepgram/nova-3",
            mentor_stt_language=source.get("MENTOR_STT_LANGUAGE", "en").strip() or "en",
            mentor_tts=source.get("MENTOR_TTS", "cartesia/sonic-2").strip()
            or "cartesia/sonic-2",
            mentor_voice=source.get("MENTOR_VOICE", "").strip(),
            idle_nudge_seconds=_parse_non_negative_int(
                source.get("IDLE_NUDGE_SECONDS"),
                default=45,
                name="IDLE_NUDGE_SECONDS",
            ),
            max_nudges_per_problem=_parse_non_negative_int(
                source.get("MAX_NUDGES_PER_PROBLEM"),
                default=3,
                name="MAX_NUDGES_PER_PROBLEM",
            ),
        )

    @property
    def missing_livekit_env_vars(self) -> tuple[str, ...]:
        """Return names of required LiveKit credentials that are currently unset."""
        required = (
            ("LIVEKIT_URL", self.livekit_url),
            ("LIVEKIT_API_KEY", self.livekit_api_key),
            ("LIVEKIT_API_SECRET", self.livekit_api_secret),
        )
        return tuple(name for name, value in required if not value)

    @property
    def has_livekit_credentials(self) -> bool:
        """Return True when all LiveKit connection credentials are present."""
        return len(self.missing_livekit_env_vars) == 0
