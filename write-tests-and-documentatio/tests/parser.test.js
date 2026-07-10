const { describe, it, expect } = require('bun:test');
const { parseBenchmark, parseTokenUsage, parseLatencyMatrix } = require('../../src/parser');

describe('parseBenchmark', () => {
  it('parses a single prompt result', () => {
    const raw = {
      prompt_id: 'p1',
      model: 'gpt-4',
      score: 0.92,
      tokens_in: 128,
      tokens_out: 256,
      latency_ms: 420,
      timestamp: '2024-06-01T10:00:00Z',
    };
    const result = parseBenchmark(raw);
    expect(result.id).toBe('p1');
    expect(result.model).toBe('gpt-4');
    expect(result.score).toBe(0.92);
    expect(result.tokenUsage.input).toBe(128);
    expect(result.tokenUsage.output).toBe(256);
    expect(result.latencyMs).toBe(420);
  });

  it('parses an array of results', () => {
    const raw = [
      { prompt_id: 'p1', model: 'gpt-4', score: 0.9, tokens_in: 50, tokens_out: 100, latency_ms: 200 },
      { prompt_id: 'p2', model: 'gpt-3.5', score: 0.7, tokens_in: 40, tokens_out: 80, latency_ms: 150 },
    ];
    const results = parseBenchmark(raw);
    expect(results).toHaveLength(2);
    expect(results[0].id).toBe('p1');
    expect(results[1].model).toBe('gpt-3.5');
  });

  it('throws on missing required fields', () => {
    expect(() => parseBenchmark({ prompt_id: 'p1' })).toThrow();
  });

  it('handles null/undefined input gracefully', () => {
    expect(() => parseBenchmark(null)).toThrow();
    expect(() => parseBenchmark(undefined)).toThrow();
  });
});

describe('parseTokenUsage', () => {
  it('aggregates token usage across results', () => {
    const results = [
      { id: 'p1', model: 'gpt-4', score: 0.9, tokenUsage: { input: 100, output: 200 }, latencyMs: 300 },
      { id: 'p2', model: 'gpt-4', score: 0.8, tokenUsage: { input: 50, output: 150 }, latencyMs: 250 },
    ];
    const usage = parseTokenUsage(results);
    expect(usage.totalInput).toBe(150);
    expect(usage.totalOutput).toBe(350);
    expect(usage.total).toBe(500);
    expect(usage.byModel['gpt-4'].total).toBe(500);
  });

  it('separates token usage by model', () => {
    const results = [
      { id: 'p1', model: 'gpt-4', score: 0.9, tokenUsage: { input: 100, output: 200 }, latencyMs: 300 },
      { id: 'p2', model: 'claude-3', score: 0.85, tokenUsage: { input: 80, output: 120 }, latencyMs: 280 },
    ];
    const usage = parseTokenUsage(results);
    expect(usage.byModel['gpt-4'].total).toBe(300);
    expect(usage.byModel['claude-3'].total).toBe(200);
  });

  it('returns empty aggregation for empty array', () => {
    const usage = parseTokenUsage([]);
    expect(usage.totalInput).toBe(0);
    expect(usage.totalOutput).toBe(0);
    expect(usage.total).toBe(0);
    expect(Object.keys(usage.byModel)).toHaveLength(0);
  });
});

describe('parseLatencyMatrix', () => {
  it('builds latency heatmap matrix from results', () => {
    const results = [
      { id: 'p1', model: 'gpt-4', prompt: 'zero-shot', score: 0.9, tokenUsage: { input: 10, output: 20 }, latencyMs: 300 },
      { id: 'p2', model: 'gpt-4', prompt: 'few-shot', score: 0.95, tokenUsage: { input: 10, output: 20 }, latencyMs: 450 },
      { id: 'p3', model: 'claude-3', prompt: 'zero-shot', score: 0.88, tokenUsage: { input: 10, output: 20 }, latencyMs: 250 },
      { id: 'p4', model: 'claude-3', prompt: 'few-shot', score: 0.91, tokenUsage: { input: 10, output: 20 }, latencyMs: 380 },
    ];
    const matrix = parseLatencyMatrix(results);
    expect(matrix.models).toEqual(['gpt-4', 'claude-3']);
    expect(matrix.prompts).toEqual(['zero-shot', 'few-shot']);
    expect(matrix.cells).toHaveLength(4);
    expect(matrix.cells.find(c => c.model === 'gpt-4' && c.prompt === 'few-shot').latencyMs).toBe(450);
  });

  it('handles missing prompt field with fallback', () => {
    const results = [
      { id: 'p1', model: 'gpt-4', score: 0.9, tokenUsage: { input: 10, output: 20 }, latencyMs: 300 },
    ];
    const matrix = parseLatencyMatrix(results);
    expect(matrix.prompts).toEqual(['default']);
    expect(matrix.cells[0].prompt).toBe('default');
  });

  it('returns empty matrix for empty results', () => {
    const matrix = parseLatencyMatrix([]);
    expect(matrix.models).toHaveLength(0);
    expect(matrix.prompts).toHaveLength(0);
    expect(matrix.cells).toHaveLength(0);
  });
});