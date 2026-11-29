from __future__ import annotations

from typing import Any


TITLE_WORDS, TITLE_CHARS = 8, 64
POINT_WORDS, POINT_CHARS = 14, 110
LEDE_WORDS, LEDE_CHARS = 20, 160
COMPARE_LABEL_WORDS, COMPARE_LABEL_CHARS = 4, 32
COMPARE_POINT_WORDS, COMPARE_POINT_CHARS = 10, 80
MAX_CONCEPT_POINTS = 4
MAX_STEPS = 5
MAX_COMPARE_POINTS = 3
MAX_OBJECTIVES = 4
MAX_TIMELINE = 5


def _as_dict(value: Any) -> dict[str, Any]:
    return value if isinstance(value, dict) else {}


def _as_str(value: Any, fallback: str = "") -> str:
    return value if isinstance(value, str) else fallback


def _as_nullable(value: Any) -> str | None:
    if not isinstance(value, str):
        return None
    trimmed = value.strip()
    return trimmed or None


def _as_int(value: Any, fallback: int = 1) -> int:
    try:
        n = int(value)
    except (TypeError, ValueError):
        return fallback
    return n if n >= 1 else fallback


def _as_str_list(value: Any) -> list[str]:
    if not isinstance(value, list):
        return []
    return [item.strip() for item in value if isinstance(item, str) and item.strip()]


def clamp_text(value: str, max_words: int, max_chars: int, clamp: bool) -> str:
    trimmed = " ".join(value.strip().split())
    if not clamp:
        return trimmed
    words = trimmed.split(" ") if trimmed else []
    by_words = " ".join(words[:max_words]) if len(words) > max_words else trimmed
    if len(by_words) <= max_chars:
        return by_words
    cut = by_words[:max_chars]
    last_space = cut.rfind(" ")
    return (cut[:last_space] if last_space > 24 else cut).strip()


def clamp_list(
    items: list[str],
    max_items: int,
    max_words: int,
    max_chars: int,
    clamp: bool,
) -> list[str]:
    return [
        text
        for text in (
            clamp_text(item, max_words, max_chars, clamp) for item in items[:max_items]
        )
        if text
    ]


def slide_label(slide: dict[str, Any]) -> str:
    title = _as_nullable(slide.get("title"))
    if title:
        return title
    layout = slide.get("layout")
    if layout == "statement":
        return (
            _as_nullable(slide.get("sentence"))
            or _as_nullable(slide.get("formula"))
            or "Statement"
        )
    if layout == "definition":
        return _as_nullable(slide.get("term")) or "Definition"
    if layout == "quote":
        return _as_nullable(slide.get("quote")) or "Quote"
    if layout == "prompt":
        return _as_nullable(slide.get("question")) or "Discussion"
    if layout == "do_now":
        return _as_nullable(slide.get("prompt")) or "Do now"
    return "Slide"


def build_figure_allowlist(figures: list[dict[str, Any]]) -> dict[str, dict[str, Any]]:
    mapping: dict[str, dict[str, Any]] = {}
    for index, fig in enumerate(figures):
        url = _as_nullable(fig.get("url"))
        if not url:
            continue
        fig_id = f"fig-{index + 1}"
        mapping[fig_id] = {
            "id": _as_str(fig.get("id"), fig_id),
            "url": url,
            "caption": _as_str(
                fig.get("caption") or fig.get("description"), f"Figure {index + 1}"
            ),
            "description": fig.get("description"),
            "pageLabel": fig.get("pageLabel"),
        }
    return mapping


def _from_legacy(raw: dict[str, Any]) -> dict[str, Any]:
    if isinstance(raw.get("layout"), str):
        return raw
    kind = _as_str(raw.get("kind"))
    if kind == "quiz_launch":
        return {**raw, "layout": "quiz_launch"}
    bullets = _as_str_list(raw.get("bullets"))
    formula = _as_nullable(raw.get("formulaOrCallout"))
    image_url = _as_nullable(raw.get("imageUrl"))
    title = _as_str(raw.get("title"), "Slide")
    if kind == "worked_example":
        return {**raw, "layout": "steps", "title": title, "steps": bullets, "formula": formula}
    if kind == "uploaded_media":
        if image_url:
            return {
                **raw,
                "layout": "figure",
                "title": title,
                "imageUrl": image_url,
                "caption": _as_nullable(raw.get("imageCaption")) or title,
            }
        return {**raw, "layout": "concept", "title": title, "points": bullets}
    return {
        **raw,
        "layout": "concept",
        "title": title,
        "points": bullets if bullets else ([formula] if formula else []),
    }


