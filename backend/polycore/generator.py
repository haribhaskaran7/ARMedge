import re

def generate_response_content(
    prompt: str,
    task: str,
    selected_model: str,
    messages: list[dict] | None = None,
) -> str:
    """
    Template generator deprecated. Every response must come directly from the selected provider.
    """
    raise NotImplementedError("Canned template responses have been removed. Every response must come from the selected provider.")

