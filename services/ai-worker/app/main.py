from __future__ import annotations

import asyncio
import logging
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.config import settings
from app.lesson_pipeline import LessonPipeline
from app.llm import model_name
from app.material_pipeline import MaterialPipeline
from app.pipeline import IngestionPipeline

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("oku.worker")


@asynccontextmanager
async def lifespan(app: FastAPI):
    pipeline = IngestionPipeline()
    lesson_pipeline = LessonPipeline()
    material_pipeline = MaterialPipeline()
    task = asyncio.create_task(pipeline.poll_forever())
    lesson_task = asyncio.create_task(lesson_pipeline.poll_forever())
    material_task = asyncio.create_task(material_pipeline.poll_forever())
    app.state.pipeline = pipeline
    app.state.lesson_pipeline = lesson_pipeline
    app.state.material_pipeline = material_pipeline
    logger.info(
        # The model an admin saves in the web app takes precedence, job by job.
        "ai-worker started default_model=%s pages_at_once=%s poll=%ss",
        model_name(),
        settings.ingest_page_concurrency,
        settings.worker_poll_interval_sec,
    )
    try:
        yield
    finally:
        task.cancel()
        lesson_task.cancel()
        material_task.cancel()
        for pending in (task, lesson_task, material_task):
            try:
                await pending
            except asyncio.CancelledError:
                pass


app = FastAPI(title="oku ai-worker", version="0.1.0", lifespan=lifespan)


@app.get("/health")
async def health() -> dict[str, str]:
    return {"status": "ok"}
