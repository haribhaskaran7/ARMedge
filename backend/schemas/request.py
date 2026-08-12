from typing import List, Literal, Optional

from pydantic import BaseModel, Field, model_validator


class AnalyzeRequest(BaseModel):
    prompt: str = Field(
        ...,
        min_length=1,
        description="The prompt or query to be evaluated by the runtime engine.",
        examples=["Summarize this PDF document for me.", "Write a Python function to merge dicts."],
    )


class ChatMessage(BaseModel):
    role: Literal["system", "user", "assistant"]
    content: str = Field(..., min_length=1, description="The message text for the given conversation role.")


class ChatRequest(BaseModel):
    message: Optional[str] = Field(None, min_length=1, description="The latest user prompt for the chat request.")
    messages: Optional[List[ChatMessage]] = Field(
        None,
        description="Optional full conversation history for multi-turn interactions.",
    )
    model: Optional[str] = Field(None, description="Optional model selector override (e.g., gemini-2.0-flash, ollama, auto).")

    @model_validator(mode="after")
    def require_message_or_history(self) -> "ChatRequest":
        if not self.message and not self.messages:
            raise ValueError("Either 'message' or 'messages' must be provided.")

        if not self.message and self.messages is not None and len(self.messages) == 0:
            raise ValueError("When message is not provided, 'messages' must contain at least one entry.")

        return self

