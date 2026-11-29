from __future__ import annotations

from pydantic import BaseModel, Field, field_validator

from app.slide_models import (
    CompareColumnModel,
    CompareSlideModel,
    ConceptSlideModel,
    FigureSlideDraft,
    LessonMaterialsPayload,
    StatementSlideModel,
    StepsSlideModel,
    TeachingSlideModel,
    TitleSlideModel,
)

__all__ = [
    "PlanBlockModel",
    "LessonPlanPayload",
    "LessonMaterialsPayload",
    "TeachingSlideModel",
    "TitleSlideModel",
    "ConceptSlideModel",
    "StepsSlideModel",
    "CompareSlideModel",
    "CompareColumnModel",
    "StatementSlideModel",
    "FigureSlideDraft",
]


class PlanBlockModel(BaseModel):
    id: str
    lessonNumber: int = Field(ge=1)
    title: str
    minutes: int = Field(ge=1, le=90)
    pageRef: str | None = None
    explanation: str
    teacherNote: str = ""


class LessonPlanPayload(BaseModel):
    title: str
    planBlocks: list[PlanBlockModel]

    @field_validator("planBlocks")
    @classmethod
    def at_least_one(cls, value: list[PlanBlockModel]) -> list[PlanBlockModel]:
        if not value:
            raise ValueError("planBlocks must not be empty")
        return value
