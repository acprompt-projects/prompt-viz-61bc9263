const SEGMENT_COLORS = {
  system: { bg: '#1e1b4b', border: '#6366f1', text: '#c7d2fe', accent: '#818cf8' },
  user: { bg: '#042f2e', border: '#2dd4bf', text: '#ccfbf1', accent: '#5eead4' },
  assistant: { bg: '#3b0764', border: '#a855f7', text: '#e9d5ff', accent: '#c084fc' },
  variable: { bg: '#431407', border: '#f97316', text: '#fed7aa', accent: '#fb923c' },
  root: { bg: '#0f172a', border: '#64748b', text: '#e2e8f0', accent: '#94a3b8' },
};

export { SEGMENT_COLORS };

export function buildFlowData(promptStructure) {
  const nodes = [];
  const edges = [];

  const rootNode = {
    id: 'root',
    type: 'segmentNode',
    position: { x: 0, y: 0 },
    data: {
      label: promptStructure.name || 'Prompt',
      segmentType: 'root',
      tokenCount: promptStructure.totalTokens || 0,
      variableCount: 0,
      text: '',
      variables: [],
      childCount: (promptStructure.segments || []).length,
    },
  };
  nodes.push(rootNode);

  const segments = promptStructure.segments || [];
  const nodeWidth = 280;
  const verticalGap = 160;
  const horizontalGap = 40;

  segments.forEach((segment, idx) => {
    const nodeId = segment.id || `seg-${idx}`;
    const x = idx * (nodeWidth + horizontalGap);
    const y = verticalGap;

    const variables = extractVariables(segment.text);
    const tokenCount = segment.tokens || estimateTokens(segment.text);

    nodes.push({
      id: nodeId,
      type: 'segmentNode',
      position: { x, y },
      data: {
        label: segment.type || 'segment',
        segmentType: segment.type || 'user',
        tokenCount,
        variableCount: variables.length,
        text: segment.text || '',
        variables,
        childCount: 0,
      },
    });

    edges.push({
      id: `root-${nodeId}`,
      source: 'root',
      target: nodeId,
      type: 'smoothstep',
      animated: true,
      style: { stroke: SEGMENT_COLORS[segment.type]?.accent || '#64748b', strokeWidth: 2 },
    });

    if (segment.children && segment.children.length > 0) {
      segment.children.forEach((child, childIdx) => {
        const childId = child.id || `${nodeId}-child-${childIdx}`;
        const childVars = extractVariables(child.text);
        const childTokens = child.tokens || estimateTokens(child.text);

        nodes.push({
          id: childId,
          type: 'segmentNode',
          position: { x: x + childIdx * (nodeWidth + horizontalGap), y: verticalGap * 2 },
          data: {
            label: child.type || 'child',
            segmentType: child.type || 'user',
            tokenCount: childTokens,
            variableCount: childVars.length,
            text: child.text || '',
            variables: childVars,
            childCount: 0,
          },
        });

        edges.push({
          id: `${nodeId}-${childId}`,
          source: nodeId,
          target: childId,
          type: 'smoothstep',
          animated: false,
          style: { stroke: SEGMENT_COLORS[child.type]?.accent || '#64748b', strokeWidth: 1.5 },
        });
      });
    }
  });

  return { nodes, edges };
}

function extractVariables(text) {
  if (!text) return [];
  const regex = /\{\{(\w+)\}\}|\{(\w+)\}/g;
  const vars = [];
  let match;
  while ((match = regex.exec(text)) !== null) {
    vars.push(match[1] || match[2]);
  }
  return [...new Set(vars)];
}

function estimateTokens(text) {
  if (!text) return 0;
  return Math.ceil(text.split(/\s+/).length * 1.3);
}

export function highlightVariables(text, variables) {
  if (!text || !variables || variables.length === 0) return text;
  let result = text;
  variables.forEach((v) => {
    const pattern = new RegExp(`\\{\\{${v}\\}\\}|\\{${v}\\}`, 'g');
    result = result.replace(pattern, `⟨${v}⟩`);
  });
  return result;
}