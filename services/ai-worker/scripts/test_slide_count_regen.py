"""Enqueue a materials regen with slideCount=6 and assert the deck grows."""

from __future__ import annotations

import json
import sys
import time
from typing import Any

import psycopg
from psycopg.rows import dict_row
from psycopg.types.json import Jsonb

DATABASE_URL = "postgresql://oku:oku@localhost:5432/oku"
TARGET_COUNT = 6


def main() -> int:
    with psycopg.connect(DATABASE_URL, row_factory=dict_row) as conn:
        with conn.cursor() as cur:
            cur.execute(
                """
                SELECT id, title, share_code, slides, deliverables, plan_blocks, stage
                FROM lessons
                WHERE COALESCE(jsonb_array_length(plan_blocks), 0) > 0
                  AND is_sample = false
                ORDER BY updated_at DESC
                LIMIT 1
                """
            )
            lesson = cur.fetchone()
            if not lesson:
                cur.execute(
                    """
                    SELECT id, title, share_code, slides, deliverables, plan_blocks, stage
                    FROM lessons
                    WHERE COALESCE(jsonb_array_length(plan_blocks), 0) > 0
                    ORDER BY updated_at DESC
                    LIMIT 1
                    """
                )
                lesson = cur.fetchone()
            if not lesson:
                print("FAIL: no lesson with a plan found")
                return 1

            lesson_id = lesson["id"]
            existing = list(lesson["slides"] or [])
            before = len(existing)
            print(f"lesson={lesson_id} title={lesson['title']!r} slides_before={before}")

            # Seed a short generated deck so regen must grow to TARGET_COUNT.
            seed = [
                {
                    "id": f"slide-{i}",
                    "layout": "concept" if i > 1 else "title",
                    "lessonNumber": 1,
                    "title": f"Seed {i}",
                    "points": [f"Point {i}"] if i > 1 else None,
                    "kicker": "" if i == 1 else None,
                    "lede": "Seed lede" if i == 1 else None,
                    "speakerNotes": "seed",
                    "source": "generated",
                }
                for i in range(1, 5)
            ]
            # Clean seed shapes for title vs concept
            seed[0] = {
                "id": "slide-1",
                "layout": "title",
                "lessonNumber": 1,
                "kicker": "",
                "title": "Seed title",
                "lede": "Seed lede",
                "speakerNotes": "seed",
                "source": "generated",
            }
            for i in range(1, 3):
                seed[i] = {
                    "id": f"slide-{i + 1}",
                    "layout": "concept",
                    "lessonNumber": 1,
                    "title": f"Seed {i + 1}",
                    "points": [f"Point {i + 1}"],
                    "speakerNotes": "seed",
                    "source": "generated",
                }
            seed[3] = {
                "id": "slide-4",
                "layout": "statement",
                "lessonNumber": 1,
                "sentence": "Seed close",
                "formula": None,
                "speakerNotes": "seed",
                "source": "generated",
            }

            deliverables = dict(lesson["deliverables"] or {})
            deliverables.update(
                {
                    "slides": True,
                    "kahootTest": False,
                    "homework": False,
                    "slideCount": TARGET_COUNT,
                }
            )

            cur.execute(
                """
                UPDATE lessons
                SET slides = %s,
                    deliverables = %s,
                    stage = 'studio',
                    updated_at = NOW()
                WHERE id = %s
                """,
                (Jsonb(seed), Jsonb(deliverables), lesson_id),
            )

            # Clear any queued/running jobs for this lesson.
            cur.execute(
                """
                UPDATE lesson_jobs
                SET status = 'failed',
                    error = 'superseded by slide-count test',
                    finished_at = NOW(),
                    updated_at = NOW()
                WHERE lesson_id = %s
                  AND status IN ('queued', 'running')
                """,
                (lesson_id,),
            )

            options: dict[str, Any] = {
                "rebuildSlides": True,
                "rebuildQuiz": False,
                "rebuildHomework": False,
                "slideCount": TARGET_COUNT,
                "quizCount": 4,
                "homeworkCount": 6,
                "replaceTeacherEdits": True,
            }
            cur.execute(
                """
                INSERT INTO lesson_jobs (lesson_id, kind, status, model, options)
                VALUES (%s, 'materials', 'queued', 'mock', %s)
                RETURNING id
                """,
                (lesson_id, Jsonb(options)),
            )
            job_id = cur.fetchone()["id"]
            conn.commit()
            print(f"queued job={job_id} options={json.dumps(options)}")

        deadline = time.time() + 60
        while time.time() < deadline:
            with conn.cursor() as cur:
                cur.execute(
                    "SELECT status, error FROM lesson_jobs WHERE id = %s",
                    (job_id,),
                )
                job = cur.fetchone()
                assert job is not None
                if job["status"] in ("done", "failed"):
                    cur.execute(
                        "SELECT jsonb_array_length(slides) AS n, slides FROM lessons WHERE id = %s",
                        (lesson_id,),
                    )
                    row = cur.fetchone()
                    assert row is not None
                    n = int(row["n"] or 0)
                    print(f"job_status={job['status']} slides_after={n} error={job['error']!r}")
                    if job["status"] != "done":
                        print("FAIL: job failed")
                        return 1
                    if n != TARGET_COUNT:
                        print(f"FAIL: expected {TARGET_COUNT} slides, got {n}")
                        return 1
                    print("PASS: regenerated deck has 6 slides")
                    return 0
            time.sleep(0.5)

        print("FAIL: timed out waiting for job")
        return 1


if __name__ == "__main__":
    sys.exit(main())
