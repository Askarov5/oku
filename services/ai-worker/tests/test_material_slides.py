from app.lesson_db import merge_slides_preserving_teacher
from app.slide_normalize import (
    _material_index,
    insert_omitted_material_pins,
    normalize_deck,
    normalize_slide,
)


CARD = {
    "id": "mat-1",
    "materialId": "11111111-1111-1111-1111-111111111111",
    "version": 1,
    "name": "Free kick",
    "kind": "simulation",
    "description": "Shows how speed changes the kick.",
    "pinned": True,
}


def _prose() -> list[dict]:
    return [
        {
            "id": "slide-1",
            "layout": "title",
            "title": "Energy",
            "kicker": "",
            "lede": "Open",
            "speakerNotes": "",
            "lessonNumber": 1,
        },
        {
            "id": "slide-2",
            "layout": "concept",
            "title": "Speed",
            "points": ["Faster hits harder"],
            "speakerNotes": "",
            "lessonNumber": 1,
        },
    ]


def test_resolved_material_survives_a_second_normalize() -> None:
    first = normalize_deck(
        [
            *_prose(),
            {
                "id": "slide-mat-mock",
                "layout": "interactive",
                "materialId": "mat-1",
                "placement": "full",
                "title": "Free kick",
                "speakerNotes": "Show this material.",
                "lessonNumber": 1,
            },
        ],
        materials=_material_index([CARD]),
        clamp_copy=False,
        slide_count=2,
    )
    second = normalize_deck(
        first,
        materials=_material_index([CARD]),
        clamp_copy=False,
        slide_count=2,
    )
    ids = [slide["id"] for slide in second if slide["layout"] == "interactive"]
    assert ids == [f"slide-mat-{CARD['materialId']}-v1"]


def test_unknown_material_id_is_dropped() -> None:
    slide = normalize_slide(
        {"id": "x", "layout": "interactive", "materialId": "mat-9", "placement": "full"},
        materials=_material_index([CARD]),
    )
    assert slide is None


def test_pinned_card_omitted_by_the_model_is_inserted_once() -> None:
    generated = normalize_deck(_prose(), materials=_material_index([CARD]), clamp_copy=False)
    merged = merge_slides_preserving_teacher([], generated, replace_teacher=False)
    once = insert_omitted_material_pins(merged, [CARD])
    ids = [slide["id"] for slide in once if slide["layout"] == "interactive"]
    assert ids == [f"slide-mat-{CARD['materialId']}-v1"]

    again = insert_omitted_material_pins(once, [CARD])
    assert [slide["id"] for slide in again if slide["layout"] == "interactive"] == ids


def test_second_merge_does_not_duplicate_a_kept_bank_slide() -> None:
    slide_id = f"slide-mat-{CARD['materialId']}-v1"
    existing = [
        {
            "id": slide_id,
            "layout": "interactive",
            "source": "teacher",
            "materialId": CARD["materialId"],
            "version": 1,
            "placement": "full",
            "title": "Free kick",
            "caption": None,
            "speakerNotes": "",
            "lessonNumber": 1,
            "pageRef": None,
        }
    ]
    generated = normalize_deck(
        [
            *_prose(),
            {
                "id": "again",
                "layout": "interactive",
                "materialId": "mat-1",
                "placement": "full",
                "speakerNotes": "",
                "lessonNumber": 1,
            },
        ],
        materials=_material_index([CARD]),
        clamp_copy=False,
    )
    kept_ids = {slide["id"] for slide in existing if slide["layout"] == "interactive"}
    generated = [slide for slide in generated if slide.get("id") not in kept_ids]
    merged = merge_slides_preserving_teacher(existing, generated, replace_teacher=False)
    merged = insert_omitted_material_pins(merged, [CARD])
    assert [slide["id"] for slide in merged if slide.get("layout") == "interactive"] == [slide_id]


def test_replace_teacher_removes_bank_slide() -> None:
    existing = [
        {
            "id": f"slide-mat-{CARD['materialId']}-v1",
            "layout": "interactive",
            "source": "teacher",
            "materialId": CARD["materialId"],
            "version": 1,
            "placement": "full",
            "title": "Free kick",
            "caption": None,
            "speakerNotes": "",
            "lessonNumber": 1,
            "pageRef": None,
        },
        {"id": "slide-1", "layout": "title", "source": "generated", "title": "Old"},
    ]
    generated = [
        {"id": "slide-1", "layout": "concept", "title": "New", "points": ["A"], "speakerNotes": ""}
    ]
    merged = merge_slides_preserving_teacher(existing, generated, replace_teacher=True)
    assert all(slide.get("layout") != "interactive" for slide in merged)
