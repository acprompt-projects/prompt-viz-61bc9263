===
export type SegmentType = "text" | "variable" | "conditional" | "loop";

export interface TextSegment {
  type: "text";
  content: string;
  tokenCount: number;
  range: { start: number; end: number };
}

export interface VariableSegment {
  type: "variable";
  name: string;
  format?: string;
  fallback?: string;
  tokenCount: number;
  range: { start: number; end: number };
}

export interface ConditionalSegment {
  type: "conditional";
  condition: string;
  ifSegments: PromptSegment[];
  elseSegments: PromptSegment[];
  tokenCount: number;
  range: { start: number; end: number };
}

export interface LoopSegment {
  type: "loop";
  variable: string;
  iterator: string;
  bodySegments: PromptSegment[];
  tokenCount: number;
  range: { start: number; end: number };
}

export type PromptSegment = TextSegment | VariableSegment | ConditionalSegment | LoopSegment;

export interface PromptAST {
  raw: string;
  segments: PromptSegment[];
  variables: string[];
  totalTokens: number;
  metadata: {
    parsedAt: string;
    delimiterStyle: string;
    segmentCount: number;
  };
}

export interface TokenBreakdown {
  totalTokens: number;
  textTokens: number;
  variableTokens: number;
  conditionalTokens: number;
  loopTokens: number;
  bySegment: { type: SegmentType; tokens: number; label: string }[];
}

export interface ParseOptions {
  openDelimiter: string;
  closeDelimiter: string;
  conditionalOpen: string;
  conditionalClose: string;
  loopOpen: string;
  loopClose: string;
}

const DEFAULT_OPTIONS: ParseOptions = {
  openDelimiter: "{{",
  closeDelimiter: "}}",
  conditionalOpen: "{{#if",
  conditionalClose: "{{/if}}",
  loopOpen: "{{#each",
  loopClose: "{{/each}}",
};

function estimateTokens(text: string): number {
  if (!text) return 0;
  return Math.max(1, Math.round(text.trim().split(/\s+/).reduce((sum, word) => {
    if (/^[a-zA-Z]+$/.test(word)) return sum + 1;
    if (/^\d+$/.test(word)) return sum + 1;
    return sum + Math.ceil(word.length / 3);
  }, 0)));
}

