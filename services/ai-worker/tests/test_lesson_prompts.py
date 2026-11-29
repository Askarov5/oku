from __future__ import annotations

from typing import Any
from unittest.mock import MagicMock, patch

from app.lesson_pipeline import LessonPipeline
from app.lesson_prompts import materials_prompt, plan_prompt, with_teacher_instruction


def _grounding() -> dict[str, Any]:
    return {
        "unitTitle": "Free kicks",
        "pageRangeLabel": "pp. 10–12",
        "bookTitle": "Physics 9",
        "language": "en",
        "summary": "Forces and trajectories.",
        "keyTerms": ["force"],
        "markdownExcerpt": "A free kick is a restart.",
        "amountOfLessons": 1,
        "minutesPerLesson": 45,
        "audience": "Grade 9",
        "creativeAngle": "",
        "figures": [],
        "noteAttachments": [],
    }


def test_with_teacher_instruction_appends_note() -> None:
    base = "base prompt"
    out = with_teacher_instruction(base, " Shorter warm-up ")
    assert out.startswith(base)
    assert "Teacher revision note for this generation" in out
    assert "Shorter warm-up" in out


def test_empty_teacher_instruction_leaves_prompt() -> None:
    base = "base prompt"
    assert with_teacher_instruction(base, "   ") == base
    assert with_teacher_instruction(base) == base


def test_plan_prompt_includes_instruction() -> None:
    base = plan_prompt(_grounding())
    with_note = plan_prompt(_grounding(), instruction="Emphasize page 42")
    assert with_note.startswith(base.rstrip())
    assert "Emphasize page 42" in with_note
    assert "Teacher revision note for this generation" in with_note


def test_materials_prompt_lists_material_cards_without_html() -> None:
    grounding = _grounding()
    grounding["materials"] = [
        {
            "id": "mat-1",
            "materialId": "11111111-1111-1111-1111-111111111111",
            "version": 1,
            "name": "Free kick",
            "kind": "simulation",
            "description": "Shows how speed changes the kick.",
            "pinned": True,
        }
    ]
    prompt = materials_prompt(
        grounding,
        [{"id": "plan-1-1", "title": "Warm-up", "minutes": 5}],
        {"slides": True, "slideCount": 4},
    )
    assert "mat-1" in prompt
    assert "Shows how speed changes the kick." in prompt
    assert "<html" not in prompt
    assert "index.html" not in prompt


def test_materials_prompt_includes_instruction() -> None:
    plan_blocks = [{"id": "plan-1-1", "title": "Warm-up", "minutes": 5}]
    deliverables = {"slides": True, "slideCount": 4}
    base = materials_prompt(_grounding(), plan_blocks, deliverables)
    with_note = materials_prompt(
        _grounding(),
        plan_blocks,
        deliverables,
        instruction="More compare slides",
    )
    assert "More compare slides" in with_note
    assert with_note.startswith(base.rstrip())


def test_pipeline_prefers_job_model_over_global() -> None:
    job = {
        "id": "job-1",
        "lesson_id": "lesson-1",
        "kind": "plan",
        "model": "openai/gpt-4.1",
        "instruction": "Shorter warm-up",
    }
    lesson = {
        "id": "lesson-1",
        "grounding": _grounding(),
        "share_code": "abc123",
        "title": "Free kicks",
        "plan_blocks": [],
        "deliverables": {"slides": True},
    }
    captured: dict[str, Any] = {}

    def fake_generate_validated(**kwargs: Any) -> tuple[Any, str]:
        captured["prompt"] = kwargs["prompt"]
        captured["saved_model"] = kwargs["saved_model"]
        payload = MagicMock()
        payload.title = "Free kicks"
        payload.planBlocks = []
        return payload, "openai/gpt-4.1"

    with (
        patch("app.lesson_pipeline.dbmod.connect") as connect,
        patch("app.lesson_pipeline.lesson_db.reclaim_stale_lesson_jobs", return_value=0),
        patch("app.lesson_pipeline.lesson_db.claim_lesson_job", return_value=job),
        patch("app.lesson_pipeline.lesson_db.get_lesson", return_value=lesson),
        patch(
            "app.lesson_pipeline.resolve_lesson_model",
            return_value="gemini/gemini-3.6-flash",
        ),
        patch(
            "app.lesson_pipeline.generate_validated",
            side_effect=fake_generate_validated,
        ),
        patch("app.lesson_pipeline.lesson_db.write_plan"),
        patch("app.lesson_pipeline.lesson_db.finish_lesson_job"),
    ):
        conn = MagicMock()
        connect.return_value.__enter__.return_value = conn
        assert LessonPipeline().process_one_job() is True

    assert captured["saved_model"] == "openai/gpt-4.1"
    assert "Shorter warm-up" in captured["prompt"]
