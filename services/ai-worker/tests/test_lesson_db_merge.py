from __future__ import annotations

from app.lesson_db import _is_teacher_slide, merge_slides_preserving_teacher


def test_short_slide_ids_are_not_teacher_without_source() -> None:
    assert _is_teacher_slide({"id": "slide-1"}) is False
    assert _is_teacher_slide({"id": "slide-10"}) is False


def test_timestamp_and_upload_ids_are_teacher_without_source() -> None:
    assert _is_teacher_slide({"id": "slide-1732890123456"}) is True
    assert _is_teacher_slide({"id": "slide-up-abc"}) is True
    assert _is_teacher_slide({"id": "slide-asset-1"}) is True


def test_merge_replaces_generated_and_appends_extra() -> None:
    existing = [
        {"id": "slide-1", "layout": "title", "source": "generated"},
        {"id": "slide-2", "layout": "concept", "source": "generated"},
        {"id": "slide-3", "layout": "steps", "source": "generated"},
        {"id": "slide-4", "layout": "statement", "source": "generated"},
    ]
    generated = [
        {"id": f"slide-{i}", "layout": "concept"} for i in range(1, 7)
    ]
    merged = merge_slides_preserving_teacher(
        existing, generated, replace_teacher=False
    )
    assert len(merged) == 6
    assert all(slide.get("source") == "generated" for slide in merged)
