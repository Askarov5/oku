from __future__ import annotations

import asyncio
import logging
from typing import Any

from app import db as dbmod
from app import material_db
from app.config import settings
from app.lesson_llm import generate_validated
from app.material_models import WidgetSource, mock_widget

logger = logging.getLogger("oku.worker.material")


class MaterialPipeline:
    async def poll_forever(self) -> None:
        while True:
            try:
                processed = await asyncio.to_thread(self.process_one_job)
                if not processed:
                    await asyncio.sleep(settings.worker_poll_interval_sec)
            except Exception:
                logger.exception("material worker loop failure")
                await asyncio.sleep(settings.worker_poll_interval_sec)

    def process_one_job(self) -> bool:
        with dbmod.connect() as conn:
            reclaimed = material_db.reclaim_stale_material_jobs(conn)
            if reclaimed:
                logger.warning("requeued %s stale material job(s)", reclaimed)
            job = material_db.claim_material_job(conn)
            if not job:
                return False

        try:
            payload, model = generate_validated(
                prompt=str(job.get("prompt") or ""),
                model_cls=WidgetSource,
                saved_model=job.get("model"),
                mock_factory=mock_widget,
            )
        except Exception as exc:
            logger.exception("material job %s failed", job["id"])
            with dbmod.connect() as conn:
                material_db.finish_material_job(
                    conn,
                    job_id=job["id"],
                    status="failed",
                    error=str(exc)[:500],
                )
            return True

        result: dict[str, Any] = payload.model_dump()
        with dbmod.connect() as conn:
            material_db.finish_material_job(
                conn,
                job_id=job["id"],
                status="done",
                model=model,
                result=result,
            )
        return True
