# prompt-viz

A web dashboard that visualizes benchmark results from [prompt-bench](https://github.com/hegelai/promptbench) CLI, displaying comparison charts, token usage stats, and latency heatmaps for prompt variations.

## Quick Start

```bash
# Install dependencies
npm install

# Start the dev server
npm run dev

# Build for production
npm run build
```

Open `http://localhost:3000` and upload a `benchmark-results.json` file from prompt-bench, or paste JSON directly.

## Usage

### Loading Benchmark Data

Prompt-viz expects JSON output from `prompt-bench evaluate`. Load data by:

1. **File upload** — drag-and-drop or click the upload area
2. **Paste JSON** — paste raw JSON into the input panel
3. **CLI pipe** — `prompt-bench evaluate | prompt-viz serve -`

### Example Input Format

```json
[
  {
    "prompt_id": "zero-shot-v1",
    "model": "gpt-4",
    "prompt": "zero-shot",
    "score": 0.92,
    "tokens_in": 128,
    "tokens_out": 256,
    "latency_ms": 420,
    "timestamp": "2024-06-01T10:00:00Z"
  },
  {
    "prompt_id": "few-shot-v1",
    "model": "gpt-4",
    "prompt": "few-shot",
    "score": 0.95,
    "tokens_in": 200,
    "tokens_out": 300,
    "latency_ms": 510,
    "timestamp": "2024-06-01T10:01:00Z"
  }
]
```

### Filtering & Comparison

- Use the **Model Filter** dropdown to isolate a single model or compare all
- Use the **Prompt Variation** toggle to group by prompt type
- Click any chart bar to drill into per-prompt details

## API Reference

### Parser Module — `src/parser.js`

#### `parseBenchmark(raw)`

Parses raw prompt-bench JSON into normalized result objects.

| Parameter | Type | Description |
|-----------|------|-------------|
| `raw` | `Object\|Object[]` | Single result or array from prompt-bench |

**Returns:** `Array<BenchmarkResult>`

```js
BenchmarkResult {
  id: string;           // prompt_id
  model: string;        // model name
  prompt: string;       // prompt variation label (default: "default")
  score: number;        // evaluation score (0-1)
  tokenUsage: {
    input: number;      // tokens_in
    output: number;     // tokens_out
  };
  latencyMs: number;    // latency_ms
  timestamp: string;    // ISO 8601
}
```

**Throws:** `Error` if `prompt_id`, `model`, `score`, or `latency_ms` is missing.

---

#### `parseTokenUsage(results)`

Aggregates token usage across parsed results.

| Parameter | Type | Description |
|-----------|------|-------------|
| `results` | `BenchmarkResult[]` | Parsed benchmark results |

**Returns:**

```js
TokenUsageSummary {
  totalInput: number;
  totalOutput: number;
  total: number;
  byModel: Record<string, { totalInput: number; totalOutput: number; total: number }>;
}
```

---

#### `parseLatencyMatrix(results)`

Builds a model × prompt matrix suitable for heatmap rendering.

| Parameter | Type | Description |
|-----------|------|-------------|
| `results` | `BenchmarkResult[]` | Parsed benchmark results |

**Returns:**

```js
LatencyMatrix {
  models: string[];
  prompts: string[];
  cells: Array<{ model: string; prompt: string; latencyMs: number }>;
}
```

---

### Chart Components — `src/components/`

| Component | Props | Description |
|-----------|-------|-------------|
| `ScoreChart` | `results: BenchmarkResult[]` | Bar chart comparing scores across prompt variations |
| `TokenChart` | `usage: TokenUsageSummary` | Stacked bar chart of input/output token counts |
| `LatencyHeatmap` | `matrix: LatencyMatrix` | Color-coded heatmap of latency by model × prompt |
| `ModelFilter` | `models: string[]`, `onChange: (model) => void` | Dropdown to filter by model |
| `StatsSummary` | `results: BenchmarkResult[]` | Key metrics: avg score, total tokens, p50/p99 latency |

### REST Endpoints — `src/server.js`

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/benchmarks` | Upload benchmark JSON, returns parsed results |
| `GET` | `/api/benchmarks` | List all uploaded benchmark sets |
| `GET` | `/api/benchmarks/:id` | Get a specific benchmark set with parsed data |
| `GET` | `/api/benchmarks/:id/latency` | Get latency matrix for a benchmark set |

## Running Tests

```bash
# Run all tests
npm test

# Run parser unit tests only
npm test -- tests/parser.test.js

# Run UI integration tests only
npm test -- tests/ui-integration.test.js

# Run with coverage
npm test -- --coverage
```

## Architecture

```
src/
  parser.js          # Core parsing & transformation logic
  server.js          # Express API server
  components/        # Chart & UI components
  index.js           # App entry point
tests/
  parser.test.js     # Unit tests for parser module
  ui-integration.test.js  # Integration tests for UI rendering
```

## License

MIT