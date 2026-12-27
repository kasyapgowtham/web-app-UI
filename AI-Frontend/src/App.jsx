import React, { useState, useMemo } from "react";
import axios from "axios";

const API_BASE = "http://127.0.0.1:8000";

// Simple line-by-line diff (no extra packages needed)
function buildDiff(oldText, newText) {
  const oldLines = oldText.replace(/\r\n/g, "\n").split("\n");
  const newLines = newText.replace(/\r\n/g, "\n").split("\n");
  const m = oldLines.length;
  const n = newLines.length;

  const dp = Array.from({ length: m + 1 }, () => Array(n + 1).fill(0));
  for (let i = m - 1; i >= 0; i--) {
    for (let j = n - 1; j >= 0; j--) {
      if (oldLines[i] === newLines[j]) dp[i][j] = dp[i + 1][j + 1] + 1;
      else dp[i][j] = Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const diff = [];
  let i = 0;
  let j = 0;
  while (i < m && j < n) {
    if (oldLines[i] === newLines[j]) {
      diff.push({ type: "same", text: oldLines[i] });
      i++;
      j++;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      diff.push({ type: "removed", text: oldLines[i] });
      i++;
    } else {
      diff.push({ type: "added", text: newLines[j] });
      j++;
    }
  }
  while (i < m) diff.push({ type: "removed", text: oldLines[i++] });
  while (j < n) diff.push({ type: "added", text: newLines[j++] });
  return diff;
}

export default function App() {
  const [mode, setMode] = useState("auto"); // "auto" | "generate" | "fix"
  const [input, setInput] = useState("");
  const [maxTokens, setMaxTokens] = useState(1100);
  const [temperature, setTemperature] = useState(0.2);
  const [output, setOutput] = useState("");
  const [detectedMode, setDetectedMode] = useState("");
  const [detectedFile, setDetectedFile] = useState("");
  const [originalCode, setOriginalCode] = useState("");
  const [fixedCode, setFixedCode] = useState("");
  const [fileStatus, setFileStatus] = useState(""); // "" | "kept" | "undone"
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState("");

  const isAuto = mode === "auto";
  const isFix = mode === "fix";
  const showDiff = detectedMode === "file" && originalCode && fixedCode;

  const diffLines = useMemo(
    () => (showDiff ? buildDiff(originalCode, fixedCode) : []),
    [showDiff, originalCode, fixedCode]
  );

  const accent = isAuto ? "#a855f7" : isFix ? "#10b981" : "#0ea5e9";
  const accentText = isAuto ? "#faf5ff" : isFix ? "#022c22" : "#082f49";

  const resetResults = () => {
    setError("");
    setOutput("");
    setDetectedMode("");
    setDetectedFile("");
    setOriginalCode("");
    setFixedCode("");
    setFileStatus("");
  };

  const handleModeChange = (nextMode) => {
    setMode(nextMode);
    resetResults();
    setTemperature(nextMode === "fix" ? 0.1 : 0.2);
  };

  const handleSubmit = async () => {
    if (!input.trim()) return;
    setLoading(true);
    resetResults();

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
        setOriginalCode(res.data.original || "");
        setFixedCode(res.data.fixed_code || "");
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

  const handleKeep = async () => {
    if (!detectedFile || !fixedCode) return;
    setSaving(true);
    setError("");
    try {
      const res = await axios.post(`${API_BASE}/apply`, {
        file_path: detectedFile,
        content: fixedCode,
      });
      if (res.data.status === "applied") {
        setFileStatus("kept");
      } else {
        setError(res.data.detail || "Failed to save changes.");
      }
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to save changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleUndo = async () => {
    if (!detectedFile || !originalCode) return;
    setSaving(true);
    setError("");
    try {
      if (fileStatus === "kept") {
        await axios.post(`${API_BASE}/apply`, {
          file_path: detectedFile,
          content: originalCode,
        });
      }
      setFileStatus("undone");
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Failed to undo changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleCopy = async () => {
    const textToCopy = showDiff ? fixedCode : output;
    if (!textToCopy) return;
    await navigator.clipboard.writeText(textToCopy);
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
    if (isFix) return '<UX click="{del}" symbol="far fa-trash-alt" type="button"/>';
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

  return (
    <div style={styles.page}>
      <div style={styles.container}>
        <header style={styles.header}>
          <div>
            <h1 style={styles.title}>MyOwnModel</h1>
            <p style={styles.subtitle}>Lift React ADA Generator &amp; Auditor Playground</p>
          </div>
          <span style={styles.badge}>Ollama · FastAPI · React</span>
        </header>

        <div style={styles.grid}>
          {/* Left Panel */}
          <div style={styles.card}>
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
                <h2 style={styles.outputTitle}>
                  {showDiff ? "File Diff Review" : isFix ? "ADA Audit & Fixed Code" : "Auto Output"}
                </h2>
                {detectedMode && (
                  <span style={styles.detectedBadge}>
                    Detected: {detectedMode.toUpperCase()}
                    {detectedFile ? ` (${detectedFile})` : ""}
                  </span>
                )}
              </div>

              <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
                {showDiff && (
                  <>
                    <button
                      type="button"
                      onClick={handleKeep}
                      disabled={saving || fileStatus === "kept"}
                      style={{
                        ...styles.keepBtn,
                        opacity: saving || fileStatus === "kept" ? 0.55 : 1,
                        cursor: saving || fileStatus === "kept" ? "not-allowed" : "pointer",
                      }}
                    >
                      {fileStatus === "kept" ? "Kept" : "Keep"}
                    </button>
                    <button
                      type="button"
                      onClick={handleUndo}
                      disabled={saving || fileStatus === "undone"}
                      style={{
                        ...styles.undoBtn,
                        opacity: saving || fileStatus === "undone" ? 0.55 : 1,
                        cursor: saving || fileStatus === "undone" ? "not-allowed" : "pointer",
                      }}
                    >
                      {fileStatus === "undone" ? "Undone" : "Undo"}
                    </button>
                  </>
                )}
                <button
                  type="button"
                  onClick={handleCopy}
                  disabled={!output && !fixedCode}
                  style={{
                    ...styles.copyBtn,
                    opacity: output || fixedCode ? 1 : 0.45,
                    cursor: output || fixedCode ? "pointer" : "not-allowed",
                  }}
                >
                  {copied ? "Copied!" : "Copy"}
                </button>
              </div>
            </div>

            {error && <div style={styles.errorBox}>{error}</div>}
            {fileStatus === "kept" && (
              <div style={styles.successBox}>Changes saved to {detectedFile}. Click Undo to revert.</div>
            )}
            {fileStatus === "undone" && (
              <div style={styles.infoBox}>Original file kept unchanged ({detectedFile}).</div>
            )}

            {showDiff ? (
              <div style={styles.diffBox}>
                {diffLines.map((line, idx) => (
                  <div
                    key={idx}
                    style={{
                      ...styles.diffLine,
                      backgroundColor:
                        line.type === "added"
                          ? "rgba(16, 185, 129, 0.16)"
                          : line.type === "removed"
                          ? "rgba(239, 68, 68, 0.16)"
                          : "transparent",
                      color:
                        line.type === "added"
                          ? "#6ee7b7"
                          : line.type === "removed"
                          ? "#fca5a5"
                          : "#cbd5e1",
                    }}
                  >
                    <span style={styles.diffPrefix}>
                      {line.type === "added" ? "+" : line.type === "removed" ? "-" : " "}
                    </span>
                    <span style={styles.diffText}>{line.text || " "}</span>
                  </div>
                ))}
              </div>
            ) : (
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
            )}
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
  container: { maxWidth: "1200px", margin: "0 auto" },
  header: {
    display: "flex",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: "24px",
    flexWrap: "wrap",
    gap: "12px",
  },
  title: { margin: 0, fontSize: "26px", fontWeight: 700, letterSpacing: "-0.02em", color: "#f8fafc" },
  subtitle: { margin: "4px 0 0", fontSize: "14px", color: "#94a3b8" },
  badge: {
    fontSize: "12px",
    fontWeight: 500,
    padding: "6px 14px",
    borderRadius: "999px",
    backgroundColor: "#1e293b",
    color: "#7dd3fc",
    border: "1px solid #334155",
  },
  grid: { display: "grid", gridTemplateColumns: "340px 1fr", gap: "20px", alignItems: "stretch" },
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
  },
  field: { marginBottom: "18px" },
  label: { display: "block", fontSize: "13px", fontWeight: 500, color: "#cbd5e1", marginBottom: "8px" },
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
  sliderHeader: { display: "flex", justifyContent: "space-between", fontSize: "13px", color: "#cbd5e1", marginBottom: "6px" },
  sliderVal: { color: "#f8fafc", fontWeight: 600, fontFamily: "Consolas, monospace" },
  range: { width: "100%", cursor: "pointer" },
  submitBtn: { width: "100%", border: "none", borderRadius: "10px", padding: "11px 16px", fontSize: "14px", fontWeight: 700, marginTop: "6px" },
  outputHeader: { display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: "12px", gap: "12px", flexWrap: "wrap" },
  outputTitle: { margin: 0, fontSize: "15px", fontWeight: 600, color: "#e2e8f0" },
  detectedBadge: {
    fontSize: "11px",
    fontWeight: 600,
    padding: "3px 9px",
    borderRadius: "999px",
    backgroundColor: "rgba(168, 85, 247, 0.18)",
    color: "#d8b4fe",
    border: "1px solid rgba(168, 85, 247, 0.45)",
  },
  keepBtn: {
    fontSize: "12px",
    fontWeight: 600,
    padding: "6px 12px",
    borderRadius: "7px",
    border: "1px solid #059669",
    backgroundColor: "#10b981",
    color: "#022c22",
  },
  undoBtn: {
    fontSize: "12px",
    fontWeight: 600,
    padding: "6px 12px",
    borderRadius: "7px",
    border: "1px solid #dc2626",
    backgroundColor: "rgba(220, 38, 38, 0.2)",
    color: "#fca5a5",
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
  successBox: {
    marginBottom: "12px",
    padding: "10px 14px",
    borderRadius: "8px",
    backgroundColor: "rgba(6, 78, 59, 0.45)",
    border: "1px solid #059669",
    color: "#6ee7b7",
    fontSize: "13px",
  },
  infoBox: {
    marginBottom: "12px",
    padding: "10px 14px",
    borderRadius: "8px",
    backgroundColor: "rgba(30, 41, 59, 0.8)",
    border: "1px solid #475569",
    color: "#cbd5e1",
    fontSize: "13px",
  },
  diffBox: {
    flex: 1,
    minHeight: "400px",
    maxHeight: "65vh",
    borderRadius: "10px",
    backgroundColor: "#0b1120",
    border: "1px solid #1e293b",
    overflow: "auto",
    padding: "8px 0",
    fontFamily: "'Cascadia Code', 'Fira Code', Consolas, monospace",
    fontSize: "13px",
    lineHeight: 1.55,
  },
  diffLine: { display: "flex", padding: "1px 12px", whiteSpace: "pre" },
  diffPrefix: { width: "18px", flexShrink: 0, opacity: 0.7, userSelect: "none" },
  diffText: { flex: 1 },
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