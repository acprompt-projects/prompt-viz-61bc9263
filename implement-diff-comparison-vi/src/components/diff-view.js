/**
 * Side-by-side / inline diff view component for prompt version comparison.
 * Renders highlighted diff with token-count deltas.
 */
import { DiffEngine } from '../lib/diff-engine.js';

export class DiffView {
  /**
   * @param {HTMLElement} container
   * @param {object} opts - { mode: 'side-by-side'|'inline', tokenCounter?: fn }
   */
  constructor(container, opts = {}) {
    this.container = container;
    this.mode = opts.mode || 'side-by-side';
    this.engine = new DiffEngine(opts.tokenCounter);
    this.currentResult = null;
  }

  /** Parse benchmark output and render a diff between two prompt versions. */
  render(oldText, newText, meta = {}) {
    this.currentResult = this.engine.compare(oldText, newText, meta);
    this.container.innerHTML = '';
    this.container.appendChild(this._buildStyles());
    this.container.appendChild(this._buildHeader());
    this.container.appendChild(
      this.mode === 'side-by-side'
        ? this._buildSideBySide()
        : this._buildInline()
    );
    return this.currentResult;
  }

  /** Toggle between side-by-side and inline modes and re-render. */
  toggleMode() {
    this.mode = this.mode === 'side-by-side' ? 'inline' : 'side-by-side';
    if (this.currentResult) {
      const r = this.currentResult;
      this.render(
        r.lines.filter(l => l.type === 'removed' || l.type === 'unchanged' || l.type === 'modified')
          .map(l => l.type === 'modified' ? (l.segments || []).filter(s => s.type === 'unchanged' || s.type === 'changed').map(s => s.oldText || '').join('') : l.content || '')
          .join('\n'),
        r.lines.filter(l => l.type === 'added' || l.type === 'unchanged' || l.type === 'modified')
          .map(l => l.type === 'modified' ? (l.segments || []).filter(s => s.type === 'unchanged' || s.type === 'changed').map(s => s.newText || '').join('') : l.content || '')
          .join('\n'),
        r.meta
      );
    }
  }

  _buildStyles() {
    const style = document.createElement('style');
    style.textContent = `
      .dv-wrap { font-family: monospace; font-size: 13px; color: #e1e4e8; background: #0d1117; border-radius: 6px; overflow: hidden; }
      .dv-header { display: flex; align-items: center; justify-content: space-between; padding: 10px 16px; background: #161b22; border-bottom: 1px solid #30363d; }
      .dv-stats { display: flex; gap: 14px; font-size: 12px; }
      .dv-stats .added { color: #3fb950; } .dv-stats .removed { color: #f85149; } .dv-stats .modified { color: #d29922; } .dv-stats .delta { color: #8b949e; }
      .dv-toggle { background: #21262d; color: #c9d1d9; border: 1px solid #30363d; border-radius: 4px; padding: 4px 10px; cursor: pointer; font-size: 12px; }
      .dv-toggle:hover { background: #30363d; }
      .dv-panels { display: flex; }
      .dv-panel { flex: 1; overflow-x: auto; }
      .dv-panel + .dv-panel { border-left: 1px solid #30363d; }
      .dv-panel-label { padding: 4px 12px; font-size: 11px; color: #8b949e; background: #161b22; border-bottom: 1px solid #21262d; }
      .dv-line { display: flex; min-height: 20px; line-height: 20px; }
      .dv-ln { width: 40px; text-align: right; padding-right: 8px; color: #484f58; user-select: none; flex-shrink: 0; }
      .dv-content { white-space: pre-wrap; padding-right: 12px; }
      .dv-line.added { background: rgba(46,160,67,.15); }
      .dv-line.removed { background: rgba(248,81,73,.15); }
      .dv-line.modified { background: rgba(210,153,34,.1); }
      .dv-line.unchanged { }
      .seg-added { background: rgba(46,160,67,.35); border-radius: 2px; }
      .seg-removed { background: rgba(248,81,73,.35); border-radius: 2px; text-decoration: line-through; }
      .inline-added::before { content:"+"; color:#3fb950; margin-right:4px; } .inline-removed::before { content:"-"; color:#f85149; margin-right:4px; }
    `;
    return style;
  }

