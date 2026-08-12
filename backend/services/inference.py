from __future__ import annotations

import os
import queue
import socket
import threading
import time
from typing import Any, Dict, List, Optional, Protocol

from dotenv import load_dotenv
from google import genai
from ollama import chat

from polycore.models import GEMINI_CLOUD_MODEL, OLLAMA_LOCAL_MODEL
from polycore.utils import get_logger

load_dotenv()

logger = get_logger("inference_service")


def _is_ollama_reachable(host: str = "127.0.0.1", port: int = 11434, timeout: float = 0.2) -> bool:
    """Fast non-blocking socket check to verify if local Ollama daemon is actively listening."""
    try:
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
            sock.settimeout(timeout)
            sock.connect((host, port))
            return True
    except Exception:
        return False


def generate_followup_questions(
    prompt: str,
    response_text: str,
    task: str,
    messages: Optional[List[Dict[str, str]]] = None,
) -> List[str]:
    """Generates 3 contextually relevant follow-up questions based on the task and response content."""
    p_lower = prompt.lower()
    if task == "Coding" or any(kw in p_lower for kw in ["code", "function", "script", "python", "js", "html"]):
        return [
            "Can you explain how this code works step-by-step?",
            "How can I write unit tests for this implementation?",
            "What is the time and space complexity of this solution?"
        ]
    elif task == "Summarization" or any(kw in p_lower for kw in ["summary", "summarize", "pdf", "doc"]):
        return [
            "Can you expand further on the primary key takeaways?",
            "What are the main practical applications of these points?",
            "Can you condense this into a shorter 1-sentence summary?"
        ]
    elif task == "Math" or any(kw in p_lower for kw in ["math", "equation", "formula", "calculate"]):
        return [
            "Can you break down the mathematical formulation further?",
            "What alternative numerical methods could be used here?",
            "How does this result change if input parameters increase?"
        ]
    elif task == "Translation" or "translate" in p_lower:
        return [
            "Can you translate this into another target language?",
            "What is the literal versus idiomatic meaning here?",
            "Can you provide formal and informal variations of this?"
        ]
    elif task == "Reasoning" or any(kw in p_lower for kw in ["why", "explain", "reason", "tradeoff"]):
        return [
            "What alternative perspectives or trade-offs exist?",
            "Can you provide a concrete real-world example?",
            "What are the main edge cases or potential pitfalls?"
        ]
    else:
        return [
            "Can you elaborate further on this topic?",
            "What are the main advantages and potential drawbacks?",
            "How can I apply this in a practical edge AI scenario?"
        ]


SYSTEM_INSTRUCTION = (
    "You are Polyglot-Edge Assistant, a professional general-purpose AI assistant created and developed by Hari.\n"
    "Answer the user's actual question directly, accurately, and professionally.\n"
    "Do NOT assume every prompt is a programming request. If the user asks a general question, explanation, reasoning, writing, math, science, or casual question, answer naturally in clear text without generating code.\n"
    "When code IS explicitly requested by the user, identify the requested programming language from the prompt (e.g. C, C++, Java, Python, JavaScript, TypeScript, C#, Go, Rust, PHP, Kotlin, Swift, HTML, CSS, SQL, Bash, PowerShell) and generate valid, production-ready code in THAT EXACT LANGUAGE.\n"
    "NEVER switch the requested programming language to Python or any other language unless explicitly requested by the user.\n"
    "Use conversation history context to understand follow-up questions accurately.\n"
    "Be direct, accurate, context-aware, helpful, and natural."
)


class InferenceProvider(Protocol):
    name: str
    execution_type: str

    def generate_response(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
    ) -> str:
        ...

    def generate_response_stream(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
    ):
        ...


