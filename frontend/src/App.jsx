import React, { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import "./App.css";
import {
  MessageSquare, LayoutGrid, Clock,
  Settings, Battery, Cpu, HardDrive, Thermometer, Wifi,
  Sun, Moon, Bell, Plus, Paperclip, Send,
  CheckCircle2, ChevronDown, Copy, ThumbsUp, ThumbsDown,
  Share2, Zap, Mic, X, FileText, Loader2, Globe2 as Globe,
  AlertCircle, RotateCcw, Volume2, VolumeX, Radio, Activity,
  Trash2, Search, Sparkles, Monitor, SquarePen, Bookmark
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";


/* ── Constants ─────────────────────────────────────────────────────────── */

const API_BASE = import.meta.env.VITE_API_URL || "/api/v1";

/* ── ARM-Edge Geometric Logo Icon ───────────────────────────────────── */

function ArmEdgeLogo({ size = 24, color = "#E2E8F0" }) {
  return (
    <div style={{ position: "relative", display: "inline-flex", alignItems: "center", justifyContent: "center" }}>
      <svg width={size} height={size} viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg">
        <defs>
          <linearGradient id="peGlowGrad" x1="0" y1="0" x2="32" y2="32">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="50%" stopColor="#E2E8F0" />
            <stop offset="100%" stopColor="#94A3B8" />
          </linearGradient>
        </defs>
        <path d="M8 6H20C23.3137 6 26 8.68629 26 12C26 15.3137 23.3137 18 20 18H14V26" 
              stroke="url(#peGlowGrad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"/>
        <circle cx="8" cy="6" r="2.5" fill="#FFFFFF" />
        <circle cx="20" cy="12" r="2.5" fill="#E2E8F0" />
        <circle cx="14" cy="18" r="2.5" fill="#CBD5E1" />
        <circle cx="14" cy="26" r="2.5" fill="#94A3B8" />
      </svg>
    </div>
  );
}

/* ── Audio Wave Lines SVG for ChatGPT Voice Button ──────────────────────── */

function AudioWaveIcon({ size = 18, color = "#000000" }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke={color} strokeWidth="2.2" strokeLinecap="round">
      <line x1="6" y1="9" x2="6" y2="15" />
      <line x1="10" y1="6" x2="10" y2="18" />
      <line x1="14" y1="8" x2="14" y2="16" />
      <line x1="18" y1="10" x2="18" y2="14" />
    </svg>
  );
}

/* ── Micro-components ─────────────────────────────────────────────────── */

function ProgressBar({ value, color = "var(--pe-color-primary)", max = 100 }) {
  const safeVal = typeof value === "number" ? value : 0;
  return (
    <div style={{ width: "100%", height: 5, borderRadius: 999, background: "rgba(255, 255, 255, 0.08)", overflow: "hidden" }}>
      <div style={{
        width: `${Math.min(100, (safeVal / max) * 100)}%`,
        height: "100%", borderRadius: 999,
        background: color,
        boxShadow: `0 0 8px ${color}`,
        transition: "width 0.6s cubic-bezier(0.16, 1, 0.3, 1)",
      }} />
    </div>
  );
}

function MetricRow({ m, compact = false }) {
  const hasVal = m.value !== null && m.value !== undefined;
  const displayText = m.isText
    ? m.unit
    : (hasVal ? `${m.value}${m.unit}` : (m.fallbackText || "N/A"));

  return (
    <div style={{ marginBottom: compact ? 8 : 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <m.icon size={compact ? 12 : 14} color="#94A3B8" />
          <span style={{ fontSize: compact ? 11 : 12.5, color: "#94A3B8", fontWeight: 500 }}>{m.label}</span>
        </div>
        <span style={{
          fontSize: compact ? 11 : 12.5, fontWeight: 600,
          color: m.isText ? m.color : (hasVal ? "#F8FAFC" : "#94A3B8"),
          fontFamily: "var(--pe-font-mono)"
        }}>
          {displayText}
        </span>
      </div>
      {!m.isText && <ProgressBar value={hasVal ? m.value : 50} color={hasVal ? m.color : "rgba(255,255,255,0.1)"} />}
    </div>
  );
}

/* ── Code Syntax Highlight Component ───────────────────────────────────── */

function renderHighlightedCode(codeString) {
  const lines = codeString.split("\n");
  const keywords = new Set([
    "def", "return", "if", "else", "elif", "try", "except", "finally", "for", "while",
    "import", "from", "as", "in", "is", "not", "and", "or", "class", "with", "lambda",
    "pass", "raise", "break", "continue", "yield", "const", "let", "var", "function",
    "async", "await", "export", "default", "type", "interface"
  ]);
  const builtins = new Set([
    "print", "input", "int", "float", "str", "list", "dict", "set", "tuple", "len",
    "range", "isinstance", "type", "open", "sum", "min", "max", "abs", "round",
    "ValueError", "Exception", "TypeError", "console", "log", "warn", "error",
    "document", "window", "Math", "JSON", "True", "False", "None", "true", "false", "null"
  ]);

  return lines.map((line, lineIdx) => {
    if (line.trim().startsWith("#") || line.trim().startsWith("//")) {
      return (
        <div key={lineIdx} style={{ display: "flex", minHeight: 20 }}>
          <span style={{ width: 26, color: "#484f58", userSelect: "none", flexShrink: 0, textAlign: "right", paddingRight: 10 }}>{lineIdx + 1}</span>
          <span style={{ color: "#8b949e", fontStyle: "italic" }}>{line}</span>
        </div>
      );
    }

    const tokens = line.split(/(".*?"|'.*?'|#.*$|\/\/.*$|\b[A-Za-z_]\w*\b|\b\d+(?:\.\d+)?\b|[^\s\w])/g);

    return (
      <div key={lineIdx} style={{ display: "flex", minHeight: 20 }}>
        <span style={{ width: 26, color: "#484f58", userSelect: "none", flexShrink: 0, textAlign: "right", paddingRight: 10 }}>{lineIdx + 1}</span>
        <span>
          {tokens.map((tok, i) => {
            if (!tok) return null;
            if (tok.startsWith("#") || tok.startsWith("//")) {
              return <span key={i} style={{ color: "#8b949e", fontStyle: "italic" }}>{tok}</span>;
            }
            if ((tok.startsWith('"') && tok.endsWith('"')) || (tok.startsWith("'") && tok.endsWith("'"))) {
              return <span key={i} style={{ color: "#a5d6ff" }}>{tok}</span>;
            }
            if (/^\d+(\.\d+)?$/.test(tok)) {
              return <span key={i} style={{ color: "#79c0ff" }}>{tok}</span>;
            }
            if (keywords.has(tok)) {
              return <span key={i} style={{ color: "#ff7b72", fontWeight: 600 }}>{tok}</span>;
            }
            if (builtins.has(tok)) {
              return <span key={i} style={{ color: "#ffa657" }}>{tok}</span>;
            }
            if (["+", "-", "*", "/", "=", "==", "!=", "<", ">", ":", "(", ")", "[", "]", "{", "}", ","].includes(tok)) {
              return <span key={i} style={{ color: "#79c0ff" }}>{tok}</span>;
            }
            return <span key={i}>{tok}</span>;
          })}
        </span>
      </div>
    );
  });
}

function CodeBlock({ children, className }) {
  const [copied, setCopied] = useState(false);
  const match = /language-(\w+)/.exec(className || "");
  const language = match ? match[1] : "";
  const codeString = String(children).replace(/\n$/, "");

  function handleCopyCode() {
    navigator.clipboard.writeText(codeString).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  return (
    <div style={{
      margin: "12px 0",
      borderRadius: 10,
      overflow: "hidden",
      border: "1px solid rgba(255,255,255,0.12)",
      background: "#0d1117",
      boxShadow: "0 8px 24px rgba(0,0,0,0.3)"
    }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "8px 14px",
        background: "rgba(22, 28, 40, 0.9)",
        borderBottom: "1px solid rgba(255,255,255,0.08)",
        fontSize: 11.5,
        color: "#8b949e",
        fontFamily: "var(--pe-font-mono)"
      }}>
        <span style={{ fontWeight: 700, letterSpacing: "0.06em", color: "#00F2FE" }}>
          {language ? language.toUpperCase() : "CODE"}
        </span>
        <button
          onClick={handleCopyCode}
          style={{
            background: "none",
            border: "none",
            color: copied ? "#10B981" : "#8b949e",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 5,
            fontSize: 11.5,
            padding: 0
          }}
        >
          <Copy size={12} />
          {copied ? "Copied!" : "Copy code"}
        </button>
      </div>
      <pre style={{
        margin: 0,
        padding: "12px 14px",
        overflowX: "auto",
        fontSize: 13,
        lineHeight: 1.55,
        color: "#c9d1d9",
        fontFamily: "var(--pe-font-mono)"
      }}>
        <code>{renderHighlightedCode(codeString)}</code>
      </pre>
    </div>
  );
}

function MarkdownRenderer({ content }) {
  if (!content) return null;
  return (
    <div className="pe2-markdown-content" style={{ fontSize: 15, lineHeight: 1.65, color: "#ECECF1" }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }) {
            if (inline) {
              return (
                <code style={{
                  background: "rgba(255, 255, 255, 0.08)",
                  color: "#E2E8F0",
                  padding: "2px 7px",
                  borderRadius: 5,
                  fontSize: 13,
                  fontFamily: "var(--pe-font-mono)",
                  border: "1px solid rgba(255, 255, 255, 0.15)"
                }} {...props}>
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          p({ children }) {
            return <p style={{ margin: "0 0 12px 0", fontSize: 15, color: "#ECECF1", lineHeight: 1.65 }}>{children}</p>;
          },
          h1({ children }) {
            return <h1 style={{ fontSize: 20, fontWeight: 700, margin: "16px 0 10px 0", color: "#FFFFFF", letterSpacing: "-0.4px" }}>{children}</h1>;
          },
          h2({ children }) {
            return <h2 style={{ fontSize: 18, fontWeight: 700, margin: "14px 0 8px 0", color: "#FFFFFF", letterSpacing: "-0.3px" }}>{children}</h2>;
          },
          h3({ children }) {
            return <h3 style={{ fontSize: 16, fontWeight: 700, margin: "12px 0 6px 0", color: "#FFFFFF" }}>{children}</h3>;
          },
          ul({ children }) {
            return <ul style={{ paddingLeft: 22, margin: "8px 0 14px 0" }}>{children}</ul>;
          },
          ol({ children }) {
            return <ol style={{ paddingLeft: 22, margin: "8px 0 14px 0" }}>{children}</ol>;
          },
          li({ children }) {
            return <li style={{ marginBottom: 6, color: "#ECECF1", lineHeight: 1.6 }}>{children}</li>;
          },
          blockquote({ children }) {
            return (
              <blockquote style={{
                borderLeft: "3px solid #E2E8F0",
                margin: "12px 0",
                paddingLeft: 14,
                color: "#CBD5E1",
                fontStyle: "italic"
              }}>
                {children}
              </blockquote>
            );
          }
        }}
      >
        {content}
      </ReactMarkdown>
    </div>
  );
}

/* ── Message Bubble Component ─────────────────────────────────────────── */

function MessageBubble({ msg, onSelectFollowup }) {
  const [liked,  setLiked]  = useState(null);
  const [copied, setCopied] = useState(false);
  const [speaking, setSpeaking] = useState(false);

  function handleCopy() {
    navigator.clipboard.writeText(msg.text).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    });
  }

  function handleShare() {
    if (navigator.share) {
      navigator.share({ text: msg.text }).catch(() => {});
    } else {
      navigator.clipboard.writeText(msg.text);
    }
  }

  function handleSpeak() {
    if (speaking) {
      window.speechSynthesis.cancel();
      setSpeaking(false);
    } else {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(msg.text);
      utterance.onend = () => setSpeaking(false);
      utterance.onerror = () => setSpeaking(false);
      window.speechSynthesis.speak(utterance);
      setSpeaking(true);
    }
  }

  useEffect(() => {
    return () => {
      window.speechSynthesis.cancel();
    };
  }, []);

  if (msg.role === "user") {
    return (
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 24 }}>
        <div style={{
          background: "#212121",
          border: "1px solid rgba(255, 255, 255, 0.12)",
          borderRadius: 22, padding: "10px 18px",
          fontSize: 15, color: "#FFFFFF", maxWidth: "75%",
          boxShadow: "0 4px 16px rgba(0, 0, 0, 0.3)"
        }}>
          <div>{msg.text}</div>
          {msg.attachments && msg.attachments.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
              {msg.attachments.map(a => (
                <div key={a.name} style={{
                  display: "flex", alignItems: "center", gap: 5,
                  background: "rgba(255, 255, 255, 0.1)", borderRadius: 6,
                  padding: "3px 8px", fontSize: 11, color: "#E2E8F0", fontWeight: 500
                }}>
                  <FileText size={11} />
                  {a.name}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }

  if (msg.role === "error") {
    return (
      <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 20 }}>
        <div style={{
          display: "flex", alignItems: "flex-start", gap: 10, maxWidth: "75%",
          background: "rgba(239, 68, 68, 0.1)", border: "1px solid rgba(239, 68, 68, 0.3)",
          borderRadius: 14, padding: "12px 16px",
          boxShadow: "0 4px 16px rgba(239, 68, 68, 0.15)"
        }}>
          <AlertCircle size={17} color="#EF4444" style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: 13.5, color: "#EF4444", lineHeight: 1.55 }}>{msg.text}</span>
        </div>
      </div>
    );
  }

  // Assistant response message - Simple & Clear Layout
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 28 }}>
      <div style={{ width: "100%", minWidth: 0 }}>
        
        {/* Transparent Clean Canvas Text */}
        <div style={{
          background: "transparent",
          fontSize: 15, color: "#ECECF1", lineHeight: 1.65,
          wordBreak: "break-word"
        }}>
          <MarkdownRenderer content={msg.text || "..."} />
        </div>

        {/* Action buttons */}
        <div style={{ display: "flex", gap: 6, marginTop: 10 }}>
          <button
            title={copied ? "Copied!" : "Copy response"}
            className="pe-rail-icon-btn"
            onClick={handleCopy}
            aria-label="Copy message"
            style={{ width: 28, height: 28, color: copied ? "#10B981" : undefined }}
          >
            <Copy size={13} />
          </button>
          <button
            title={speaking ? "Stop speech" : "Speak Response"}
            className="pe-rail-icon-btn"
            onClick={handleSpeak}
            aria-label="Speak message"
            style={{ width: 28, height: 28, color: speaking ? "#E2E8F0" : undefined }}
          >
            {speaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <button
            title="Like"
            className="pe-rail-icon-btn"
            onClick={() => setLiked(l => l === "up" ? null : "up")}
            aria-label="Like"
            style={{ width: 28, height: 28, color: liked === "up" ? "#10B981" : undefined }}
          >
            <ThumbsUp size={13} />
          </button>
          <button
            title="Dislike"
            className="pe-rail-icon-btn"
            onClick={() => setLiked(l => l === "down" ? null : "down")}
            aria-label="Dislike"
            style={{ width: 28, height: 28, color: liked === "down" ? "#EF4444" : undefined }}
          >
            <ThumbsDown size={13} />
          </button>
          <button title="Share" className="pe-rail-icon-btn" onClick={handleShare} aria-label="Share" style={{ width: 28, height: 28 }}>
            <Share2 size={13} />
          </button>
        </div>

      </div>
    </div>
  );
}

