from __future__ import annotations

from typing import Any
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb


def reclaim_stale_lesson_jobs(
    conn: psycopg.Connection,
    *,
    stale_after_sec: int = 600,
) -> int:
    """Re-queue materials/plan jobs left in `running` after a worker crash."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE lesson_jobs
            SET status = 'queued',
                error = COALESCE(error, 'requeued after stale running state'),
                started_at = NULL,
                updated_at = NOW()
            WHERE status = 'running'
              AND COALESCE(updated_at, started_at, created_at)
                  < NOW() - (%s * INTERVAL '1 second')
            RETURNING id
            """,
            (stale_after_sec,),
        )
        rows = cur.fetchall()
    conn.commit()
    return len(rows)


def claim_lesson_job(conn: psycopg.Connection) -> dict[str, Any] | None:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id
            FROM lesson_jobs
            WHERE status = 'queued'
            ORDER BY created_at ASC
            FOR UPDATE SKIP LOCKED
            LIMIT 1
            """
        )
        row = cur.fetchone()
        if not row:
            return None

        cur.execute(
            """
            UPDATE lesson_jobs
            SET status = 'running',
                started_at = COALESCE(started_at, NOW()),
                updated_at = NOW()
            WHERE id = %s
            RETURNING *
            """,
            (row["id"],),
        )
        job = cur.fetchone()
    conn.commit()
    return job


def get_lesson(conn: psycopg.Connection, lesson_id: UUID | str) -> dict[str, Any]:
    with conn.cursor() as cur:
        cur.execute("SELECT * FROM lessons WHERE id = %s", (lesson_id,))
        lesson = cur.fetchone()
        if not lesson:
            raise ValueError(f"lesson not found: {lesson_id}")
        return lesson


def list_include_as_slide_assets(
    conn: psycopg.Connection,
    *,
    lesson_id: UUID | str,
) -> list[dict[str, Any]]:
    """Teacher uploads flagged to appear as figure slides."""
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id, name, url
            FROM lesson_assets
            WHERE lesson_id = %s
              AND include_as_slide = TRUE
              AND url IS NOT NULL
            ORDER BY created_at ASC
            """,
            (lesson_id,),
        )
        return list(cur.fetchall())


def touch_lesson_job(conn: psycopg.Connection, *, job_id: UUID | str) -> None:
    """Bump updated_at so long LLM runs are not mistaken for crashed workers."""
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE lesson_jobs
            SET updated_at = NOW()
            WHERE id = %s AND status = 'running'
            """,
            (job_id,),
        )
    conn.commit()


def finish_lesson_job(
    conn: psycopg.Connection,
    *,
    job_id: UUID | str,
    status: str,
    error: str | None = None,
    model: str | None = None,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE lesson_jobs
            SET status = %s,
                error = %s,
                model = COALESCE(%s, model),
                finished_at = NOW(),
                updated_at = NOW()
            WHERE id = %s
            """,
            (status, error, model, job_id),
        )
    conn.commit()


