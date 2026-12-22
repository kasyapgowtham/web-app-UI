import { useState } from 'react'
import './App.css'

const API_URL = 'http://localhost:8000/generate'

function App() {
  const [prompt, setPrompt] = useState('def ')
  const [maxTokens, setMaxTokens] = useState(200)
  const [temperature, setTemperature] = useState(0.8)
  const [output, setOutput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')
  const [copied, setCopied] = useState(false)

  async function handleGenerate(e) {
    e.preventDefault()
    setLoading(true)
    setError('')
    setCopied(false)

    try {
      const response = await fetch(API_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          prompt,
          max_new_tokens: Number(maxTokens),
          temperature: Number(temperature),
        }),
      })

      if (!response.ok) {
        throw new Error(`API returned status ${response.status}`)
      }

      const data = await response.json()
      setOutput(data.output)
    } catch (err) {
      setError(
        err.message || 'Could not reach the backend. Make sure uvicorn is running on port 8000.'
      )
    } finally {
      setLoading(false)
    }
  }

  function handleCopy() {
    if (!output) return
    navigator.clipboard.writeText(output)
    setCopied(true)
    setTimeout(() => setCopied(false), 1500)
  }

  return (
    <div className="app">
      <header className="header">
        <div>
          <h1>MyOwnModel</h1>
          <p className="subtitle">Custom MiniGPT Code Generator Playground</p>
        </div>
        <span className="badge">PyTorch · FastAPI · React</span>
      </header>

      <main className="grid">
        <form className="card" onSubmit={handleGenerate}>
          <label htmlFor="prompt">Prompt</label>
          <textarea
            id="prompt"
            rows={4}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="Start typing code, e.g. def "
          />

          <div className="controls">
            <div className="control">
              <div className="control-label">
                <label htmlFor="tokens">Max New Tokens</label>
                <span>{maxTokens}</span>
              </div>
             <input
                id="tokens"
                type="range"
                min={100}
                max={2048}
                step={50}
                value={maxTokens}
                onChange={(e) => setMaxTokens(e.target.value)}
              />
            </div>

            <div className="control">
              <div className="control-label">
                <label htmlFor="temperature">Temperature</label>
                <span>{Number(temperature).toFixed(1)}</span>
              </div>
              <input
                id="temperature"
                type="range"
                min={0.1}
                max={2.0}
                step={0.1}
                value={temperature}
                onChange={(e) => setTemperature(e.target.value)}
              />
            </div>
          </div>

          <button type="submit" className="btn-primary" disabled={loading}>
            {loading ? 'Generating...' : 'Generate Code'}
          </button>

          {error && <p className="error">{error}</p>}
        </form>

        <section className="card output-card">
          <div className="output-header">
            <label>Generated Output</label>
            <button
              type="button"
              className="btn-secondary"
              onClick={handleCopy}
              disabled={!output}
            >
              {copied ? 'Copied!' : 'Copy'}
            </button>
          </div>

          <pre className="code-output">
            <code>
              {output || '// Your generated code will appear here...'}
            </code>
          </pre>
        </section>
      </main>
    </div>
  )
}

export default App