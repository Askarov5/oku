from __future__ import annotations

from app.slide_normalize import (
    build_figure_allowlist,
    normalize_deck,
    normalize_slide,
    slide_label,
)


def test_legacy_concept_maps() -> None:
    slide = normalize_slide(
        {
            "id": "s1",
            "kind": "concept",
            "title": "Forces",
            "bullets": ["Push", "Pull"],
            "speakerNotes": "",
        },
        clamp_copy=False,
    )
    assert slide is not None
    assert slide["layout"] == "concept"
    assert slide["points"] == ["Push", "Pull"]


def test_quiz_launch_dropped() -> None:
    assert (
        normalize_slide(
            {"id": "q", "kind": "quiz_launch", "title": "Quiz", "bullets": []},
            clamp_copy=False,
        )
        is None
    )


def test_slide_label_statement() -> None:
    assert (
        slide_label(
            {
                "layout": "statement",
                "sentence": "Remember this",
                "formula": None,
            }
        )
        == "Remember this"
    )


def test_normalize_deck_rhythm() -> None:
    deck = normalize_deck(
        [
            {
                "id": "a",
                "layout": "concept",
                "title": "A",
                "points": ["one"],
                "speakerNotes": "",
            },
            {
                "id": "b",
                "layout": "concept",
                "title": "B",
                "points": ["two"],
                "speakerNotes": "",
            },
            {
                "id": "c",
                "layout": "concept",
                "title": "C",
                "points": ["three"],
                "speakerNotes": "",
            },
        ],
        slide_count=3,
        clamp_copy=False,
        lesson_title="Unit",
    )
    assert deck[0]["layout"] == "title"
    assert deck[-1]["layout"] == "statement"


def test_figure_id_allowlist() -> None:
    figures = build_figure_allowlist(
        [{"url": "https://cdn.example/fig.webp", "caption": "Lever"}]
    )
    slide = normalize_slide(
        {
            "id": "f",
            "layout": "figure",
            "title": "Diagram",
            "figureId": "fig-1",
            "caption": "",
            "speakerNotes": "",
        },
        clamp_copy=False,
        figures=figures,
    )
    assert slide is not None
    assert slide["layout"] == "figure"
    assert slide["imageUrl"] == "https://cdn.example/fig.webp"


def test_include_as_slide_assets_appended() -> None:
    deck = normalize_deck(
        [
            {
                "id": "a",
                "layout": "title",
                "title": "Open",
                "kicker": "",
                "lede": "",
                "speakerNotes": "",
            }
        ],
        clamp_copy=False,
        include_as_slide_assets=[
            {"id": "u1", "url": "https://cdn.example/u.png", "name": "Upload.png"}
        ],
    )
    assert any(slide["layout"] == "figure" for slide in deck)


def test_cyrillic_char_cap() -> None:
    long_title = "Кинетическая энергия быстрого футбольного удара по воротам вратаря"
    slide = normalize_slide(
        {
            "id": "cyr",
            "layout": "concept",
            "title": long_title,
            "points": ["точка"],
            "speakerNotes": "",
        },
        clamp_copy=True,
    )
    assert slide is not None
    assert len(slide["title"]) <= 64