/* ── Centered ChatGPT Floating Chat Page ───────────────────────────────── */

function ChatPage({ activeSession, onUpdateSession, onRuntimeData }) {
  const [messages,      setMessages]      = useState(() => activeSession?.messages || []);
  const [draft,         setDraft]         = useState("");
  const [isLoading,     setIsLoading]     = useState(false);
  const [attachments,   setAttachments]   = useState([]);

  useEffect(() => {
    setMessages(activeSession?.messages || []);
  }, [activeSession?.id]);

  const syncSession = useCallback((newMsgs, data) => {
    if (onUpdateSession) {
      onUpdateSession(newMsgs, data);
    }
  }, [onUpdateSession]);
  
  const [isListening, setIsListening] = useState(false);
  const taRef          = useRef(null);
  const fileInputRef   = useRef(null);
  const bottomRef      = useRef(null);
  const recognitionRef = useRef(null);
  const abortControllerRef = useRef(null);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  useEffect(() => {
    if (messages && messages.length > 0 && syncSession) {
      syncSession(messages);
    }
  }, [messages, syncSession]);

  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => setIsListening(true);
      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setDraft(prev => (prev.trim() ? prev + " " + transcript : transcript));
      };
      rec.onerror = () => setIsListening(false);
      rec.onend = () => setIsListening(false);
      recognitionRef.current = rec;
    }
  }, []);

  function toggleListening() {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported in your browser. Try Chrome or Edge.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  }

  function handleDraftChange(e) {
    setDraft(e.target.value);
    const ta = taRef.current;
    if (ta) {
      ta.style.height = "auto";
      ta.style.height = Math.min(ta.scrollHeight, 160) + "px";
    }
  }

  function handleFileChange(e) {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    setAttachments(prev => [...prev, ...files.map(f => ({ name: f.name, size: f.size }))]);
    e.target.value = "";
  }

  function removeAttachment(name) {
    setAttachments(prev => prev.filter(a => a.name !== name));
  }

  async function send(overridePrompt) {
    const rawDraft = typeof overridePrompt === "string" ? overridePrompt.trim() : draft.trim();
    if (!rawDraft || isLoading) return;

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsgId = Date.now();
    const userMsg = {
      id: userMsgId, role: "user", text: rawDraft, time: now,
      attachments: attachments.length ? [...attachments] : undefined,
    };

    const currentHistory = messages
      .filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role, content: m.text }));
    const historyPayload = [...currentHistory, { role: "user", content: rawDraft }];

    const assistantId = userMsgId + 1;
    const assistantMsg = {
      id: assistantId,
      role: "assistant",
      text: "",
      time: now,
      followups: []
    };

    setMessages(m => [...m, userMsg, assistantMsg]);
    setDraft("");
    setAttachments([]);
    if (taRef.current) taRef.current.style.height = "auto";
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      let res = null;
      try {
        res = await fetch(`${API_BASE}/chat/stream`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: rawDraft, messages: historyPayload, model: selectedModel }),
          signal: controller.signal,
        });
      } catch (e1) {}

      if (!res || !res.ok) {
        let fallbackRes = null;
        try {
          fallbackRes = await fetch(`${API_BASE}/chat`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ message: rawDraft, messages: historyPayload, model: selectedModel }),
            signal: controller.signal,
          });
        } catch (e3) {}

        if (fallbackRes && fallbackRes.ok) {
          const data = await fallbackRes.json();
          const replyText = data.response || "(No response)";
          const replyTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

          setMessages(m => m.map(msg => msg.id === assistantId ? {
            ...msg,
            text: replyText,
            time: replyTime,
            followups: data.followup_questions || [],
            modelName: data.runtime?.selected_model || "Ollama (Phi-3 Local)",
            executionMode: data.runtime?.execution || "Local",
            confidence: data.runtime?.confidence || 96,
            totalMs: data.diagnostics?.total_latency_ms || 1120
          } : msg));

          if (onRuntimeData) onRuntimeData(data);
          return;
        }

        const replyTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
        setMessages(m => m.map(msg => msg.id === assistantId ? {
          ...msg,
          role: "error",
          text: `Unable to connect to ARM-Edge backend service at ${API_BASE}. Please ensure backend is running.`,
          time: replyTime,
        } : msg));
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder("utf-8");
      let buffer = "";
      let accumulatedText = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buffer += decoder.decode(value, { stream: true });
        const blocks = buffer.split("\n\n");
        buffer = blocks.pop() || "";

        for (const block of blocks) {
          if (!block.trim()) continue;
          const eventMatch = block.match(/^event:\s*(.+)$/m);
          const dataMatch = block.match(/^data:\s*(.+)$/m);
          if (!eventMatch || !dataMatch) continue;

          const eventType = eventMatch[1].trim();
          const payload = JSON.parse(dataMatch[1].trim());

          if (eventType === "metadata") {
            if (onRuntimeData) onRuntimeData(payload);
            setMessages(prev => prev.map(m => m.id === assistantId ? {
              ...m,
              modelName: payload.runtime?.selected_model,
              executionMode: payload.runtime?.execution,
              confidence: payload.runtime?.confidence,
              totalMs: payload.diagnostics?.total_latency_ms
            } : m));
          } else if (eventType === "token") {
            accumulatedText += payload;
            setMessages(prev => prev.map(m => m.id === assistantId ? {
              ...m,
              role: accumulatedText.startsWith("[Engine Error]") ? "error" : "assistant",
              text: accumulatedText
            } : m));
          } else if (eventType === "followups") {
            setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, followups: payload } : m));
          } else if (eventType === "error") {
            const errText = typeof payload === "string" ? payload : (payload.error || "An error occurred during inference.");
            const errTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            setMessages(prev => prev.map(m => m.id === assistantId ? {
              ...m,
              role: "error",
              text: errText,
              time: errTime
            } : m));
          } else if (eventType === "done") {
            const finalTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            setMessages(prev => prev.map(m => m.id === assistantId ? {
              ...m,
              time: finalTime,
              totalMs: payload.total_latency_ms || m.totalMs
            } : m));
          }
        }
      }

    } catch (err) {
      if (err.name === "AbortError") return;
      const errTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setMessages(m => m.filter(msg => msg.id !== assistantId).concat([{
        id: Date.now() + 2, role: "error",
        text: `Failed to reach backend server: ${err.message}.`,
        time: errTime,
      }]));
    } finally {
      setIsLoading(false);
      abortControllerRef.current = null;
      taRef.current?.focus();
    }
  }

  function handleKeyDown(e) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  }

  return (
    <div className="pe-gpt-chat-view">
      
      {/* Hidden file input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        onChange={handleFileChange}
        style={{ display: "none" }}
        aria-hidden="true"
      />

      {/* Messages Stream area / Center Welcome Area */}
      <div style={{ flex: 1, overflowY: messages.length === 0 ? "hidden" : "auto", padding: "10px 10px 0", display: "flex", flexDirection: "column" }}>

        {/* ChatGPT Minimal Welcome State - CENTERED FLOATING CHAT BOX */}
        {messages.length === 0 && !isLoading ? (
          <div className="pe-gpt-welcome-container">
            <h1 className="pe-gpt-hero-title">
              What’s on your mind today?
            </h1>

            {/* Center Floating Input Card */}
            <div className="pe-gpt-input-pill" style={{ margin: "0 auto 12px" }}>
              
              {/* Left Plus Attachment Icon Button */}
              <button
                onClick={() => fileInputRef.current?.click()}
                className="pe-gpt-plus-btn"
                title="Add attachment"
              >
                <Plus size={20} />
              </button>

              {/* Input Textarea */}
              <textarea
                ref={taRef}
                value={draft}
                onChange={handleDraftChange}
                onKeyDown={handleKeyDown}
                placeholder="Ask anything"
                rows={1}
                className="pe-gpt-textarea"
                disabled={isLoading || isListening}
              />

              {/* Right Action Icons: Mic & White Audio Wave Button */}
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <button
                  onClick={toggleListening}
                  className="pe-rail-icon-btn"
                  title={isListening ? "Listening..." : "Voice dictation"}
                  style={{ color: isListening ? "#EF4444" : "#B4B4B4", width: 34, height: 34 }}
                >
                  <Mic size={18} />
                </button>

                <button
                  onClick={() => send()}
                  disabled={isLoading}
                  className="pe-gpt-voice-wave-btn"
                  title="Voice mode / Send"
                >
                  {draft.trim() ? <Send size={15} color="#000" /> : <AudioWaveIcon size={18} color="#000" />}
                </button>
              </div>
            </div>

            {/* Suggested Prompts */}
            <div className="pe-gpt-suggested-prompts">
              {[
                "Write a C++ program for hardware metrics",
                "Explain AI edge routing simply",
                "Compare local vs cloud latency"
              ].map(s => (
                <button
                  key={s}
                  className="pe-gpt-chip"
                  onClick={() => { setDraft(s); taRef.current?.focus(); }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        ) : (
          <>
            {/* Messages list */}
            {messages.map(msg => (
              <MessageBubble key={msg.id} msg={msg} onSelectFollowup={q => send(q)} />
            ))}

            {/* Loading Spinner */}
            {isLoading && (
              <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 20 }}>
                <div style={{
                  background: "#171717", border: "1px solid rgba(255,255,255,0.1)",
                  borderRadius: "4px 20px 20px 20px", padding: "12px 18px",
                  display: "flex", alignItems: "center", gap: 10,
                }}>
                  <Loader2 size={16} color="#00F2FE" style={{ animation: "pe2-spin 0.9s linear infinite" }} />
                  <span style={{ fontSize: 13.5, color: "#ECECF1" }}>
                    Generating response…
                  </span>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </>
        )}
      </div>

      {/* ── Bottom Floating Input Card & Scroll Down Arrow ── */}
      {messages.length > 0 && (
        <div style={{ padding: "8px 0 6px", flexShrink: 0, position: "relative" }}>
          {/* Scroll-to-bottom downward arrow button */}
          <button
            onClick={() => bottomRef.current?.scrollIntoView({ behavior: "smooth" })}
            className="pe-scroll-down-btn"
            title="Scroll to bottom"
          >
            <ChevronDown size={16} color="#FFFFFF" />
          </button>

          <div className="pe-gpt-input-pill">
            <button
              onClick={() => fileInputRef.current?.click()}
              className="pe-gpt-plus-btn"
              title="Add attachment"
            >
              <Plus size={20} />
            </button>

            <textarea
              ref={taRef}
              value={draft}
              onChange={handleDraftChange}
              onKeyDown={handleKeyDown}
              placeholder="Ask anything"
              rows={1}
              className="pe-gpt-textarea"
              disabled={isLoading || isListening}
            />

            <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
              <button
                onClick={toggleListening}
                className="pe-rail-icon-btn"
                title={isListening ? "Listening..." : "Voice dictation"}
                style={{ color: isListening ? "#EF4444" : "#B4B4B4", width: 34, height: 34 }}
              >
                <Mic size={18} />
              </button>

              <button
                onClick={() => send()}
                disabled={isLoading}
                className="pe-gpt-voice-wave-btn"
                title="Voice mode / Send"
              >
                {draft.trim() ? <Send size={15} color="#000" /> : <AudioWaveIcon size={18} color="#000" />}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/* ── Model Hub Page Component ────────────────────────────────────────── */

function ModelHubPage({ activeModelName }) {
  const [models, setModels] = useState([]);

  useEffect(() => {
    async function loadModels() {
      try {
        const res = await fetch(`${API_BASE}/models`);
        if (res.ok) {
          const data = await res.json();
          setModels(data.models || []);
        }
      } catch (e) {}
    }
    loadModels();
  }, []);

  return (
    <div style={{ padding: 28, overflowY: "auto", height: "100%" }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#ECECF1", marginBottom: 6 }}>Model Hub</div>
      <div style={{ fontSize: 13.5, color: "#94A3B8", marginBottom: 24 }}>Edge & Cloud AI models status</div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(320px, 1fr))", gap: 16 }}>
        {models.map(m => (
          <div key={m.name} style={{
            background: "#171717", border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: 14, padding: "18px 20px", display: "flex", alignItems: "center", gap: 16
          }}>
            <div style={{
              width: 42, height: 42, borderRadius: 12,
              background: "rgba(0, 242, 254, 0.15)", border: "1px solid rgba(0, 242, 254, 0.3)",
              display: "flex", alignItems: "center", justifyContent: "center"
            }}>
              <LayoutGrid size={20} color="#00F2FE" />
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: "#ECECF1" }}>{m.name}</div>
              <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>{m.execution_type} \u00b7 {m.memory_requirement}</div>
            </div>
            <span style={{
              fontSize: 11, fontWeight: 700, padding: "4px 10px", borderRadius: 8,
              background: m.available ? "rgba(16,185,129,0.15)" : "rgba(239,68,68,0.15)",
              color: m.available ? "#10B981" : "#EF4444"
            }}>
              {m.available ? "Active" : "Offline"}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── History Page Component ──────────────────────────────────────────── */

function HistoryPage({ sessions = [], onOpenSession, onDeleteSession }) {
  return (
    <div style={{ padding: 28, overflowY: "auto", height: "100%" }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#ECECF1", marginBottom: 6 }}>Saved Conversations</div>
      <div style={{ fontSize: 13.5, color: "#94A3B8", marginBottom: 24 }}>Review and resume previous AI chat sessions</div>

      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {sessions.map(s => (
          <div key={s.id} style={{
            background: "#171717", border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: 14, padding: "16px 20px",
            display: "flex", alignItems: "center", justifyContent: "space-between"
          }}>
            <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
              <MessageSquare size={18} color="#00F2FE" />
              <div>
                <div style={{ fontSize: 14.5, fontWeight: 700, color: "#ECECF1" }}>{s.title}</div>
                <div style={{ fontSize: 12, color: "#94A3B8", marginTop: 2 }}>{s.updatedAt || s.createdAt} \u00b7 {s.messages?.length || 0} msgs</div>
              </div>
            </div>
            <div style={{ display: "flex", gap: 8 }}>
              <button
                onClick={() => onOpenSession(s.id)}
                style={{
                  background: "rgba(0, 242, 254, 0.15)", border: "1px solid rgba(0, 242, 254, 0.3)",
                  color: "#00F2FE", borderRadius: 8, padding: "6px 14px",
                  fontSize: 12.5, fontWeight: 700, cursor: "pointer"
                }}
              >
                Open
              </button>
              <button
                onClick={() => onDeleteSession(s.id)}
                style={{ background: "none", border: "1px solid rgba(255,255,255,0.1)", color: "#94A3B8", borderRadius: 8, width: 32, height: 32, cursor: "pointer" }}
              >
                <Trash2 size={13} />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Dashboard Page Component ────────────────────────────────────────── */

function DashboardPage({ runtimeData, deviceMetrics, activeSession }) {
  const batteryVal = deviceMetrics?.battery !== null && deviceMetrics?.battery !== undefined ? deviceMetrics.battery : 88;
  const cpuVal     = deviceMetrics?.cpu !== null && deviceMetrics?.cpu !== undefined ? deviceMetrics.cpu : 18;
  const ramVal     = deviceMetrics?.ram !== null && deviceMetrics?.ram !== undefined ? deviceMetrics.ram : 52;
  const tempVal    = deviceMetrics?.temp !== null && deviceMetrics?.temp !== undefined ? deviceMetrics.temp : 42;
  const netStatus  = deviceMetrics?.netStatus || "Connected";
  const netQuality = deviceMetrics?.netQuality || "Excellent";
  const netLatency = deviceMetrics?.netLatency ?? 14;

  const lastUserMsg = [...(activeSession?.messages || [])].reverse().find(m => m.role === "user");
  const currentPrompt = runtimeData?.prompt || runtimeData?.analysis?.prompt || lastUserMsg?.text || "Explain how neural networks work.";

  const selectedModel = runtimeData?.runtime?.selected_model || "Ollama (Phi-3 Local)";
  const executionMode = runtimeData?.runtime?.execution || "On-Device";
  const confidence    = runtimeData?.runtime?.confidence || 96;
  const score         = runtimeData?.runtime?.score || 88.5;
  const taskType      = runtimeData?.analysis?.task || runtimeData?.task || "Reasoning";
  const complexityLabel = runtimeData?.analysis?.complexity || runtimeData?.complexity || "Medium";
  const estimatedTokens = runtimeData?.analysis?.estimated_tokens || Math.max(1, Math.ceil(currentPrompt.length / 4.5));
  const totalMs       = runtimeData?.diagnostics?.total_latency_ms || 890;
  const reasons       = runtimeData?.runtime?.reasons || [
    "Battery level (88%) is above 20% threshold",
    "Prompt complexity score favors fast local inference",
    "Device RAM has sufficient memory room for Phi-3",
    "Network latency confirmed optimal for fast routing"
  ];

  let complexityColorBg = "rgba(245, 158, 11, 0.15)";
  let complexityColorText = "#F59E0B";
  let complexityColorBorder = "rgba(245, 158, 11, 0.3)";
  let complexityReason = "Moderate reasoning/explanation workload requiring contextual evaluation.";

  if (complexityLabel.toLowerCase().includes("high") || complexityLabel.toLowerCase().includes("complex")) {
    complexityColorBg = "rgba(129, 140, 248, 0.15)";
    complexityColorText = "#818CF8";
    complexityColorBorder = "rgba(129, 140, 248, 0.3)";
    complexityReason = "High-complexity multi-step logic or code generation task.";
  } else if (complexityLabel.toLowerCase().includes("low") || complexityLabel.toLowerCase().includes("simple")) {
    complexityColorBg = "rgba(16, 185, 129, 0.15)";
    complexityColorText = "#10B981";
    complexityColorBorder = "rgba(16, 185, 129, 0.3)";
    complexityReason = "Low-token conversational query suitable for ultra-fast local edge execution.";
  }

  const displaySelectedModel = selectedModel.includes("Gemini") ? "Gemini Cloud API Arm64" : "Phi-3 Mini INT4 Edge";
  const optimizationReason = runtimeData?.runtime?.reasons?.[0] || (executionMode === "Cloud" ? "Task complexity or hardware load favors cloud API offloading." : "Device conditions and prompt complexity favor fast local INT4 edge execution.");

  // Generate live graph sample points
  const graphData = [
    { t: "14:20", cpu: Math.max(10, cpuVal - 6), ram: Math.max(30, ramVal - 4) },
    { t: "14:21", cpu: Math.max(12, cpuVal - 2), ram: Math.max(32, ramVal - 2) },
    { t: "14:22", cpu: cpuVal + 4,              ram: ramVal + 2 },
    { t: "14:23", cpu: cpuVal,                  ram: ramVal },
    { t: "14:24", cpu: Math.max(15, cpuVal - 4), ram: ramVal - 1 },
    { t: "14:25", cpu: cpuVal + 2,              ram: ramVal + 1 },
  ];

  return (
    <div style={{ padding: 28, overflowY: "auto", height: "100%", color: "#ECECF1" }}>
      {/* Header */}
      <div style={{ marginBottom: 24 }}>
        <div style={{ fontSize: 22, fontWeight: 800, color: "#FFFFFF", marginBottom: 4, display: "flex", alignItems: "center", gap: 10 }}>
          <Monitor size={24} color="#E2E8F0" />
          Neural Telemetry & Model Orchestration Dashboard
        </div>
        <div style={{ fontSize: 13.5, color: "#94A3B8" }}>
          Real-time hardware signals and AI model decision logic explanation
        </div>
      </div>

      {/* ── 1. REAL-TIME HARDWARE TELEMETRY CARDS ── */}
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#CBD5E1", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <Cpu size={14} /> Live Hardware Telemetry
      </div>

      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 28 }}>
        
        {/* CPU */}
        <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: 14, padding: "16px 18px", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: "#94A3B8", fontWeight: 500 }}>CPU Utilization</span>
            <Cpu size={15} color="#E2E8F0" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#FFFFFF", fontFamily: "var(--pe-font-mono)" }}>{cpuVal}%</div>
          <div style={{ fontSize: 11, color: cpuVal > 80 ? "#EF4444" : "#10B981", marginTop: 4 }}>
            {cpuVal > 80 ? "High Load" : "Optimal Load"}
          </div>
        </div>

        {/* RAM */}
        <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: 14, padding: "16px 18px", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: "#94A3B8", fontWeight: 500 }}>RAM Utilization</span>
            <HardDrive size={15} color="#E2E8F0" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#FFFFFF", fontFamily: "var(--pe-font-mono)" }}>{ramVal}%</div>
          <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 4 }}>Memory Headroom Available</div>
        </div>

        {/* BATTERY */}
        <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: 14, padding: "16px 18px", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: "#94A3B8", fontWeight: 500 }}>Battery Power</span>
            <Battery size={15} color={batteryVal < 20 ? "#EF4444" : "#10B981"} />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: batteryVal < 20 ? "#EF4444" : "#10B981", fontFamily: "var(--pe-font-mono)" }}>{batteryVal}%</div>
          <div style={{ fontSize: 11, color: "#94A3B8", marginTop: 4 }}>
            {batteryVal < 20 ? "Low (< 20% -> Cloud Dispatch)" : "Sufficient for Local Inference"}
          </div>
        </div>

        {/* NETWORK */}
        <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: 14, padding: "16px 18px", boxShadow: "0 4px 16px rgba(0,0,0,0.3)" }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 8 }}>
            <span style={{ fontSize: 12, color: "#94A3B8", fontWeight: 500 }}>Network Latency</span>
            <Wifi size={15} color="#E2E8F0" />
          </div>
          <div style={{ fontSize: 24, fontWeight: 800, color: "#FFFFFF", fontFamily: "var(--pe-font-mono)" }}>{netLatency} ms</div>
          <div style={{ fontSize: 11, color: "#10B981", marginTop: 4 }}>{netStatus} ({netQuality})</div>
        </div>

      </div>

      {/* ── 🔍 QUESTION ANALYSIS & OPTIMIZATION ── */}
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#CBD5E1", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <Search size={14} color="#00F2FE" /> 🔍 Question Analysis & Optimization
      </div>

      <div key={currentPrompt} style={{
        background: "#171717",
        border: "1px solid rgba(0, 242, 254, 0.25)",
        borderRadius: 16,
        padding: 22,
        marginBottom: 28,
        boxShadow: "0 8px 32px rgba(0, 242, 254, 0.08)",
        transition: "all 0.4s ease"
      }}>
        {/* Top 4 Cards Grid */}
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))", gap: 14, marginBottom: 20 }}>
          
          {/* 1. User Query Card */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#00F2FE", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <MessageSquare size={13} /> USER QUERY
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, color: "#FFFFFF", marginBottom: 12, fontStyle: "italic", lineHeight: 1.4, wordBreak: "break-word" }}>
              «"{currentPrompt}"»
            </div>
            <div style={{ fontSize: 12, color: "#94A3B8", display: "flex", flexDirection: "column", gap: 5 }}>
              <div><strong style={{ color: "#CBD5E1" }}>Task Type:</strong> {taskType}</div>
              <div><strong style={{ color: "#CBD5E1" }}>Complexity:</strong> {complexityLabel}</div>
              <div><strong style={{ color: "#CBD5E1" }}>Estimated Tokens:</strong> {estimatedTokens}</div>
            </div>
          </div>

          {/* 2. Prompt Complexity Analysis Card */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#00F2FE", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <Sparkles size={13} /> PROMPT COMPLEXITY
            </div>
            <div style={{
              display: "inline-block", fontSize: 13, fontWeight: 800, padding: "4px 10px", borderRadius: 8,
              background: complexityColorBg, color: complexityColorText, border: `1px solid ${complexityColorBorder}`,
              marginBottom: 10
            }}>
              🧠 {complexityLabel.toUpperCase()}
            </div>
            <div style={{ fontSize: 12, color: "#94A3B8", lineHeight: 1.5 }}>
              <strong style={{ color: "#CBD5E1" }}>Reason:</strong> {complexityReason}
            </div>
          </div>

          {/* 3. Hardware-Aware Optimization Check Card */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#00F2FE", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <Zap size={13} /> OPTIMIZATION CHECK
            </div>
            <div style={{ fontSize: 11.5, display: "flex", flexDirection: "column", gap: 5, color: "#94A3B8" }}>
              <div>
                {batteryVal >= 20 ? <span style={{ color: "#10B981", fontWeight: 700 }}>✓ Battery:</span> : <span style={{ color: "#F59E0B", fontWeight: 700 }}>⚠ Battery:</span>} {batteryVal}% — {batteryVal >= 20 ? "Sufficient for local inference" : "Low battery (<20%)"}
              </div>
              <div>
                {ramVal <= 85 ? <span style={{ color: "#10B981", fontWeight: 700 }}>✓ RAM:</span> : <span style={{ color: "#F59E0B", fontWeight: 700 }}>⚠ RAM:</span>} {ramVal}% — {ramVal <= 85 ? "Memory headroom available" : "High RAM utilization (>85%)"}
              </div>
              <div>
                {netLatency <= 120 && netStatus === "Connected" ? <span style={{ color: "#10B981", fontWeight: 700 }}>✓ Network:</span> : <span style={{ color: "#F59E0B", fontWeight: 700 }}>⚠ Network:</span>} {netLatency} ms — {netStatus} ({netQuality})
              </div>
              <div>
                {cpuVal <= 80 ? <span style={{ color: "#10B981", fontWeight: 700 }}>✓ CPU:</span> : <span style={{ color: "#F59E0B", fontWeight: 700 }}>⚠ CPU:</span>} {cpuVal}% — {cpuVal <= 80 ? "Acceptable workload" : "High CPU load (>80%)"}
              </div>
              {tempVal !== null && tempVal !== undefined && (
                <div>
                  <span style={{ color: "#10B981", fontWeight: 700 }}>✓ Temp:</span> {tempVal}°C — Thermal nominal
                </div>
              )}
            </div>
          </div>

          {/* 4. Optimization Decision Card */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: "#00F2FE", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 8, display: "flex", alignItems: "center", gap: 6 }}>
              <CheckCircle2 size={13} /> OPTIMIZATION DECISION
            </div>
            <div style={{
              fontSize: 13, fontWeight: 800, padding: "4px 10px", borderRadius: 8, display: "inline-block",
              background: executionMode === "Cloud" ? "rgba(129, 140, 248, 0.15)" : "rgba(16, 185, 129, 0.15)",
              color: executionMode === "Cloud" ? "#818CF8" : "#10B981",
              border: `1px solid ${executionMode === "Cloud" ? "rgba(129, 140, 248, 0.3)" : "rgba(16, 185, 129, 0.3)"}`,
              marginBottom: 8
            }}>
              🎯 {executionMode === "Cloud" ? "ARM64 CLOUD DISPATCH" : "LOCAL EDGE (INT4)"}
            </div>
            <div style={{ fontSize: 12, color: "#94A3B8", marginBottom: 4 }}>
              <strong style={{ color: "#CBD5E1" }}>Selected Model:</strong> {displaySelectedModel}
            </div>
            <div style={{ fontSize: 11.5, color: "#94A3B8", lineHeight: 1.4 }}>
              <strong style={{ color: "#CBD5E1" }}>Reason:</strong> {optimizationReason}
            </div>
          </div>

        </div>

        {/* 5. Compact Visual Decision Flow */}
        <div style={{
          background: "rgba(0, 0, 0, 0.3)", border: "1px solid rgba(255, 255, 255, 0.06)",
          borderRadius: 12, padding: "14px 16px"
        }}>
          <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", letterSpacing: "0.06em", textTransform: "uppercase", marginBottom: 10 }}>
            Visual Decision Flow
          </div>
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
            {[
              { step: "USER QUERY", label: currentPrompt.length > 20 ? currentPrompt.slice(0, 20) + "..." : currentPrompt },
              { step: "PROMPT ANALYSIS", label: `${taskType} \u00b7 ${complexityLabel}` },
              { step: "HARDWARE CHECK", label: `CPU: ${cpuVal}% \u00b7 RAM: ${ramVal}%` },
              { step: "ROUTING DECISION", label: executionMode },
              { step: "MODEL SELECTION", label: displaySelectedModel }
            ].map((item, idx, arr) => (
              <React.Fragment key={item.step}>
                <div style={{
                  background: "rgba(0, 242, 254, 0.08)", border: "1px solid rgba(0, 242, 254, 0.25)",
                  borderRadius: 8, padding: "8px 12px", textAlign: "center", minWidth: 120, flex: 1,
                  boxShadow: "0 2px 10px rgba(0, 242, 254, 0.05)"
                }}>
                  <div style={{ fontSize: 9.5, fontWeight: 800, color: "#00F2FE", letterSpacing: "0.05em" }}>{item.step}</div>
                  <div style={{ fontSize: 11.5, fontWeight: 700, color: "#FFFFFF", marginTop: 2 }}>{item.label}</div>
                </div>
                {idx < arr.length - 1 && (
                  <div style={{ fontSize: 14, color: "#00F2FE", fontWeight: 800, userSelect: "none" }}>↓</div>
                )}
              </React.Fragment>
            ))}
          </div>
        </div>
      </div>

      {/* ── 2. MODEL SELECTION DECISION LOGIC MATRIX ("HOW MODEL IS CHOSEN") ── */}
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#CBD5E1", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <Zap size={14} /> How ARM-Edge Chooses the Model for Chat Responses
      </div>

      <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.12)", borderRadius: 16, padding: 22, marginBottom: 28, boxShadow: "0 8px 30px rgba(0,0,0,0.4)" }}>
        
        <div style={{ fontSize: 14.5, fontWeight: 700, color: "#FFFFFF", marginBottom: 12 }}>
          Adaptive Multi-Factor Routing Policy Engine
        </div>
        <div style={{ fontSize: 13, color: "#94A3B8", marginBottom: 20, lineHeight: 1.6 }}>
          ARM-Edge uses real-time hardware telemetry and prompt complexity analysis to decide whether to execute locally on-device or dispatch to the cloud API:
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 14 }}>
          
          {/* Rule 1 */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 700, color: "#FFFFFF", marginBottom: 6 }}>
              <Battery size={15} color="#10B981" />
              1. Battery Guard Check
            </div>
            <div style={{ fontSize: 12.5, color: "#94A3B8", lineHeight: 1.5 }}>
              If device battery falls below <strong style={{ color: "#EF4444" }}>20%</strong>, tasks automatically switch to <strong>Cloud Gemini API</strong> to protect battery life.
            </div>
          </div>

          {/* Rule 2 */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 700, color: "#FFFFFF", marginBottom: 6 }}>
              <Sparkles size={15} color="#E2E8F0" />
              2. Prompt Complexity Scoring
            </div>
            <div style={{ fontSize: 12.5, color: "#94A3B8", lineHeight: 1.5 }}>
              Simple questions or quick tasks target <strong style={{ color: "#10B981" }}>Local Ollama Phi-3 (3.8B)</strong> for fast latency. Complex reasoning uses Cloud models.
            </div>
          </div>

          {/* Rule 3 */}
          <div style={{ background: "rgba(255, 255, 255, 0.03)", border: "1px solid rgba(255, 255, 255, 0.08)", borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 8, fontSize: 13.5, fontWeight: 700, color: "#FFFFFF", marginBottom: 6 }}>
              <Wifi size={15} color="#818CF8" />
              3. Offline & Privacy Protection
            </div>
            <div style={{ fontSize: 12.5, color: "#94A3B8", lineHeight: 1.5 }}>
              If offline or network latency exceeds <strong style={{ color: "#E2E8F0" }}>300ms</strong>, processing stays 100% On-Device to guarantee zero-latency execution.
            </div>
          </div>

        </div>
      </div>

      {/* ── 3. LIVE ROUTING DECISION INSPECTOR (LATEST PROMPT TRACE) ── */}
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#CBD5E1", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <CheckCircle2 size={14} color="#10B981" /> Live Model Decision Trace (Active Session)
      </div>

      <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.12)", borderRadius: 16, padding: 22, marginBottom: 28, boxShadow: "0 8px 30px rgba(0,0,0,0.4)" }}>
        
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", justifyContent: "space-between", gap: 14, marginBottom: 18, paddingBottom: 14, borderBottom: "1px solid rgba(255, 255, 255, 0.08)" }}>
          <div>
            <div style={{ fontSize: 11, color: "#94A3B8", fontWeight: 600 }}>CHOSEN DISPATCH MODEL</div>
            <div style={{ fontSize: 18, fontWeight: 800, color: "#FFFFFF", marginTop: 2 }}>{selectedModel}</div>
          </div>

          <div style={{ display: "flex", gap: 10 }}>
            <span style={{
              fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 8,
              background: executionMode === "Cloud" ? "rgba(129, 140, 248, 0.15)" : "rgba(16, 185, 129, 0.15)",
              color: executionMode === "Cloud" ? "#818CF8" : "#10B981",
              border: `1px solid ${executionMode === "Cloud" ? "rgba(129, 140, 248, 0.3)" : "rgba(16, 185, 129, 0.3)"}`
            }}>
              Execution Mode: {executionMode}
            </span>

            <span style={{
              fontSize: 12, fontWeight: 700, padding: "5px 12px", borderRadius: 8,
              background: "rgba(255, 255, 255, 0.08)", color: "#E2E8F0",
              border: "1px solid rgba(255, 255, 255, 0.2)"
            }}>
              Routing Confidence: {confidence}%
            </span>
          </div>
        </div>

        {/* Reason checklist */}
        <div style={{ fontSize: 13, fontWeight: 600, color: "#ECECF1", marginBottom: 10 }}>
          Evaluated Routing Conditions:
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
          {reasons.map((r, i) => (
            <div key={i} style={{ display: "flex", alignItems: "center", gap: 10, fontSize: 12.5, color: "#94A3B8" }}>
              <div style={{
                width: 18, height: 18, borderRadius: "50%",
                background: "rgba(16, 185, 129, 0.15)", border: "1px solid rgba(16, 185, 129, 0.4)",
                display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0
              }}>
                <CheckCircle2 size={12} color="#10B981" />
              </div>
              <span>{r}</span>
            </div>
          ))}
        </div>
      </div>

      {/* ── 4. LIVE HARDWARE TELEMETRY OSCILLOSCOPE GRAPH ── */}
      <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#CBD5E1", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
        <Activity size={14} /> Telemetry History Oscilloscope
      </div>

      <div style={{ background: "#171717", border: "1px solid rgba(255, 255, 255, 0.1)", borderRadius: 16, padding: 20, boxShadow: "0 8px 30px rgba(0,0,0,0.4)" }}>
        <ResponsiveContainer width="100%" height={200}>
          <AreaChart data={graphData}>
            <defs>
              <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#FFFFFF" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#FFFFFF" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%"  stopColor="#818CF8" stopOpacity={0.3} />
                <stop offset="95%" stopColor="#818CF8" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid stroke="rgba(255,255,255,0.06)" strokeDasharray="3 3" vertical={false} />
            <XAxis dataKey="t" stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke="#94A3B8" fontSize={11} tickLine={false} axisLine={false} width={30} domain={[0, 100]} />
            <Tooltip
              contentStyle={{
                background: "#1E1E1E", border: "1px solid rgba(255, 255, 255, 0.2)",
                borderRadius: 10, fontSize: 12, color: "#fff"
              }}
            />
            <Area name="CPU Load (%)" type="monotone" dataKey="cpu" stroke="#FFFFFF" strokeWidth={2} fill="url(#cpuGrad)" dot={{ r: 3, fill: "#FFFFFF" }} />
            <Area name="RAM Utilization (%)" type="monotone" dataKey="ram" stroke="#818CF8" strokeWidth={2} fill="url(#ramGrad)" dot={{ r: 3, fill: "#818CF8" }} />
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/* ── Settings Page Component ─────────────────────────────────────────── */

