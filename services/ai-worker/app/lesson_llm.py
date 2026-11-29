from __future__ import annotations

import json
import logging
import re
from typing import Any, TypeVar

from pydantic import BaseModel, ValidationError

from app.config import settings
from app.lesson_models import (
    LessonMaterialsPayload,
    LessonPlanPayload,
)
from app.llm import EXTRACTION_MODEL_SETTING, model_name, provider_api_key, resolve_model, uses_mock

logger = logging.getLogger("oku.worker.lesson")

T = TypeVar("T", bound=BaseModel)

_INVALID_ESCAPE = re.compile(r"\\(.)", re.DOTALL)


def _drop_invalid_escape(match: re.Match[str]) -> str:
    return match.group(0) if match.group(1) in '"\\/bfnrtu' else match.group(1)


def parse_json_object(content: str) -> dict[str, Any]:
    text = content.strip()
    if text.startswith("```"):
        text = text.strip("`").removeprefix("json").strip()
    try:
        payload = json.loads(text)
    except json.JSONDecodeError:
        payload = json.loads(_INVALID_ESCAPE.sub(_drop_invalid_escape, text))
    if not isinstance(payload, dict):
        raise ValueError("model answer is not a JSON object")
    return payload


def validate_or_raise(model: type[T], payload: dict[str, Any]) -> T:
    return model.model_validate(payload)


