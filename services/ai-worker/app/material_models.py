from __future__ import annotations

import re

from pydantic import BaseModel, model_validator

_UNSAFE = re.compile(
    r"https?:|javascript:|data:text|<script\b|<style\b|<link\b|<iframe\b|"
    r"<object\b|<embed\b|<form\b|</(?:html|body|head)\b|<(?:html|body|head)\b|"
    r"@import|\son[a-z]+\s*=",
    re.IGNORECASE,
)

_MAX_BYTES = 150 * 1024


_KINDS = {"simulation", "diagram", "animation", "game"}
_STYLES = {"classroom", "lab"}
_LANGUAGES = {"ky", "ru", "en"}


class WidgetSource(BaseModel):
    name: str
    description: str
    topics: list[str]
    kind: str
    style: str
    language: str
    grade: int | None = None
    markup: str
    script: str

    @model_validator(mode="after")
    def reject_unsafe_source(self) -> WidgetSource:
        markup = self.markup.strip()
        script = self.script.strip()
        if not markup or not script:
            raise ValueError("widget markup and script are required")
        if _UNSAFE.search(markup) or _UNSAFE.search(script):
            raise ValueError("widget source has an external URL or an inline handler")
        if len(markup.encode()) + len(script.encode()) > _MAX_BYTES:
            raise ValueError("widget source is too large")
        name = self.name.strip()
        description = self.description.strip()
        if not name or len(name) > 80:
            raise ValueError("widget name is missing or too long")
        if not description or len(description) > 500:
            raise ValueError("widget description is missing or too long")
        self.markup = markup
        self.script = script
        self.name = name
        self.description = description
        self.topics = [topic.strip() for topic in self.topics if topic.strip()][:8]
        if self.kind not in _KINDS:
            raise ValueError("widget kind must be simulation, diagram, animation, or game")
        if self.style not in _STYLES:
            raise ValueError("widget style must be classroom or lab")
        if self.language not in _LANGUAGES:
            raise ValueError("widget language must be ky, ru, or en")
        if self.grade is not None and (self.grade < 1 or self.grade > 12):
            raise ValueError("widget grade must be from 1 to 12")
        return self


def mock_widget() -> WidgetSource:
    return WidgetSource(
        name="Speed and energy",
        description="Move the slider and watch the number grow.",
        topics=["speed"],
        kind="simulation",
        style="classroom",
        language="en",
        grade=9,
        markup=(
            "<main><p id=\"readout\">0</p>"
            "<label>Speed <input id=\"speed\" type=\"range\" min=\"0\" max=\"10\" value=\"0\"></label>"
            "<button type=\"button\" id=\"reset\">Reset</button></main>"
        ),
        script=(
            'const speed = document.getElementById("speed");'
            'const readout = document.getElementById("readout");'
            'const reset = document.getElementById("reset");'
            "const render = () => { readout.textContent = speed.value; };"
            'speed.addEventListener("input", render);'
            'reset.addEventListener("click", () => { speed.value = "0"; render(); });'
            "render();"
        ),
    )