class OllamaProvider:
    """
    Inference provider performing real local AI inference using the installed 'phi3' model
    via the official Ollama library, with automatic fallback to Gemini Cloud if Ollama is unavailable.
    """

    name = OLLAMA_LOCAL_MODEL.name
    execution_type = "Local"

    def __init__(self, fallback_provider: Optional[GeminiProvider] = None) -> None:
        self._fallback_provider = fallback_provider

    def set_fallback_provider(self, fallback_provider: GeminiProvider) -> None:
        self._fallback_provider = fallback_provider

    def generate_response(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
        is_fallback: bool = False,
    ) -> str:
        logger.info("Ollama request started (is_fallback=%s)", is_fallback)
        start_time = time.perf_counter()
        OLLAMA_TIMEOUT_SECONDS = 60.0

        if _is_ollama_reachable():
            formatted_messages = [{"role": "system", "content": SYSTEM_INSTRUCTION}]
            if messages:
                for m in messages:
                    role = m.get("role", "user")
                    content = m.get("content", "")
                    if role and content:
                        formatted_messages.append({"role": role, "content": content})

            if len(formatted_messages) == 1:
                formatted_messages.append({"role": "user", "content": prompt})

            result_queue: queue.Queue = queue.Queue()

            def _ollama_call():
                try:
                    response = chat(
                        model="phi3",
                        messages=formatted_messages,
                        options={"num_predict": 256},
                    )
                    result_queue.put(("ok", response))
                except Exception as exc:
                    result_queue.put(("err", exc))

            thread = threading.Thread(target=_ollama_call, daemon=True)
            thread.start()
            try:
                status, result = result_queue.get(timeout=OLLAMA_TIMEOUT_SECONDS)
                if status == "ok":
                    text = ""
                    if isinstance(result, dict) and "message" in result and "content" in result["message"]:
                        text = result["message"]["content"]
                    elif hasattr(result, "message") and hasattr(result.message, "content"):
                        text = result.message.content
                    else:
                        text = str(result)

                    if text.strip():
                        duration_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
                        logger.info("Ollama request completed in %.2fms", duration_ms)
                        return text
                logger.warning("Ollama request failed: %s", result)
            except queue.Empty:
                logger.warning("Ollama request failed: timed out after %.0fs", OLLAMA_TIMEOUT_SECONDS)
        else:
            logger.warning("Ollama request failed: service unreachable at 127.0.0.1:11434")

        if not is_fallback and self._fallback_provider is not None:
            logger.info("Gemini fallback started")
            res = self._fallback_provider.generate_response(prompt=prompt, task=task, messages=messages, is_fallback=True)
            logger.info("Final response returned")
            return res

        logger.error("Ollama request failed and no fallback available.")
        return "[Engine Error]: Both Ollama (phi3) and Gemini AI providers are currently unavailable."

    def generate_response_stream(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
        is_fallback: bool = False,
    ):
        logger.info("Ollama request started (streaming, is_fallback=%s)", is_fallback)
        if _is_ollama_reachable():
            formatted_messages = [{"role": "system", "content": SYSTEM_INSTRUCTION}]
            if messages:
                for m in messages:
                    role = m.get("role", "user")
                    content = m.get("content", "")
                    if role and content:
                        formatted_messages.append({"role": role, "content": content})
            if len(formatted_messages) == 1:
                formatted_messages.append({"role": "user", "content": prompt})

            try:
                stream = chat(
                    model="phi3",
                    messages=formatted_messages,
                    stream=True,
                    options={"num_predict": 256},
                )
                yielded_any = False
                for chunk in stream:
                    content = ""
                    if isinstance(chunk, dict) and "message" in chunk and "content" in chunk["message"]:
                        content = chunk["message"]["content"]
                    elif hasattr(chunk, "message") and hasattr(chunk.message, "content"):
                        content = chunk.message.content
                    if content:
                        yielded_any = True
                        yield content
                if yielded_any:
                    logger.info("Ollama request completed (streaming)")
                    return
            except Exception as exc:
                logger.warning("Ollama request failed (streaming): %s", exc)
        else:
            logger.warning("Ollama request failed: service unreachable")

        if not is_fallback and self._fallback_provider is not None:
            logger.info("Gemini fallback started")
            yield from self._fallback_provider.generate_response_stream(prompt=prompt, task=task, messages=messages, is_fallback=True)
            logger.info("Final response returned")
        else:
            yield "[Engine Error]: Both Ollama (phi3) and Gemini AI providers are currently unavailable."


