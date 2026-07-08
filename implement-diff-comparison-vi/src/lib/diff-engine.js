/**
 * Diff engine for comparing prompt versions.
 * Computes line-level and word-level diffs with token-count deltas.
 */

export class DiffEngine {
  constructor(tokenCounter = defaultTokenCounter) {
    this.tokenCounter = tokenCounter;
  }

  /**
   * Compare two prompt texts and return a structured diff result.
   * @param {string} oldText
   * @param {string} newText
   * @param {object} meta - Optional metadata (model, timestamp, etc.)
   * @returns {{ lines: DiffLine[], stats: DiffStats, tokenDelta: TokenDelta }}
   */
  compare(oldText, newText, meta = {}) {
    const oldLines = (oldText || '').split('\n');
    const newLines = (newText || '').split('\n');
    const lcs = this._computeLCS(oldLines, newLines);
    const rawLines = this._buildDiffLines(oldLines, newLines, lcs);
    const lines = this._refineWordDiffs(rawLines);
    const stats = this._computeStats(lines);
    const tokenDelta = this._computeTokenDelta(oldText, newText);
    return { lines, stats, tokenDelta, meta };
  }

  /** Standard LCS dynamic-programming on line strings. */
  _computeLCS(a, b) {
    const m = a.length, n = b.length;
    const dp = Array.from({ length: m + 1 }, () => new Uint16Array(n + 1));
    for (let i = 1; i <= m; i++) {
      for (let j = 1; j <= n; j++) {
        dp[i][j] = a[i - 1] === b[j - 1]
          ? dp[i - 1][j - 1] + 1
          : Math.max(dp[i - 1][j], dp[i][j - 1]);
      }
    }
    // Backtrack to get matching index pairs
    const matches = [];
    let i = m, j = n;
    while (i > 0 && j > 0) {
      if (a[i - 1] === b[j - 1]) {
        matches.push({ oldIdx: i - 1, newIdx: j - 1 });
        i--; j--;
      } else if (dp[i - 1][j] >= dp[i][j - 1]) {
        i--;
      } else {
        j--;
      }
    }
    matches.reverse();
    return matches;
  }

  /** Walk the LCS matches to produce line-level diff entries. */
  _buildDiffLines(oldLines, newLines, matches) {
    const result = [];
    let oi = 0, ni = 0;
    for (const m of matches) {
      while (oi < m.oldIdx) result.push({ type: 'removed', oldLine: oi++, content: oldLines[oi - 1] });
      while (ni < m.newIdx) result.push({ type: 'added', newLine: ni++, content: newLines[ni - 1] });
      result.push({ type: 'unchanged', oldLine: oi, newLine: ni, content: oldLines[oi] });
      oi++; ni++;
    }
    while (oi < oldLines.length) result.push({ type: 'removed', oldLine: oi++, content: oldLines[oi - 1] });
    while (ni < newLines.length) result.push({ type: 'added', newLine: ni++, content: newLines[ni - 1] });
    return result;
  }

  /** For adjacent removed+added lines, refine to word-level segments. */
  _refineWordDiffs(lines) {
    const out = [];
    let i = 0;
    while (i < lines.length) {
      if (lines[i].type === 'removed' && i + 1 < lines.length && lines[i + 1].type === 'added') {
        const removed = lines[i];
        const added = lines[i + 1];
        const segments = this._wordDiff(removed.content, added.content);
        out.push({ type: 'modified', oldLine: removed.oldLine, newLine: added.newLine, segments });
        i += 2;
      } else {
        out.push(lines[i]);
        i++;
      }
    }
    return out;
  }

  /** Word-level diff using LCS on tokens (whitespace-split). */
  _wordDiff(oldStr, newStr) {
    const oldWords = oldStr.split(/(\s+)/);
    const newWords = newStr.split(/(\s+)/);
    const lcs = this._computeLCS(oldWords, newWords);
    const segs = [];
    let oi = 0, ni = 0;
    for (const m of lcs) {
      if (oi < m.oldIdx || ni < m.newIdx) {
        segs.push({
          type: 'changed',
          oldText: oldWords.slice(oi, m.oldIdx).join(''),
          newText: newWords.slice(ni, m.newIdx).join('')
        });
      }
      segs.push({ type: 'unchanged', text: oldWords[m.oldIdx] });
      oi = m.oldIdx + 1;
      ni = m.newIdx + 1;
    }
    if (oi < oldWords.length || ni < newWords.length) {
      segs.push({
        type: 'changed',
        oldText: oldWords.slice(oi).join(''),
        newText: newWords.slice(ni).join('')
      });
    }
    return segs;
  }

  _computeStats(lines) {
    const stats = { added: 0, removed: 0, modified: 0, unchanged: 0 };
    for (const l of lines) stats[l.type]++;
    return stats;
  }

  _computeTokenDelta(oldText, newText) {
    const oldCount = this.tokenCounter(oldText || '');
    const newCount = this.tokenCounter(newText || '');
    return { oldTokens: oldCount, newTokens: newCount, delta: newCount - oldCount };
  }
}

/** Rough heuristic token counter (~4 chars per token). Replaceable with tiktoken. */
function defaultTokenCounter(text) {
  return Math.ceil(text.length / 4);
}

export { defaultTokenCounter };