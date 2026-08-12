import React, { useState, useRef, useEffect, useCallback } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import {
  MessageSquare, LayoutGrid, Clock,
  Settings, Battery, Cpu, HardDrive, Thermometer, Wifi,
  Sun, Moon, Bell, Plus, Paperclip, Send,
  CheckCircle2, ChevronDown, Copy, ThumbsUp, ThumbsDown,
  Share2, Zap, Mic, X, FileText, Loader2, Globe2 as Globe,
  AlertCircle, RotateCcw, Volume2, VolumeX, Radio, Trash2, RefreshCw, Square, Activity
} from "lucide-react";
import {
  ResponsiveContainer, AreaChart, Area,
  XAxis, YAxis, Tooltip, CartesianGrid,
} from "recharts";


/* ── Constants ─────────────────────────────────────────────────────────── */

const API_BASE = "/api/v1";

/* ── Micro-components ─────────────────────────────────────────────────── */

function ProgressBar({ value, color, max = 100 }) {
  const safeVal = typeof value === "number" ? value : 0;
  return (
    <div style={{ width: "100%", height: 5, borderRadius: 999, background: "var(--pe2-track)", overflow: "hidden" }}>
      <div style={{
        width: `${Math.min(100, (safeVal / max) * 100)}%`,
        height: "100%", borderRadius: 999, background: color,
        transition: "width 0.6s ease",
      }} />
    </div>
  );
}

function MetricRow({ m, compact = false }) {
  return (
    <div style={{ marginBottom: compact ? 8 : 12 }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 3 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <m.icon size={compact ? 11 : 13} color="var(--pe2-text-lo)" />
          <span style={{ fontSize: compact ? 11 : 12, color: "var(--pe2-text-mid)" }}>{m.label}</span>
        </div>
        <span style={{
          fontSize: compact ? 11 : 12, fontWeight: 600,
          color: m.isText ? m.color : "var(--pe2-text-hi)",
        }}>
          {m.isText ? m.unit : `${m.value ?? 0}${m.unit}`}
        </span>
      </div>
      {!m.isText && <ProgressBar value={m.value} color={m.color} />}
    </div>
  );
}

function CheckBullet({ text }) {
  return (
    <div style={{ display: "flex", alignItems: "flex-start", gap: 8, marginBottom: 7 }}>
      <div style={{
        width: 16, height: 16, borderRadius: "50%", background: "var(--pe2-primary)",
        display: "flex", alignItems: "center", justifyContent: "center",
        flexShrink: 0, marginTop: 1,
      }}>
        <svg width="8" height="8" viewBox="0 0 12 12" fill="none">
          <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </div>
      <span style={{ fontSize: 12, color: "var(--pe2-text-mid)", lineHeight: 1.45 }}>{text}</span>
    </div>
  );
}

/* ── Right Panel ─────────────────────────────────────────────────────── */

function RightPanel({ runtimeData, deviceMetrics }) {
  const batteryVal = deviceMetrics ? deviceMetrics.battery : null;
  const cpuVal     = deviceMetrics ? deviceMetrics.cpu : null;
  const ramVal     = deviceMetrics ? deviceMetrics.ram : null;
  const tempVal    = deviceMetrics ? deviceMetrics.temp : null;
  const netLabel   = deviceMetrics ? deviceMetrics.netStatus : "Checking...";
  const netQuality = deviceMetrics ? deviceMetrics.netQuality : "Checking...";

  const dynamicMetrics = [
    { key: "battery", label: "Battery",     value: batteryVal,   unit: batteryVal !== null && batteryVal !== undefined ? "%" : "Unavailable", color: "#10b981", icon: Battery,     maxVal: 100, isText: batteryVal === null || batteryVal === undefined },
    { key: "cpu",     label: "CPU Usage",   value: cpuVal,       unit: cpuVal !== null && cpuVal !== undefined ? "%" : "Unavailable", color: "#3b82f6", icon: Cpu,         maxVal: 100, isText: cpuVal === null || cpuVal === undefined },
    { key: "ram",     label: "RAM Usage",   value: ramVal,       unit: ramVal !== null && ramVal !== undefined ? "%" : "Unavailable", color: "#8b5cf6", icon: HardDrive,   maxVal: 100, isText: ramVal === null || ramVal === undefined },
    { key: "temp",    label: "Temperature", value: tempVal,      unit: tempVal !== null && tempVal !== undefined ? "\u00b0C" : "N/A", color: "#f59e0b", icon: Thermometer, maxVal: 100, isText: tempVal === null || tempVal === undefined },
    { key: "net",     label: "Network",     value: null,         unit: `${netLabel} (${netQuality})`, color: netLabel === "Connected" ? "#10b981" : "#ef4444", icon: Wifi, isText: true },
  ];

  const perfItems = [
    { label: "Latency",     val: runtimeData?.runtime?.estimated_latency ? runtimeData.runtime.estimated_latency : "\u2014", sub: "Target"    },
    { label: "Power Usage", val: runtimeData?.runtime?.selected_model?.toLowerCase().includes("tiny") ? "Ultra-Low" : "Low", sub: "Efficient" },
    { label: "Quality",     val: runtimeData?.runtime?.execution === "Cloud" ? "Supreme" : "High",  sub: "Optimal"   },
  ];

  const selectedModel = runtimeData?.runtime?.selected_model ? runtimeData.runtime.selected_model : "N/A";
  const confidence    = runtimeData?.runtime?.confidence !== undefined ? runtimeData.runtime.confidence : 0;
  const execution     = runtimeData?.runtime?.execution ? runtimeData.runtime.execution : "N/A";
  const reasons       = runtimeData?.runtime?.reasons && runtimeData.runtime.reasons.length > 0 ? runtimeData.runtime.reasons : [
    "No runtime execution data available yet",
  ];

  return (
    <div className="pe2-right-panel">
      {/* Device Status */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 14 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <Zap size={12} color="var(--pe2-primary)" />
          <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--pe2-text-mid)" }}>
            Current Device Status
          </span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 5 }}>
          <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", animation: "pe2-pulse 2s ease infinite" }} />
          <span style={{ fontSize: 11.5, color: "#10b981", fontWeight: 600 }}>Live</span>
        </div>
      </div>
      {dynamicMetrics.map(m => <MetricRow key={m.key} m={m} />)}

      <div style={{ height: 1, background: "var(--pe2-border)", margin: "12px 0 18px" }} />

      {/* Execution Decision */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 14 }}>
        <Zap size={12} color="var(--pe2-primary)" />
        <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--pe2-text-mid)" }}>
          Execution Decision
        </span>
      </div>

      {/* Selected Model */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 11.5, color: "var(--pe2-text-mid)", marginBottom: 5 }}>Selected Model</div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <span style={{ fontSize: 20, fontWeight: 700, color: "var(--pe2-text-hi)", letterSpacing: "-0.3px" }}>{selectedModel}</span>
          <span style={{
            fontSize: 11, fontWeight: 600, padding: "3px 9px", borderRadius: 6,
            background: "var(--pe2-primary-light)", color: "var(--pe2-primary)",
          }}>{execution}</span>
        </div>
      </div>

      {/* Confidence */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 5 }}>
          <span style={{ fontSize: 12, color: "var(--pe2-text-mid)" }}>Confidence</span>
          <span style={{ fontSize: 12, fontWeight: 700, color: "var(--pe2-text-hi)" }}>{confidence}%</span>
        </div>
        <ProgressBar value={confidence} color="var(--pe2-primary)" />
      </div>

      {/* Why */}
      <div style={{ marginBottom: 14 }}>
        <div style={{ fontSize: 12, color: "var(--pe2-text-mid)", marginBottom: 8 }}>Why this model?</div>
        {reasons.map(r => <CheckBullet key={r} text={r} />)}
      </div>

      <div style={{ height: 1, background: "var(--pe2-border)", marginBottom: 14 }} />

      {/* Estimated Perf */}
      <div style={{ display: "flex", alignItems: "center", gap: 6, marginBottom: 10 }}>
        <Zap size={12} color="var(--pe2-primary)" />
        <span style={{ fontSize: 10.5, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--pe2-text-mid)" }}>
          Estimated Performance
        </span>
      </div>
      <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr", gap: 8 }}>
        {perfItems.map(p => (
          <div key={p.label} style={{
            background: "var(--pe2-bg)", border: "1px solid var(--pe2-border)",
            borderRadius: 9, padding: "10px 6px", textAlign: "center",
          }}>
            <div style={{ fontSize: 10, color: "var(--pe2-text-lo)", marginBottom: 3 }}>{p.label}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: "var(--pe2-text-hi)", marginBottom: 2 }}>{p.val}</div>
            <div style={{ fontSize: 10.5, color: "#10b981", fontWeight: 500 }}>{p.sub}</div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Markdown Components ──────────────────────────────────────────────── */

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
      margin: "10px 0",
      borderRadius: 8,
      overflow: "hidden",
      border: "1px solid var(--pe2-border)",
      background: "#0d1117"
    }}>
      <div style={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        padding: "6px 12px",
        background: "#161b22",
        borderBottom: "1px solid rgba(255,255,255,0.1)",
        fontSize: 11,
        color: "#8b949e",
        fontFamily: "monospace"
      }}>
        <span>{language ? language.toUpperCase() : "CODE"}</span>
        <button
          onClick={handleCopyCode}
          style={{
            background: "none",
            border: "none",
            color: copied ? "#10b981" : "#8b949e",
            cursor: "pointer",
            display: "flex",
            alignItems: "center",
            gap: 4,
            fontSize: 11,
            padding: 0
          }}
        >
          <Copy size={12} />
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre style={{
        margin: 0,
        padding: "12px 14px",
        overflowX: "auto",
        fontSize: 13,
        lineHeight: 1.5,
        color: "#e6edf3",
        fontFamily: "Consolas, Monaco, 'Andale Mono', 'Ubuntu Mono', monospace"
      }}>
        <code>{codeString}</code>
      </pre>
    </div>
  );
}

