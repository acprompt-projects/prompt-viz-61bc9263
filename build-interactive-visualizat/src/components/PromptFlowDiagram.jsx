import React, { useCallback, useMemo, useState } from 'react';
import ReactFlow, {
  Controls,
  Background,
  useNodesState,
  useEdgesState,
  MarkerType,
} from 'reactflow';
import 'reactflow/dist/style.css';
import { buildFlowData, SEGMENT_COLORS, highlightVariables } from './promptFlowUtils';

const TOKEN_SCALE_MAX = 500;

function SegmentNode({ data, selected }) {
  const [expanded, setExpanded] = useState(false);
  const colors = SEGMENT_COLORS[data.segmentType] || SEGMENT_COLORS.root;
  const tokenPct = Math.min((data.tokenCount / TOKEN_SCALE_MAX) * 100, 100);
  const truncated = data.text.length > 80 ? data.text.slice(0, 80) + '…' : data.text;
  const displayText = expanded ? highlightVariables(data.text, data.variables) : truncated;

  return (
    <div
      style={{
        background: colors.bg,
        border: `2px solid ${selected ? '#facc15' : colors.border}`,
        borderRadius: 10,
        minWidth: 220,
        maxWidth: 320,
        fontFamily: 'ui-monospace, monospace',
        fontSize: 12,
        color: colors.text,
        boxShadow: selected ? `0 0 20px ${colors.border}88` : '0 2px 8px rgba(0,0,0,0.4)',
        transition: 'box-shadow 0.2s, border-color 0.2s',
        overflow: 'hidden',
      }}
    >
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: 8,
          padding: '8px 12px',
          borderBottom: `1px solid ${colors.border}44`,
          background: `${colors.border}22`,
        }}
      >
        <span
          style={{
            background: colors.border,
            color: '#fff',
            borderRadius: 4,
            padding: '2px 6px',
            fontSize: 10,
            fontWeight: 700,
            textTransform: 'uppercase',
            letterSpacing: 0.5,
          }}
        >
          {data.segmentType}
        </span>
        <span style={{ flex: 1, fontWeight: 600, fontSize: 13 }}>{data.label}</span>
        {data.variableCount > 0 && (
          <span
            style={{
              background: SEGMENT_COLORS.variable.border,
              color: '#fff',
              borderRadius: 4,
              padding: '2px 6px',
              fontSize: 10,
              fontWeight: 700,
            }}
          >
            {data.variableCount} var{data.variableCount > 1 ? 's' : ''}
          </span>
        )}
      </div>

      <div style={{ padding: '8px 12px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 6 }}>
          <span style={{ fontSize: 10, opacity: 0.7 }}>Tokens</span>
          <span style={{ fontWeight: 700, color: colors.accent }}>{data.tokenCount}</span>
        </div>
        <div
          style={{
            height: 4,
            borderRadius: 2,
            background: `${colors.border}33`,
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              height: '100%',
              width: `${tokenPct}%`,
              background: `linear-gradient(90deg, ${colors.border}, ${colors.accent})`,
              borderRadius: 2,
              transition: 'width 0.4s ease',
            }}
          />
        </div>
      </div>

      {data.text && (
        <div style={{ padding: '0 12px 8px' }}>
          <div
            onClick={() => setExpanded(!expanded)}
            style={{
              cursor: 'pointer',
              fontSize: 11,
              lineHeight: 1.5,
              whiteSpace: expanded ? 'pre-wrap' : 'nowrap',
              overflow: expanded ? 'auto' : 'hidden',
              textOverflow: 'ellipsis',
              maxHeight: expanded ? 140 : 18,
              color: `${colors.text}cc`,
            }}
          >
            {displayText}
          </div>
          {data.variables.length > 0 && expanded && (
            <div style={{ marginTop: 6, display: 'flex', flexWrap: 'wrap', gap: 4 }}>
              {data.variables.map((v) => (
                <span
                  key={v}
                  style={{
                    background: `${SEGMENT_COLORS.variable.border}33`,
                    color: SEGMENT_COLORS.variable.accent,
                    border: `1px solid ${SEGMENT_COLORS.variable.border}`,
                    borderRadius: 3,
                    padding: '1px 5px',
                    fontSize: 10,
                  }}
                >
                  {v}
                </span>
              ))}
            </div>
          )}
        </div>
      )}

      {data.childCount > 0 && (
        <div
          style={{
            textAlign: 'center',
            padding: '4px',
            fontSize: 10,
            opacity: 0.6,
            borderTop: `1px solid ${colors.border}33`,
          }}
        >
          {data.childCount} child{data.childCount > 1 ? 'ren' : ''}
        </div>
      )}
    </div>
  );
}

const nodeTypes = { segmentNode: SegmentNode };

const defaultEdgeOptions = {
  type: 'smoothstep',
  markerEnd: { type: MarkerType.ArrowClosed, width: 14, height: 14 },
};

export default function PromptFlowDiagram({ promptStructure, width, height }) {
  const { nodes: initialNodes, edges: initialEdges } = useMemo(
    () => buildFlowData(promptStructure),
    [promptStructure]
  );

  const [nodes, setNodes, onNodesChange] = useNodesState(initialNodes);
  const [edges, setEdges, onEdgesChange] = useEdgesState(initialEdges);

  const onNodeClick = useCallback((event, node) => {
    setNodes((nds) =>
      nds.map((n) => ({
        ...n,
        style: n.id === node.id ? { opacity: 1 } : { opacity: 0.5 },
      }))
    );
    setEdges((eds) =>
      eds.map((e) => {
        const connected = e.source === node.id || e.target === node.id;
        return { ...e, style: { ...e.style, opacity: connected ? 1 : 0.2 } };
      })
    );
  }, [setNodes, setEdges]);

  const onPaneClick = useCallback(() => {
    setNodes((nds) => nds.map((n) => ({ ...n, style: { opacity: 1 } })));
    setEdges((eds) => eds.map((e) => ({ ...e, style: { ...e.style, opacity: 1 } })));
  }, [setNodes, setEdges]);

  return (
    <div style={{ width: width || '100%', height: height || 600, background: '#0a0a1a', borderRadius: 12, overflow: 'hidden' }}>
      <ReactFlow
        nodes={nodes}
        edges={edges}
        onNodesChange={onNodesChange}
        onEdgesChange={onEdgesChange}
        onNodeClick={onNodeClick}
        onPaneClick={onPaneClick}
        nodeTypes={nodeTypes}
        defaultEdgeOptions={defaultEdgeOptions}
        fitView
        fitViewOptions={{ padding: 0.3 }}
        minZoom={0.2}
        maxZoom={2}
        proOptions={{ hideAttribution: true }}
      >
        <Background color="#1e293b" gap={20} size={1} />
        <Controls
          style={{ background: '#1e1b4b', borderRadius: 8, border: '1px solid #6366f1' }}
        />
      </ReactFlow>
    </div>
  );
}