from typing import Dict, Any
from polycore.analyzer import analyze_request


class TaskClassifier:
    """Classifier wrapper delegating to the central prompt analyzer."""

    @staticmethod
    def classify(prompt: str) -> Dict[str, Any]:
        return analyze_request(prompt)
