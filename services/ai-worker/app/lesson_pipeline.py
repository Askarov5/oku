from __future__ import annotations

import asyncio
import logging
from typing import Any

from app import db as dbmod
from app import lesson_db
from app.config import settings
from app.lesson_llm import (
    generate_validated,
    mock_materials,
    mock_plan,
    resolve_lesson_model,
)
from app.lesson_models import LessonMaterialsPayload, LessonPlanPayload
from app.lesson_prompts import materials_prompt, plan_prompt
from app.quiz_generate import generate_homework_set, generate_live_set

logger = logging.getLogger("oku.worker.lesson")


class LessonPipeline:
    async def poll_forever(self) -> None:
        while True:
            try:
                processed = await asyncio.to_thread(self.process_one_job)
                if not processed:
                    await asyncio.sleep(settings.worker_poll_interval_sec)
            except Exception:
                logger.exception("lesson worker loop failure")
                await asyncio.sleep(settings.worker_poll_interval_sec)

    def process_one_job(self) -> bool:
        with dbmod.connect() as conn:
            reclaimed = lesson_db.reclaim_stale_lesson_jobs(conn)
            if reclaimed:
                logger.warning("requeued %s stale lesson job(s)", reclaimed)
            job = lesson_db.claim_lesson_job(conn)
            if not job:
                return False
            lesson = lesson_db.get_lesson(conn, job["lesson_id"])
            # Per-job model (generate dialog) overrides the global setting.
            saved_model = job.get("model") or resolve_lesson_model(conn)

        # LLM work runs without holding the claim connection open.
        try:
            if job["kind"] == "plan":
                self._run_plan(job=job, lesson=lesson, saved_model=saved_model)
            else:
                self._run_materials(job=job, lesson=lesson, saved_model=saved_model)
        except Exception as exc:
            logger.exception("lesson job %s failed", job["id"])
            detail = str(exc)[:500]
            with dbmod.connect() as conn:
                lesson_db.finish_lesson_job(
                    conn,
                    job_id=job["id"],
                    status="failed",
                    error=detail,
                )
                lesson_db.mark_lesson_failed(conn, lesson_id=job["lesson_id"])
        return True

    def _run_plan(
        self,
        *,
        job: dict[str, Any],
        lesson: dict[str, Any],
        saved_model: Any,
    ) -> None:
        grounding = lesson.get("grounding") or {}
        instruction = str(job.get("instruction") or "")
        payload, model = generate_validated(
            prompt=plan_prompt(grounding, instruction=instruction),
            model_cls=LessonPlanPayload,
            saved_model=saved_model,
            mock_factory=lambda: mock_plan(grounding),
        )
        with dbmod.connect() as conn:
            lesson_db.write_plan(
                conn,
                lesson_id=lesson["id"],
                title=payload.title,
                plan_blocks=[block.model_dump() for block in payload.planBlocks],
            )
            lesson_db.finish_lesson_job(
                conn,
                job_id=job["id"],
                status="done",
                model=model,
            )

    def _run_materials(
        self,
        *,
        job: dict[str, Any],
        lesson: dict[str, Any],
        saved_model: Any,
    ) -> None:
        from app.lesson_prompts import (
            resolve_homework_count,
            resolve_quiz_count,
            resolve_slide_count,
        )

        from app.slide_normalize import (
            build_figure_allowlist,
            insert_omitted_material_pins,
            normalize_deck,
            _material_index,
        )

        grounding = lesson.get("grounding") or {}
        plan_blocks = lesson.get("plan_blocks") or []
        deliverables = dict(
            lesson.get("deliverables")
            or {
                "slides": True,
                "kahootTest": True,
                "homework": True,
            }
        )
        job_options = job.get("options") or {}
        if not isinstance(job_options, dict):
            job_options = {}

        # Job options override deliverable counts for this run.
        if isinstance(job_options.get("slideCount"), (int, float)):
            deliverables["slideCount"] = int(job_options["slideCount"])
        if isinstance(job_options.get("quizCount"), (int, float)):
            deliverables["quizCount"] = int(job_options["quizCount"])
        if isinstance(job_options.get("homeworkCount"), (int, float)):
            deliverables["homeworkCount"] = int(job_options["homeworkCount"])

        rebuild_slides = bool(job_options.get("rebuildSlides", True)) and bool(
            deliverables.get("slides")
        )
        rebuild_quiz = bool(job_options.get("rebuildQuiz", True)) and bool(
            deliverables.get("kahootTest")
        )
        rebuild_homework = bool(job_options.get("rebuildHomework", True)) and bool(
            deliverables.get("homework")
        )
        # First-time materials (no options) replace everything.
        replace_teacher = bool(
            job_options.get("replaceTeacherEdits", not bool(job_options))
        )

        share_code = lesson["share_code"]
        slide_count = resolve_slide_count(deliverables)
        quiz_count = resolve_quiz_count(deliverables)
        homework_count = resolve_homework_count(deliverables)

        with dbmod.connect() as conn:
            include_assets = lesson_db.list_include_as_slide_assets(
                conn, lesson_id=lesson["id"]
            )

        instruction = str(job.get("instruction") or "")

        # Prompt only asks for sections that will be rebuilt.
        prompt_deliverables = {
            **deliverables,
            "slides": rebuild_slides,
            "kahootTest": rebuild_quiz,
            "homework": rebuild_homework,
        }

        def factory() -> LessonMaterialsPayload:
            return mock_materials(
                grounding, plan_blocks, prompt_deliverables, share_code
            )

        base_prompt = materials_prompt(
            grounding,
            plan_blocks,
            prompt_deliverables,
            share_code,
            instruction=instruction,
        )
        # Quiz generation rejects short arrays; slides used to only truncate,
        # so a model that echoed the old deck length left regenerate stuck.
        payload: LessonMaterialsPayload | None = None
        model = ""
        for attempt in range(2):
            attempt_prompt = base_prompt
            if attempt > 0 and rebuild_slides:
                attempt_prompt = (
                    f"{base_prompt}\n\nPrevious answer had the wrong slide count. "
                    f"Return a slides array with exactly {slide_count} items."
                )
            payload, model = generate_validated(
                prompt=attempt_prompt,
                model_cls=LessonMaterialsPayload,
                saved_model=saved_model,
                mock_factory=factory,
            )
            if not rebuild_slides or len(payload.slides) >= slide_count:
                break
            logger.warning(
                "materials under-delivered slides (%s < %s); retrying",
                len(payload.slides),
                slide_count,
            )
        assert payload is not None

        existing_slides = list(lesson.get("slides") or [])
        slides_out: list[dict[str, Any]] | None = None
        if rebuild_slides:
            raw_slides = [slide.model_dump() for slide in payload.slides]
            figures = build_figure_allowlist(list(grounding.get("figures") or []))
            material_cards = list(grounding.get("materials") or [])
            generated = normalize_deck(
                raw_slides,
                slide_count=slide_count,
                clamp_copy=True,
                figures=figures,
                materials=_material_index(material_cards),
                lesson_title=str(
                    lesson.get("title") or grounding.get("unitTitle") or "Lesson"
                ),
                include_as_slide_assets=[
                    {
                        "id": str(asset["id"]),
                        "url": asset["url"],
                        "name": asset.get("name") or "Upload",
                    }
                    for asset in include_assets
                ]
                if replace_teacher or not existing_slides
                else [],
            )
            if len([s for s in generated if not str(s.get("id", "")).startswith("slide-asset-")]) < slide_count:
                logger.warning(
                    "normalized deck still short (%s < %s) after retry",
                    len(generated),
                    slide_count,
                )
            if not replace_teacher:
                kept_ids = {
                    str(slide.get("id"))
                    for slide in existing_slides
                    if slide.get("layout") == "interactive"
                }
                generated = [
                    slide
                    for slide in generated
                    if str(slide.get("id")) not in kept_ids
                ]
            slides_out = lesson_db.merge_slides_preserving_teacher(
                existing_slides,
                generated,
                replace_teacher=replace_teacher,
            )
            # replaceTeacherEdits drops bank slides already in the deck.
            # A first generation still has to place every pin the model omitted.
            if not replace_teacher or not existing_slides:
                slides_out = insert_omitted_material_pins(slides_out, material_cards)

        with dbmod.connect() as conn:
            lesson_db.touch_lesson_job(conn, job_id=job["id"])

        live_questions: list[dict[str, Any]] | None = None
        homework_questions: list[dict[str, Any]] | None = None
        if rebuild_quiz:
            live_questions = [
                item.to_storage()
                for item in generate_live_set(
                    grounding,
                    count=quiz_count,
                    saved_model=saved_model,
                    plan_blocks=plan_blocks,
                )
            ]
            with dbmod.connect() as conn:
                lesson_db.touch_lesson_job(conn, job_id=job["id"])
        if rebuild_homework:
            homework_questions = [
                item.to_storage()
                for item in generate_homework_set(
                    grounding,
                    count=homework_count,
                    saved_model=saved_model,
                    plan_blocks=plan_blocks,
                )
            ]
            with dbmod.connect() as conn:
                lesson_db.touch_lesson_job(conn, job_id=job["id"])

        with dbmod.connect() as conn:
            lesson_db.write_materials(
                conn,
                lesson_id=lesson["id"],
                slides=slides_out,
                live_questions=live_questions,
                homework_questions=homework_questions,
                replace_teacher=replace_teacher,
            )
            lesson_db.finish_lesson_job(
                conn,
                job_id=job["id"],
                status="done",
                model=model,
            )
