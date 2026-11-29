from pydantic import ValidationError

from app.material_models import WidgetSource, mock_widget


def test_mock_widget_is_a_single_relative_script() -> None:
    source = mock_widget()
    assert source.kind == "simulation"
    assert source.style == "classroom"
    assert "addEventListener" in source.script
    assert "<script" not in source.markup
    assert "http" not in source.markup
    assert "http" not in source.script


def test_widget_source_rejects_an_external_url() -> None:
    try:
        WidgetSource.model_validate(
            {
                "name": "Broken",
                "description": "A widget that reaches the network.",
                "topics": ["speed"],
                "kind": "simulation",
                "style": "classroom",
                "language": "en",
                "markup": '<img src="https://cdn.example/a.png">',
                "script": "const n = 1;",
            }
        )
    except ValidationError as exc:
        assert "external URL" in str(exc)
    else:
        raise AssertionError("expected the external URL to fail")


def test_widget_source_rejects_an_inline_handler() -> None:
    try:
        WidgetSource.model_validate(
            {
                "name": "Broken",
                "description": "A widget with a click attribute.",
                "topics": [],
                "kind": "simulation",
                "style": "classroom",
                "language": "en",
                "markup": '<button type="button" onclick="go()">Go</button>',
                "script": "const n = 1;",
            }
        )
    except ValidationError as exc:
        assert "inline handler" in str(exc)
    else:
        raise AssertionError("expected the inline handler to fail")


def test_widget_source_rejects_a_3d_kind() -> None:
    try:
        WidgetSource.model_validate(
            {
                "name": "Broken",
                "description": "A model that is not a flat widget.",
                "topics": [],
                "kind": "model_3d",
                "style": "classroom",
                "language": "en",
                "markup": "<main></main>",
                "script": "const n = 1;",
            }
        )
    except ValidationError as exc:
        assert "kind" in str(exc)
    else:
        raise AssertionError("expected a 3D kind to fail")
