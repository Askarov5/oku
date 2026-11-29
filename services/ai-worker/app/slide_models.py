from __future__ import annotations

from typing import Annotated, Literal, Union

from pydantic import BaseModel, Field, field_validator


class CompareColumnModel(BaseModel):
    label: str = ""
    points: list[str] = Field(default_factory=list)


class TimelineEventModel(BaseModel):
    label: str = ""
    detail: str = ""


class SlideBase(BaseModel):
    id: str
    lessonNumber: int = Field(ge=1, default=1)
    pageRef: str | None = None
    speakerNotes: str = ""


class TitleSlideModel(SlideBase):
    layout: Literal["title"]
    kicker: str = ""
    title: str
    lede: str = ""


class ConceptSlideModel(SlideBase):
    layout: Literal["concept"]
    title: str
    points: list[str] = Field(default_factory=list)


class StepsSlideModel(SlideBase):
    layout: Literal["steps"]
    title: str
    steps: list[str] = Field(default_factory=list)
    formula: str | None = None


class CompareSlideModel(SlideBase):
    layout: Literal["compare"]
    title: str
    left: CompareColumnModel = Field(default_factory=CompareColumnModel)
    right: CompareColumnModel = Field(default_factory=CompareColumnModel)


class StatementSlideModel(SlideBase):
    layout: Literal["statement"]
    sentence: str | None = None
    formula: str | None = None


class FigureSlideDraft(SlideBase):
    """LLM may emit figureId; normalize_deck resolves imageUrl."""

    layout: Literal["figure"]
    title: str
    imageUrl: str | None = None
    caption: str = ""
    figureId: str | None = None


class ObjectivesSlideModel(SlideBase):
    layout: Literal["objectives"]
    title: str
    items: list[str] = Field(default_factory=list)


class DefinitionSlideModel(SlideBase):
    layout: Literal["definition"]
    term: str
    definition: str = ""
    example: str | None = None


class QuoteSlideModel(SlideBase):
    layout: Literal["quote"]
    quote: str
    attribution: str | None = None


class TimelineSlideModel(SlideBase):
    layout: Literal["timeline"]
    title: str
    events: list[TimelineEventModel] = Field(default_factory=list)


class PromptSlideModel(SlideBase):
    layout: Literal["prompt"]
    question: str
    hint: str | None = None


class DoNowSlideModel(SlideBase):
    layout: Literal["do_now"]
    prompt: str
    timeSec: int | None = None


class InteractiveSlideDraft(SlideBase):
    """Model cites mat-N. The normalizer resolves materialId and version."""

    layout: Literal["interactive"]
    materialId: str
    version: int | None = None
    placement: Literal["full", "panel"] = "full"
    title: str = ""
    caption: str | None = None


TeachingSlideModel = Annotated[
    Union[
        TitleSlideModel,
        ConceptSlideModel,
        StepsSlideModel,
        CompareSlideModel,
        StatementSlideModel,
        FigureSlideDraft,
        ObjectivesSlideModel,
        DefinitionSlideModel,
        QuoteSlideModel,
        TimelineSlideModel,
        PromptSlideModel,
        DoNowSlideModel,
        InteractiveSlideDraft,
    ],
    Field(discriminator="layout"),
]


class LessonMaterialsPayload(BaseModel):
    """Slides only. Quiz items come from quiz_generate."""

    slides: list[TeachingSlideModel] = Field(default_factory=list)

    @field_validator("slides")
    @classmethod
    def drop_empty(cls, value: list[TeachingSlideModel]) -> list[TeachingSlideModel]:
        return value
