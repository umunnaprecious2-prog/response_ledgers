"""AI classification wrapper with bounded adjustment.

AI influences priority but does not control it.
Adjustments are capped to prevent AI from dominating scoring.
Falls back to rule-only scoring if AI fails.
"""

from __future__ import annotations

from dataclasses import dataclass

import structlog
from openai import AsyncOpenAI, OpenAIError

logger = structlog.get_logger()

CLASSIFICATION_PROMPT = """You are a complaint priority classifier for a fintech support system.

Analyze the following support ticket and provide a priority adjustment score.

Respond with ONLY a JSON object containing:
- "adjustment": a float between -1.0 and 1.0 (negative = lower priority, positive = higher priority)
- "confidence": a float between 0.0 and 1.0
- "reasoning": a brief explanation (do NOT include the complaint text itself)

Factors to consider:
- Financial impact severity
- Regulatory compliance risk
- Customer harm potential
- Urgency of resolution needed

Ticket Subject: {subject}
Ticket Tags: {tags}
"""


@dataclass(frozen=True)
class AIClassificationResult:
    """Result from AI classification."""

    raw_adjustment: float
    capped_adjustment: float
    confidence: float
    model: str
    fallback_used: bool

    def as_dict(self) -> dict[str, float | str | bool]:
        """Convert to dictionary for scoring event storage."""
        return {
            "raw_adjustment": round(self.raw_adjustment, 4),
            "capped_adjustment": round(self.capped_adjustment, 4),
            "confidence": round(self.confidence, 4),
            "model": self.model,
            "fallback_used": self.fallback_used,
        }


def _clamp(value: float, cap: float) -> float:
    """Clamp a value to [-cap, +cap]."""
    return max(-cap, min(cap, value))


def fallback_result() -> AIClassificationResult:
    """Return neutral fallback when AI is unavailable."""
    return AIClassificationResult(
        raw_adjustment=0.0,
        capped_adjustment=0.0,
        confidence=0.0,
        model="fallback",
        fallback_used=True,
    )


async def classify_ticket(
    subject: str,
    tags: list[str],
    api_key: str,
    model: str = "gpt-4o-mini",
    adjustment_cap: float = 0.3,
) -> AIClassificationResult:
    """Classify a ticket using the OpenAI API with bounded adjustment.

    If the AI call fails for any reason, falls back to rule-only scoring
    with a neutral (0.0) adjustment. This ensures the system never stops
    functioning due to AI failures.

    Args:
        subject: Ticket subject line (no sensitive description text).
        tags: Ticket tags for classification context.
        api_key: OpenAI API key.
        model: OpenAI model to use.
        adjustment_cap: Maximum absolute adjustment value.

    Returns:
        AIClassificationResult with capped adjustment.
    """
    import json

    client = AsyncOpenAI(api_key=api_key)

    prompt = CLASSIFICATION_PROMPT.format(
        subject=subject,
        tags=", ".join(tags) if tags else "none",
    )

    try:
        response = await client.chat.completions.create(
            model=model,
            messages=[{"role": "user", "content": prompt}],
            temperature=0.1,
            max_tokens=200,
            response_format={"type": "json_object"},
        )

        content = response.choices[0].message.content or "{}"
        parsed = json.loads(content)

        raw_adjustment = float(parsed.get("adjustment", 0.0))
        confidence = float(parsed.get("confidence", 0.0))

        capped = _clamp(raw_adjustment, adjustment_cap)

        result = AIClassificationResult(
            raw_adjustment=raw_adjustment,
            capped_adjustment=capped,
            confidence=min(1.0, max(0.0, confidence)),
            model=model,
            fallback_used=False,
        )

        logger.info(
            "ai_classification_complete",
            model=model,
            raw_adjustment=round(raw_adjustment, 4),
            capped_adjustment=round(capped, 4),
            confidence=round(confidence, 4),
        )

        return result

    except (OpenAIError, json.JSONDecodeError, KeyError, ValueError, TypeError) as exc:
        logger.error(
            "ai_classification_failed",
            error_type=type(exc).__name__,
            error_message=str(exc),
        )
        return fallback_result()