def _demote_concept(
    slide: dict[str, Any], title: str, points: list[str]
) -> dict[str, Any]:
    return {
        "id": slide["id"],
        "lessonNumber": slide["lessonNumber"],
        "pageRef": slide.get("pageRef"),
        "speakerNotes": slide.get("speakerNotes") or "",
        "layout": "concept",
        "title": title or "Concept",
        "points": points[:MAX_CONCEPT_POINTS],
    }


def _resolve_figure(
    raw: dict[str, Any], figures: dict[str, dict[str, Any]] | None
) -> tuple[str, str] | None:
    figure_id = _as_nullable(raw.get("figureId"))
    if figure_id and figures and figure_id in figures:
        fig = figures[figure_id]
        return fig["url"], _as_nullable(raw.get("caption")) or fig["caption"]
    image_url = _as_nullable(raw.get("imageUrl"))
    if not image_url:
        return None
    if figures:
        allowed = any(fig["url"] == image_url for fig in figures.values())
        if not allowed and not image_url.startswith("data:"):
            return None
    return image_url, _as_nullable(raw.get("caption")) or "Figure"


def _material_index(cards: list[dict[str, Any]] | None) -> dict[str, dict[str, Any]]:
    indexed: dict[str, dict[str, Any]] = {}
    for card in cards or []:
        alias = _as_str(card.get("id"))
        if alias:
            indexed[alias] = card
    return indexed


def _resolve_interactive(
    raw: dict[str, Any],
    base: dict[str, Any],
    materials: dict[str, dict[str, Any]] | None,
    clamp_copy: bool,
) -> dict[str, Any] | None:
    alias = _as_str(raw.get("materialId"))
    catalog = materials or {}
    card = catalog.get(alias)
    if not card:
        # A second normalize pass already replaced mat-N with the catalog id.
        raw_version = raw.get("version")
        for candidate in catalog.values():
            if _as_str(candidate.get("materialId")) != alias:
                continue
            if candidate.get("version") != raw_version:
                continue
            card = candidate
            break
    if not card:
        return None
    material_id = _as_str(card.get("materialId"))
    version = card.get("version")
    if not material_id or not isinstance(version, int) or version < 1:
        return None
    placement = raw.get("placement")
    if placement not in ("full", "panel"):
        placement = "panel" if card.get("placement") == "panel" else "full"
    title = clamp_text(_as_str(raw.get("title")), TITLE_WORDS, TITLE_CHARS, clamp_copy)
    caption = _as_nullable(raw.get("caption"))
    if caption:
        caption = clamp_text(caption, LEDE_WORDS, LEDE_CHARS, clamp_copy)
    return {
        **base,
        "id": f"slide-mat-{material_id}-v{version}",
        "layout": "interactive",
        "source": "teacher",
        "materialId": material_id,
        "version": version,
        "placement": placement,
        "title": title,
        "caption": caption,
        "speakerNotes": base.get("speakerNotes") or "Show this material, then ask what students notice.",
    }