def write_plan(
    conn: psycopg.Connection,
    *,
    lesson_id: UUID | str,
    title: str,
    plan_blocks: list[dict[str, Any]],
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE lessons
            SET title = %s,
                plan_blocks = %s,
                stage = 'review_plan',
                updated_at = NOW()
            WHERE id = %s
            """,
            (title, Jsonb(plan_blocks), lesson_id),
        )
    conn.commit()


def _is_teacher_slide(slide: dict[str, Any]) -> bool:
    source = slide.get("source")
    if source == "teacher":
        return True
    if source == "generated":
        return False
    sid = str(slide.get("id") or "")
    # Generated decks use short ids (slide-1). Teacher blanks use slide-<Date.now()>.
    if sid.startswith("slide-up-") or sid.startswith("slide-asset-"):
        return True
    if sid.startswith("slide-"):
        suffix = sid[6:]
        return suffix.isdigit() and len(suffix) >= 10
    return False


def merge_slides_preserving_teacher(
    existing: list[dict[str, Any]],
    generated: list[dict[str, Any]],
    *,
    replace_teacher: bool,
) -> list[dict[str, Any]]:
    """Replace generated slides; keep teacher slides in their previous order."""
    stamped = [
        {
            **slide,
            "source": "teacher" if slide.get("layout") == "interactive" else "generated",
        }
        for slide in generated
    ]
    if replace_teacher or not existing:
        return stamped

    new_iter = iter(stamped)
    result: list[dict[str, Any]] = []
    for slide in existing:
        if _is_teacher_slide(slide):
            result.append({**slide, "source": "teacher"})
            continue
        try:
            result.append(next(new_iter))
        except StopIteration:
            pass
    for leftover in new_iter:
        result.append(leftover)
    return result


def write_materials(
    conn: psycopg.Connection,
    *,
    lesson_id: UUID | str,
    slides: list[dict[str, Any]] | None,
    live_questions: list[dict[str, Any]] | None,
    homework_questions: list[dict[str, Any]] | None,
    replace_teacher: bool = True,
) -> None:
    """
    Write materials. Pass None for a section to leave it untouched.
    When replace_teacher is False, teacher-sourced quiz rows and slides are kept.
    """
    with conn.cursor() as cur:
        if slides is not None:
            cur.execute(
                """
                UPDATE lessons
                SET slides = %s,
                    homework = '[]'::jsonb,
                    stage = 'studio',
                    updated_at = NOW()
                WHERE id = %s
                """,
                (Jsonb(slides), lesson_id),
            )
        else:
            cur.execute(
                """
                UPDATE lessons
                SET stage = 'studio',
                    updated_at = NOW()
                WHERE id = %s
                """,
                (lesson_id,),
            )

        def replace_placement(
            questions: list[dict[str, Any]] | None,
            placement: str,
        ) -> None:
            if questions is None:
                return
            if replace_teacher:
                cur.execute(
                    "DELETE FROM quiz_questions WHERE lesson_id = %s AND placement = %s",
                    (lesson_id, placement),
                )
                start_index = 0
            else:
                cur.execute(
                    """
                    DELETE FROM quiz_questions
                    WHERE lesson_id = %s
                      AND placement = %s
                      AND source = 'generated'
                    """,
                    (lesson_id, placement),
                )
                cur.execute(
                    """
                    SELECT COALESCE(MAX(order_index), -1) AS max_idx
                    FROM quiz_questions
                    WHERE lesson_id = %s AND placement = %s
                    """,
                    (lesson_id, placement),
                )
                row = cur.fetchone()
                start_index = int(row["max_idx"]) + 1 if row else 0

            for offset, question in enumerate(questions):
                cur.execute(
                    """
                    INSERT INTO quiz_questions (
                        lesson_id, order_index, placement, kind, prompt, scenario_note,
                        require_explanation, spec, answer_key, explanation,
                        time_limit_sec, points, concept_id, source
                    )
                    VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, NULL, 'generated')
                    """,
                    (
                        lesson_id,
                        start_index + offset,
                        placement,
                        question["kind"],
                        question["prompt"],
                        question.get("scenarioNote"),
                        bool(question.get("requireExplanation")),
                        Jsonb(question.get("spec") or {}),
                        Jsonb(question.get("answerKey") or {}),
                        question.get("explanation") or "",
                        int(question.get("timeLimitSec") or 20),
                        int(question.get("points") or 1000),
                    ),
                )

        replace_placement(live_questions, "live")
        replace_placement(homework_questions, "homework")
    conn.commit()


def mark_lesson_failed(conn: psycopg.Connection, *, lesson_id: UUID | str) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE lessons
            SET stage = 'failed',
                updated_at = NOW()
            WHERE id = %s
            """,
            (lesson_id,),
        )
    conn.commit()
