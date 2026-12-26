import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { useApp } from '../../context/AppContext';
import { ModuleHeader, Panel } from '../common/SharedUI';

const PIE_COLORS = ['#0B5FFF', '#06B6D4', '#EA580C', '#7C3AED', '#16A34A', '#D97706'];

export const AdvancedAnalyticsModule: React.FC = () => {
  const { data, theme, t } = useApp();
  const axisColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0D1829' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#CBD5E1',
    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
    fontSize: '12px',
    borderRadius: '8px',
  };

  const indicatorTypes = useMemo(() => {
    const map = new Map<string, number>();
    for (const i of data.indicators) map.set(i.type, (map.get(i.type) || 0) + 1);
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [data.indicators]);

  const paymentTypes = useMemo(() => {
    const map = new Map<string, number>();
    for (const p of data.paymentAnalyses) map.set(p.paymentType, (map.get(p.paymentType) || 0) + 1);
    return Array.from(map.entries()).map(([name, value]) => ({ name, value }));
  }, [data.paymentAnalyses]);

  const statusBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of data.cases) map.set(c.status, (map.get(c.status) || 0) + 1);
    return Array.from(map.entries()).map(([status, count]) => ({ status: status.replace(/_/g, ' '), count }));
  }, [data.cases]);

  const verifiedRate =
    data.cases.length > 0
      ? Math.round((data.cases.filter((c) => ['verified', 'rejected', 'benign'].includes(c.status)).length / data.cases.length) * 100)
      : 0;

  return (
    <div>
      <ModuleHeader title={t.nav.analytics} description={t.modules.analyticsDesc} />

      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
        <Panel className="p-4">
          <p className="text-xs text-slate-500">Verification Rate</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#0B5FFF] dark:text-[#06B6D4]">{verifiedRate}%</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500">Domain Scans</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{data.domainAnalyses.length}</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500">Payment Assessments</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{data.paymentAnalyses.length}</p>
        </Panel>
        <Panel className="p-4">
          <p className="text-xs text-slate-500">Evidence Records</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums">{data.evidence.length}</p>
        </Panel>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold mb-4">Indicator Types Distribution</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={indicatorTypes} dataKey="value" nameKey="name" outerRadius={86} label>
                  {indicatorTypes.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                </Pie>
                <Tooltip contentStyle={tooltipStyle} />
              </PieChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold mb-4">Investigation Status Breakdown</h2>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={statusBreakdown}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="status" tick={{ fill: axisColor, fontSize: 10 }} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" fill="#0B5FFF" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>

        <Panel className="p-5 lg:col-span-2">
          <h2 className="font-display text-sm font-semibold mb-4">Payment Channels Classified</h2>
          {paymentTypes.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Run classifications in Payment Intelligence to populate this breakdown.</p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={paymentTypes}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="name" tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="value" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
