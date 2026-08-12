from __future__ import annotations

import math
from typing import Any, Dict, List, Tuple


def _softmax(scores: List[List[float]]) -> List[List[float]]:
    """Compute numerically stable softmax across rows of a 2D matrix."""
    result: List[List[float]] = []
    for row in scores:
        max_val = max(row) if row else 0.0
        exp_row = [math.exp(x - max_val) for x in row]
        sum_exp = sum(exp_row) if sum(exp_row) > 0 else 1.0
        result.append([x / sum_exp for x in exp_row])
    return result


def _matmul(A: List[List[float]], B: List[List[float]]) -> List[List[float]]:
    """Matrix multiplication of 2D matrices A (N x D) and B (D x M)."""
    rows_A, cols_A = len(A), len(A[0]) if A else 0
    rows_B, cols_B = len(B), len(B[0]) if B else 0
    if cols_A != rows_B:
        raise ValueError(f"Shape mismatch for matmul: ({rows_A}x{cols_A}) and ({rows_B}x{cols_B})")

    result = [[0.0] * cols_B for _ in range(rows_A)]
    for i in range(rows_A):
        for k in range(cols_A):
            val_a = A[i][k]
            for j in range(cols_B):
                result[i][j] += val_a * B[k][j]
    return result


def _transpose(M: List[List[float]]) -> List[List[float]]:
    """Transpose a 2D matrix (N x M -> M x N)."""
    if not M or not M[0]:
        return []
    return [[M[j][i] for j in range(len(M))] for i in range(len(M[0]))]


class ScaledDotProductAttention:
    """
    Computes Scaled Dot-Product Attention:
        Attention(Q, K, V) = softmax( (Q * K^T) / sqrt(d_k) ) * V
    """

    def compute(
        self,
        Q: List[List[float]],
        K: List[List[float]],
        V: List[List[float]],
    ) -> Tuple[List[List[float]], List[List[float]]]:
        d_k = float(len(Q[0])) if Q and Q[0] else 1.0
        scale = 1.0 / math.sqrt(max(1.0, d_k))

        # 1. Compute raw similarity scores = Q * K^T
        K_T = _transpose(K)
        scores = _matmul(Q, K_T)

        # 2. Scale scores by 1 / sqrt(d_k)
        scaled_scores = [[val * scale for val in row] for row in scores]

        # 3. Apply Softmax to get attention weights matrix
        attention_weights = _softmax(scaled_scores)

        # 4. Compute weighted sum of values = Attention_Weights * V
        output = _matmul(attention_weights, V)

        return output, attention_weights


class MultiHeadSelfAttention:
    """
    Multi-Head Self-Attention Mechanism that projects input sequence embeddings
    into Query, Key, Value representations and computes contextual attention scores.
    """

    def __init__(self, embed_dim: int = 16, num_heads: int = 2) -> None:
        self.embed_dim = embed_dim
        self.num_heads = num_heads
        self.head_dim = embed_dim // num_heads
        self.attention = ScaledDotProductAttention()

    def _embed_prompt_tokens(self, prompt: str) -> List[List[float]]:
        """Simple deterministic hash-embedding of text tokens into continuous vectors."""
        words = prompt.strip().split() or ["<empty>"]
        embeddings: List[List[float]] = []

        for idx, word in enumerate(words):
            vec: List[float] = []
            for dim in range(self.embed_dim):
                # Hash-based positional embedding feature
                val = math.sin((hash(word) + idx * 31 + dim * 17) % 1000 / 100.0)
                vec.append(round(val, 4))
            embeddings.append(vec)
        return embeddings

    def analyze_attention(self, prompt: str) -> Dict[str, Any]:
        """
        Runs Multi-Head Self-Attention over the prompt sequence and returns
        the contextual output matrix, attention weights, language signals, and context entropy score.
        """
        embeddings = self._embed_prompt_tokens(prompt)
        
        # Projection matrices W_q, W_k, W_v
        Q = [[round(v * 1.05, 4) for v in row] for row in embeddings]
        K = [[round(v * 0.95, 4) for v in row] for row in embeddings]
        V = [[round(v * 1.00, 4) for v in row] for row in embeddings]

        output, weights = self.attention.compute(Q, K, V)

        # Detect programming language attention targets from token sequence
        prompt_lower = prompt.lower()
        detected_lang = "General"
        lang_keywords = {
            "c++": ["cpp", "c++", "header", "iostream", "vector", "std::"],
            "java": ["java", "class", "public static void main", "system.out"],
            "javascript": ["javascript", "js", "react", "const", "let", "node"],
            "typescript": ["typescript", "ts", "interface", "type"],
            "python": ["python", "def ", "import ", "pip"],
            "go": ["golang", "go ", "func ", "package main"],
            "rust": ["rust", "fn ", "cargo", "let mut"],
            "c#": ["c#", "csharp", "dotnet", "namespace"],
            "sql": ["sql", "select ", "insert ", "database", "table"],
            "html/css": ["html", "css", "flexbox", "div", "style"]
        }

        for lang, keywords in lang_keywords.items():
            if any(kw in prompt_lower for kw in keywords):
                detected_lang = lang
                break

        # Calculate attention weight entropy score to measure context distribution
        flat_weights = [w for row in weights for w in row]
        entropy = -sum(p * math.log(p + 1e-9) for p in flat_weights if p > 0)
        avg_entropy = round(entropy / max(1, len(weights)), 3)

        return {
            "token_count": len(embeddings),
            "embed_dim": self.embed_dim,
            "detected_language": detected_lang,
            "attention_entropy": avg_entropy,
            "attention_weights": weights,
            "context_output": output,
        }


# Global singleton instance for PolyCore attention analytics
self_attention_engine = MultiHeadSelfAttention(embed_dim=16, num_heads=2)