def normalize_slide(
    raw_value: Any,
    *,
    clamp_copy: bool = False,
    figures: dict[str, dict[str, Any]] | None = None,
    lesson_title: str = "Lesson",
    materials: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any] | None:
    raw_in = _as_dict(raw_value)
    if not raw_in:
        return None
    raw = _from_legacy(raw_in)
    layout = _as_str(raw.get("layout"))
    if layout == "quiz_launch":
        return None

    base = {
        "id": _as_str(raw.get("id"), "slide"),
        "lessonNumber": _as_int(raw.get("lessonNumber"), 1),
        "pageRef": _as_nullable(raw.get("pageRef")),
        "speakerNotes": _as_str(raw.get("speakerNotes")),
    }

    if layout == "title":
        return {
            **base,
            "layout": "title",
            "kicker": clamp_text(
                _as_str(raw.get("kicker"), _as_nullable(raw.get("pageRef")) or ""),
                COMPARE_LABEL_WORDS,
                COMPARE_LABEL_CHARS,
                clamp_copy,
            ),
            "title": clamp_text(
                _as_str(raw.get("title"), lesson_title),
                TITLE_WORDS,
                TITLE_CHARS,
                clamp_copy,
            ),
            "lede": clamp_text(
                _as_str(raw.get("lede")), LEDE_WORDS, LEDE_CHARS, clamp_copy
            ),
        }

    if layout == "steps":
        return {
            **base,
            "layout": "steps",
            "title": clamp_text(
                _as_str(raw.get("title"), "Steps"), TITLE_WORDS, TITLE_CHARS, clamp_copy
            ),
            "steps": clamp_list(
                _as_str_list(raw.get("steps")),
                MAX_STEPS,
                POINT_WORDS,
                POINT_CHARS,
                clamp_copy,
            ),
            "formula": _as_nullable(raw.get("formula")),
        }

    if layout == "compare":
        left = _as_dict(raw.get("left"))
        right = _as_dict(raw.get("right"))
        slide = {
            **base,
            "layout": "compare",
            "title": clamp_text(
                _as_str(raw.get("title"), "Compare"),
                TITLE_WORDS,
                TITLE_CHARS,
                clamp_copy,
            ),
            "left": {
                "label": clamp_text(
                    _as_str(left.get("label")),
                    COMPARE_LABEL_WORDS,
                    COMPARE_LABEL_CHARS,
                    clamp_copy,
                ),
                "points": clamp_list(
                    _as_str_list(left.get("points")),
                    MAX_COMPARE_POINTS,
                    COMPARE_POINT_WORDS,
                    COMPARE_POINT_CHARS,
                    clamp_copy,
                ),
            },
            "right": {
                "label": clamp_text(
                    _as_str(right.get("label")),
                    COMPARE_LABEL_WORDS,
                    COMPARE_LABEL_CHARS,
                    clamp_copy,
                ),
                "points": clamp_list(
                    _as_str_list(right.get("points")),
                    MAX_COMPARE_POINTS,
                    COMPARE_POINT_WORDS,
                    COMPARE_POINT_CHARS,
                    clamp_copy,
                ),
            },
        }
        left_empty = not slide["left"]["points"] and not slide["left"]["label"]
        right_empty = not slide["right"]["points"] and not slide["right"]["label"]
        if left_empty or right_empty:
            return _demote_concept(
                slide,
                slide["title"],
                slide["left"]["points"] + slide["right"]["points"],
            )
        return slide

    if layout == "statement":
        sentence = _as_nullable(raw.get("sentence"))
        formula = _as_nullable(raw.get("formula"))
        if not sentence and not formula:
            return _demote_concept({**base, "layout": "concept"}, "Key idea", [])
        return {
            **base,
            "layout": "statement",
            "sentence": (
                clamp_text(sentence, LEDE_WORDS, LEDE_CHARS, clamp_copy)
                if sentence
                else None
            ),
            "formula": formula,
        }

    if layout == "figure":
        resolved = _resolve_figure(raw, figures)
        if not resolved:
            return _demote_concept(
                {**base, "layout": "concept"},
                _as_str(raw.get("title"), "Figure"),
                [],
            )
        image_url, caption = resolved
        return {
            **base,
            "layout": "figure",
            "title": clamp_text(
                _as_str(raw.get("title"), "Figure"),
                TITLE_WORDS,
                TITLE_CHARS,
                clamp_copy,
            ),
            "imageUrl": image_url,
            "caption": clamp_text(caption, LEDE_WORDS, LEDE_CHARS, clamp_copy),
        }

    if layout == "objectives":
        items = clamp_list(
            _as_str_list(raw.get("items")),
            MAX_OBJECTIVES,
            POINT_WORDS,
            POINT_CHARS,
            clamp_copy,
        )
        if not items:
            return _demote_concept(
                {**base, "layout": "concept"},
                _as_str(raw.get("title"), "Objectives"),
                [],
            )
        return {
            **base,
            "layout": "objectives",
            "title": clamp_text(
                _as_str(raw.get("title"), "Objectives"),
                TITLE_WORDS,
                TITLE_CHARS,
                clamp_copy,
            ),
            "items": items,
        }

    if layout == "definition":
        term = clamp_text(
            _as_str(raw.get("term"), "Term"), TITLE_WORDS, TITLE_CHARS, clamp_copy
        )
        definition = clamp_text(
            _as_str(raw.get("definition")), LEDE_WORDS, LEDE_CHARS, clamp_copy
        )
        if not term or not definition:
            return _demote_concept(
                {**base, "layout": "concept"},
                term or "Definition",
                [definition] if definition else [],
            )
        example = _as_nullable(raw.get("example"))
        return {
            **base,
            "layout": "definition",
            "term": term,
            "definition": definition,
            "example": (
                clamp_text(example, LEDE_WORDS, LEDE_CHARS, clamp_copy)
                if example
                else None
            ),
        }

    if layout == "quote":
        quote = clamp_text(_as_str(raw.get("quote")), LEDE_WORDS, LEDE_CHARS, clamp_copy)
        if not quote:
            return _demote_concept({**base, "layout": "concept"}, "Quote", [])
        return {
            **base,
            "layout": "quote",
            "quote": quote,
            "attribution": _as_nullable(raw.get("attribution")),
        }

    if layout == "timeline":
        events_raw = raw.get("events") if isinstance(raw.get("events"), list) else []
        events: list[dict[str, str]] = []
        for item in events_raw[:MAX_TIMELINE]:
            event = _as_dict(item)
            label = clamp_text(
                _as_str(event.get("label")),
                COMPARE_LABEL_WORDS,
                COMPARE_LABEL_CHARS,
                clamp_copy,
            )
            detail = clamp_text(
                _as_str(event.get("detail")), POINT_WORDS, POINT_CHARS, clamp_copy
            )
            if label or detail:
                events.append({"label": label, "detail": detail})
        if not events:
            return _demote_concept(
                {**base, "layout": "concept"},
                _as_str(raw.get("title"), "Timeline"),
                [],
            )
        return {
            **base,
            "layout": "timeline",
            "title": clamp_text(
                _as_str(raw.get("title"), "Timeline"),
                TITLE_WORDS,
                TITLE_CHARS,
                clamp_copy,
            ),
            "events": events,
        }

    if layout == "prompt":
        question = clamp_text(
            _as_str(raw.get("question")), LEDE_WORDS, LEDE_CHARS, clamp_copy
        )
        if not question:
            return _demote_concept({**base, "layout": "concept"}, "Discussion", [])
        hint = _as_nullable(raw.get("hint"))
        return {
            **base,
            "layout": "prompt",
            "question": question,
            "hint": (
                clamp_text(hint, POINT_WORDS, POINT_CHARS, clamp_copy) if hint else None
            ),
        }

    if layout == "do_now":
        prompt = clamp_text(
            _as_str(raw.get("prompt")), LEDE_WORDS, LEDE_CHARS, clamp_copy
        )
        if not prompt:
            return _demote_concept({**base, "layout": "concept"}, "Do now", [])
        time_sec = None
        raw_time = raw.get("timeSec")
        if isinstance(raw_time, (int, float)) and raw_time > 0:
            time_sec = min(600, int(raw_time))
        return {
            **base,
            "layout": "do_now",
            "prompt": prompt,
            "timeSec": time_sec,
        }

    if layout == "interactive":
        return _resolve_interactive(raw, base, materials, clamp_copy)

    # concept / default
    return {
        **base,
        "layout": "concept",
        "title": clamp_text(
            _as_str(raw.get("title"), "Concept"), TITLE_WORDS, TITLE_CHARS, clamp_copy
        ),
        "points": clamp_list(
            _as_str_list(raw.get("points") or raw.get("bullets")),
            MAX_CONCEPT_POINTS,
            POINT_WORDS,
            POINT_CHARS,
            clamp_copy,
        ),
    }


