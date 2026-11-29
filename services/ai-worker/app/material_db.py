from __future__ import annotations

from typing import Any
from uuid import UUID

import psycopg
from psycopg.types.json import Jsonb


def reclaim_stale_material_jobs(
    conn: psycopg.Connection,
    *,
    stale_after_sec: int = 600,
) -> int:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE material_jobs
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


def claim_material_job(conn: psycopg.Connection) -> dict[str, Any] | None:
    with conn.cursor() as cur:
        cur.execute(
            """
            SELECT id
            FROM material_jobs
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
            UPDATE material_jobs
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


def finish_material_job(
    conn: psycopg.Connection,
    *,
    job_id: UUID | str,
    status: str,
    error: str | None = None,
    model: str | None = None,
    result: dict[str, Any] | None = None,
) -> None:
    with conn.cursor() as cur:
        cur.execute(
            """
            UPDATE material_jobs
            SET status = %s,
                error = %s,
                model = COALESCE(%s, model),
                result = COALESCE(%s, result),
                finished_at = NOW(),
                updated_at = NOW()
            WHERE id = %s
            """,
            (status, error, model, Jsonb(result) if result is not None else None, job_id),
        )
    conn.commit()
