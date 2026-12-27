import React, { useState } from "react";
import axios from "axios";

const API_BASE = "http://127.0.0.1:8000";

export default function App() {
  const [mode, setMode] = useState("auto"); // "auto" | "generate" | "fix"
  const [input, setInput] = useState("");
  const [maxTokens, setMaxTokens] = useState(1100);
  const [temperature, setTemperature] = useState(0.2);
  const [output, setOutput] = useState("");
  const [detectedMode, setDetectedMode] = useState("");
  const [detectedFile, setDetectedFile] = useState("");
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const isAuto = mode === "auto";
  const isFix = mode === "fix";

  const accent = isAuto ? "#a855f7" : isFix ? "#10b981" : "#0ea5e9";
  const accentText = isAuto ? "#faf5ff" : isFix ? "#022c22" : "#082f49";

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    setError("");
    setOutput("");
    setDetectedMode("");
    setDetectedFile("");
    setTemperature(nextMode === "fix" ? 0.1 : 0.2);
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;
    setLoading(true);
    setError("");
    setOutput("");
    setDetectedMode("");
    setDetectedFile("");

    try {
      let url = `${API_BASE}/generate`;
      let payload = {
        prompt: input,
        max_new_tokens: Number(maxTokens),
        temperature: Number(temperature),
      };

      if (mode === "auto") {
        url = `${API_BASE}/auto`;
        payload = {
          input,
          max_new_tokens: Number(maxTokens),
          temperature: Number(temperature),
        };
      } else if (mode === "fix") {
        url = `${API_BASE}/fix`;
        payload = {
          code: input,
          max_new_tokens: Number(maxTokens),
          temperature: Number(temperature),
        };
      }

      const res = await axios.post(url, payload);
      setOutput(res.data.output || "");
      if (mode === "auto" && res.data.mode) {
        setDetectedMode(res.data.mode);
        setDetectedFile(res.data.file_path || "");
      }
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Failed to reach backend at http://127.0.0.1:8000"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = async () => {
    if (!output) return;
    await navigator.clipboard.writeText(output);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const getLabel = () => {
    if (isAuto) return "Prompt, JSX Code, or File Path";
    if (isFix) return "Paste Lift JSX Code to Audit";
    return "Prompt";
  };

  const getPlaceholder = () => {
    if (isAuto) {
      return (
        "Examples:\n" +
        "• Build an ADA compliant date field with error message\n" +
        '• <UX click="{del}" symbol="far fa-trash-alt" type="button"/>\n' +
        "• C:\\path\\to\\MyPage.jsx"
      );
    }
    if (isFix) {
      return '<UX click="{del}" symbol="far fa-trash-alt" type="button"/>';
    }
    return "Build an ADA compliant date field with error message";
  };

  const getButtonText = () => {
    if (loading) {
      if (isAuto) return "Running...";
      return isFix ? "Auditing..." : "Generating...";
    }
    if (isAuto) return "Run Auto";
    return isFix ? "Audit & Fix Code" : "Generate Code";
  };

  const getOutputTitle = () => {
    if (isAuto) return "Auto Output";
    return isFix ? "ADA Audit & Fixed Code" : "Generated Output";
  };

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        {/* Header */}
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>MyOwnModel</h1>
            <p style={styles.subtitle}>Lift React ADA Generator &amp; Auditor Playground</p>
          </div>
          <span style={styles.badge}>Ollama · FastAPI · React</span>
        </header>

        {/* Main Grid */}
        <div style={styles.grid}>
          {/* Left Panel */}
          <div style={styles.card}>
            {/* 3-Tab Mode Toggle */}
            <div style={styles.toggleWrap}>
              <button
                type="button"
                onClick={() => handleModeChange("auto")}
                style={{
                  ...styles.toggleBtn,
                  backgroundColor: isAuto ? "#a855f7" : "transparent",
                  color: isAuto ? "#faf5ff" : "#94a3b8",
                }}
              >
                Auto
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("generate")}
                style={{
                  ...styles.toggleBtn,
                  backgroundColor: mode === "generate" ? "#0ea5e9" : "transparent",
                  color: mode === "generate" ? "#082f49" : "#94a3b8",
                }}
              >
                Generate
              </button>
              <button
                type="button"
                onClick={() => handleModeChange("fix")}
                style={{
                  ...styles.toggleBtn,
                  backgroundColor: isFix ? "#10b981" : "transparent",
                  color: isFix ? "#022c22" : "#94a3b8",
                }}
              >
                Fix ADA
              </button>
            </div>

            {/* Prompt / Code / Path Input */}
            <div style={styles.field}>
              <label style={styles.label}>{getLabel()}</label>
              <textarea
                rows={isFix || isAuto ? 8 : 6}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={getPlaceholder()}
                style={styles.textarea}
              />
            </div>

            {/* Max Tokens */}
            <div style={styles.field}>
              <div style={styles.sliderHeader}>
                <span>Max New Tokens</span>
                <span style={styles.sliderVal}>{maxTokens}</span>
              </div>
              <input
                type="range"
                min={128}
                max={2048}
                step={32}
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
                style={{ ...styles.range, accentColor: accent }}
              />
            </div>

            {/* Temperature */}
            <div style={styles.field}>
              <div style={styles.sliderHeader}>
                <span>Temperature</span>
                <span style={styles.sliderVal}>{Number(temperature).toFixed(1)}</span>
              </div>
              <input
                type="range"
                min={0}
                max={1}
                step={0.1}
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
                style={{ ...styles.range, accentColor: accent }}
              />
            </div>

            {/* Submit Button */}
            <button
              type="button"
              onClick={handleSubmit}
              disabled={loading || !input.trim()}
              style={{
                ...styles.submitBtn,
                backgroundColor: accent,
                color: accentText,
                opacity: loading || !input.trim() ? 0.55 : 1,
                cursor: loading || !input.trim() ? "not-allowed" : "pointer",
              }}
            >
              {getButtonText()}
            </button>
          </div>

          {/* Right Panel */}
          <div style={{ ...styles.card, display: "flex", flexDirection: "column" }}>
            <div style={styles.outputHeader}>
              <div style={{ display: "flex", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
                <h2 style={styles.outputTitle}>{getOutputTitle()}</h2>
                {detectedMode && (
                  <span style={styles.detectedBadge}>
                    Detected: {detectedMode.toUpperCase()}
                    {detectedFile ? ` (${detectedFile})` : ""}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleCopy}
                disabled={!output}
                style={{
                  ...styles.copyBtn,
                  opacity: output ? 1 : 0.45,
                  cursor: output ? "pointer" : "not-allowed",
                }}
              >
                {copied ? "Copied!" : "Copy"}
              </button>
            </div>

            {error && <div style={styles.errorBox}>{error}</div>}

            <pre style={styles.outputBox}>
              {output ||
                (loading
                  ? "Thinking..."
                  : isAuto
                  ? "Paste a prompt, a Lift JSX snippet, or a local file path on the left and click Run Auto."
                  : isFix
                  ? "Paste a Lift JSX snippet on the left and click Audit & Fix Code."
                  : "Enter a prompt on the left and click Generate Code.")}
            </pre>
          </div>
        </div>
      </div>
    </div>
  );
}

const styles = {
  page: {
    minHeight: "100vh",
    backgroundColor: "#0b1120",
    color: "#f1f5f9",
    fontFamily: "Inter, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif",
    padding: "28px 24px",
    boxSizing: "border-box",
  },
  container: {
    maxWidth: "1200px",
    margin: "0 auto",
  },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "24px",
    flexWrap: "wrap",
    gap: "12px",
  },
  title: {
    margin: 0,
    fontSize: "26px",
    fontWeight: 700,
    letterSpacing: "-0.02em",
    color: "#f8fafc",
  },
  subtitle: {
    margin: "4px 0 0",
    fontSize: "14px",
    color: "#94a3b8",
  },
  badge: {
    fontSize: "12px",
    fontWeight: 500,
    padding: "6px 14px",
    borderRadius: "999px",
    backgroundColor: "#1e293b",
    color: "#7dd3fc",
    border: "1px solid #334155",
  },
  grid: {
    display: "grid",
    gridTemplateColumns: "340px 1fr",
    gap: "20px",
    alignItems: "stretch",
  },
  card: {
    backgroundColor: "#111827",
    border: "1px solid #1e293b",
    borderRadius: "14px",
    padding: "20px",
    boxSizing: "border-box",
    boxShadow: "0 10px 30px rgba(0, 0, 0, 0.25)",
  },
  toggleWrap: {
    display: "grid",
    gridTemplateColumns: "1fr 1fr 1fr",
    gap: "6px",
    padding: "5px",
    backgroundColor: "#0b1120",
    border: "1px solid #1e293b",
    borderRadius: "10px",
    marginBottom: "20px",
  },
  toggleBtn: {
    border: "none",
    borderRadius: "7px",
    padding: "9px 8px",
    fontSize: "13px",
    fontWeight: 600,
    cursor: "pointer",
    transition: "all 0.15s ease",
  },
  field: {
    marginBottom: "18px",
  },
  label: {
    display: "block",
    fontSize: "13px",
    fontWeight: 500,
    color: "#cbd5e1",
    marginBottom: "8px",
  },
  textarea: {
    width: "100%",
    boxSizing: "border-box",
    backgroundColor: "#0b1120",
    color: "#f8fafc",
    border: "1px solid #334155",
    borderRadius: "10px",
    padding: "12px",
    fontSize: "13px",
    lineHeight: 1.5,
    fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
    resize: "vertical",
    outline: "none",
  },
  sliderHeader: {
    display: "flex",
    justifyContent: "space-between",
    fontSize: "13px",
    color: "#cbd5e1",
    marginBottom: "6px",
  },
  sliderVal: {
    color: "#f8fafc",
    fontWeight: 600,
    fontFamily: "Consolas, monospace",
  },
  range: {
    width: "100%",
    cursor: "pointer",
  },
  submitBtn: {
    width: "100%",
    border: "none",
    borderRadius: "10px",
    padding: "11px 16px",
    fontSize: "14px",
    fontWeight: 700,
    marginTop: "6px",
    transition: "opacity 0.15s ease",
  },
  outputHeader: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "12px",
    gap: "12px",
  },
  outputTitle: {
    margin: 0,
    fontSize: "15px",
    fontWeight: 600,
    color: "#e2e8f0",
  },
  detectedBadge: {
    fontSize: "11px",
    fontWeight: 600,
    padding: "3px 9px",
    borderRadius: "999px",
    backgroundColor: "rgba(168, 85, 247, 0.18)",
    color: "#d8b4fe",
    border: "1px solid rgba(168, 85, 247, 0.45)",
  },
  copyBtn: {
    fontSize: "12px",
    fontWeight: 500,
    padding: "6px 12px",
    borderRadius: "7px",
    border: "1px solid #334155",
    backgroundColor: "#1e293b",
    color: "#e2e8f0",
  },
  errorBox: {
    marginBottom: "12px",
    padding: "10px 14px",
    borderRadius: "8px",
    backgroundColor: "rgba(127, 29, 29, 0.45)",
    border: "1px solid #991b1b",
    color: "#fca5a5",
    fontSize: "13px",
  },
  outputBox: {
    flex: 1,
    minHeight: "400px",
    maxHeight: "65vh",
    margin: 0,
    padding: "16px",
    borderRadius: "10px",
    backgroundColor: "#0b1120",
    border: "1px solid #1e293b",
    color: "#e2e8f0",
    fontSize: "13px",
    lineHeight: 1.6,
    fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
    overflow: "auto",
    whiteSpace: "pre-wrap",
  },
};