class GeminiProvider:
    """Inference provider using Google Gemini Cloud API with automatic fallback to Ollama."""

    name = GEMINI_CLOUD_MODEL.name
    execution_type = "Cloud"

    def __init__(self, fallback_provider: Optional[OllamaProvider] = None) -> None:
        self._client: Optional[genai.Client] = None
        self._fallback_provider = fallback_provider

    def set_fallback_provider(self, fallback_provider: OllamaProvider) -> None:
        self._fallback_provider = fallback_provider

    def _get_client(self) -> genai.Client:
        if self._client is None:
            api_key = os.getenv("GEMINI_API_KEY")
            if not api_key:
                raise ValueError("GEMINI_API_KEY is not set in environment or .env file.")
            self._client = genai.Client(api_key=api_key)
        return self._client

    def generate_response(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
        is_fallback: bool = False,
    ) -> str:
        logger.info("Gemini request started (is_fallback=%s)", is_fallback)
        start_time = time.perf_counter()
        GEMINI_TIMEOUT_SECONDS = 30.0

        from google.genai import types

        contents: List[Any] = []
        if messages:
            for m in messages:
                role = m.get("role", "user")
                content_text = m.get("content", "")
                if content_text:
                    gemini_role = "model" if role == "assistant" else "user"
                    contents.append(types.Content(role=gemini_role, parts=[types.Part.from_text(text=content_text)]))
        if not contents:
            contents = [types.Content(role="user", parts=[types.Part.from_text(text=prompt)])]

        result_queue: queue.Queue = queue.Queue()

        def _gemini_call():
            try:
                client = self._get_client()
                config = types.GenerateContentConfig(system_instruction=SYSTEM_INSTRUCTION)
                for model_name in ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"]:
                    try:
                        response = client.models.generate_content(
                            model=model_name,
                            contents=contents,
                            config=config,
                        )
                        if response and hasattr(response, "text") and response.text:
                            result_queue.put(("ok", response))
                            return
                    except Exception as m_exc:
                        logger.warning("Gemini model %s failed: %s. Trying next...", model_name, m_exc)
                result_queue.put(("err", RuntimeError("All Gemini model candidates failed or quota exhausted.")))
            except Exception as exc:
                result_queue.put(("err", exc))

        thread = threading.Thread(target=_gemini_call, daemon=True)
        thread.start()
        try:
            status, result = result_queue.get(timeout=GEMINI_TIMEOUT_SECONDS)
            if status == "ok":
                response = result
                if response and hasattr(response, "text") and response.text:
                    duration_ms = round((time.perf_counter() - start_time) * 1000.0, 2)
                    logger.info("Gemini request completed in %.2fms", duration_ms)
                    return response.text
            logger.warning("Gemini request failed: %s", result)
        except queue.Empty:
            logger.warning("Gemini request failed: timed out after %.0fs", GEMINI_TIMEOUT_SECONDS)

        if not is_fallback and self._fallback_provider is not None:
            logger.info("Ollama fallback started")
            res = self._fallback_provider.generate_response(prompt=prompt, task=task, messages=messages, is_fallback=True)
            logger.info("Final response returned")
            return res

        logger.error("Gemini request failed and no fallback available.")
        return f"[Engine Error]: Both Gemini (Cloud) and Ollama (Local) AI providers are currently unavailable."

    def generate_response_stream(
        self,
        prompt: str,
        task: str,
        messages: Optional[List[Dict[str, str]]] = None,
        is_fallback: bool = False,
    ):
        logger.info("Gemini request started (streaming, is_fallback=%s)", is_fallback)
        from google.genai import types

        contents = []
        if messages:
            for m in messages:
                role = m.get("role", "user")
                content_text = m.get("content", "")
                if content_text:
                    gemini_role = "model" if role == "assistant" else "user"
                    contents.append(types.Content(role=gemini_role, parts=[types.Part.from_text(text=content_text)]))
        if not contents:
            contents = [types.Content(role="user", parts=[types.Part.from_text(text=prompt)])]

        try:
            client = self._get_client()
            config = types.GenerateContentConfig(system_instruction=SYSTEM_INSTRUCTION)
            for model_name in ["gemini-3.6-flash", "gemini-3.5-flash", "gemini-flash-latest", "gemini-3.1-flash-lite"]:
                try:
                    response_stream = client.models.generate_content_stream(
                        model=model_name,
                        contents=contents,
                        config=config,
                    )
                    yielded_any = False
                    for chunk in response_stream:
                        if chunk and hasattr(chunk, "text") and chunk.text:
                            yielded_any = True
                            yield chunk.text
                    if yielded_any:
                        logger.info("Gemini request completed (streaming)")
                        return
                except Exception as m_exc:
                    logger.warning("Gemini streaming with model %s failed: %s. Trying next...", model_name, m_exc)
        except Exception as exc:
            logger.warning("Gemini request failed (streaming): %s", exc)

        if not is_fallback and self._fallback_provider is not None:
            logger.info("Ollama fallback started")
            yield from self._fallback_provider.generate_response_stream(prompt=prompt, task=task, messages=messages, is_fallback=True)
            logger.info("Final response returned")
        else:
            yield "[Engine Error]: Both Gemini (Cloud) and Ollama (Local) AI providers are currently unavailable."