def _force_title(slide: dict[str, Any], lesson_title: str) -> dict[str, Any]:
    if slide.get("layout") == "title":
        return slide
    return {
        "id": slide["id"],
        "lessonNumber": slide["lessonNumber"],
        "pageRef": slide.get("pageRef"),
        "speakerNotes": slide.get("speakerNotes") or "",
        "layout": "title",
        "kicker": slide.get("pageRef") or "",
        "title": lesson_title or slide_label(slide),
        "lede": (
            (slide.get("points") or [""])[0]
            if slide.get("layout") == "concept"
            else slide.get("sentence") or ""
        ),
    }


def _force_statement(slide: dict[str, Any]) -> dict[str, Any]:
    if slide.get("layout") == "statement":
        return slide
    return {
        "id": slide["id"],
        "lessonNumber": slide["lessonNumber"],
        "pageRef": slide.get("pageRef"),
        "speakerNotes": slide.get("speakerNotes") or "",
        "layout": "statement",
        "sentence": slide_label(slide),
        "formula": slide.get("formula") if slide.get("layout") == "steps" else None,
    }


def _diversify(slides: list[dict[str, Any]]) -> list[dict[str, Any]]:
    if len(slides) < 2:
        return slides
    next_slides = list(slides)
    for i in range(1, len(next_slides)):
        prev = next_slides[i - 1]
        cur = next_slides[i]
        if prev["layout"] == cur["layout"] and cur["layout"] != "steps":
            next_slides[i] = (
                _demote_concept(cur, slide_label(cur), [])
                if cur["layout"] == "statement"
                else _force_statement(cur)
            )
    return next_slides


