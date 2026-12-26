import React, { useMemo, useState } from 'react';
import { ZoomIn, ZoomOut } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { EmptyState, ModuleHeader, Panel } from '../common/SharedUI';

interface GraphNode {
  id: string;
  label: string;
  nodeType: string;
  x: number;
  y: number;
  color: string;
  details: string;
  linkedIds: string[];
}

interface GraphEdge {
  source: string;
  target: string;
}

const NODE_COLORS: Record<string, string> = {
  case: '#0B5FFF',
  domain: '#DC2626',
  url: '#EA580C',
  upi: '#7C3AED',
  payment_link: '#DB2777',
  phone: '#06B6D4',
  email: '#0D9488',
  ip: '#D97706',
  telegram: '#2563EB',
  whatsapp: '#16A34A',
  social: '#4F46E5',
};

export const ThreatGraphModule: React.FC = () => {
  const { data, t, theme } = useApp();
  const [zoom, setZoom] = useState(1);
  const [typeFilter, setTypeFilter] = useState('all');
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeList: GraphEdge[] = [];
    const width = 760;
    const height = 460;
    const cx = width / 2;
    const cy = height / 2;

    const cases = data.cases.slice(0, 12);
    cases.forEach((c, i) => {
      const angle = (i / Math.max(cases.length, 1)) * Math.PI * 2;
      const r = cases.length === 1 ? 0 : 105;
      nodeMap.set(`case:${c.id}`, {
        id: `case:${c.id}`,
        label: c.caseCode,
        nodeType: 'case',
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r,
        color: NODE_COLORS.case,
        details: `${c.title} · ${c.district} · ${c.riskScore}% (${c.riskLevel})`,
        linkedIds: [],
      });
    });

    const filteredInds = data.indicators
      .filter((ind) => (typeFilter === 'all' ? true : ind.type === typeFilter))
      .slice(0, 32);

    const uniqueInds = new Map<string, typeof filteredInds[number] & { cases: string[] }>();
    for (const ind of filteredInds) {
      const key = `${ind.type}:${ind.normalizedValue}`;
      const existing = uniqueInds.get(key);
      if (existing) {
        if (!existing.cases.includes(ind.caseId)) existing.cases.push(ind.caseId);
      } else {
        uniqueInds.set(key, { ...ind, cases: [ind.caseId] });
      }
    }

    const indArr = Array.from(uniqueInds.values());
    indArr.forEach((ind, i) => {
      const id = `ind:${ind.type}:${ind.normalizedValue}`;
      const angle = (i / Math.max(indArr.length, 1)) * Math.PI * 2 + 0.3;
      const r = ind.cases.length > 1 ? 155 : 205;
      nodeMap.set(id, {
        id,
        label: ind.value.length > 22 ? `${ind.value.slice(0, 20)}…` : ind.value,
        nodeType: ind.type,
        x: cx + Math.cos(angle) * r,
        y: cy + Math.sin(angle) * r * 0.85,
        color: NODE_COLORS[ind.type] || '#64748B',
        details: `${ind.type.toUpperCase()} · ${ind.value} · ${ind.riskScore}% (${ind.riskLevel}) · Linked to ${ind.cases.length} case(s)`,
        linkedIds: ind.cases.map((cid) => `case:${cid}`),
      });
      for (const cid of ind.cases) {
        const cKey = `case:${cid}`;
        if (nodeMap.has(cKey)) {
          edgeList.push({ source: cKey, target: id });
          nodeMap.get(cKey)!.linkedIds.push(id);
        }
      }
    });

    return { nodes: Array.from(nodeMap.values()), edges: edgeList };
  }, [data.cases, data.indicators, typeFilter]);

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) || null;

  return (
    <div>
      <ModuleHeader
        title={t.nav.graph}
        description={t.modules.graphDesc}
        action={
          <>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829]"
            >
              <option value="all">All Node Types</option>
              <option value="domain">Domains</option>
              <option value="url">URLs</option>
              <option value="upi">UPI IDs</option>
              <option value="payment_link">Payment Links</option>
              <option value="phone">Phones</option>
              <option value="ip">IP Addresses</option>
              <option value="email">Emails</option>
              <option value="telegram">Telegram</option>
            </select>
            <button type="button" onClick={() => setZoom((z) => Math.max(0.6, z - 0.15))} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Zoom out">
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <button type="button" onClick={() => setZoom((z) => Math.min(1.8, z + 0.15))} className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Zoom in">
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
          </>
        }
      />

      {nodes.length === 0 ? (
        <Panel><EmptyState title="No relationships to graph" description="Upload complaints or load sample data to visualise entity links across cases." /></Panel>
      ) : (
        <div className="grid grid-cols-1 xl:grid-cols-4 gap-4">
          <Panel className="p-4 xl:col-span-3 overflow-auto">
            <svg
              viewBox="0 0 760 460"
              className="w-full h-[460px] bg-slate-50 dark:bg-[#070E1B] rounded-lg"
            >
              <g transform={`translate(${380 * (1 - zoom)}, ${230 * (1 - zoom)}) scale(${zoom})`}>
                {edges.map((e, i) => {
                  const s = nodes.find((n) => n.id === e.source);
                  const tr = nodes.find((n) => n.id === e.target);
                  if (!s || !tr) return null;
                  const highlighted = selectedNodeId === s.id || selectedNodeId === tr.id;
                  return (
                    <line
                      key={i}
                      x1={s.x}
                      y1={s.y}
                      x2={tr.x}
                      y2={tr.y}
                      stroke={highlighted ? '#06B6D4' : theme === 'dark' ? '#334155' : '#CBD5E1'}
                      strokeWidth={highlighted ? 2.2 : 1.1}
                    />
                  );
                })}
                {nodes.map((n) => {
                  const active = selectedNodeId === n.id;
                  return (
                    <g key={n.id} className="cursor-pointer" onClick={() => setSelectedNodeId(n.id)}>
                      <circle
                        cx={n.x}
                        cy={n.y}
                        r={n.nodeType === 'case' ? 14 : 9}
                        fill={n.color}
                        stroke={active ? (theme === 'dark' ? '#FFFFFF' : '#0A1426') : 'transparent'}
                        strokeWidth={2.5}
                      />
                      <text
                        x={n.x}
                        y={n.y + (n.nodeType === 'case' ? 26 : 20)}
                        textAnchor="middle"
                        fill={theme === 'dark' ? '#CBD5E1' : '#334155'}
                        fontSize={9}
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {n.label}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>
          </Panel>

          <Panel className="p-5">
            <h2 className="font-display text-sm font-semibold mb-3">Selected Node Details</h2>
            {!selectedNode ? (
              <p className="text-xs text-slate-500">Click any node in the graph to inspect supporting records and cross-case links.</p>
            ) : (
              <div className="space-y-3 text-xs">
                <div>
                  <span className="font-mono uppercase text-[11px] font-semibold" style={{ color: selectedNode.color }}>
                    {selectedNode.nodeType}
                  </span>
                  <p className="font-mono font-semibold text-slate-900 dark:text-slate-100 mt-1 break-all">
                    {selectedNode.label}
                  </p>
                </div>
                <p className="text-slate-600 dark:text-slate-300 leading-relaxed break-words">
                  {selectedNode.details}
                </p>
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
                  <p className="text-slate-500 mb-1">Connected Entities ({selectedNode.linkedIds.length})</p>
                  <ul className="space-y-1 max-h-48 overflow-y-auto font-mono text-[11px]">
                    {selectedNode.linkedIds.map((lid) => {
                      const target = nodes.find((x) => x.id === lid);
                      return (
                        <li key={lid}>
                          <button type="button" onClick={() => setSelectedNodeId(lid)} className="text-[#0B5FFF] dark:text-[#06B6D4] hover:underline text-left">
                            {target?.label || lid}
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}
    </div>
  );
};
