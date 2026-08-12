"""
test_providers.py
=================
Tests for OllamaProvider, GeminiProvider, fallback behaviour,
and both-unavailable error handling.

All network-dependent tests are mocked so they pass without a live
Ollama or Gemini connection.
"""
import os
import sys
import queue
import threading
from unittest.mock import MagicMock, patch

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import pytest
from services.inference import (
    GeminiProvider,
    OllamaProvider,
    SimulatedInferenceService,
)


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def _make_ollama_response(text: str):
    """Return a mock Ollama chat response object."""
    msg = MagicMock()
    msg.content = text
    resp = MagicMock()
    resp.message = msg
    return resp


def _make_gemini_response(text: str):
    """Return a mock Gemini generate_content response object."""
    resp = MagicMock()
    resp.text = text
    return resp


# ---------------------------------------------------------------------------
# OllamaProvider tests
# ---------------------------------------------------------------------------

class TestOllamaProvider:

    def test_ollama_success(self):
        """OllamaProvider returns real text when Ollama is reachable and responds."""
        provider = OllamaProvider()

        with patch("services.inference._is_ollama_reachable", return_value=True), \
             patch("services.inference.chat", return_value=_make_ollama_response("Hello from Ollama")):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert "Hello from Ollama" in result

    def test_ollama_unreachable_falls_back_to_gemini(self):
        """When Ollama is unreachable, OllamaProvider falls back to GeminiProvider."""
        fallback = MagicMock()
        fallback.generate_response.return_value = "Gemini fallback response"

        provider = OllamaProvider(fallback_provider=fallback)

        with patch("services.inference._is_ollama_reachable", return_value=False):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        fallback.generate_response.assert_called_once()
        assert result == "Gemini fallback response"

    def test_ollama_api_error_falls_back_to_gemini(self):
        """When Ollama.chat() raises an exception, OllamaProvider falls back to GeminiProvider."""
        fallback = MagicMock()
        fallback.generate_response.return_value = "Gemini fallback after Ollama error"

        provider = OllamaProvider(fallback_provider=fallback)

        with patch("services.inference._is_ollama_reachable", return_value=True), \
             patch("services.inference.chat", side_effect=RuntimeError("Connection refused")):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert result == "Gemini fallback after Ollama error"

    def test_ollama_no_fallback_returns_error_string(self):
        """When Ollama is unreachable and there is no fallback, returns structured error string."""
        provider = OllamaProvider(fallback_provider=None)

        with patch("services.inference._is_ollama_reachable", return_value=False):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert isinstance(result, str)
        assert "Ollama" in result
        assert not result.startswith("Traceback")  # No stack traces exposed

    def test_ollama_timeout_falls_back_to_gemini(self):
        """When Ollama hangs past the 45s timeout, fall back to Gemini (simulated with 0.01s timeout)."""
        fallback = MagicMock()
        fallback.generate_response.return_value = "Gemini after timeout"

        provider = OllamaProvider(fallback_provider=fallback)

        # Simulate a hanging Ollama by patching queue.Queue.get to raise Empty immediately
        with patch("services.inference._is_ollama_reachable", return_value=True), \
             patch("services.inference.chat", side_effect=lambda **kw: threading.Event().wait(60)):
            # Monkey-patch the timeout constant directly via the queue timeout
            import services.inference as inf_module
            original_timeout = None

            # Inject a very short timeout: use queue.Empty directly
            def _raise_empty(*args, **kwargs):
                raise queue.Empty()

            with patch.object(queue.Queue, "get", side_effect=_raise_empty):
                result = provider.generate_response(prompt="Hello", task="Conversation")

        fallback.generate_response.assert_called_once()
        assert result == "Gemini after timeout"

    def test_ollama_stream_success(self):
        """OllamaProvider yields tokens when Ollama is reachable."""
        provider = OllamaProvider()

        chunk1 = MagicMock()
        chunk1.message.content = "Hello"
        chunk2 = MagicMock()
        chunk2.message.content = " World"

        with patch("services.inference._is_ollama_reachable", return_value=True), \
             patch("services.inference.chat", return_value=iter([chunk1, chunk2])):
            tokens = list(provider.generate_response_stream(prompt="Hello", task="Conversation"))

        assert "".join(tokens) == "Hello World"

    def test_ollama_stream_fallback_on_error(self):
        """OllamaProvider stream falls back to Gemini stream on exception."""
        fallback = MagicMock()
        fallback.generate_response_stream.return_value = iter(["Gemini stream fallback"])

        provider = OllamaProvider(fallback_provider=fallback)

        with patch("services.inference._is_ollama_reachable", return_value=True), \
             patch("services.inference.chat", side_effect=RuntimeError("oops")):
            tokens = list(provider.generate_response_stream(prompt="Hello", task="Conversation"))

        assert "Gemini stream fallback" in "".join(tokens)


# ---------------------------------------------------------------------------
# GeminiProvider tests
# ---------------------------------------------------------------------------