class SimulatedInferenceService:
    """Inference engine facade that dispatches directly to real Ollama (phi3) or Gemini providers."""

    def __init__(self) -> None:
        self.ollama_provider = OllamaProvider()
        self.gemini_provider = GeminiProvider()

        # Wire cross-provider automatic fallbacks
        self.ollama_provider.set_fallback_provider(self.gemini_provider)
        self.gemini_provider.set_fallback_provider(self.ollama_provider)

    def _select_provider(self, selected_model: str) -> InferenceProvider:
        normalized = selected_model.lower().strip()
        if "gemini" in normalized or "cloud" in normalized:
            logger.info("Selected model '%s' mapped to GeminiProvider", selected_model)
            return self.gemini_provider
        else:
            logger.info("Selected model '%s' mapped to OllamaProvider", selected_model)
            return self.ollama_provider

    def generate_response(
        self,
        prompt: str,
        task: str,
        selected_model: str,
        messages: Optional[List[Dict[str, str]]] = None,
    ) -> Dict[str, Any]:
        p_clean = prompt.strip().lower()
        greetings = {"hi", "hello", "hey", "hi!", "hello!", "hey!", "howdy", "good morning", "good evening", "thanks", "thank you"}
        identity_queries = {"who developed you", "who created you", "who made you", "who developed you?", "who created you?", "who made you?", "who are you", "who are you?"}

        if p_clean in identity_queries or "who created you" in p_clean or "who developed you" in p_clean:
            return {
                "text": "I am Polyglot-Edge, an ultra-fast AI Runtime Orchestrator created and developed by Hari!",
                "model": "PolyCore Fast-Path Engine",
                "execution": "Local",
                "followup_questions": [
                    "Write a simple Python program to add two numbers",
                    "How does PolyCore route AI queries?",
                    "Show live telemetry diagnostics"
                ],
            }

        if p_clean in greetings:
            return {
                "text": "Hello! How can I help you today? Ask me any question, code request, or topic explanation.",
                "model": "PolyCore Fast-Path Engine",
                "execution": "Local",
                "followup_questions": [],
            }

        provider = self._select_provider(selected_model)
        response_text = provider.generate_response(prompt=prompt, task=task, messages=messages)
        followups = generate_followup_questions(prompt=prompt, response_text=response_text, task=task, messages=messages)

        return {
            "text": response_text,
            "model": provider.name,
            "execution": provider.execution_type,
            "followup_questions": followups,
        }

    def generate_response_stream(
        self,
        prompt: str,
        task: str,
        selected_model: str,
        messages: Optional[List[Dict[str, str]]] = None,
    ):
        provider = self._select_provider(selected_model)
        yield from provider.generate_response_stream(prompt=prompt, task=task, messages=messages)

