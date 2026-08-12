import re
from typing import Dict, Any
from polycore.attention import self_attention_engine
from polycore.utils import get_logger

logger = get_logger("analyzer")

def analyze_request(prompt: str) -> Dict[str, Any]:
    """
    Analyzes a user prompt, computes self-attention weights and entropy,
    and classifies task type, complexity, and privacy requirements.
    """
    logger.info(f"Analyzing prompt with self-attention: {prompt[:50]}...")
    
    # 0. Self-Attention Analysis over prompt sequence
    attn_metrics = self_attention_engine.analyze_attention(prompt)
    attention_entropy = attn_metrics["attention_entropy"]

    prompt_lower = prompt.lower().strip()
    
    # 1. Classify Task Type
    task_type = "General"
    
    # Keyword/regex mappings
    coding_patterns = [r"\bcode\b", r"\bpython\b", r"\bjavascript\b", r"\bjs\b", r"\bcss\b", r"\bhtml\b", r"\bfunction\b", r"\bcompile\b", r"\bbug\b", r"\bprogram\b", r"\bdevelop\b", r"\bapi\b", r"\bgit\b", r"\bquery\b", r"\bsql\b"]
    summarize_patterns = [r"\bsummarize\b", r"\bsummary\b", r"\bpdf\b", r"\btldr\b", r"\babstract\b", r"\bextract\b", r"\bshorten\b", r"\bdocument\b", r"\barticle\b"]
    translation_patterns = [r"\btranslate\b", r"\blanguage\b", r"\benglish\b", r"\bspanish\b", r"\bfrench\b", r"\bgerman\b", r"\bchinese\b", r"\bjapanese\b"]
    reasoning_patterns = [r"\blogic\b", r"\bpuzzle\b", r"\bwhy\b", r"\bexplain\b", r"\bthink\b", r"\bcompare\b", r"\banalyze\b", r"\bproof\b", r"\bdeduce\b"]
    conversation_patterns = [r"\bhello\b", r"\bhi\b", r"\bhey\b", r"\bhow are you\b", r"\bchat\b", r"\bgreet\b", r"\bthanks\b", r"\bthank you\b"]
    research_patterns = [r"\bpaper\b", r"\bscientific\b", r"\bstudy\b", r"\bresearch\b", r"\bsources\b", r"\bcitation\b", r"\bhistory\b", r"\bfind facts\b", r"\bdocumentary\b"]
    creative_patterns = [r"\bwrite a story\b", r"\bpoem\b", r"\blyrics\b", r"\bcreative\b", r"\bfiction\b", r"\bnovel\b", r"\bsong\b", r"\bjoke\b"]
    math_patterns = [r"\bmath\b", r"\bcalculate\b", r"\bequation\b", r"\bsum\b", r"\bformula\b", r"\balgebra\b", r"\bmultiply\b", r"\bdivide\b", r"\badd\b", r"\bsubtract\b", r"\bcalculus\b"]

    if any(re.search(pat, prompt_lower) for pat in coding_patterns):
        task_type = "Coding"
    elif any(re.search(pat, prompt_lower) for pat in summarize_patterns):
        task_type = "Summarization"
    elif any(re.search(pat, prompt_lower) for pat in translation_patterns):
        task_type = "Translation"
    elif any(re.search(pat, prompt_lower) for pat in reasoning_patterns):
        task_type = "Reasoning"
    elif any(re.search(pat, prompt_lower) for pat in creative_patterns):
        task_type = "Creative Writing"
    elif any(re.search(pat, prompt_lower) for pat in research_patterns):
        task_type = "Research"
    elif any(re.search(pat, prompt_lower) for pat in math_patterns):
        task_type = "Math"
    elif any(re.search(pat, prompt_lower) for pat in conversation_patterns):
        task_type = "Conversation"

    # 2. Estimate Complexity (using length, markers, and attention entropy)
    complexity = "Low"
    
    complexity_markers = [
        r"\bcomplex\b", r"\bdetail\b", r"\bdepth\b", r"\boptimize\b", r"\brewrite\b", 
        r"\bsolve\b", r"\bstep-by-step\b", r"\bexplain in detail\b", r"\bthorough\b"
    ]
    
    marker_count = sum(1 for pat in complexity_markers if re.search(pat, prompt_lower))
    word_count = len(prompt_lower.split())
    
    if word_count < 10 and marker_count == 0 and task_type in ["Conversation", "General"]:
        complexity = "Low"
    elif word_count > 40 or marker_count >= 2 or attention_entropy > 2.5 or task_type in ["Coding", "Reasoning", "Math"]:
        complexity = "High"
    else:
        complexity = "Medium"

    # 3. Estimate Privacy
    privacy = "Low"
    
    high_privacy_patterns = [
        r"\bpassword\b", r"\bcredential\b", r"\bsecret\b", r"\bapi[-_ ]?key\b", r"\btoken\b",
        r"\bmedical\b", r"\bhealth\b", r"\bpatient\b", r"\bdiagnose\b", r"\bfinance\b", r"\bbank\b",
        r"\bcredit card\b", r"\bssn\b", r"\bsocial security\b", r"\btax\b", r"\bprivate\b", 
        r"\bconfidential\b", r"\bmy code\b", r"\bpersonal\b", r"\bpassport\b", r"\bemail\b",
        r"\busername\b", r"\blogin\b"
    ]
    
    medium_privacy_patterns = [
        r"\bpdf\b", r"\bdocument\b", r"\barticle\b", r"\breport\b", r"\bdata\b", 
        r"\bfile\b", r"\bcompany\b", r"\bproject\b", r"\bwork\b", r"\bsummarize this\b"
    ]
    
    if any(re.search(pat, prompt_lower) for pat in high_privacy_patterns):
        privacy = "High"
    elif any(re.search(pat, prompt_lower) for pat in medium_privacy_patterns):
        privacy = "Medium"
    else:
        privacy = "Low"

    estimated_tokens = max(10, int(word_count * 1.3 + len(prompt_lower) * 0.2))

    logger.info(
        "Analysis result -> Task: %s, Complexity: %s, Privacy: %s, Tokens: %d, Length: %d, Attn Entropy: %.2f",
        task_type,
        complexity,
        privacy,
        estimated_tokens,
        len(prompt),
        attention_entropy,
    )

    return {
        "task": task_type,
        "complexity": complexity,
        "privacy": privacy,
        "prompt_length": len(prompt),
        "word_count": word_count,
        "estimated_tokens": estimated_tokens,
        "attention_entropy": attention_entropy,
    }