class TestGeminiProvider:

    def test_gemini_success(self):
        """GeminiProvider returns text when Gemini API responds successfully."""
        provider = GeminiProvider()

        mock_client = MagicMock()
        mock_client.models.generate_content.return_value = _make_gemini_response("Hello from Gemini")

        with patch.object(provider, "_get_client", return_value=mock_client):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert "Hello from Gemini" in result

    def test_gemini_no_api_key_returns_error(self):
        """GeminiProvider returns error string when GEMINI_API_KEY is not set."""
        provider = GeminiProvider(fallback_provider=None)

        with patch.dict(os.environ, {}, clear=True):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert isinstance(result, str)
        assert not result.startswith("Traceback")  # No stack trace

    def test_gemini_api_error_falls_back_to_ollama(self):
        """When Gemini API raises an error, GeminiProvider falls back to OllamaProvider."""
        fallback = MagicMock()
        fallback.generate_response.return_value = "Ollama fallback after Gemini error"

        provider = GeminiProvider(fallback_provider=fallback)

        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = RuntimeError("Quota exceeded")

        with patch.object(provider, "_get_client", return_value=mock_client):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert result == "Ollama fallback after Gemini error"

    def test_gemini_timeout_falls_back_to_ollama(self):
        """When Gemini times out, GeminiProvider falls back to OllamaProvider."""
        fallback = MagicMock()
        fallback.generate_response.return_value = "Ollama after Gemini timeout"

        provider = GeminiProvider(fallback_provider=fallback)

        def _raise_empty(*args, **kwargs):
            raise queue.Empty()

        with patch.object(queue.Queue, "get", side_effect=_raise_empty):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        fallback.generate_response.assert_called_once()
        assert result == "Ollama after Gemini timeout"

    def test_gemini_no_fallback_error_string(self):
        """When Gemini fails and there is no fallback, returns structured error string."""
        provider = GeminiProvider(fallback_provider=None)

        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = RuntimeError("Network error")

        with patch.object(provider, "_get_client", return_value=mock_client):
            result = provider.generate_response(prompt="Hello", task="Conversation")

        assert isinstance(result, str)
        assert not result.startswith("Traceback")

    def test_gemini_multi_turn_history_uses_structured_format(self):
        """GeminiProvider builds structured Gemini contents list, not a flat string."""
        provider = GeminiProvider()

        captured_contents = []

        def _capture_call(**kwargs):
            captured_contents.append(kwargs.get("contents"))
            return _make_gemini_response("OK")

        mock_client = MagicMock()
        mock_client.models.generate_content.side_effect = lambda model, contents, **kwargs: (
            captured_contents.append(contents) or _make_gemini_response("OK")
        )

        messages = [
            {"role": "user", "content": "What is Python?"},
            {"role": "assistant", "content": "Python is a programming language."},
            {"role": "user", "content": "Give me an example."},
        ]

        with patch.object(provider, "_get_client", return_value=mock_client):
            result = provider.generate_response(
                prompt="Give me an example.", task="Coding", messages=messages
            )

        # Verify structured contents was passed (list format, not flat string)
        assert len(captured_contents) == 1
        contents = captured_contents[0]
        assert isinstance(contents, list), "Contents must be a list for multi-turn Gemini API"
        # Each element should have 'role' and 'parts' keys
        for item in contents:
            assert getattr(item, "role", None) is not None or "role" in item
            assert getattr(item, "parts", None) is not None or "parts" in item


# ---------------------------------------------------------------------------
# Both providers unavailable
# ---------------------------------------------------------------------------

class TestBothProvidersUnavailable:

    def test_both_unavailable_returns_error_string_not_traceback(self):
        """When both Ollama and Gemini fail, the system returns a user-facing error, never a traceback."""
        service = SimulatedInferenceService()

        # Disable fallbacks to simulate complete outage
        service.ollama_provider._fallback_provider = None
        service.gemini_provider._fallback_provider = None

        with patch("services.inference._is_ollama_reachable", return_value=False):
            result = service.generate_response(
                prompt="Explain quantum computing",
                task="Reasoning",
                selected_model="Ollama (Local)",
            )

        assert isinstance(result["text"], str)
        assert not result["text"].startswith("Traceback")
        assert "Ollama" in result["text"] or "Error" in result["text"]


# ---------------------------------------------------------------------------
# SimulatedInferenceService routing
# ---------------------------------------------------------------------------

class TestInferenceServiceRouting:

    def test_routes_local_model_to_ollama(self):
        """SimulatedInferenceService routes 'Ollama (Local)' to OllamaProvider."""
        service = SimulatedInferenceService()
        provider = service._select_provider("Ollama (Local)")
        assert provider is service.ollama_provider

    def test_routes_gemini_model_to_gemini(self):
        """SimulatedInferenceService routes 'Gemini (Cloud)' to GeminiProvider."""
        service = SimulatedInferenceService()
        provider = service._select_provider("Gemini (Cloud)")
        assert provider is service.gemini_provider

    def test_routes_cloud_keyword_to_gemini(self):
        """SimulatedInferenceService routes model name containing 'cloud' to GeminiProvider."""
        service = SimulatedInferenceService()
        provider = service._select_provider("some-cloud-model")
        assert provider is service.gemini_provider