  _buildHeader() {
    const hdr = document.createElement('div');
    hdr.className = 'dv-header';
    const { stats, tokenDelta } = this.currentResult;
    const sign = tokenDelta.delta >= 0 ? '+' : '';
    hdr.innerHTML = `
      <div class="dv-stats">
        <span class="added">+${stats.added + stats.modified} added</span>
        <span class="removed">-${stats.removed + stats.modified} removed</span>
        <span class="modified">~${stats.modified} modified</span>
        <span class="delta">tokens: ${tokenDelta.oldTokens} → ${tokenDelta.newTokens} (${sign}${tokenDelta.delta})</span>
      </div>
      <button class="dv-toggle">${this.mode === 'side-by-side' ? '⟷ Inline' : '⟷ Side-by-Side'}</button>
    `;
    hdr.querySelector('.dv-toggle').addEventListener('click', () => this.toggleMode());
    return hdr;
  }

  _buildSideBySide() {
    const wrap = document.createElement('div');
    wrap.className = 'dv-panels';
    const left = document.createElement('div'); left.className = 'dv-panel';
    const right = document.createElement('div'); right.className = 'dv-panel';
    left.innerHTML = '<div class="dv-panel-label">Previous Version</div>';
    right.innerHTML = '<div class="dv-panel-label">Current Version</div>';
    for (const line of this.currentResult.lines) {
      if (line.type === 'removed') {
        left.appendChild(this._makeLine(line.oldLine, line.content, 'removed'));
        right.appendChild(this._makeLine('', '', 'removed'));
      } else if (line.type === 'added') {
        left.appendChild(this._makeLine('', '', 'added'));
        right.appendChild(this._makeLine(line.newLine, line.content, 'added'));
      } else if (line.type === 'modified') {
        left.appendChild(this._makeLine(line.oldLine, this._renderOldSegments(line.segments), 'modified'));
        right.appendChild(this._makeLine(line.newLine, this._renderNewSegments(line.segments), 'modified'));
      } else {
        left.appendChild(this._makeLine(line.oldLine, line.content, 'unchanged'));
        right.appendChild(this._makeLine(line.newLine, line.content, 'unchanged'));
      }
    }
    wrap.appendChild(left);
    wrap.appendChild(right);
    return wrap;
  }

  _buildInline() {
    const wrap = document.createElement('div');
    wrap.className = 'dv-panels';
    const panel = document.createElement('div'); panel.className = 'dv-panel'; panel.style.flex = '1';
    for (const line of this.currentResult.lines) {
      if (line.type === 'removed') {
        panel.appendChild(this._makeLine(line.oldLine, line.content, 'inline-removed'));
      } else if (line.type === 'added') {
        panel.appendChild(this._makeLine(line.newLine, line.content, 'inline-added'));
      } else if (line.type === 'modified') {
        const oldHtml = this._renderOldSegments(line.segments);
        const newHtml = this._renderNewSegments(line.segments);
        panel.appendChild(this._makeLine(line.oldLine, oldHtml, 'inline-removed modified'));
        panel.appendChild(this._makeLine(line.newLine, newHtml, 'inline-added modified'));
      } else {
        panel.appendChild(this._makeLine(line.oldLine, line.content, 'unchanged'));
      }
    }
    wrap.appendChild(panel);
    return wrap;
  }

  _makeLine(num, content, cls) {
    const row = document.createElement('div');
    row.className = `dv-line ${cls}`;
    row.innerHTML = `<span class="dv-ln">${num ?? ''}</span><span class="dv-content">${this._esc(content)}</span>`;
    return row;
  }

  _renderOldSegments(segments) {
    return (segments || []).map(s => {
      if (s.type === 'unchanged') return this._esc(s.text);
      if (s.type === 'changed') return `<span class="seg-removed">${this._esc(s.oldText)}</span>`;
      return '';
    }).join('');
  }

  _renderNewSegments(segments) {
    return (segments || []).map(s => {
      if (s.type === 'unchanged') return this._esc(s.text);
      if (s.type === 'changed') return `<span class="seg-added">${this._esc(s.newText)}</span>`;
      return '';
    }).join('');
  }

  _esc(str) {
    if (!str) return '';
    return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }
}