def insert_omitted_material_pins(
    slides: list[dict[str, Any]],
    cards: list[dict[str, Any]] | None,
) -> list[dict[str, Any]]:
    """Add pinned cards the model left out. Skip ids already in the deck."""
    present = {
        str(slide.get("id"))
        for slide in slides
        if slide.get("layout") == "interactive"
    }
    missing: list[dict[str, Any]] = []
    for card in cards or []:
        if not card.get("pinned"):
            continue
        material_id = _as_str(card.get("materialId"))
        version = card.get("version")
        if not material_id or not isinstance(version, int):
            continue
        slide_id = f"slide-mat-{material_id}-v{version}"
        if slide_id in present:
            continue
        present.add(slide_id)
        missing.append(
            {
                "id": slide_id,
                "layout": "interactive",
                "source": "teacher",
                "lessonNumber": 1,
                "pageRef": None,
                "speakerNotes": "Show this material, then ask what students notice.",
                "materialId": material_id,
                "version": version,
                "placement": "full",
                "title": _as_str(card.get("name")),
                "caption": None,
            }
        )
    if not missing:
        return slides
    if not slides:
        return missing
    return [*slides[:1], *missing, *slides[1:]]


def normalize_deck(
    raw_slides: list[Any],
    *,
    slide_count: int | None = None,
    clamp_copy: bool = True,
    figures: dict[str, dict[str, Any]] | None = None,
    lesson_title: str = "Lesson",
    include_as_slide_assets: list[dict[str, Any]] | None = None,
    materials: dict[str, dict[str, Any]] | None = None,
) -> list[dict[str, Any]]:
    prose_raw: list[Any] = []
    interactive_raw: list[dict[str, Any]] = []
    for item in raw_slides:
        raw = _as_dict(item)
        if _as_str(raw.get("layout")) == "interactive":
            interactive_raw.append(raw)
        else:
            prose_raw.append(item)

    slides: list[dict[str, Any]] = []
    for item in prose_raw:
        normalized = normalize_slide(
            item,
            clamp_copy=clamp_copy,
            figures=figures,
            lesson_title=lesson_title,
            materials=materials,
        )
        if normalized is not None:
            slides.append(normalized)

    bank: list[dict[str, Any]] = []
    chosen = 0
    seen: set[str] = set()
    for raw in interactive_raw:
        resolved = _resolve_interactive(
            raw,
            {
                "id": _as_str(raw.get("id"), "slide"),
                "lessonNumber": _as_int(raw.get("lessonNumber"), 1),
                "pageRef": _as_nullable(raw.get("pageRef")),
                "speakerNotes": _as_str(raw.get("speakerNotes")),
            },
            materials,
            clamp_copy,
        )
        if resolved is None:
            continue
        slide_id = str(resolved["id"])
        if slide_id in seen:
            continue
        card = (materials or {}).get(_as_str(raw.get("materialId"))) or {}
        if not card.get("pinned"):
            if chosen >= 2:
                continue
            chosen += 1
        seen.add(slide_id)
        bank.append(resolved)

    if slide_count is not None and slide_count > 0:
        slides = slides[:slide_count]

    if not slides:
        return bank

    slides[0] = _force_title(slides[0], lesson_title)
    if len(slides) > 1:
        slides[-1] = _force_statement(slides[-1])
    slides = _diversify(slides)
    if bank:
        slides = [*slides[:1], *bank, *slides[1:]]

    for asset in include_as_slide_assets or []:
        url = _as_nullable(asset.get("url"))
        if not url:
            continue
        name = _as_str(asset.get("name"), "Upload")
        slides.append(
            {
                "id": f"slide-asset-{asset.get('id', len(slides))}",
                "layout": "figure",
                "lessonNumber": 1,
                "pageRef": None,
                "speakerNotes": "Explain this uploaded visual before advancing.",
                "title": name.rsplit(".", 1)[0] or "Upload",
                "imageUrl": url,
                "caption": name,
                "source": "teacher",
            }
        )

    for slide in slides:
        if "source" not in slide:
            slide["source"] = "generated"

    return slides
