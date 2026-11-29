from __future__ import annotations

from typing import Any


def _lang_label(language: str) -> str:
    if language == "ky":
        return "Kyrgyz"
    if language == "ru":
        return "Russian"
    return "English"


def with_teacher_instruction(prompt: str, instruction: str = "") -> str:
    """Append an optional teacher revision note without changing the JSON contract."""
    note = instruction.strip()
    if not note:
        return prompt
    return "\n".join(
        [
            prompt,
            "Teacher revision note for this generation. Follow it while keeping "
            "the required JSON shape.",
            note,
        ]
    )


def material_catalog_lines(grounding: dict[str, Any]) -> str:
    """Short allowlist. Descriptions only — never the HTML bundle."""
    cards = grounding.get("materials") or []
    lines: list[str] = []
    for card in cards[:12]:
        if not isinstance(card, dict):
            continue
        pinned = " pinned" if card.get("pinned") else ""
        description = str(card.get("description") or "").replace("<", "").strip()
        lines.append(
            f"- {card.get('id')}: {card.get('name')} ({card.get('kind')}){pinned} — {description}"
        )
    return "\n".join(lines) or "- (none)"


def plan_prompt(grounding: dict[str, Any], instruction: str = "") -> str:
    language = grounding.get("language") or "en"
    figures = grounding.get("figures") or []
    figure_lines = "\n".join(
        f"- {item.get('pageLabel', '')}: {item.get('caption') or item.get('description')}"
        for item in figures[:8]
    ) or "- (none)"
    notes = grounding.get("noteAttachments") or []
    note_block = "\n".join(f"- {note}" for note in notes[:6]) or "- (none)"
    prompt = f"""You are an experienced Grade school teacher preparing a classroom lesson plan.

Write the lesson plan in {_lang_label(language)}.
Ground every block in the textbook unit below. The creative angle is a framing instruction, not a replacement for the unit content.
Use printed page references from the unit when possible (e.g. "{grounding.get('pageRangeLabel')}").

Return ONLY a JSON object with this shape:
{{
  "title": "short lesson title",
  "planBlocks": [
    {{
      "id": "plan-1-1",
      "lessonNumber": 1,
      "title": "section title",
      "minutes": 5,
      "pageRef": "p. 42 or null",
      "explanation": "what the teacher teaches in this block",
      "teacherNote": "classroom cue for the teacher"
    }}
  ]
}}

Rules:
- Produce exactly {int(grounding.get('amountOfLessons') or 1)} lesson(s).
- Each lesson must have 4–6 timed blocks whose minutes sum to about {int(grounding.get('minutesPerLesson') or 45)}.
- Include a warm-up, core concept, guided practice, a short check / quiz block, and a wrap-up when there is room.
- Audience: {grounding.get('audience') or 'students'}
- Creative angle: {grounding.get('creativeAngle') or '(none — teach the unit plainly)'}

Unit:
Title: {grounding.get('unitTitle')}
Pages: {grounding.get('pageRangeLabel')}
Book: {grounding.get('bookTitle')}
Summary: {grounding.get('summary')}
Key terms: {', '.join(grounding.get('keyTerms') or [])}
Figures:
{figure_lines}
Teacher notes attached:
{note_block}
Teaching materials (cite mat-N in a teacherNote when a block should use one; do not invent ids):
{material_catalog_lines(grounding)}

Textbook excerpt:
{grounding.get('markdownExcerpt') or '(empty)'}
"""
    return with_teacher_instruction(prompt, instruction)


def clamp_deliverable_count(value: Any, fallback: int, *, lo: int = 1, hi: int = 10) -> int:
    try:
        n = int(value)
    except (TypeError, ValueError):
        n = fallback
    return max(lo, min(hi, n))


def resolve_slide_count(deliverables: dict[str, Any]) -> int:
    return clamp_deliverable_count(deliverables.get("slideCount"), 4)


def resolve_quiz_count(deliverables: dict[str, Any]) -> int:
    return clamp_deliverable_count(deliverables.get("quizCount"), 4)


def resolve_homework_count(deliverables: dict[str, Any]) -> int:
    return clamp_deliverable_count(deliverables.get("homeworkCount"), 6)


