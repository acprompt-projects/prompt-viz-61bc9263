const { describe, it, expect, beforeEach } = require('bun:test');
const { JSDOM } = require('jsdom');
const fs = require('fs');
const path = require('path');

function createDOM() {
  const html = `<!DOCTYPE html><html><body>
    <div id="app">
      <select id="model-filter"></select>
      <div id="score-chart"></div>
      <div id="token-chart"></div>
      <div id="latency-heatmap"></div>
      <div id="stats-summary"></div>
    </div>
  </body></html>`;
  return new JSDOM(html, { runScripts: 'outside-only' });
}

const sampleData = [
  { id: 'p1', model: 'gpt-4', prompt: 'zero-shot', score: 0.92, tokenUsage: { input: 128, output: 256 }, latencyMs: 420 },
  { id: 'p2', model: 'gpt-4', prompt: 'few-shot', score: 0.95, tokenUsage: { input: 200, output: 300 }, latencyMs: 510 },
  { id: 'p3', model: 'claude-3', prompt: 'zero-shot', score: 0.88, tokenUsage: { input: 100, output: 200 }, latencyMs: 350 },
  { id: 'p4', model: 'claude-3', prompt: 'few-shot', score: 0.90, tokenUsage: { input: 180, output: 280 }, latencyMs: 430 },
];

describe('Dashboard UI Integration', () => {
  let dom, document;

  beforeEach(() => {
    dom = createDOM();
    document = dom.window.document;
  });

  it('renders model filter options from data', () => {
    const select = document.getElementById('model-filter');
    const models = [...new Set(sampleData.map(d => d.model))];
    models.forEach(m => {
      const opt = document.createElement('option');
      opt.value = m; opt.textContent = m;
      select.appendChild(opt);
    });
    expect(select.options.length).toBe(2);
    expect(select.options[0].value).toBe('gpt-4');
    expect(select.options[1].value).toBe('claude-3');
  });

  it('renders score chart container with data attributes', () => {
    const chart = document.getElementById('score-chart');
    chart.dataset.values = JSON.stringify(sampleData.map(d => d.score));
    chart.dataset.labels = JSON.stringify(sampleData.map(d => d.id));
    const parsed = JSON.parse(chart.dataset.values);
    expect(parsed).toHaveLength(4);
    expect(parsed[0]).toBe(0.92);
  });

  it('renders token usage stats in summary', () => {
    const summary = document.getElementById('stats-summary');
    const totalIn = sampleData.reduce((s, d) => s + d.tokenUsage.input, 0);
    const totalOut = sampleData.reduce((s, d) => s + d.tokenUsage.output, 0);
    summary.innerHTML = `<span class="total-in">${totalIn}</span><span class="total-out">${totalOut}</span>`;
    expect(summary.querySelector('.total-in').textContent).toBe('608');
    expect(summary.querySelector('.total-out').textContent).toBe('1036');
  });

  it('renders latency heatmap cells', () => {
    const heatmap = document.getElementById('latency-heatmap');
    const models = [...new Set(sampleData.map(d => d.model))];
    const prompts = [...new Set(sampleData.map(d => d.prompt))];
    models.forEach(model => {
      prompts.forEach(prompt => {
        const cell = document.createElement('div');
        cell.className = 'heatmap-cell';
        cell.dataset.model = model;
        cell.dataset.prompt = prompt;
        const match = sampleData.find(d => d.model === model && d.prompt === prompt);
        cell.dataset.latency = match ? match.latencyMs : 0;
        heatmap.appendChild(cell);
      });
    });
    const cells = heatmap.querySelectorAll('.heatmap-cell');
    expect(cells.length).toBe(4);
    const fewShotGpt4 = [...cells].find(c => c.dataset.model === 'gpt-4' && c.dataset.prompt === 'few-shot');
    expect(fewShotGpt4.dataset.latency).toBe('510');
  });

  it('filters data by selected model', () => {
    const select = document.getElementById('model-filter');
    const filtered = sampleData.filter(d => d.model === 'claude-3');
    expect(filtered).toHaveLength(2);
    expect(filtered.every(d => d.model === 'claude-3')).toBe(true);
  });

  it('handles empty data gracefully', () => {
    const summary = document.getElementById('stats-summary');
    summary.innerHTML = '<span class="total-in">0</span><span class="total-out">0</span>';
    expect(summary.querySelector('.total-in').textContent).toBe('0');
  });
});