function MarkdownRenderer({ content }) {
  if (!content) return null;
  return (
    <div className="pe2-markdown-content" style={{ fontSize: 13.5, lineHeight: 1.65 }}>
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          code({ inline, className, children, ...props }) {
            if (inline) {
              return (
                <code style={{
                  background: "rgba(0,242,254,0.1)",
                  color: "var(--pe2-primary)",
                  padding: "2px 6px",
                  borderRadius: 4,
                  fontSize: 12.5,
                  fontFamily: "monospace"
                }} {...props}>
                  {children}
                </code>
              );
            }
            return <CodeBlock className={className}>{children}</CodeBlock>;
          },
          p({ children }) {
            return <p style={{ margin: "0 0 10px 0" }}>{children}</p>;
          },
          h1({ children }) {
            return <h1 style={{ fontSize: 18, fontWeight: 700, margin: "14px 0 8px 0" }}>{children}</h1>;
          },
          h2({ children }) {
            return <h2 style={{ fontSize: 16, fontWeight: 700, margin: "12px 0 6px 0" }}>{children}</h2>;
          },
          h3({ children }) {
            return <h3 style={{ fontSize: 14.5, fontWeight: 700, margin: "10px 0 6px 0" }}>{children}</h3>;
          },
          ul({ children }) {
            return <ul style={{ paddingLeft: 20, margin: "6px 0 10px 0" }}>{children}</ul>;
          },
          ol({ children }) {
            return <ol style={{ paddingLeft: 20, margin: "6px 0 10px 0" }}>{children}</ol>;
          },
          li({ children }) {
            return <li style={{ marginBottom: 4 }}>{children}</li>;
          },
          blockquote({ children }) {
            return (
              <blockquote style={{
                borderLeft: "3px solid var(--pe2-primary)",
                margin: "10px 0",
                paddingLeft: 12,
                color: "var(--pe2-text-mid)",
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

/* ── Message Bubble ───────────────────────────────────────────────────── */

function MessageBubble({ msg, onSelectFollowup }) {
  const [liked,  setLiked]  = useState(null); // null | "up" | "down"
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
      <div style={{ display: "flex", justifyContent: "flex-end", marginBottom: 20 }}>
        <div style={{ display: "flex", alignItems: "flex-start", gap: 10, maxWidth: "65%" }}>
          <div style={{
            background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
            borderRadius: "12px 12px 4px 12px", padding: "11px 15px",
            fontSize: 14, color: "var(--pe2-text-hi)", lineHeight: 1.55,
            boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
          }}>
            {msg.text}
            {msg.attachments && msg.attachments.length > 0 && (
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 8 }}>
                {msg.attachments.map(a => (
                  <div key={a.name} style={{
                    display: "flex", alignItems: "center", gap: 5,
                    background: "var(--pe2-primary-light)", borderRadius: 6,
                    padding: "3px 8px", fontSize: 11, color: "var(--pe2-primary)",
                  }}>
                    <FileText size={11} />
                    {a.name}
                  </div>
                ))}
              </div>
            )}
          </div>
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 4, flexShrink: 0 }}>
            <div style={{
              width: 30, height: 30, borderRadius: "50%",
              background: "linear-gradient(135deg,#00f2fe,#4facfe)",
              fontSize: 12, fontWeight: 700, color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>H</div>
            <span style={{ fontSize: 10.5, color: "var(--pe2-text-lo)" }}>{msg.time}</span>
          </div>
        </div>
      </div>
    );
  }

  if (msg.role === "error") {
    return (
      <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 20 }}>
        <div style={{
          display: "flex", alignItems: "flex-start", gap: 10, maxWidth: "70%",
          background: "rgba(239,68,68,0.08)", border: "1px solid rgba(239,68,68,0.2)",
          borderRadius: "12px 12px 12px 4px", padding: "11px 15px",
        }}>
          <AlertCircle size={16} color="#ef4444" style={{ flexShrink: 0, marginTop: 2 }} />
          <span style={{ fontSize: 13.5, color: "#ef4444", lineHeight: 1.55 }}>{msg.text}</span>
        </div>
      </div>
    );
  }

  // assistant message
  return (
    <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 14 }}>
      <div style={{ maxWidth: "80%", minWidth: 0 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
          <div style={{
            width: 28, height: 28, borderRadius: 8, flexShrink: 0,
            background: "linear-gradient(135deg,#00f2fe,#4facfe)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Zap size={13} color="white" />
          </div>
          <span style={{ fontSize: 12.5, fontWeight: 600, color: "var(--pe2-text-hi)" }}>Polyglot-Edge</span>
          <span style={{ fontSize: 10.5, color: "var(--pe2-text-lo)" }}>{msg.time}</span>
        </div>
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: "4px 12px 12px 12px", padding: "13px 15px",
          fontSize: 13.5, color: "var(--pe2-text-hi)", lineHeight: 1.7,
          boxShadow: "0 1px 4px rgba(0,0,0,0.06)", wordBreak: "break-word",
        }}>
          <MarkdownRenderer content={msg.text || "..."} />
        </div>
        {/* Action buttons */}
        <div style={{ display: "flex", gap: 6, marginTop: 8, marginLeft: 2 }}>
          <button
            title={copied ? "Copied!" : "Copy"}
            className="pe2-icon-btn"
            onClick={handleCopy}
            aria-label="Copy message"
            style={{ color: copied ? "var(--pe2-primary)" : undefined }}
          >
            <Copy size={13} />
          </button>
          <button
            title={speaking ? "Stop speech" : "Speak Response"}
            className="pe2-icon-btn"
            onClick={handleSpeak}
            aria-label="Speak message"
            style={{ color: speaking ? "#00f2fe" : undefined, borderColor: speaking ? "#00f2fe" : undefined }}
          >
            {speaking ? <VolumeX size={13} /> : <Volume2 size={13} />}
          </button>
          <button
            title="Like"
            className="pe2-icon-btn"
            onClick={() => setLiked(l => l === "up" ? null : "up")}
            aria-label="Like"
            aria-pressed={liked === "up"}
            style={{ color: liked === "up" ? "#10b981" : undefined }}
          >
            <ThumbsUp size={13} />
          </button>
          <button
            title="Dislike"
            className="pe2-icon-btn"
            onClick={() => setLiked(l => l === "down" ? null : "down")}
            aria-label="Dislike"
            aria-pressed={liked === "down"}
            style={{ color: liked === "down" ? "#ef4444" : undefined }}
          >
            <ThumbsDown size={13} />
          </button>
          <button title="Share" className="pe2-icon-btn" onClick={handleShare} aria-label="Share">
            <Share2 size={13} />
          </button>
        </div>

        {/* Follow-up question chips */}
        {msg.followups && msg.followups.length > 0 && (
          <div style={{ marginTop: 12, paddingTop: 10, borderTop: "1px dashed var(--pe2-border)" }}>
            <div style={{ fontSize: 11.5, fontWeight: 600, color: "var(--pe2-text-mid)", marginBottom: 8, display: "flex", alignItems: "center", gap: 5 }}>
              <Zap size={12} color="var(--pe2-primary)" />
              Suggested Follow-up Questions:
            </div>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
              {msg.followups.map((q, idx) => (
                <button
                  key={idx}
                  onClick={() => onSelectFollowup && onSelectFollowup(q)}
                  style={{
                    background: "var(--pe2-primary-light)",
                    border: "1px solid rgba(0,242,254,0.3)",
                    borderRadius: 16,
                    padding: "6px 12px",
                    fontSize: 12,
                    color: "var(--pe2-primary)",
                    cursor: "pointer",
                    textAlign: "left",
                    transition: "all 0.15s ease",
                    fontFamily: "Inter, sans-serif",
                    fontWeight: 500,
                    display: "flex",
                    alignItems: "center",
                    gap: 6
                  }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(0,242,254,0.2)";
                    e.currentTarget.style.transform = "translateY(-1px)";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = "var(--pe2-primary-light)";
                    e.currentTarget.style.transform = "translateY(0)";
                  }}
                >
                  <span>{q}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

/* ── Runtime Card ─────────────────────────────────────────────────────── */

function buildRuntimeSteps(apiData) {
  if (!apiData) return null;
  const d = apiData.diagnostics;
  return [
    { id: 1, label: "Analyzing Request",      desc: `Task: ${apiData.task} \u00b7 ${apiData.complexity} complexity`,                                                             ms: Math.round(d.analysis_latency_ms),       done: true },
    { id: 2, label: "Reading Device Metrics", desc: `CPU ${apiData.device.cpu}% \u00b7 RAM ${apiData.device.ram}% \u00b7 Temp ${apiData.device.temperature ?? "\u2014"}\u00b0C`, ms: Math.round(d.device_read_latency_ms),   done: true },
    { id: 3, label: "Checking Network",       desc: `${apiData.network.status} \u00b7 ${apiData.network.quality} \u00b7 ${apiData.network.latency_ms} ms`,                        ms: Math.round(d.network_check_latency_ms), done: true },
    { id: 4, label: "Optimizing Execution",   desc: "Evaluating candidates and scoring strategies",                                                                                ms: Math.round(d.routing_latency_ms),        done: true },
    { id: 5, label: `Selected: ${apiData.runtime.selected_model}`, desc: `${apiData.runtime.execution} execution \u00b7 confidence ${apiData.runtime.confidence}%`,              ms: null,                                    done: true },
    { id: 6, label: "Response Generated",     desc: "Pipeline complete",                                                                                                          ms: Math.round(d.total_latency_ms),          done: true },
  ];
}

function RuntimeCard({ open, onToggle, steps, totalMs }) {
  if (!steps) return null;
  return (
    <div style={{
      background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
      borderRadius: 12, marginBottom: 16, overflow: "hidden",
      boxShadow: "0 1px 4px rgba(0,0,0,0.06)",
    }}>
      {/* Header */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "12px 16px",
        borderBottom: open ? "1px solid var(--pe2-border)" : "none",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{
            width: 22, height: 22, borderRadius: 7,
            background: "linear-gradient(135deg,#00f2fe,#4facfe)",
            display: "flex", alignItems: "center", justifyContent: "center",
          }}>
            <Zap size={12} color="white" />
          </div>
          <span style={{ fontSize: 13.5, fontWeight: 600, color: "var(--pe2-text-hi)" }}>PolyCore Runtime</span>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <span style={{ fontSize: 12.5, color: "#10b981", fontWeight: 500 }}>
            \u2713 Completed in {(totalMs / 1000).toFixed(2)}s
          </span>
          <button
            onClick={onToggle}
            style={{
              background: "none", border: "none", cursor: "pointer",
              color: "var(--pe2-text-mid)", display: "flex",
              transition: "transform 0.2s",
              transform: open ? "rotate(0deg)" : "rotate(-90deg)",
            }}
            aria-label={open ? "Collapse runtime" : "Expand runtime"}
          >
            <ChevronDown size={15} />
          </button>
        </div>
      </div>

      {/* Steps */}
      {open && steps.map((step, i) => (
        <div key={step.id} style={{
          display: "flex", alignItems: "flex-start", gap: 12, padding: "10px 16px",
          borderBottom: i < steps.length - 1 ? "1px solid var(--pe2-border-lo)" : "none",
        }}>
          <div style={{
            width: 22, height: 22, borderRadius: "50%", background: "var(--pe2-primary)",
            display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
          }}>
            <svg width="11" height="11" viewBox="0 0 12 12" fill="none">
              <path d="M2 6l3 3 5-5" stroke="white" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <div style={{ fontSize: 13, fontWeight: 500, color: "var(--pe2-text-hi)" }}>{step.label}</div>
            <div style={{ fontSize: 11.5, color: "var(--pe2-text-mid)", marginTop: 1 }}>{step.desc}</div>
          </div>
          <div style={{ textAlign: "right", flexShrink: 0 }}>
            {step.ms !== null && (
              <div style={{ fontSize: 12, color: "var(--pe2-text-mid)", fontVariantNumeric: "tabular-nums" }}>{step.ms} ms</div>
            )}
            <div style={{ marginTop: 3, display: "flex", justifyContent: "flex-end" }}>
              <CheckCircle2 size={13} color="#10b981" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

/* ── Chat Page ────────────────────────────────────────────────────────── */

function ChatPage({ onRuntimeData, _deviceMetrics }) {
  const [messages,        setMessages]        = useState([]);
  const [draft,           setDraft]           = useState("");
  const [runtimeOpen,     setRuntimeOpen]     = useState(true);
  const [isLoading,       setIsLoading]       = useState(false);
  const [attachments,     setAttachments]     = useState([]);
  const [runtimeHistory,  setRuntimeHistory]  = useState([]); // [{msgId, steps, totalMs}]
  
  // High-tech Speech states
  const [isListening, setIsListening] = useState(false);
  const [activePill, setActivePill] = useState(null); // null | "search" | "think" | "canvas"
  const [dragOver, setDragOver] = useState(false);

  const taRef        = useRef(null);
  const fileInputRef = useRef(null);
  const bottomRef    = useRef(null);
  const recognitionRef = useRef(null);
  const abortControllerRef = useRef(null);

  // Auto-scroll to bottom
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, isLoading]);

  function stopGeneration() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setIsLoading(false);
  }

  function clearChat() {
    stopGeneration();
    setMessages([]);
    setRuntimeHistory([]);
    if (onRuntimeData) onRuntimeData(null);
  }

  function retryLastResponse() {
    const lastUserMsg = [...messages].reverse().find(m => m.role === "user");
    if (lastUserMsg && !isLoading) {
      send(lastUserMsg.text);
    }
  }

  // Speech Recognition initialization
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const rec = new SpeechRecognition();
      rec.continuous = false;
      rec.interimResults = false;
      rec.lang = "en-US";

      rec.onstart = () => {
        setIsListening(true);
      };
      rec.onresult = (e) => {
        const transcript = e.results[0][0].transcript;
        setDraft(prev => {
          const spacing = prev.trim() ? " " : "";
          return prev + spacing + transcript;
        });
      };
      rec.onerror = () => {
        setIsListening(false);
      };
      rec.onend = () => {
        setIsListening(false);
      };
      recognitionRef.current = rec;
    }
  }, []);

  function toggleListening() {
    if (!recognitionRef.current) {
      alert("Speech recognition is not supported in your browser. Please try Chrome or Microsoft Edge.");
      return;
    }
    if (isListening) {
      recognitionRef.current.stop();
    } else {
      recognitionRef.current.start();
    }
  }

  // Paste image handler
  useEffect(() => {
    function handlePaste(e) {
      const items = e.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf("image") !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            setAttachments(prev => [...prev, { name: file.name || "pasted-image.png", size: file.size }]);
          }
        }
      }
    }
    document.addEventListener("paste", handlePaste);
    return () => document.removeEventListener("paste", handlePaste);
  }, []);

  // Drag and drop handlers
  function handleDragOver(e) {
    e.preventDefault();
    setDragOver(true);
  }
  function handleDragLeave() {
    setDragOver(false);
  }
  function handleDrop(e) {
    e.preventDefault();
    setDragOver(false);
    const files = Array.from(e.dataTransfer.files || []);
    if (!files.length) return;
    setAttachments(prev => [...prev, ...files.map(f => ({ name: f.name, size: f.size }))]);
  }

  // Auto-grow textarea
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

    let t = rawDraft;
    if (activePill === "search") {
      t = `[Search] ${rawDraft}`;
    } else if (activePill === "think") {
      t = `[Think] ${rawDraft}`;
    } else if (activePill === "canvas") {
      t = `[Canvas] ${rawDraft}`;
    }

    const now = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const userMsgId = Date.now();
    const userMsg = {
      id: userMsgId, role: "user", text: t, time: now,
      attachments: attachments.length ? [...attachments] : undefined,
    };

    // Construct full conversation history payload for multi-turn context memory
    const currentHistory = messages
      .filter(m => m.role === "user" || m.role === "assistant")
      .map(m => ({ role: m.role, content: m.text }));
    const historyPayload = [...currentHistory, { role: "user", content: t }];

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
    setActivePill(null);
    if (taRef.current) taRef.current.style.height = "auto";
    setIsLoading(true);

    const controller = new AbortController();
    abortControllerRef.current = controller;

    try {
      const res = await fetch(`${API_BASE}/chat/stream`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: t, messages: historyPayload }),
        signal: controller.signal,
      });

      if (!res.ok) {
        // Fallback to standard chat endpoint if stream endpoint is not OK
        const fallbackRes = await fetch(`${API_BASE}/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ message: t, messages: historyPayload }),
          signal: controller.signal,
        });

        if (!fallbackRes.ok) {
          const errData = await fallbackRes.json().catch(() => ({}));
          throw new Error(errData.detail || `HTTP ${fallbackRes.status}`);
        }

        const data = await fallbackRes.json();
        const replyText = data.response || "(No response)";
        const replyTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });

        setMessages(m => m.map(msg => msg.id === assistantId ? {
          ...msg,
          text: replyText,
          time: replyTime,
          followups: data.followup_questions || []
        } : msg));

        if (onRuntimeData) onRuntimeData(data);
        const steps = buildRuntimeSteps(data);
        const totalMs = data.diagnostics.total_latency_ms;
        setRuntimeHistory(prev => [...prev, { msgId: assistantId, steps, totalMs }]);
        return;
      }

      // Handle real-time stream SSE response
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
            const steps = buildRuntimeSteps(payload);
            setRuntimeHistory(prev => [...prev, { msgId: assistantId, steps, totalMs: 0 }]);
          } else if (eventType === "token") {
            accumulatedText += payload;
            setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, text: accumulatedText } : m));
          } else if (eventType === "followups") {
            setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, followups: payload } : m));
          } else if (eventType === "done") {
            const finalTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
            const totalMs = payload.total_latency_ms || 0;
            setMessages(prev => prev.map(m => m.id === assistantId ? { ...m, time: finalTime } : m));
            setRuntimeHistory(prev => prev.map(r => r.msgId === assistantId ? { ...r, totalMs } : r));
          }
        }
      }

    } catch (err) {
      if (err.name === "AbortError") {
        console.log("Stream request aborted by user.");
        return;
      }
      const errTime = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
      setMessages(m => m.filter(msg => msg.id !== assistantId).concat([{
        id: Date.now() + 2, role: "error",
        text: `Failed to reach backend: ${err.message}. Make sure the backend is running on port 8000.`,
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
    <div style={{ display: "flex", flexDirection: "column", height: "100%", overflow: "hidden" }}>
      {/* Top Header Controls for Chat (Clear & Retry) */}
      <div style={{
        display: "flex", alignItems: "center", justifyContent: "space-between",
        padding: "10px 24px", borderBottom: "1px solid var(--pe2-border)",
        background: "var(--pe2-surface)", flexShrink: 0,
      }}>
        <div style={{ fontSize: 13, fontWeight: 600, color: "var(--pe2-text-mid)", display: "flex", alignItems: "center", gap: 6 }}>
          <MessageSquare size={14} color="var(--pe2-primary)" />
          Active Conversation Session
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          {messages.length > 0 && (
            <>
              <button
                onClick={retryLastResponse}
                disabled={isLoading}
                style={{
                  display: "flex", alignItems: "center", gap: 5,
                  background: "transparent", border: "1px solid var(--pe2-border)",
                  borderRadius: 6, padding: "4px 10px", fontSize: 11.5,
                  color: "var(--pe2-text-mid)", cursor: isLoading ? "not-allowed" : "pointer",
                  fontFamily: "Inter, sans-serif", transition: "all 0.15s",
                }}
                title="Retry last query"
              >
                <RefreshCw size={12} /> Retry
              </button>
              <button
                onClick={clearChat}
                style={{
                  display: "flex", alignItems: "center", gap: 5,
                  background: "rgba(239,68,68,0.1)", border: "1px solid rgba(239,68,68,0.2)",
                  borderRadius: 6, padding: "4px 10px", fontSize: 11.5,
                  color: "#ef4444", cursor: "pointer",
                  fontFamily: "Inter, sans-serif", transition: "all 0.15s",
                }}
                title="Clear conversation"
              >
                <Trash2 size={12} /> Clear Chat
              </button>
            </>
          )}
        </div>
      </div>

      {/* Scrollable messages */}
      <div style={{ flex: 1, overflowY: "auto", padding: "24px 24px 0" }}>

        {/* Welcome / empty state */}
        {messages.length === 0 && !isLoading && (
          <div style={{
            display: "flex", flexDirection: "column", alignItems: "center",
            justifyContent: "center", height: "100%", gap: 16,
            padding: "40px 20px", textAlign: "center",
          }}>
            <div style={{
              width: 56, height: 56, borderRadius: 16,
              background: "linear-gradient(135deg,#00f2fe,#4facfe)",
              display: "flex", alignItems: "center", justifyContent: "center",
              boxShadow: "0 8px 32px rgba(0,242,254,0.3)",
            }}>
              <Zap size={26} color="white" />
            </div>
            <div>
              <div style={{ fontSize: 20, fontWeight: 700, color: "var(--pe2-text-hi)", marginBottom: 8 }}>
                Polyglot-Edge Conversational AI
              </div>
              <div style={{ fontSize: 14, color: "var(--pe2-text-mid)", lineHeight: 1.6, maxWidth: 380 }}>
                Intelligent edge AI orchestration. Ask anything and PolyCore Runtime will stream responses real-time from the best local or cloud model.
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, flexWrap: "wrap", justifyContent: "center" }}>
              {["Summarize this document", "Write a Python function", "Explain quantum computing"].map(s => (
                <button
                  key={s}
                  onClick={() => { setDraft(s); taRef.current?.focus(); }}
                  style={{
                    background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
                    borderRadius: 20, padding: "7px 14px", cursor: "pointer",
                    fontSize: 12.5, color: "var(--pe2-text-mid)", fontFamily: "Inter, sans-serif",
                    transition: "border-color 0.15s, color 0.15s",
                  }}
                  onMouseEnter={e => { e.currentTarget.style.borderColor = "var(--pe2-primary)"; e.currentTarget.style.color = "var(--pe2-primary)"; }}
                  onMouseLeave={e => { e.currentTarget.style.borderColor = "var(--pe2-border)";   e.currentTarget.style.color = "var(--pe2-text-mid)"; }}
                >
                  {s}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Messages with interspersed runtime cards */}
        {messages.map(msg => {
          const runtimeEntry = runtimeHistory.find(r => r.msgId === msg.id);
          return (
            <React.Fragment key={msg.id}>
              {runtimeEntry && (
                <RuntimeCard
                  open={runtimeOpen}
                  onToggle={() => setRuntimeOpen(o => !o)}
                  steps={runtimeEntry.steps}
                  totalMs={runtimeEntry.totalMs}
                />
              )}
              <MessageBubble msg={msg} onSelectFollowup={q => send(q)} />
            </React.Fragment>
          );
        })}

        {/* Loading / Typing indicator */}
        {isLoading && (
          <div style={{ display: "flex", justifyContent: "flex-start", marginBottom: 16 }}>
            <div style={{
              background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
              borderRadius: "4px 12px 12px 12px", padding: "12px 18px",
              display: "flex", alignItems: "center", gap: 10,
            }}>
              <Loader2 size={15} color="var(--pe2-primary)" style={{ animation: "pe2-spin 0.9s linear infinite" }} />
              <span style={{ fontSize: 13, color: "var(--pe2-text-mid)" }}>PolyCore is thinking…</span>
              <button
                onClick={stopGeneration}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  background: "rgba(239,68,68,0.12)", border: "1px solid rgba(239,68,68,0.3)",
                  borderRadius: 12, padding: "3px 8px", fontSize: 11, color: "#ef4444",
                  cursor: "pointer", marginLeft: 8, fontFamily: "Inter, sans-serif"
                }}
              >
                <Square size={10} fill="#ef4444" /> Stop
              </button>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* ── Input area ── */}
      <div style={{ padding: "0 20px 16px", background: "var(--pe2-bg)", flexShrink: 0 }}>
        {/* Status bar */}
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8, padding: "0 2px" }}>
          <span style={{ fontSize: 11.5, color: "var(--pe2-text-lo)", maxWidth: "58%", lineHeight: 1.4 }}>
            Polyglot-Edge intelligently selects the best model and runtime based on your device and request.
          </span>
          <div style={{ display: "flex", alignItems: "center", gap: 7, flexShrink: 0 }}>
            <span style={{ fontSize: 11.5, color: "var(--pe2-text-mid)" }}>Runtime details</span>
            <button
              onClick={() => setRuntimeOpen(o => !o)}
              style={{
                width: 34, height: 19, borderRadius: 999, position: "relative",
                background: runtimeOpen ? "var(--pe2-primary)" : "var(--pe2-track)",
                border: "none", cursor: "pointer", transition: "background 0.2s",
              }}
              aria-label="Toggle runtime details"
              aria-pressed={runtimeOpen}
            >
              <div style={{
                position: "absolute", top: 2.5,
                left: runtimeOpen ? "calc(100% - 16.5px)" : 3,
                width: 14, height: 14, borderRadius: "50%", background: "#fff",
                transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
              }} />
            </button>
          </div>
        </div>

        {/* Hidden file input */}
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileChange}
          style={{ display: "none" }}
          aria-hidden="true"
          tabIndex={-1}
        />

        {/* Input card */}
        <div 
          className={`pe2-input-card${dragOver ? " drag-over" : ""}`}
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          style={{
            background: dragOver ? "rgba(0,242,254,0.05)" : undefined,
            borderColor: dragOver ? "#00f2fe" : undefined,
          }}
        >
          {/* Attachment pills */}
          {attachments.length > 0 && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
              {attachments.map(a => (
                <div key={a.name} style={{
                  display: "flex", alignItems: "center", gap: 5,
                  background: "var(--pe2-primary-light)", border: "1px solid rgba(0,242,254,0.2)",
                  borderRadius: 8, padding: "4px 10px", fontSize: 12, color: "var(--pe2-primary)",
                }}>
                  <FileText size={12} />
                  <span style={{ maxWidth: 120, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    {a.name}
                  </span>
                  <button
                    onClick={() => removeAttachment(a.name)}
                    style={{ background: "none", border: "none", cursor: "pointer", color: "var(--pe2-primary)", display: "flex", padding: 0, marginLeft: 2 }}
                    aria-label={`Remove ${a.name}`}
                  >
                    <X size={11} />
                  </button>
                </div>
              ))}
            </div>
          )}

          {/* Voice active waveform display */}
          {isListening && (
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "center", gap: 3,
              padding: "10px 0", background: "rgba(0,0,0,0.2)", borderRadius: 8, marginBottom: 8
            }}>
              <Radio size={12} color="#ff5e62" style={{ animation: "pe2-pulse 1s infinite", marginRight: 5 }} />
              <span style={{ fontSize: 12, color: "#ff5e62", fontWeight: 600, marginRight: 8 }}>Listening to voice...</span>
              {[1, 2, 3, 4, 5, 6, 7, 8].map(i => (
                <div
                  key={i}
                  style={{
                    width: 3,
                    height: 12,
                    background: "#ff5e62",
                    borderRadius: 999,
                    animation: `pe2-wave 0.6s ease-in-out infinite alternate`,
                    animationDelay: `${i * 0.08}s`
                  }}
                />
              ))}
            </div>
          )}

          {/* Textarea */}
          <textarea
            ref={taRef}
            value={draft}
            onChange={handleDraftChange}
            onKeyDown={handleKeyDown}
            placeholder={activePill === "search" ? "Search the web..." : activePill === "think" ? "Think deeply..." : activePill === "canvas" ? "Create on canvas..." : "Ask anything\u2026"}
            rows={1}
            className="pe2-textarea"
            aria-label="Chat input"
            disabled={isLoading || isListening}
          />

          {/* Toolbar */}
          <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginTop: 8, flexWrap: "wrap", gap: 10 }}>
            {/* Left tools: voice + attachment + pills */}
            <div style={{ display: "flex", gap: 5, alignItems: "center", flexWrap: "wrap" }}>
              <button
                id="attach-btn"
                className="pe2-icon-btn"
                title="Attach files"
                onClick={() => fileInputRef.current?.click()}
                aria-label="Attach files"
              >
                <Paperclip size={15} />
              </button>
              <button
                id="mic-btn"
                className="pe2-icon-btn"
                title={isListening ? "Listening..." : "Voice dictation"}
                onClick={toggleListening}
                aria-label="Voice input"
                style={{
                  color: isListening ? "#ff5e62" : undefined,
                  borderColor: isListening ? "#ff5e62" : undefined,
                  background: isListening ? "rgba(255,94,98,0.12)" : undefined,
                }}
              >
                <Mic size={15} />
              </button>

              <div style={{ height: 16, width: 1, background: "var(--pe2-border)", margin: "0 4px" }} />

              <button
                onClick={() => setActivePill(p => p === "search" ? null : "search")}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  background: activePill === "search" ? "rgba(0,242,254,0.12)" : "transparent",
                  border: `1px solid ${activePill === "search" ? "#00f2fe" : "var(--pe2-border)"}`,
                  borderRadius: 20, padding: "4px 10px", cursor: "pointer",
                  fontSize: 11.5, color: activePill === "search" ? "#00f2fe" : "var(--pe2-text-mid)",
                  fontFamily: "Inter, sans-serif", fontWeight: 500,
                  transition: "all 0.15s",
                }}
              >
                <Globe size={11} />
                Search
              </button>

              <button
                onClick={() => setActivePill(p => p === "think" ? null : "think")}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  background: activePill === "think" ? "rgba(124,111,255,0.12)" : "transparent",
                  border: `1px solid ${activePill === "think" ? "var(--pe2-primary)" : "var(--pe2-border)"}`,
                  borderRadius: 20, padding: "4px 10px", cursor: "pointer",
                  fontSize: 11.5, color: activePill === "think" ? "var(--pe2-primary)" : "var(--pe2-text-mid)",
                  fontFamily: "Inter, sans-serif", fontWeight: 500,
                  transition: "all 0.15s",
                }}
              >
                <Zap size={11} />
                Think
              </button>

              <button
                onClick={() => setActivePill(p => p === "canvas" ? null : "canvas")}
                style={{
                  display: "flex", alignItems: "center", gap: 4,
                  background: activePill === "canvas" ? "rgba(245,158,11,0.12)" : "transparent",
                  border: `1px solid ${activePill === "canvas" ? "#f59e0b" : "var(--pe2-border)"}`,
                  borderRadius: 20, padding: "4px 10px", cursor: "pointer",
                  fontSize: 11.5, color: activePill === "canvas" ? "#f59e0b" : "var(--pe2-text-mid)",
                  fontFamily: "Inter, sans-serif", fontWeight: 500,
                  transition: "all 0.15s",
                }}
              >
                <LayoutGrid size={11} />
                Canvas
              </button>
            </div>

            {/* Right: model selector + send / stop */}
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              <div
                className="pe2-model-btn"
                title="Active route target"
                style={{ cursor: "default" }}
              >
                <div style={{ width: 7, height: 7, borderRadius: "50%", background: "#10b981", flexShrink: 0 }} />
                Auto-Routing
              </div>
              {isLoading ? (
                <button
                  onClick={stopGeneration}
                  className="pe2-send-btn"
                  style={{ background: "#ef4444" }}
                  title="Stop generation"
                  aria-label="Stop generation"
                >
                  <Square size={13} fill="white" color="white" />
                </button>
              ) : (
                <button
                  id="send-btn"
                  onClick={() => send()}
                  disabled={!draft.trim()}
                  className="pe2-send-btn"
                  title="Send message"
                  aria-label="Send message"
                >
                  <Send size={14} color="white" />
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ── Model Hub ────────────────────────────────────────────────────────── */

function StatusPill({ status }) {
  const map = {
    active:  { bg: "rgba(16,185,129,0.12)",  color: "#10b981", label: "Active"  },
    idle:    { bg: "rgba(59,130,246,0.12)",   color: "#3b82f6", label: "Idle"    },
    loading: { bg: "rgba(245,158,11,0.12)",   color: "#f59e0b", label: "Loading" },
    offline: { bg: "rgba(107,114,128,0.12)",  color: "#9ca3af", label: "Offline" },
  };
  const s = map[status] || map.offline;
  return (
    <span style={{
      fontSize: 11, fontWeight: 600, padding: "3px 8px", borderRadius: 6,
      background: s.bg, color: s.color,
    }}>{s.label}</span>
  );
}

function ModelHubPage({ activeModelName }) {
  const [models,  setModels]  = useState([]);
  const [loading, setLoading] = useState(false);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch(`${API_BASE}/models`);
      if (res.ok) {
        const data = await res.json();
        if (data.models && data.models.length) {
          setModels(data.models.map(m => ({
            name:    m.name,
            family:  m.execution_type === "Local" ? "On-Device" : "Cloud",
            status:  m.name === activeModelName ? "active" : "idle",
            latency: m.expected_latency,
            params:  m.name === "TinyLlama" ? "1.1B" : m.name === "Phi-3 Mini" ? "3.8B" : "Cloud API",
            mem:     m.memory_requirement,
          })));
        }
      }
    } catch (err) {
      console.error("Failed to load models from backend", err);
    } finally {
      setLoading(false);
    }
  }, [activeModelName]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return (
    <div style={{ padding: 24, overflowY: "auto", height: "100%" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 4 }}>
        <div style={{ fontSize: 18, fontWeight: 700, color: "var(--pe2-text-hi)" }}>Model Hub</div>
        <button
          id="refresh-models-btn"
          onClick={refresh}
          disabled={loading}
          style={{
            display: "flex", alignItems: "center", gap: 6,
            background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
            borderRadius: 8, padding: "6px 12px", cursor: loading ? "not-allowed" : "pointer",
            fontSize: 12, color: "var(--pe2-text-mid)", fontFamily: "Inter, sans-serif",
            transition: "border-color 0.15s", opacity: loading ? 0.6 : 1,
          }}
          aria-label="Refresh models"
        >
          <RotateCcw size={13} style={loading ? { animation: "pe2-spin 0.9s linear infinite" } : {}} />
          Refresh
        </button>
      </div>
      <div style={{ fontSize: 13, color: "var(--pe2-text-mid)", marginBottom: 20 }}>
        Manage and monitor available edge models
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
        {models.map(m => (
          <div key={m.name} style={{
            background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
            borderRadius: 12, padding: "14px 18px",
            display: "flex", alignItems: "center", gap: 16,
            boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          }}>
            <div style={{
              width: 38, height: 38, borderRadius: 10,
              background: "var(--pe2-primary-light)",
              display: "flex", alignItems: "center", justifyContent: "center", flexShrink: 0,
            }}>
              <LayoutGrid size={16} color="var(--pe2-primary)" />
            </div>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 14, fontWeight: 600, color: "var(--pe2-text-hi)" }}>{m.name}</div>
              <div style={{ fontSize: 12, color: "var(--pe2-text-mid)" }}>{m.family} \u00b7 {m.params}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 12, color: "var(--pe2-text-mid)", marginBottom: 4 }}>
                {m.latency ? `${m.latency} latency` : "\u2014"}
              </div>
              <div style={{ fontSize: 12, color: "var(--pe2-text-lo)" }}>{m.mem} RAM</div>
            </div>
            <StatusPill status={m.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── History ─────────────────────────────────────────────────────────── */

function HistoryPage({ history }) {
  return (
    <div style={{ padding: 24, overflowY: "auto", height: "100%" }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "var(--pe2-text-hi)", marginBottom: 4 }}>History</div>
      <div style={{ fontSize: 13, color: "var(--pe2-text-mid)", marginBottom: 20 }}>Recent routing decisions</div>
      <div style={{ display: "flex", flexDirection: "column", gap: 8 }}>
        {history.map(h => (
          <div key={h.id} style={{
            background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
            borderRadius: 11, padding: "13px 16px",
            display: "flex", alignItems: "center", gap: 14,
            boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
          }}>
            <span style={{ fontSize: 12, color: "var(--pe2-text-lo)", fontVariantNumeric: "tabular-nums", minWidth: 34 }}>
              {h.time}
            </span>
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--pe2-text-hi)", marginBottom: 2 }}>{h.model}</div>
              <div style={{ fontSize: 12, color: "var(--pe2-text-mid)" }}>{h.reason}</div>
            </div>
            <div style={{ textAlign: "right", flexShrink: 0 }}>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--pe2-text-hi)" }}>{h.conf}%</div>
              <div style={{ fontSize: 11, color: "var(--pe2-text-lo)" }}>{h.dur}</div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ── Settings ─────────────────────────────────────────────────────────── */

function Toggle({ label, desc, defaultOn = false }) {
  const [on, setOn] = useState(defaultOn);
  return (
    <div style={{
      display: "flex", alignItems: "center", justifyContent: "space-between",
      padding: "14px 0", borderBottom: "1px solid var(--pe2-border-lo)",
    }}>
      <div style={{ marginRight: 16 }}>
        <div style={{ fontSize: 13, fontWeight: 500, color: "var(--pe2-text-hi)", marginBottom: 2 }}>{label}</div>
        <div style={{ fontSize: 12, color: "var(--pe2-text-mid)" }}>{desc}</div>
      </div>
      <button
        onClick={() => setOn(o => !o)}
        style={{
          width: 36, height: 20, borderRadius: 999, border: "none", cursor: "pointer",
          background: on ? "var(--pe2-primary)" : "var(--pe2-track)",
          position: "relative", transition: "background 0.2s", flexShrink: 0,
        }}
        aria-label={label}
        aria-pressed={on}
      >
        <div style={{
          position: "absolute", top: 3,
          left: on ? "calc(100% - 17px)" : 3,
          width: 14, height: 14, borderRadius: "50%", background: "#fff",
          transition: "left 0.2s", boxShadow: "0 1px 3px rgba(0,0,0,0.2)",
        }} />
      </button>
    </div>
  );
}

function SettingsPage({ telemetryHistory }) {
  return (
    <div style={{ padding: 24, overflowY: "auto", height: "100%" }}>
      <div style={{ fontSize: 18, fontWeight: 700, color: "var(--pe2-text-hi)", marginBottom: 4 }}>Settings</div>
      <div style={{ fontSize: 13, color: "var(--pe2-text-mid)", marginBottom: 20 }}>Runtime and privacy preferences</div>
      <div style={{
        background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
        borderRadius: 12, padding: "0 18px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
      }}>
        <Toggle label="Privacy Mode"         desc="Force all inference to stay on-device"             defaultOn />
        <Toggle label="Show Runtime Details" desc="Display step-by-step execution trace in chat"      defaultOn />
        <Toggle label="Auto-Select Model"    desc="Let Polyglot-Edge pick the best model per request" defaultOn />
        <Toggle label="Low-Power Mode"       desc="Prefer smaller models when battery is below 20%"   />
        <Toggle label="Telemetry"            desc="Send anonymised usage stats to improve routing"    />
      </div>

      {/* Real-time Streaming Performance Graph */}
      <div style={{ marginTop: 24 }}>
        <div style={{ fontSize: 15, fontWeight: 700, color: "var(--pe2-text-hi)", marginBottom: 4 }}>Performance Diagnostics</div>
        <div style={{ fontSize: 13, color: "var(--pe2-text-mid)", marginBottom: 16 }}>Live streaming of CPU and RAM telemetry</div>
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: "20px", boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
        }}>
          <div style={{ display: "flex", gap: 15, fontSize: 12, fontWeight: 600, marginBottom: 16 }}>
            <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#00f2fe" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#00f2fe" }} />
              CPU Usage (%)
            </span>
            <span style={{ display: "flex", alignItems: "center", gap: 4, color: "#9b51e0" }}>
              <span style={{ width: 8, height: 8, borderRadius: "50%", background: "#9b51e0" }} />
              RAM Usage (%)
            </span>
          </div>
          <ResponsiveContainer width="100%" height={180}>
            <AreaChart data={telemetryHistory}>
              <defs>
                <linearGradient id="cpuGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#00f2fe" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#00f2fe" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="ramGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%"  stopColor="#9b51e0" stopOpacity={0.18} />
                  <stop offset="95%" stopColor="#9b51e0" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid stroke="var(--pe2-border)" strokeDasharray="3 3" vertical={false} />
              <XAxis dataKey="t" stroke="var(--pe2-text-mid)" fontSize={10} tickLine={false} axisLine={false} />
              <YAxis stroke="var(--pe2-text-mid)" fontSize={10} tickLine={false} axisLine={false} width={30} domain={[0, 100]} />
              <Tooltip
                contentStyle={{
                  background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
                  borderRadius: 8, fontSize: 12,
                }}
              />
              <Area
                name="CPU Usage"
                type="monotone" dataKey="cpu" stroke="#00f2fe"
                strokeWidth={2} fill="url(#cpuGrad)"
                dot={{ r: 2, fill: "#00f2fe" }}
              />
              <Area
                name="RAM Usage"
                type="monotone" dataKey="ram" stroke="#9b51e0"
                strokeWidth={2} fill="url(#ramGrad)"
                dot={{ r: 2, fill: "#9b51e0" }}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </div>
    </div>
  );
}

/* ── Dashboard Page ─────────────────────────────────────────────────── */

function DashboardPage({ runtimeData, deviceMetrics, sessionStats, isLoading }) {
  const [modelStatus, setModelStatus] = useState({
    local: { name: "Ollama (Local)", status: "Checking...", available: false },
    cloud: { name: "Gemini (Cloud)", status: "Checking...", available: false }
  });
  const [loadingModels, setLoadingModels] = useState(false);

  const fetchModelStatus = useCallback(async () => {
    setLoadingModels(true);
    try {
      const res = await fetch(`${API_BASE}/models`);
      if (res.ok) {
        const data = await res.json();
        const models = data.models || [];
        const localMod = models.find(m => m.execution_type === "Local");
        const cloudMod = models.find(m => m.execution_type === "Cloud");

        setModelStatus({
          local: {
            name: localMod ? localMod.name : "Ollama (Local)",
            status: localMod ? localMod.status : "Unavailable",
            available: localMod ? localMod.available : false
          },
          cloud: {
            name: cloudMod ? cloudMod.name : "Gemini (Cloud)",
            status: cloudMod ? cloudMod.status : "Unavailable",
            available: cloudMod ? cloudMod.available : false
          }
        });
      }
    } catch (err) {
      console.warn("Failed to fetch model status:", err);
      setModelStatus({
        local: { name: "Ollama (Local)", status: "Unavailable", available: false },
        cloud: { name: "Gemini (Cloud)", status: "Unavailable", available: false }
      });
    } finally {
      setLoadingModels(false);
    }
  }, []);

  useEffect(() => {
    fetchModelStatus();
    const interval = setInterval(fetchModelStatus, 5000);
    return () => clearInterval(interval);
  }, [fetchModelStatus]);

  // Telemetry values - strictly real data
  const batteryStr = deviceMetrics && deviceMetrics.battery !== null && deviceMetrics.battery !== undefined
    ? `${deviceMetrics.battery}%` : "Unavailable";
  const cpuStr = deviceMetrics && deviceMetrics.cpu !== null && deviceMetrics.cpu !== undefined
    ? `${deviceMetrics.cpu}%` : "Unavailable";
  const ramStr = deviceMetrics && deviceMetrics.ram !== null && deviceMetrics.ram !== undefined
    ? `${deviceMetrics.ram}%` : "Unavailable";
  const tempStr = deviceMetrics && deviceMetrics.temp !== null && deviceMetrics.temp !== undefined
    ? `${deviceMetrics.temp}\u00b0C` : "N/A";
  const osStr = deviceMetrics && deviceMetrics.os ? deviceMetrics.os : (deviceMetrics ? "Windows" : "Unavailable");
  const archStr = deviceMetrics && deviceMetrics.architecture ? deviceMetrics.architecture : (deviceMetrics ? "AMD64" : "Unavailable");

  // Network values
  const netStatusStr = deviceMetrics && deviceMetrics.netStatus ? deviceMetrics.netStatus : "Unavailable";
  const netQualityStr = deviceMetrics && deviceMetrics.netQuality ? deviceMetrics.netQuality : "Unavailable";
  const netLatencyStr = deviceMetrics && deviceMetrics.netLatency !== null && deviceMetrics.netLatency !== undefined
    ? `${deviceMetrics.netLatency} ms` : "Unavailable";
  const netAvailabilityStr = netStatusStr === "Connected" ? "Available" : (netStatusStr === "Offline" ? "Unavailable" : "Checking...");

  // Live Runtime Status
  const selectedModel = runtimeData?.runtime?.selected_model ?? "N/A";
  const executionMode = runtimeData?.runtime?.execution ?? "N/A";
  const confidence = runtimeData?.runtime?.confidence !== undefined ? `${runtimeData.runtime.confidence}%` : "N/A";
  const score = runtimeData?.runtime?.score !== undefined ? `${runtimeData.runtime.score}` : "N/A";
  const mainReason = runtimeData?.runtime?.reasons?.[0] ?? "N/A";
  const taskType = runtimeData?.analysis?.task ?? runtimeData?.task ?? "N/A";
  const taskComplexity = runtimeData?.analysis?.complexity ?? runtimeData?.complexity ?? "N/A";
  const privacyLevel = runtimeData?.analysis?.privacy ?? runtimeData?.privacy ?? "N/A";
  const totalLatencyMs = runtimeData?.diagnostics?.total_latency_ms;
  const responseLatencyStr = totalLatencyMs !== undefined ? `${totalLatencyMs} ms` : "N/A";

  const reasonsList = runtimeData?.runtime?.reasons ?? [];

  // Performance metrics diagnostics
  const diag = runtimeData?.diagnostics;
  const maxDiagMs = diag ? Math.max(diag.analysis_latency_ms || 1, diag.device_read_latency_ms || 1, diag.network_check_latency_ms || 1, diag.routing_latency_ms || 1, diag.total_latency_ms || 1) : 1;

  // Session stats calculations
  const totalReqs = (sessionStats?.localCount || 0) + (sessionStats?.cloudCount || 0);
  const localPct = totalReqs > 0 ? Math.round(((sessionStats?.localCount || 0) / totalReqs) * 100) : 0;
  const cloudPct = totalReqs > 0 ? Math.round(((sessionStats?.cloudCount || 0) / totalReqs) * 100) : 0;
  const avgLatency = totalReqs > 0 && sessionStats?.totalLatencySum
    ? Math.round(sessionStats.totalLatencySum / totalReqs) : 0;

  return (
    <div style={{ padding: 24, overflowY: "auto", height: "100%" }}>
      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 16 }}>
        <div>
          <div style={{ fontSize: 18, fontWeight: 700, color: "var(--pe2-text-hi)", display: "flex", alignItems: "center", gap: 8 }}>
            <Activity size={20} color="var(--pe2-primary)" />
            Dashboard Analytics & Runtime Visualization
          </div>
          <div style={{ fontSize: 13, color: "var(--pe2-text-mid)", marginTop: 2 }}>
            Real-time telemetry and AI orchestration pipeline monitoring
          </div>
        </div>

        {/* Loading Indicator */}
        {isLoading && (
          <div style={{
            display: "flex", alignItems: "center", gap: 8, padding: "6px 14px",
            borderRadius: 20, background: "var(--pe2-primary-light)", border: "1px solid var(--pe2-primary)",
            fontSize: 12, fontWeight: 600, color: "var(--pe2-primary)"
          }}>
            <Loader2 size={14} style={{ animation: "pe2-spin 0.9s linear infinite" }} />
            Processing Request...
          </div>
        )}
      </div>

      {/* Grid Layout */}
      <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(320px, 1fr))", gap: 16 }}>

        {/* 1. LIVE RUNTIME STATUS */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--pe2-primary)", marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}>
            <Zap size={14} /> Live Runtime Status
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12 }}>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Selected Model</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--pe2-text-hi)", marginTop: 2 }}>{selectedModel}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Execution Mode</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--pe2-primary)", marginTop: 2 }}>{executionMode}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Routing Confidence</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#10b981", marginTop: 2 }}>{confidence}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Routing Score</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "var(--pe2-text-hi)", marginTop: 2 }}>{score}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Task Type / Complexity</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--pe2-text-hi)", marginTop: 2 }}>{taskType} ({taskComplexity})</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Response Latency</div>
              <div style={{ fontSize: 13, fontWeight: 600, color: "var(--pe2-text-hi)", marginTop: 2 }}>{responseLatencyStr}</div>
            </div>
          </div>
          <div style={{ marginTop: 10, padding: 10, borderRadius: 8, background: "var(--pe2-bg)", border: "1px solid var(--pe2-border)", fontSize: 12 }}>
            <span style={{ color: "var(--pe2-text-lo)" }}>Primary Reason: </span>
            <span style={{ color: "var(--pe2-text-hi)", fontWeight: 500 }}>{mainReason}</span>
          </div>
        </div>

        {/* 2. DEVICE TELEMETRY */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#3b82f6", marginBottom: 14, display: "flex", alignItems: "center", gap: 6 }}>
            <Cpu size={14} /> Device Telemetry (Real-Time)
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, fontSize: 12 }}>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Battery %</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#10b981", marginTop: 2 }}>{batteryStr}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>CPU %</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#3b82f6", marginTop: 2 }}>{cpuStr}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>RAM %</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: "#8b5cf6", marginTop: 2 }}>{ramStr}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Temperature</div>
              <div style={{ fontSize: 14, fontWeight: 700, color: tempStr === "N/A" ? "var(--pe2-text-mid)" : "#f59e0b", marginTop: 2 }}>{tempStr}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Operating System</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--pe2-text-hi)", marginTop: 2 }}>{osStr}</div>
            </div>
            <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
              <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>CPU Architecture</div>
              <div style={{ fontSize: 12, fontWeight: 600, color: "var(--pe2-text-hi)", marginTop: 2 }}>{archStr}</div>
            </div>
          </div>
        </div>

        {/* 3. NETWORK STATUS & 4. MODEL STATUS */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          display: "flex", flexDirection: "column", gap: 14
        }}>
          {/* Network Status */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#10b981", marginBottom: 10, display: "flex", alignItems: "center", gap: 6 }}>
              <Wifi size={14} /> Network Status
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <span style={{ color: "var(--pe2-text-lo)" }}>Status: </span>
                <span style={{ fontWeight: 600, color: netStatusStr === "Connected" ? "#10b981" : "#ef4444" }}>{netStatusStr}</span>
              </div>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <span style={{ color: "var(--pe2-text-lo)" }}>Quality: </span>
                <span style={{ fontWeight: 600, color: "var(--pe2-text-hi)" }}>{netQualityStr}</span>
              </div>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <span style={{ color: "var(--pe2-text-lo)" }}>Latency: </span>
                <span style={{ fontWeight: 600, color: "var(--pe2-text-hi)" }}>{netLatencyStr}</span>
              </div>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <span style={{ color: "var(--pe2-text-lo)" }}>Availability: </span>
                <span style={{ fontWeight: 600, color: netAvailabilityStr === "Available" ? "#10b981" : "#ef4444" }}>{netAvailabilityStr}</span>
              </div>
            </div>
          </div>

          <div style={{ height: 1, background: "var(--pe2-border)" }} />

          {/* Model Status */}
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#8b5cf6", marginBottom: 10, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ display: "flex", alignItems: "center", gap: 6 }}><LayoutGrid size={14} /> Backend Model Status</span>
              {loadingModels && <Loader2 size={12} style={{ animation: "pe2-spin 0.9s linear infinite" }} />}
            </div>
            <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 12 }}>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--pe2-bg)", padding: "8px 12px", borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div>
                  <div style={{ fontWeight: 600, color: "var(--pe2-text-hi)" }}>Local Model ({modelStatus.local.name})</div>
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 6,
                  background: modelStatus.local.available ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                  color: modelStatus.local.available ? "#10b981" : "#ef4444"
                }}>
                  {modelStatus.local.available ? "Available" : "Local model unavailable"}
                </span>
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", background: "var(--pe2-bg)", padding: "8px 12px", borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div>
                  <div style={{ fontWeight: 600, color: "var(--pe2-text-hi)" }}>Cloud Model ({modelStatus.cloud.name})</div>
                </div>
                <span style={{
                  fontSize: 11, fontWeight: 600, padding: "2px 8px", borderRadius: 6,
                  background: modelStatus.cloud.available ? "rgba(16,185,129,0.12)" : "rgba(239,68,68,0.12)",
                  color: modelStatus.cloud.available ? "#10b981" : "#ef4444"
                }}>
                  {modelStatus.cloud.available ? "Available" : "Cloud unavailable"}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* 5. ROUTING EXPLANATION */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--pe2-primary)", marginBottom: 12 }}>
            WHY {selectedModel.toUpperCase()}?
          </div>
          {reasonsList.length > 0 ? (
            <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
              {reasonsList.map((reason, idx) => (
                <CheckBullet key={idx} text={reason} />
              ))}
            </div>
          ) : (
            <div style={{ fontSize: 12.5, color: "var(--pe2-text-mid)", fontStyle: "italic", padding: "12px 0" }}>
              No routing execution recorded yet. Submit a message in Chat to see actual routing decisions.
            </div>
          )}
        </div>

        {/* 6. PERFORMANCE METRICS */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
        }}>
          <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "#f59e0b", marginBottom: 12, display: "flex", alignItems: "center", gap: 6 }}>
            <Clock size={14} /> Pipeline Performance Breakdown
          </div>
          <div style={{ display: "flex", flexDirection: "column", gap: 10, fontSize: 12 }}>
            {[
              { label: "Analysis Latency", val: diag?.analysis_latency_ms, color: "#00f2fe" },
              { label: "Device Telemetry Read", val: diag?.device_read_latency_ms, color: "#3b82f6" },
              { label: "Network Check", val: diag?.network_check_latency_ms, color: "#10b981" },
              { label: "Routing Engine", val: diag?.routing_latency_ms, color: "#8b5cf6" },
              { label: "Total Execution Duration", val: diag?.total_latency_ms, color: "#f59e0b" },
            ].map(item => (
              <div key={item.label}>
                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 3 }}>
                  <span style={{ color: "var(--pe2-text-mid)" }}>{item.label}</span>
                  <span style={{ fontWeight: 600, color: "var(--pe2-text-hi)" }}>{item.val !== undefined ? `${item.val} ms` : "N/A"}</span>
                </div>
                <ProgressBar value={item.val !== undefined ? (item.val / maxDiagMs) * 100 : 0} color={item.color} />
              </div>
            ))}
          </div>
        </div>

        {/* 7. LOCAL VS CLOUD STATISTICS & 8. OPTIMIZATION SUMMARY */}
        <div style={{
          background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
          borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)",
          display: "flex", flexDirection: "column", gap: 14
        }}>
          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--pe2-primary)", marginBottom: 10 }}>
              Session Local vs Cloud Statistics
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
              <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Local Requests</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#10b981", marginTop: 2 }}>{sessionStats?.localCount || 0} ({localPct}%)</div>
              </div>
              <div style={{ background: "var(--pe2-bg)", padding: 10, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Cloud Requests</div>
                <div style={{ fontSize: 16, fontWeight: 700, color: "#4facfe", marginTop: 2 }}>{sessionStats?.cloudCount || 0} ({cloudPct}%)</div>
              </div>
            </div>
          </div>

          <div style={{ height: 1, background: "var(--pe2-border)" }} />

          <div>
            <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--pe2-text-hi)", marginBottom: 10 }}>
              Optimization Summary
            </div>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, fontSize: 12 }}>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Average Latency</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--pe2-text-hi)", marginTop: 2 }}>{avgLatency > 0 ? `${avgLatency} ms` : "N/A"}</div>
              </div>
              <div style={{ background: "var(--pe2-bg)", padding: 8, borderRadius: 8, border: "1px solid var(--pe2-border)" }}>
                <div style={{ color: "var(--pe2-text-lo)", fontSize: 11 }}>Local Execution Rate</div>
                <div style={{ fontSize: 14, fontWeight: 700, color: "var(--pe2-primary)", marginTop: 2 }}>{localPct}%</div>
              </div>
            </div>
          </div>
        </div>

      </div>

      {/* 9. RUNTIME TIMELINE */}
      <div style={{
        marginTop: 16, background: "var(--pe2-surface)", border: "1px solid var(--pe2-border)",
        borderRadius: 12, padding: 18, boxShadow: "0 1px 3px rgba(0,0,0,0.05)"
      }}>
        <div style={{ fontSize: 12, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--pe2-text-hi)", marginBottom: 14 }}>
          Runtime Execution Pipeline Timeline
        </div>
        <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 8, justifyContent: "space-between" }}>
          {[
            { step: "1. User Prompt", sub: "Received" },
            { step: "2. Prompt Analysis", sub: diag?.analysis_latency_ms !== undefined ? `${diag.analysis_latency_ms} ms` : "Pending" },
            { step: "3. Device Metrics", sub: diag?.device_read_latency_ms !== undefined ? `${diag.device_read_latency_ms} ms` : "Pending" },
            { step: "4. Network Check", sub: diag?.network_check_latency_ms !== undefined ? `${diag.network_check_latency_ms} ms` : "Pending" },
            { step: "5. Routing Decision", sub: diag?.routing_latency_ms !== undefined ? `${diag.routing_latency_ms} ms` : "Pending" },
            { step: "6. Selected Model", sub: selectedModel },
            { step: "7. AI Response", sub: diag?.total_latency_ms !== undefined ? `${diag.total_latency_ms} ms total` : "Pending" },
          ].map((s, idx, arr) => (
            <React.Fragment key={s.step}>
              <div style={{
                background: "var(--pe2-bg)", border: "1px solid var(--pe2-border)",
                borderRadius: 8, padding: "10px 14px", flex: 1, minWidth: 120, textAlign: "center"
              }}>
                <div style={{ fontSize: 12, fontWeight: 600, color: "var(--pe2-text-hi)" }}>{s.step}</div>
                <div style={{ fontSize: 11, color: "var(--pe2-primary)", marginTop: 2, fontWeight: 500 }}>{s.sub}</div>
              </div>
              {idx < arr.length - 1 && (
                <div style={{ color: "var(--pe2-text-lo)", fontSize: 14, fontWeight: 700 }}>→</div>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ── Main App ─────────────────────────────────────────────────────────── */

export default function PolyglotEdge() {
  const [page,          setPage]          = useState("dashboard"); // Default landing page: Telemetry Dashboard
  const [dark,          setDark]          = useState(true);
  const [chatKey,       setChatKey]       = useState(0);
  const [runtimeData,   setRuntimeData]   = useState(null);
  const [isChatLoading, setIsChatLoading] = useState(false);

  // High-tech shared states - starting empty for true real telemetry
  const [deviceMetrics, setDeviceMetrics] = useState({
    battery: null,
    cpu: null,
    ram: null,
    temp: null,
    os: null,
    architecture: null,
    netStatus: "Checking...",
    netQuality: "Checking...",
    netLatency: null
  });

  const [sessionStats, setSessionStats] = useState({
    localCount: 0,
    cloudCount: 0,
    totalLatencySum: 0
  });

  const [telemetryHistory, setTelemetryHistory] = useState([]);
  const [routingHistory, setRoutingHistory]     = useState([]);

  function handleRuntimeData(data) {
    if (!data) {
      setRuntimeData(null);
      return;
    }
    setRuntimeData(data);
    const execMode = data?.runtime?.execution;
    const isLocal = execMode === "Local" || (data?.runtime?.selected_model && !data.runtime.selected_model.toLowerCase().includes("cloud") && !data.runtime.selected_model.toLowerCase().includes("gemini"));

    setSessionStats(prev => ({
      localCount: prev.localCount + (isLocal ? 1 : 0),
      cloudCount: prev.cloudCount + (isLocal ? 0 : 1),
      totalLatencySum: prev.totalLatencySum + (data?.diagnostics?.total_latency_ms || 0)
    }));

    const nowStr = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    const historyItem = {
      id: Date.now(),
      time: nowStr,
      model: data?.runtime?.selected_model || "N/A",
      reason: data?.runtime?.reasons?.[0] || "Orchestration routing policy",
      conf: data?.runtime?.confidence ?? 0,
      dur: data?.diagnostics?.total_latency_ms ? (data.diagnostics.total_latency_ms / 1000).toFixed(2) + "s" : "0.00s",
    };
    setRoutingHistory(prev => [historyItem, ...prev]);
  }

  // Poll device telemetry & network connectivity from backend every 4 seconds
  useEffect(() => {
    async function fetchMetrics() {
      try {
        const [devRes, netRes] = await Promise.all([
          fetch(`${API_BASE}/device`),
          fetch(`${API_BASE}/network`)
        ]);
        if (devRes.ok && netRes.ok) {
          const devData = await devRes.json();
          const netData = await netRes.json();

          setDeviceMetrics({
            battery: devData.battery,
            cpu: devData.cpu,
            ram: devData.ram,
            temp: devData.temperature,
            os: devData.os,
            architecture: devData.architecture,
            netStatus: netData.connected ? "Connected" : "Offline",
            netQuality: netData.quality,
            netLatency: netData.latency_ms
          });

          // Update streaming performance log
          const timeString = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
          setTelemetryHistory(prev => {
            const next = [...prev, { t: timeString, cpu: devData.cpu, ram: devData.ram }];
            if (next.length > 15) next.shift(); // Max 15 timestamps
            return next;
          });
        }
      } catch (err) {
        console.warn("Failed to poll telemetry metrics:", err);
      }
    }

    fetchMetrics();
    const interval = setInterval(fetchMetrics, 4000);
    return () => clearInterval(interval);
  }, []);

  function newChat() {
    setRuntimeData(null);
    setChatKey(k => k + 1);
    setPage("chat");
  }

  const batteryVal = deviceMetrics.battery;
  const cpuVal     = deviceMetrics.cpu;
  const ramVal     = deviceMetrics.ram;
  const tempVal    = deviceMetrics.temp;
  const netLabel   = deviceMetrics.netStatus;

  const sidebarMetrics = [
    { key: "battery", label: "Battery",     value: batteryVal,   unit: "%",       color: "#10b981", icon: Battery,     maxVal: 100  },
    { key: "cpu",     label: "CPU Usage",   value: cpuVal,       unit: "%",       color: "#3b82f6", icon: Cpu,         maxVal: 100  },
    { key: "ram",     label: "RAM Usage",   value: ramVal,       unit: "%",       color: "#8b5cf6", icon: HardDrive,   maxVal: 100  },
    ...(tempVal !== null ? [{ key: "temp", label: "Temperature", value: tempVal, unit: "\u00b0C", color: "#f59e0b", icon: Thermometer, maxVal: 100 }] : []),
    { key: "net",     label: "Network",     value: null,         unit: netLabel,  color: netLabel === "Connected" ? "#10b981" : "#ef4444", icon: Wifi, isText: true },
  ];

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap');

        *, *::before, *::after { box-sizing: border-box; }
        body { margin: 0; }

        .pe2-root {
          /* Dark theme (default) */
          --pe2-bg:            #090b11;
          --pe2-surface:       #11131c;
          --pe2-border:        #1f2231;
          --pe2-border-lo:     #141722;
          --pe2-text-hi:       #f1f3f9;
          --pe2-text-mid:      #848aa5;
          --pe2-text-lo:       #4c506d;
          --pe2-primary:       #00f2fe;
          --pe2-primary-light: rgba(0,242,254,0.12);
          --pe2-track:         #1f2231;

          font-family: 'Inter', sans-serif;
          display: flex;
          height: 100vh;
          overflow: hidden;
          background: var(--pe2-bg);
          color: var(--pe2-text-hi);
          position: relative;
        }

        /* Subtle scanlines effect */
        .pe2-root::before {
          content: " ";
          display: block;
          position: absolute;
          top: 0; left: 0; bottom: 0; right: 0;
          background: linear-gradient(rgba(18, 16, 16, 0) 50%, rgba(0, 0, 0, 0.12) 50%);
          z-index: 999;
          background-size: 100% 4px;
          pointer-events: none;
          opacity: 0.15;
        }

        /* Light mode */
        .pe2-root.light {
          --pe2-bg:            #eef0f8;
          --pe2-surface:       #ffffff;
          --pe2-border:        #e5e7eb;
          --pe2-border-lo:     #f3f4f6;
          --pe2-text-hi:       #111827;
          --pe2-text-mid:      #6b7280;
          --pe2-text-lo:       #9ca3af;
          --pe2-primary:       #4facfe;
          --pe2-primary-light: rgba(79,172,254,0.10);
          --pe2-track:         #e5e7eb;
        }

        /* ── Sidebar ── */
        .pe2-sidebar {
          width: 205px; min-width: 205px;
          background: var(--pe2-surface);
          border-right: 1px solid var(--pe2-border);
          display: flex; flex-direction: column; overflow: hidden;
          transition: width 0.2s, min-width 0.2s;
          z-index: 2;
        }

        /* ── Nav buttons ── */
        .pe2-nav-btn {
          display: flex; align-items: center; gap: 9px;
          width: 100%; padding: 9px 11px; margin-bottom: 2px;
          border: none; background: transparent; border-radius: 8px;
          cursor: pointer; font-size: 13.5px; font-weight: 500;
          color: var(--pe2-text-mid); font-family: 'Inter', sans-serif;
          text-align: left; transition: background 0.15s, color 0.15s;
        }
        .pe2-nav-btn:hover  { background: var(--pe2-border-lo); color: var(--pe2-text-hi); }
        .pe2-nav-btn.active { background: var(--pe2-primary-light); color: var(--pe2-primary); }

        /* ── Icon buttons ── */
        .pe2-icon-btn {
          width: 30px; height: 30px; border-radius: 7px;
          background: transparent; border: 1px solid var(--pe2-border);
          cursor: pointer; display: flex; align-items: center; justify-content: center;
          color: var(--pe2-text-mid);
          transition: border-color 0.15s, color 0.15s, background 0.15s;
          flex-shrink: 0;
        }
        .pe2-icon-btn:hover {
          border-color: var(--pe2-primary);
          color: var(--pe2-primary);
          background: var(--pe2-primary-light);
        }

        /* ── Top-bar icon buttons ── */
        .pe2-topbar-btn {
          width: 34px; height: 34px; border-radius: 8px;
          border: 1px solid var(--pe2-border); background: transparent; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          color: var(--pe2-text-mid); transition: background 0.15s, color 0.15s;
          flex-shrink: 0;
        }
        .pe2-topbar-btn:hover { background: var(--pe2-border-lo); color: var(--pe2-text-hi); }

        /* ── Send button ── */
        .pe2-send-btn {
          width: 34px; height: 34px; border-radius: 9px;
          background: var(--pe2-primary); border: none; cursor: pointer;
          display: flex; align-items: center; justify-content: center;
          transition: transform 0.15s, box-shadow 0.15s, opacity 0.15s;
          flex-shrink: 0;
        }
        .pe2-send-btn:hover:not(:disabled)  { transform: translateY(-1px); box-shadow: 0 0 15px var(--pe2-primary); }
        .pe2-send-btn:active:not(:disabled) { transform: translateY(0); }
        .pe2-send-btn:disabled { opacity: 0.42; cursor: not-allowed; }

        /* ── Textarea ── */
        .pe2-textarea {
          width: 100%; border: none; outline: none; resize: none;
          background: transparent; font-size: 14px;
          color: var(--pe2-text-hi); font-family: 'Inter', sans-serif; line-height: 1.55;
          min-height: 24px; max-height: 160px; overflow-y: auto;
          display: block;
        }
        .pe2-textarea::placeholder { color: var(--pe2-text-lo); }
        .pe2-textarea:disabled     { opacity: 0.6; }

        /* ── Input card ── */
        .pe2-input-card {
          background: var(--pe2-surface);
          border: 1px solid var(--pe2-border);
          border-radius: 14px; padding: 12px 14px;
          box-shadow: 0 4px 24px rgba(0,0,0,0.12), 0 1px 6px rgba(0,0,0,0.06);
          transition: border-color 0.2s, box-shadow 0.2s;
        }
        .pe2-input-card:focus-within {
          border-color: var(--pe2-primary);
          box-shadow: 0 0 12px var(--pe2-primary-light),
                      0 4px 24px rgba(0,0,0,0.12);
        }

        /* ── Model selector ── */
        .pe2-model-btn {
          display: flex; align-items: center; gap: 6px;
          background: none; border: 1px solid var(--pe2-border);
          border-radius: 8px; padding: 5px 10px;
          font-size: 12px; color: var(--pe2-text-mid); font-family: 'Inter', sans-serif;
          white-space: nowrap;
        }

        /* ── Right panel ── */
        .pe2-right-panel {
          width: 284px; min-width: 284px;
          border-left: 1px solid var(--pe2-border);
          background: var(--pe2-surface);
          overflow-y: auto; padding: 20px 16px;
          z-index: 2;
        }

        /* ── Animations ── */
        @keyframes pe2-spin  { to { transform: rotate(360deg); } }
        @keyframes pe2-pulse {
          0%,100% { opacity: 1; transform: scale(1);      }
          50%      { opacity: 0.55; transform: scale(0.85); }
        }
        @keyframes pe2-wave {
          from { transform: scaleY(0.3); }
          to { transform: scaleY(1.8); }
        }

        /* ── Responsive ── */
        @media (max-width: 900px) {
          .pe2-right-panel { display: none !important; }
        }
        @media (max-width: 640px) {
          .pe2-sidebar { width: 56px !important; min-width: 56px !important; }
          .pe2-nav-btn { justify-content: center !important; padding: 9px 0 !important; }
          .pe2-nav-btn span,
          .pe2-sidebar-label { display: none !important; }
        }
      `}</style>

      <div className={`pe2-root${dark ? "" : " light"}`}>

        {/* ════════ SIDEBAR ════════ */}
        <aside className="pe2-sidebar">
          {/* Brand */}
          <div style={{ padding: "16px 14px 12px", borderBottom: "1px solid var(--pe2-border)" }}>
            <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
              <div style={{
                width: 34, height: 34, borderRadius: 10, flexShrink: 0,
                background: "linear-gradient(135deg,#00f2fe 0%,#4facfe 100%)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Zap size={17} color="white" />
              </div>
              <div className="pe2-sidebar-label">
                <div style={{ fontSize: 13.5, fontWeight: 700, color: "var(--pe2-text-hi)", lineHeight: 1.2 }}>Polyglot-Edge</div>
                <div style={{ fontSize: 10, color: "var(--pe2-text-lo)", marginTop: 1 }}>AI Runtime Orchestrator</div>
              </div>
            </div>
          </div>

          {/* Nav */}
          <nav style={{ padding: "10px 8px", flex: 1 }}>
            {NAV_ITEMS.map(item => {
              const NavIcon = item.icon;
              return (
                <button
                  key={item.id}
                  id={`nav-${item.id}`}
                  className={`pe2-nav-btn${page === item.id ? " active" : ""}`}
                  onClick={() => setPage(item.id)}
                  aria-current={page === item.id ? "page" : undefined}
                >
                  <NavIcon size={15} strokeWidth={1.8} />
                  <span>{item.label}</span>
                </button>
              );
            })}
          </nav>

          {/* Device snapshot */}
          <div className="pe2-sidebar-label" style={{ padding: "12px 14px", borderTop: "1px solid var(--pe2-border)", borderBottom: "1px solid var(--pe2-border)" }}>
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
              <span style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.09em", textTransform: "uppercase", color: "var(--pe2-text-lo)" }}>
                Device Snapshot
              </span>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#10b981", animation: "pe2-pulse 2s ease infinite" }} />
                <span style={{ fontSize: 10.5, color: "#10b981", fontWeight: 600 }}>Live</span>
              </div>
            </div>
            {sidebarMetrics.map(m => <MetricRow key={m.key} m={m} compact />)}
          </div>

          {/* User */}
          <div style={{ padding: "10px 14px", display: "flex", alignItems: "center", gap: 9 }}>
            <div style={{
              width: 30, height: 30, borderRadius: "50%", flexShrink: 0,
              background: "linear-gradient(135deg,#00f2fe,#4facfe)",
              fontSize: 12, fontWeight: 700, color: "#fff",
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>H</div>
            <div className="pe2-sidebar-label" style={{ flex: 1, minWidth: 0 }}>
              <div style={{ fontSize: 12.5, fontWeight: 600, color: "var(--pe2-text-hi)" }}>Hari</div>
              <div style={{ fontSize: 11, color: "var(--pe2-text-mid)" }}>Developer</div>
            </div>
            <ChevronDown className="pe2-sidebar-label" size={13} color="var(--pe2-text-mid)" />
          </div>
        </aside>

        {/* ════════ MAIN COLUMN ════════ */}
        <div style={{ flex: 1, display: "flex", flexDirection: "column", overflow: "hidden", minWidth: 0, zIndex: 2 }}>

          {/* Top bar */}
          <div style={{
            height: 54, background: "var(--pe2-surface)",
            borderBottom: "1px solid var(--pe2-border)",
            display: "flex", alignItems: "center",
            padding: "0 16px", gap: 8, flexShrink: 0,
          }}>
            {/* Workspace selector */}
            <button
              id="workspace-selector"
              style={{
                display: "flex", alignItems: "center", gap: 8,
                background: "transparent", border: "1px solid var(--pe2-border)",
                borderRadius: 9, padding: "7px 12px", cursor: "pointer",
                fontSize: 13, color: "var(--pe2-text-hi)",
                fontFamily: "Inter, sans-serif", fontWeight: 500,
                transition: "border-color 0.15s", flexShrink: 0,
              }}
              aria-label="Select workspace"
              onMouseEnter={e => e.currentTarget.style.borderColor = "var(--pe2-primary)"}
              onMouseLeave={e => e.currentTarget.style.borderColor = "var(--pe2-border)"}
            >
              <div style={{
                width: 18, height: 18, borderRadius: 5,
                background: "var(--pe2-primary-light)",
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>
                <Globe size={11} color="var(--pe2-primary)" />
              </div>
              Default Workspace
              <ChevronDown size={13} color="var(--pe2-text-mid)" />
            </button>

            <div style={{ flex: 1 }} />

            {/* Theme toggle */}
            <div style={{
              display: "flex", border: "1px solid var(--pe2-border)",
              background: "var(--pe2-border-lo)", borderRadius: 9, overflow: "hidden",
              flexShrink: 0,
            }}>
              {[
                { label: "dark",  Icon: Moon, isDark: true  },
                { label: "light", Icon: Sun,  isDark: false },
              ].map(({ label, Icon, isDark }) => (
                <button
                  key={label}
                  id={`theme-${label}`}
                  onClick={() => setDark(isDark)}
                  title={`${label.charAt(0).toUpperCase() + label.slice(1)} mode`}
                  style={{
                    width: 34, height: 34, border: "none", cursor: "pointer",
                    background: dark === isDark ? "var(--pe2-surface)" : "transparent",
                    color: dark === isDark ? "var(--pe2-primary)" : "var(--pe2-text-mid)",
                    transition: "all 0.15s",
                    display: "flex", alignItems: "center", justifyContent: "center"
                  }}
                >
                  <Icon size={14} />
                </button>
              ))}
            </div>

            <button id="topbar-docs"          className="pe2-topbar-btn" title="Documentation" aria-label="Documentation">
              <FileText size={15} />
            </button>
            <button id="topbar-notifications" className="pe2-topbar-btn" title="Notifications"  aria-label="Notifications">
              <Bell size={15} />
            </button>

            <button
              id="new-chat-btn"
              onClick={newChat}
              style={{
                display: "flex", alignItems: "center", gap: 6,
                background: "var(--pe2-primary)", border: "none", borderRadius: 9,
                padding: "8px 14px", cursor: "pointer",
                fontSize: 13, color: "#000",
                fontFamily: "Inter, sans-serif", fontWeight: 600,
                transition: "opacity 0.15s, transform 0.15s",
                flexShrink: 0, whiteSpace: "nowrap",
              }}
              onMouseEnter={e => { e.currentTarget.style.opacity = "0.85"; e.currentTarget.style.transform = "translateY(-1px)"; }}
              onMouseLeave={e => { e.currentTarget.style.opacity = "1";    e.currentTarget.style.transform = "translateY(0)";    }}
            >
              <Plus size={14} /> New Chat
            </button>
          </div>

          {/* Page area */}
          <div style={{ flex: 1, overflow: "hidden", display: "flex" }}>
            <div style={{ flex: 1, overflow: "hidden", display: "flex", flexDirection: "column" }}>
              {page === "chat"      && <ChatPage key={chatKey} onRuntimeData={handleRuntimeData} />}
              {page === "dashboard" && <DashboardPage runtimeData={runtimeData} deviceMetrics={deviceMetrics} sessionStats={sessionStats} isLoading={isChatLoading} />}
              {page === "models"    && <ModelHubPage activeModelName={runtimeData ? runtimeData.runtime.selected_model : "Phi-3 Mini"} />}
              {page === "history"   && <HistoryPage history={routingHistory} />}
              {page === "settings"  && <SettingsPage telemetryHistory={telemetryHistory} />}
            </div>
            {page === "chat" && <RightPanel runtimeData={runtimeData} deviceMetrics={deviceMetrics} />}
          </div>
        </div>
      </div>
    </>
  );
}

const NAV_ITEMS = [
  { id: "dashboard", label: "Dashboard", icon: Activity      },
  { id: "chat",      label: "Chat",      icon: MessageSquare },
  { id: "models",    label: "Model Hub", icon: LayoutGrid    },
  { id: "history",   label: "History",   icon: Clock         },
  { id: "settings",  label: "Settings",  icon: Settings      },
];
