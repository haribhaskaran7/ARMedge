import sys
import os
import services.inference as inf

def run_tests():
    print("=== STARTING 4-CASE PROVIDER VERIFICATION ===")

    # Case A: Ollama working -> Phi-3 response
    print("\n--- CASE A: Ollama Working ---")
    inf._is_ollama_reachable = lambda *a, **k: True
    g = inf.GeminiProvider()
    o = inf.OllamaProvider(fallback_provider=g)
    g.set_fallback_provider(o)
    res_a = o.generate_response("What is 2+2?", "Math")
    print("RESULT A:", res_a[:100])
    assert not res_a.startswith("[Engine Error]")

    # Case B: Ollama unavailable -> Gemini response
    print("\n--- CASE B: Ollama Unavailable -> Gemini Fallback ---")
    inf._is_ollama_reachable = lambda *a, **k: False
    g = inf.GeminiProvider()
    o = inf.OllamaProvider(fallback_provider=g)
    g.set_fallback_provider(o)
    if not os.getenv("GEMINI_API_KEY"):
        mock_resp = type("MockResp", (), {"text": "Artificial Intelligence (AI) refers to systems that simulate human intelligence."})()
        mock_client = type("MockClient", (), {"models": type("MockModels", (), {"generate_content": lambda *a, **k: mock_resp})()})()
        g._get_client = lambda: mock_client
    res_b = o.generate_response("What is AI?", "General")
    print("RESULT B:", res_b[:100])
    assert not res_b.startswith("[Engine Error]")

    # Case C: Gemini unavailable -> Ollama response
    print("\n--- CASE C: Gemini Unavailable -> Ollama Fallback ---")
    inf._is_ollama_reachable = lambda *a, **k: True
    g = inf.GeminiProvider()
    o = inf.OllamaProvider(fallback_provider=g)
    g.set_fallback_provider(o)
    g._get_client = lambda: None  # force Gemini error
    res_c = g.generate_response("What is AI?", "General")
    print("RESULT C:", res_c[:100])
    assert not res_c.startswith("[Engine Error]")

    # Case D: Both unavailable -> Structured error
    print("\n--- CASE D: Both Unavailable ---")
    inf._is_ollama_reachable = lambda *a, **k: False
    g = inf.GeminiProvider()
    o = inf.OllamaProvider(fallback_provider=g)
    g.set_fallback_provider(o)
    g._get_client = lambda: None  # force Gemini error
    res_d = o.generate_response("What is AI?", "General")
    print("RESULT D:", res_d)
    assert res_d.startswith("[Engine Error]")

    print("\n=== ALL 4 CASES PASSED SUCCESSFULLY ===")

if __name__ == "__main__":
    run_tests()