def mock_plan(grounding: dict[str, Any]) -> LessonPlanPayload:
    amount = max(1, int(grounding.get("amountOfLessons") or 1))
    minutes = max(20, int(grounding.get("minutesPerLesson") or 45))
    page_ref = grounding.get("pageRangeLabel") or None
    unit = grounding.get("unitTitle") or "Unit"
    blocks = []
    for lesson in range(1, amount + 1):
        slice_minutes = [
            max(3, minutes // 6),
            max(5, minutes // 3),
            max(5, minutes // 4),
            max(4, minutes // 6),
            max(3, minutes - (minutes // 6 + minutes // 3 + minutes // 4 + minutes // 6)),
        ]
        titles = [
            "Warm-up",
            "Core idea",
            "Guided practice",
            "Quick check",
            "Wrap-up",
        ]
        for index, (title, mins) in enumerate(zip(titles, slice_minutes), start=1):
            blocks.append(
                {
                    "id": f"plan-{lesson}-{index}",
                    "lessonNumber": lesson,
                    "title": title,
                    "minutes": mins,
                    "pageRef": page_ref,
                    "explanation": f"{title} for {unit}.",
                    "teacherNote": "Keep students on the textbook pages cited.",
                }
            )
    return LessonPlanPayload.model_validate({"title": unit, "planBlocks": blocks})


def mock_materials(
    grounding: dict[str, Any],
    plan_blocks: list[dict[str, Any]],
    deliverables: dict[str, Any],
    share_code: str,
) -> LessonMaterialsPayload:
    del share_code
    from app.lesson_prompts import resolve_slide_count
    from app.slide_normalize import _material_index, normalize_deck

    unit = grounding.get("unitTitle") or "Unit"
    page_ref = grounding.get("pageRangeLabel") or None
    if not deliverables.get("slides"):
        return LessonMaterialsPayload.model_validate({"slides": []})

    slide_count = resolve_slide_count(deliverables)
    raw: list[dict[str, Any]] = []
    for index in range(slide_count):
        block = plan_blocks[index] if index < len(plan_blocks) else None
        title = (
            block["title"]
            if block and block.get("title")
            else (unit if index == 0 else f"Concept {index + 1}")
        )
        explanation = (
            block["explanation"]
            if block and block.get("explanation")
            else grounding.get("summary") or "Open the unit."
        )
        note = (
            block.get("teacherNote")
            if block and block.get("teacherNote")
            else "Stay close to the unit text."
        )
        lesson_number = int(block.get("lessonNumber") or 1) if block else 1
        block_page = (block.get("pageRef") if block else None) or page_ref
        parts = [part.strip() for part in explanation.split(".") if part.strip()]

        if index == 0:
            raw.append(
                {
                    "id": f"slide-{index + 1}",
                    "layout": "title",
                    "lessonNumber": lesson_number,
                    "kicker": block_page or "",
                    "title": title,
                    "lede": parts[0] if parts else explanation,
                    "pageRef": block_page,
                    "speakerNotes": note,
                }
            )
        elif index == slide_count - 1:
            raw.append(
                {
                    "id": f"slide-{index + 1}",
                    "layout": "statement",
                    "lessonNumber": lesson_number,
                    "sentence": parts[0] if parts else title,
                    "formula": None,
                    "pageRef": block_page,
                    "speakerNotes": note,
                }
            )
        elif index % 2 == 1:
            raw.append(
                {
                    "id": f"slide-{index + 1}",
                    "layout": "concept",
                    "lessonNumber": lesson_number,
                    "title": title,
                    "points": parts[:3] or [explanation],
                    "pageRef": block_page,
                    "speakerNotes": note,
                }
            )
        else:
            raw.append(
                {
                    "id": f"slide-{index + 1}",
                    "layout": "steps",
                    "lessonNumber": lesson_number,
                    "title": title,
                    "steps": parts[:3] or [explanation],
                    "formula": None,
                    "pageRef": block_page,
                    "speakerNotes": note,
                }
            )

    cards = [card for card in (grounding.get("materials") or []) if isinstance(card, dict)]
    pinned = next((card for card in cards if card.get("pinned")), None)
    if pinned and pinned.get("id"):
        raw.append(
            {
                "id": "slide-mat-mock",
                "layout": "interactive",
                "materialId": pinned["id"],
                "placement": "full",
                "title": pinned.get("name") or "",
                "speakerNotes": "Show this material, then ask what students notice.",
                "lessonNumber": 1,
                "pageRef": page_ref,
            }
        )

    slides = normalize_deck(
        raw,
        slide_count=slide_count,
        clamp_copy=True,
        lesson_title=unit,
        materials=_material_index(cards),
    )
    return LessonMaterialsPayload.model_validate({"slides": slides})


def _complete_json(prompt: str, *, model: str) -> str:
    import litellm

    reasoning: dict[str, Any] = {}
    if settings.llm_reasoning_effort:
        reasoning["reasoning_effort"] = settings.llm_reasoning_effort

    response = litellm.completion(
        **reasoning,
        model=model,
        temperature=0.4,
        drop_params=True,
        api_key=provider_api_key(model),
        timeout=settings.llm_timeout_sec,
        num_retries=0,
        messages=[{"role": "user", "content": prompt}],
        response_format={"type": "json_object"},
    )
    content = response["choices"][0]["message"]["content"]
    if not isinstance(content, str):
        raise ValueError("empty model response")
    return content


def generate_validated(
    *,
    prompt: str,
    model_cls: type[T],
    saved_model: Any = None,
    mock_factory: Any = None,
) -> tuple[T, str]:
    """Call the model, validate with Pydantic, retry once on invalid JSON/schema."""
    model = resolve_model(saved_model)
    recorded = model_name(model)
    if uses_mock(model):
        if mock_factory is None:
            raise RuntimeError("mock factory required when LLM is mocked")
        return mock_factory(), recorded

    last_error: Exception | None = None
    for attempt in range(2):
        try:
            raw = _complete_json(prompt, model=model)
            payload = parse_json_object(raw)
            return validate_or_raise(model_cls, payload), recorded
        except (json.JSONDecodeError, ValidationError, ValueError) as exc:
            last_error = exc
            logger.warning("lesson LLM validation failed (attempt %s): %s", attempt + 1, exc)
    assert last_error is not None
    raise last_error


def resolve_lesson_model(conn: Any) -> Any:
    from app import db as dbmod

    return dbmod.get_setting(conn, EXTRACTION_MODEL_SETTING)