def materials_prompt(
    grounding: dict[str, Any],
    plan_blocks: list[dict[str, Any]],
    deliverables: dict[str, Any],
    share_code: str = "",
    instruction: str = "",
) -> str:
    del share_code  # Quiz QR lives in the app, not on slides.
    language = grounding.get("language") or "en"
    include_slides = bool(deliverables.get("slides"))
    slide_count = resolve_slide_count(deliverables)
    figures = grounding.get("figures") or []
    figure_lines = "\n".join(
        f"- fig-{index + 1}: {item.get('pageLabel', '')} — "
        f"{item.get('caption') or item.get('description') or 'figure'}"
        for index, item in enumerate(figures[:8])
        if item.get("url")
    ) or "- (none)"

    prompt = f"""You are generating classroom teaching slides from an approved lesson plan.

Write everything in {_lang_label(language)}.
Stay faithful to the plan and the textbook unit. The creative angle only frames examples.
Quiz questions are generated separately — do not invent questions or quiz links.

Return ONLY a JSON object:
{{
  "slides": [
    {{
      "id": "slide-1",
      "layout": "title|concept|steps|compare|statement|figure|objectives|definition|quote|timeline|prompt|do_now",
      "lessonNumber": 1,
      "pageRef": "p. 42 or null",
      "speakerNotes": "teacher cue — put extra explanation here, not on the slide",
      "...layout-specific slots..."
    }}
  ]
}}

Layout slots:
- title: kicker, title, lede
- concept: title, points (max 4 short lines)
- steps: title, steps (max 5), formula (KaTeX string or null)
- compare: title, left {{label, points}}, right {{label, points}}
- statement: sentence and/or formula (one claim, no title)
- figure: title, figureId (e.g. "fig-1" from the list below), caption
  Never invent imageUrl. Only use figureId values from the allowlist.
- objectives: title, items (max 4 learning goals)
- definition: term, definition, example (optional)
- quote: quote, attribution (optional)
- timeline: title, events [{{label, detail}}] (max 5)
- prompt: question, hint (optional class discussion — not a graded quiz)
- do_now: prompt, timeSec (optional seconds for a warm-up)
- interactive: materialId (a mat-N id from the allowlist only), placement ("full" or "panel"), title (optional), caption (optional)
  Never invent a material id. Never paste HTML.

Rules:
- Slides requested: {'yes' if include_slides else 'no — return an empty slides array'}.
- If slides are on: produce exactly {slide_count} slides.
- Slide 1 should be layout "title". The last slide should be layout "statement".
- One idea per slide. Titles ≤ 8 words. Points/steps ≤ 14 words each.
- Neighboring slides should not share a layout (except a continued steps sequence).
- Do not paste textbook paragraphs onto slides. Compress each plan block into one claim.
- Put longer explanation in speakerNotes.
- Place a teaching material only when it teaches the current idea. Use at most two materials inside the requested slide count.
- Every pinned material in the allowlist must appear once as layout "interactive".

Good concept example:
{{"layout":"concept","title":"Energy grows with speed","points":["Mass is linear in Ek","Velocity is squared","Faster kicks hit harder"],"speakerNotes":"Ask which lever a striker should chase."}}

Good steps example:
{{"layout":"steps","title":"Penalty shot","steps":["Given m = 0.40 kg, v = 25 m/s","Square velocity","Multiply for Ek"],"formula":"E_k = \\\\tfrac{{1}}{{2}} m v^2","speakerNotes":"Pause before revealing the product."}}

Good compare example:
{{"layout":"compare","title":"Mass vs speed","left":{{"label":"Double mass","points":["Energy doubles"]}},"right":{{"label":"Double speed","points":["Energy quadruples"]}},"speakerNotes":"Leave this up while students discuss."}}

Bad example (do not do this): paste three sentences from the textbook excerpt into points.

Approved plan:
{plan_blocks}

Unit title: {grounding.get('unitTitle')}
Pages: {grounding.get('pageRangeLabel')}
Creative angle: {grounding.get('creativeAngle') or '(none)'}
Figures (use figureId only):
{figure_lines}
Teaching materials (use materialId mat-N only):
{material_catalog_lines(grounding)}
Excerpt:
{grounding.get('markdownExcerpt') or '(empty)'}
"""
    return with_teacher_instruction(prompt, instruction)