export function parsePrompt(template: string, options: Partial<ParseOptions> = {}): PromptAST {
  const opts = { ...DEFAULT_OPTIONS, ...options };
  const { openDelimiter: od, closeDelimiter: cd } = opts;
  const variables: string[] = [];
  const segments: PromptSegment[] = [];
  let pos = 0;

  function parseSegments(endMarker?: string): PromptSegment[] {
    const result: PromptSegment[] = [];
    while (pos < template.length) {
      if (endMarker && template.startsWith(endMarker, pos)) {
        pos += endMarker.length;
        return result;
      }
      if (template.startsWith(opts.conditionalOpen, pos)) {
        result.push(parseConditional());
      } else if (template.startsWith(opts.loopOpen, pos)) {
        result.push(parseLoop());
      } else if (template.startsWith(od, pos)) {
        result.push(parseVariable());
      } else {
        result.push(parseText(endMarker));
      }
    }
    return result;
  }

  function parseText(stopAt?: string): TextSegment {
    const start = pos;
    while (pos < template.length) {
      if (stopAt && template.startsWith(stopAt, pos)) break;
      if (template.startsWith(od, pos)) break;
      pos++;
    }
    const content = template.slice(start, pos);
    return { type: "text", content, tokenCount: estimateTokens(content), range: { start, end: pos } };
  }

  function parseVariable(): VariableSegment {
    const start = pos;
    pos += od.length;
    const contentStart = pos;
    while (pos < template.length && !template.startsWith(cd, pos)) pos++;
    const raw = template.slice(contentStart, pos).trim();
    pos += cd.length;
    let name = raw, format: string | undefined, fallback: string | undefined;
    const pipeIdx = raw.indexOf("|");
    if (pipeIdx !== -1) { name = raw.slice(0, pipeIdx).trim(); format = raw.slice(pipeIdx + 1).trim(); }
    const defaultIdx = name.indexOf("=");
    if (defaultIdx !== -1) { fallback = name.slice(defaultIdx + 1).trim(); name = name.slice(0, defaultIdx).trim(); }
    if (!variables.includes(name)) variables.push(name);
    const tokenCount = estimateTokens(`{${name}}`);
    return { type: "variable", name, format, fallback, tokenCount, range: { start, end: pos } };
  }

  function parseConditional(): ConditionalSegment {
    const start = pos;
    const condMatch = template.slice(pos).match(new RegExp(`^${escapeRegex(opts.conditionalOpen)}\\s+([\\s\\S]+?)${escapeRegex(cd)}`));
    const condition = condMatch ? condMatch[1].trim() : "unknown";
    pos += condMatch ? condMatch[0].length : opts.conditionalOpen.length;
    const ifSegments = parseSegments(opts.conditionalClose);
    const elseIdx = template.indexOf("{{else}}", start);
    let elseSegments: PromptSegment[] = [];
    if (elseIdx !== -1 && elseIdx < pos) {
      const saved = pos; pos = elseIdx + "{{else}}".length;
      elseSegments = parseSegments(opts.conditionalClose);
    }
    const total = ifSegments.reduce((s, x) => s + x.tokenCount, 0) + elseSegments.reduce((s, x) => s + x.tokenCount, 0);
    return { type: "conditional", condition, ifSegments, elseSegments, tokenCount: total, range: { start, end: pos } };
  }

  function parseLoop(): LoopSegment {
    const start = pos;
    const loopMatch = template.slice(pos).match(new RegExp(`^${escapeRegex(opts.loopOpen)}\\s+(\\w+)\\s+in\\s+(\\w+)\\s*${escapeRegex(cd)}`));
    const variable = loopMatch ? loopMatch[1] : "item";
    const iterator = loopMatch ? loopMatch[2] : "items";
    pos += loopMatch ? loopMatch[0].length : opts.loopOpen.length;
    const bodySegments = parseSegments(opts.loopClose);
    const total = bodySegments.reduce((s, x) => s + x.tokenCount, 0);
    return { type: "loop", variable, iterator, bodySegments, tokenCount: total, range: { start, end: pos } };
  }

  function escapeRegex(s: string): string { return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }

  const allSegments = parseSegments();
  const totalTokens = allSegments.reduce((s, x) => s + x.tokenCount, 0);
  return {
    raw: template,
    segments: allSegments,
    variables,
    totalTokens,
    metadata: { parsedAt: new Date().toISOString(), delimiterStyle: `${od} ${cd}`, segmentCount: allSegments.length },
  };
}

export function getTokenBreakdown(ast: PromptAST): TokenBreakdown {
  let textTokens = 0, variableTokens = 0, conditionalTokens = 0, loopTokens = 0;
  const bySegment: TokenBreakdown["bySegment"] = [];

  function walk(segments: PromptSegment[]) {
    for (const seg of segments) {
      if (seg.type === "text") { textTokens += seg.tokenCount; bySegment.push({ type: "text", tokens: seg.tokenCount, label: seg.content.slice(0, 30) }); }
      else if (seg.type === "variable") { variableTokens += seg.tokenCount; bySegment.push({ type: "variable", tokens: seg.tokenCount, label: seg.name }); }
      else if (seg.type === "conditional") { conditionalTokens += seg.tokenCount; bySegment.push({ type: "conditional", tokens: seg.tokenCount, label: `if ${seg.condition}` }); walk(seg.ifSegments); walk(seg.elseSegments); }
      else if (seg.type === "loop") { loopTokens += seg.tokenCount; bySegment.push({ type: "loop", tokens: seg.tokenCount, label: `${seg.variable} in ${seg.iterator}` }); walk(seg.bodySegments); }
    }
  }

  walk(ast.segments);
  return { totalTokens: ast.totalTokens, textTokens, variableTokens, conditionalTokens, loopTokens, bySegment };
}

export function resolvePrompt(ast: PromptAST, values: Record<string, string>): string {
  function render(segments: PromptSegment[]): string {
    return segments.map(seg => {
      if (seg.type === "text") return seg.content;
      if (seg.type === "variable") return values[seg.name] ?? seg.fallback ?? `{{${seg.name}}}`;
      if (seg.type === "conditional") {
        const condVal = values[seg.condition];
        return condVal ? render(seg.ifSegments) : render(seg.elseSegments);
      }
      if (seg.type === "loop") {
        const arr = values[seg.iterator]?.split(",").map(s => s.trim()) ?? [];
        return arr.map(item => render(seg.bodySegments).replace(new RegExp(`\\{\\{${seg.variable}\\}\\}`, "g"), item)).join("");
      }
      return "";
    }).join("");
  }
  return render(ast.segments);
}
===