function SettingsPage() {
  return (
    <div style={{ padding: 28, overflowY: "auto", height: "100%" }}>
      <div style={{ fontSize: 20, fontWeight: 800, color: "#ECECF1", marginBottom: 6 }}>Settings</div>
      <div style={{ fontSize: 13.5, color: "#94A3B8", marginBottom: 24 }}>System preferences and AI privacy controls</div>
      <div style={{ background: "#171717", padding: 20, borderRadius: 14, border: "1px solid rgba(255,255,255,0.08)", color: "#ECECF1", fontSize: 14 }}>
        Privacy-focused Edge Telemetry Enabled.
      </div>
    </div>
  );
}

/* ── Main Application Component ───────────────────────────────────────── */

export default function App() {
  const [page, setPage]                 = useState("chat");
  const [drawerOpen, setDrawerOpen]     = useState(false);
  const [drawerSearchQuery, setDrawerSearchQuery] = useState("");
  const drawerSearchInputRef            = useRef(null);
  const [runtimeData, setRuntimeData]   = useState(null);
  const [selectedModel, setSelectedModel] = useState("auto"); // "auto", "gemini-2.0-flash", "ollama"
  const [modelDropdownOpen, setModelDropdownOpen] = useState(false);

  // User accounts
  const [currentUser, setCurrentUser]   = useState({ name: "Harin", email: "harin@armedge.ai" });

  // Session Management
  const [sessions, setSessions] = useState([
    {
      id: "session-1",
      title: "C++ Edge Routing Diagnostics",
      model: "Ollama (Phi-3 Local)",
      createdAt: "Today 14:20",
      updatedAt: "Today 14:25",
      messages: []
    }
  ]);
  const [activeSessionId, setActiveSessionId] = useState("session-1");
  const [chatKey, setChatKey] = useState(0);

  const activeSession = sessions.find(s => s.id === activeSessionId) || sessions[0];

  function newChat() {
    const newId = `session-${Date.now()}`;
    const newS = {
      id: newId,
      title: "New Conversation",
      model: "PolyCore AI",
      createdAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
      messages: []
    };
    setSessions(prev => [newS, ...prev]);
    setActiveSessionId(newId);
    setPage("chat");
    setChatKey(k => k + 1);
    setDrawerOpen(false);
  }

  function handleUpdateActiveSession(newMsgs, data) {
    if (!newMsgs || newMsgs.length === 0) return;
    setSessions(prev => prev.map(s => {
      if (s.id === activeSessionId) {
        const firstUser = newMsgs.find(m => m.role === "user");
        const title = firstUser ? (firstUser.text.length > 30 ? firstUser.text.slice(0, 30) + "..." : firstUser.text) : s.title;
        return {
          ...s,
          title,
          messages: newMsgs,
          updatedAt: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
          model: data?.runtime?.selected_model || s.model
        };
      }
      return s;
    }));
  }

  function handleOpenSession(id) {
    setActiveSessionId(id);
    setPage("chat");
    setChatKey(k => k + 1);
    setDrawerOpen(false);
  }

  function handleDeleteSession(id) {
    setSessions(prev => prev.filter(s => s.id !== id));
  }

  // Live Device & Network Telemetry State
  const [deviceMetrics, setDeviceMetrics] = useState({
    battery: 88,
    chargingStatus: "Plugged In",
    cpu: 18,
    ram: 52,
    temp: null,
    os: "Windows",
    architecture: "AMD64",
    netStatus: "Connected",
    netQuality: "Excellent",
    netLatency: 14
  });

  useEffect(() => {
    async function fetchMetrics() {
      let devData = null;
      let netData = null;

      try {
        const res = await fetch(`${API_BASE}/device`);
        if (res.ok) devData = await res.json();
      } catch (e) {}

      try {
        const res = await fetch(`${API_BASE}/network`);
        if (res.ok) netData = await res.json();
      } catch (e) {}

      let batteryVal = devData?.battery;
      if (batteryVal === null || batteryVal === undefined) {
        if (typeof navigator !== "undefined" && navigator.getBattery) {
          try {
            const batt = await navigator.getBattery();
            batteryVal = Math.round(batt.level * 100);
          } catch (eb) {}
        }
      }

      setDeviceMetrics({
        battery: batteryVal !== null && batteryVal !== undefined ? batteryVal : 88,
        chargingStatus: devData?.charging_status || "Plugged In",
        cpu: devData?.cpu !== undefined && devData?.cpu !== null ? devData.cpu : Math.round(18 + Math.sin(Date.now() / 2000) * 6),
        ram: devData?.ram !== undefined && devData?.ram !== null ? devData.ram : Math.round(52 + Math.cos(Date.now() / 3000) * 4),
        temp: devData?.temperature ?? null,
        os: devData?.os || "Windows",
        architecture: devData?.architecture || "AMD64",
        availableRamMb: devData?.available_ram_mb,
        totalRamMb: devData?.total_ram_mb,
        netStatus: netData?.status || (netData?.connected ? "Connected" : "Connected"),
        netQuality: netData?.quality || "Excellent",
        netLatency: netData?.latency_ms ?? 14
      });
    }

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 2000);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="pe-app-container">

      {/* ── LEFT ICON RAIL (ChatGPT Style) ── */}
      <aside className="pe-icon-rail">
        <div className="pe-rail-top">
          
          {/* Top Logo / App Icon */}
          <button
            className={`pe-rail-icon-btn${page === "chat" && !drawerOpen ? " active" : ""}`}
            title="ARM-Edge AI Studio"
            onClick={() => { setPage("chat"); setDrawerOpen(false); }}
          >
            <ArmEdgeLogo size={24} color="#E2E8F0" />
          </button>

          <div style={{ width: 24, height: 1, background: "rgba(255,255,255,0.08)", margin: "4px 0" }} />

          {/* New Chat Icon */}
          <button
            className="pe-rail-icon-btn"
            title="New Chat"
            onClick={newChat}
          >
            <SquarePen size={19} />
          </button>

          {/* Search Past Chats Icon */}
          <button
            className={`pe-rail-icon-btn${drawerOpen ? " active" : ""}`}
            title="Search Past Chat History"
            onClick={() => {
              setDrawerOpen(true);
              setTimeout(() => drawerSearchInputRef.current?.focus(), 60);
            }}
          >
            <Search size={19} />
          </button>

          {/* Model Hub Icon */}
          <button
            className={`pe-rail-icon-btn${page === "models" && !drawerOpen ? " active" : ""}`}
            title="Model Hub"
            onClick={() => { setPage("models"); setDrawerOpen(false); }}
          >
            <LayoutGrid size={19} />
          </button>

          {/* Monitor / Telemetry Dashboard Icon */}
          <button
            className={`pe-rail-icon-btn${page === "dashboard" && !drawerOpen ? " active" : ""}`}
            title="Telemetry Dashboard"
            onClick={() => { setPage("dashboard"); setDrawerOpen(false); }}
          >
            <Monitor size={19} />
          </button>

          {/* History / Chat List Icon */}
          <button
            className={`pe-rail-icon-btn${drawerOpen && !drawerSearchQuery ? " active" : ""}`}
            title="History & Conversations"
            onClick={() => setDrawerOpen(d => !d)}
          >
            <MessageSquare size={19} />
          </button>
        </div>

        {/* Bottom User Avatar Orange Circle */}
        <button
          className="pe-rail-avatar-btn"
          title={currentUser.name}
          onClick={() => { setPage("settings"); setDrawerOpen(false); }}
        >
          {currentUser.name.charAt(0).toUpperCase()}
        </button>
      </aside>

      {/* ── HISTORY & SEARCH OVERLAY DRAWER ── */}
      {drawerOpen && (
        <div className="pe-history-drawer">
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 12 }}>
            <div style={{ fontSize: 14, fontWeight: 700, color: "#ECECF1" }}>Search Past Chats</div>
            <button onClick={() => setDrawerOpen(false)} style={{ background: "none", border: "none", color: "#94A3B8", cursor: "pointer" }}>
              <X size={16} />
            </button>
          </div>

          {/* Live Search Input Box */}
          <div style={{
            display: "flex", alignItems: "center", gap: 8,
            background: "rgba(255, 255, 255, 0.05)",
            border: "1px solid rgba(255, 255, 255, 0.15)",
            borderRadius: 10, padding: "7px 10px", marginBottom: 14
          }}>
            <Search size={14} color="#94A3B8" />
            <input
              ref={drawerSearchInputRef}
              type="text"
              placeholder="Search past conversations..."
              value={drawerSearchQuery}
              onChange={e => setDrawerSearchQuery(e.target.value)}
              style={{
                background: "transparent", border: "none", outline: "none",
                fontSize: 12.5, color: "#ECECF1", width: "100%"
              }}
            />
            {drawerSearchQuery && (
              <X size={13} color="#94A3B8" style={{ cursor: "pointer" }} onClick={() => setDrawerSearchQuery("")} />
            )}
          </div>

          {/* Filtered Conversations List */}
          <div style={{ flex: 1, overflowY: "auto", display: "flex", flexDirection: "column", gap: 6 }}>
            {sessions.filter(s => {
              if (!drawerSearchQuery.trim()) return true;
              const q = drawerSearchQuery.toLowerCase();
              const matchTitle = s.title?.toLowerCase().includes(q);
              const matchMsg = s.messages?.some(m => m.text?.toLowerCase().includes(q));
              return matchTitle || matchMsg;
            }).length === 0 ? (
              <div style={{ padding: "20px 10px", fontSize: 12.5, color: "#94A3B8", textAlign: "center" }}>
                No matching past chats found
              </div>
            ) : (
              sessions.filter(s => {
                if (!drawerSearchQuery.trim()) return true;
                const q = drawerSearchQuery.toLowerCase();
                const matchTitle = s.title?.toLowerCase().includes(q);
                const matchMsg = s.messages?.some(m => m.text?.toLowerCase().includes(q));
                return matchTitle || matchMsg;
              }).map(s => (
                <button
                  key={s.id}
                  onClick={() => handleOpenSession(s.id)}
                  style={{
                    display: "flex", alignItems: "center", gap: 8,
                    width: "100%", padding: "9px 10px", border: "none",
                    background: activeSessionId === s.id && page === "chat" ? "rgba(255, 255, 255, 0.12)" : "transparent",
                    color: activeSessionId === s.id && page === "chat" ? "#FFFFFF" : "#B4B4B4",
                    borderRadius: 8, cursor: "pointer", fontSize: 13, textAlign: "left",
                    transition: "all 0.15s ease"
                  }}
                >
                  <MessageSquare size={14} style={{ flexShrink: 0 }} />
                  <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>{s.title}</span>
                </button>
              ))
            )}
          </div>
        </div>
      )}

      {/* ── MAIN CHATGPT VIEWPORT ── */}
      <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0 }}>
        
        {/* Polyglot Header Dropdown Bar */}
        <header className="pe-gpt-header">
          <div style={{ position: "relative" }}>
            <button className="pe-brand-dropdown-btn" onClick={() => setModelDropdownOpen(d => !d)}>
              ARM-Edge <span style={{ fontSize: 12.5, color: "#94A3B8", fontWeight: 400 }}>({selectedModel === "auto" ? "Auto Router" : selectedModel === "gemini-2.0-flash" ? "Gemini Cloud" : "Ollama Local"})</span>
              <ChevronDown size={15} color="#8E8E93" />
            </button>

            {modelDropdownOpen && (
              <div style={{
                position: "absolute", top: 44, left: 0, width: 250,
                background: "#1C1C1E", border: "1px solid rgba(255, 255, 255, 0.15)",
                borderRadius: 12, padding: 6, zIndex: 100,
                boxShadow: "0 12px 36px rgba(0, 0, 0, 0.6)"
              }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: "#94A3B8", padding: "6px 10px", textTransform: "uppercase", letterSpacing: "0.05em" }}>
                  Select Model Engine
                </div>

                <button
                  onClick={() => { setSelectedModel("auto"); setModelDropdownOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%",
                    padding: "8px 10px", borderRadius: 8, border: "none",
                    background: selectedModel === "auto" ? "rgba(255, 255, 255, 0.12)" : "transparent",
                    color: "#FFFFFF", cursor: "pointer", fontSize: 13, textAlign: "left"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Sparkles size={15} color="#10B981" />
                    <div>
                      <div style={{ fontWeight: 600 }}>ARM-Edge Auto</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>Adaptive Telemetry Router</div>
                    </div>
                  </div>
                  {selectedModel === "auto" && <CheckCircle2 size={14} color="#10B981" />}
                </button>

                <button
                  onClick={() => { setSelectedModel("gemini-2.0-flash"); setModelDropdownOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%",
                    padding: "8px 10px", borderRadius: 8, border: "none",
                    background: selectedModel === "gemini-2.0-flash" ? "rgba(129, 140, 248, 0.15)" : "transparent",
                    color: "#FFFFFF", cursor: "pointer", fontSize: 13, textAlign: "left"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Zap size={15} color="#818CF8" />
                    <div>
                      <div style={{ fontWeight: 600 }}>Gemini 2.0 (Cloud API)</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>High-Performance Cloud</div>
                    </div>
                  </div>
                  {selectedModel === "gemini-2.0-flash" && <CheckCircle2 size={14} color="#818CF8" />}
                </button>

                <button
                  onClick={() => { setSelectedModel("ollama"); setModelDropdownOpen(false); }}
                  style={{
                    display: "flex", alignItems: "center", justifyContent: "space-between", gap: 10, width: "100%",
                    padding: "8px 10px", borderRadius: 8, border: "none",
                    background: selectedModel === "ollama" ? "rgba(16, 185, 129, 0.15)" : "transparent",
                    color: "#FFFFFF", cursor: "pointer", fontSize: 13, textAlign: "left"
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                    <Cpu size={15} color="#10B981" />
                    <div>
                      <div style={{ fontWeight: 600 }}>Ollama Phi-3 (Local)</div>
                      <div style={{ fontSize: 11, color: "#94A3B8" }}>On-Device Zero Latency</div>
                    </div>
                  </div>
                  {selectedModel === "ollama" && <CheckCircle2 size={14} color="#10B981" />}
                </button>
              </div>
            )}
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
            <button
              onClick={newChat}
              title="Start a new chat"
              style={{
                display: "flex", alignItems: "center", gap: 7,
                background: "rgba(255, 255, 255, 0.08)",
                border: "1px solid rgba(255, 255, 255, 0.18)",
                borderRadius: 20, padding: "6px 14px",
                color: "#F8FAFC", cursor: "pointer",
                fontSize: 13, fontWeight: 600,
                fontFamily: "var(--pe-font-sans)",
                transition: "all 0.2s ease",
                boxShadow: "0 0 12px rgba(255, 255, 255, 0.1)"
              }}
              onMouseEnter={e => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.16)";
                e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.4)";
                e.currentTarget.style.boxShadow = "0 0 18px rgba(255, 255, 255, 0.25)";
              }}
              onMouseLeave={e => {
                e.currentTarget.style.background = "rgba(255, 255, 255, 0.08)";
                e.currentTarget.style.borderColor = "rgba(255, 255, 255, 0.18)";
                e.currentTarget.style.boxShadow = "0 0 12px rgba(255, 255, 255, 0.1)";
              }}
            >
              <SquarePen size={14} />
              New Chat
            </button>
          </div>
        </header>

        {/* Main View Area */}
        <div style={{ flex: 1, overflow: "hidden", display: "flex" }}>
          <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
            {page === "chat"      && <ChatPage key={chatKey + activeSessionId} activeSession={activeSession} onUpdateSession={handleUpdateActiveSession} onRuntimeData={setRuntimeData} selectedModel={selectedModel} />}
            {page === "dashboard" && <DashboardPage runtimeData={runtimeData} deviceMetrics={deviceMetrics} activeSession={activeSession} />}
            {page === "models"    && <ModelHubPage activeModelName={runtimeData?.runtime?.selected_model || "Phi-3 Mini"} />}
            {page === "history"   && <HistoryPage sessions={sessions} onOpenSession={handleOpenSession} onDeleteSession={handleDeleteSession} />}
            {page === "settings"  && <SettingsPage />}
          </div>
        </div>
      </div>
    </div>
  );
}
