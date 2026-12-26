import React, { useMemo, useState } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, Database, RefreshCw } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { seedSampleDataset } from '../../lib/sampleData';
import { EmptyState, ModuleHeader, Panel, RiskText, StatusText } from '../common/SharedUI';

const RISK_COLORS: Record<string, string> = {
  low: '#16A34A',
  medium: '#D97706',
  high: '#EA580C',
  critical: '#DC2626',
};

export const OverviewDashboard: React.FC = () => {
  const {
    data,
    dataLoading,
    refreshData,
    profile,
    theme,
    t,
    globalSearch,
    setActiveSection,
    setSelectedCaseId,
    showToast,
  } = useApp();
  const [seeding, setSeeding] = useState(false);

  const axisColor = theme === 'dark' ? '#94A3B8' : '#475569';
  const gridColor = theme === 'dark' ? '#1E293B' : '#E2E8F0';
  const tooltipStyle = {
    backgroundColor: theme === 'dark' ? '#0D1829' : '#FFFFFF',
    borderColor: theme === 'dark' ? '#334155' : '#CBD5E1',
    color: theme === 'dark' ? '#F1F5F9' : '#0F172A',
    fontSize: '12px',
    borderRadius: '8px',
  };

  const q = globalSearch.trim().toLowerCase();
  const filteredCases = useMemo(
    () =>
      data.cases.filter(
        (c) =>
          !q ||
          c.caseCode.toLowerCase().includes(q) ||
          c.title.toLowerCase().includes(q) ||
          c.category.toLowerCase().includes(q) ||
          c.district.toLowerCase().includes(q)
      ),
    [data.cases, q]
  );

  const kpis = useMemo(
    () => [
      { label: t.kpi.complaintsAnalysed, value: data.complaints.length, accent: 'text-[#0B5FFF] dark:text-[#06B6D4]' },
      { label: t.kpi.indicatorsExtracted, value: data.indicators.length, accent: 'text-slate-900 dark:text-white' },
      {
        label: t.kpi.highRiskIndicators,
        value: data.indicators.filter((i) => i.riskLevel === 'high' || i.riskLevel === 'critical').length,
        accent: 'text-orange-600 dark:text-orange-400',
      },
      {
        label: t.kpi.criticalCases,
        value: data.cases.filter((c) => c.riskLevel === 'critical').length,
        accent: 'text-rose-600 dark:text-rose-400',
      },
      {
        label: t.kpi.pendingVerification,
        value: data.cases.filter((c) => c.status === 'pending_verification' || c.status === 'under_review').length,
        accent: 'text-amber-600 dark:text-amber-400',
      },
      {
        label: t.kpi.activeInvestigations,
        value: data.cases.filter((c) => c.status !== 'closed' && c.status !== 'benign').length,
        accent: 'text-emerald-600 dark:text-emerald-400',
      },
    ],
    [data, t]
  );

  const trendData = useMemo(() => {
    const counts = new Map<string, number>();
    for (const c of data.cases) {
      const key = c.detectionDate || 'Unknown';
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return Array.from(counts.entries())
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, cases]) => ({ date, cases }));
  }, [data.cases]);

  const riskDistData = useMemo(
    () =>
      (['low', 'medium', 'high', 'critical'] as const).map((level) => ({
        level: level.charAt(0).toUpperCase() + level.slice(1),
        key: level,
        count: data.cases.filter((c) => c.riskLevel === level).length,
      })),
    [data.cases]
  );

  const categoryData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of data.cases) {
      map.set(c.category, (map.get(c.category) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([name, count]) => ({ name: name.length > 20 ? `${name.slice(0, 18)}…` : name, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [data.cases]);

  const districtData = useMemo(() => {
    const map = new Map<string, number>();
    for (const c of data.cases) {
      map.set(c.district, (map.get(c.district) || 0) + 1);
    }
    return Array.from(map.entries())
      .map(([district, count]) => ({ district, count }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 6);
  }, [data.cases]);

  const repeatedIndicators = useMemo(
    () => [...data.indicators].sort((a, b) => b.occurrences - a.occurrences).slice(0, 6),
    [data.indicators]
  );

  const pendingQueue = useMemo(
    () => data.cases.filter((c) => c.status === 'pending_verification' || c.status === 'under_review').slice(0, 5),
    [data.cases]
  );

  const handleLoadSample = async () => {
    if (!profile) return;
    setSeeding(true);
    try {
      const count = await seedSampleDataset(profile.uid, profile.displayName);
      showToast(`Loaded ${count} SAMPLE DATA cases for evaluation.`, 'success');
      await refreshData();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to load sample data.', 'error');
    } finally {
      setSeeding(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={t.dashboardTitle}
        description={t.disclaimer.humanReviewNote}
        note={data.cases.some((c) => c.isSampleData) ? `${t.sampleDataLabel}: Dataset includes illustrative sample records.` : undefined}
        action={
          <>
            {data.cases.length === 0 && (
              <button
                type="button"
                onClick={() => void handleLoadSample()}
                disabled={seeding}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-60 transition-colors"
              >
                <Database className="w-3.5 h-3.5" />
                {seeding ? 'Loading...' : t.loadSampleData}
              </button>
            )}
            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={dataLoading}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${dataLoading ? 'animate-spin' : ''}`} />
              {t.refresh}
            </button>
          </>
        }
      />

      {/* 6 KPI Metric Strip */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-4 mb-6">
        {kpis.map((k) => (
          <Panel key={k.label} className="p-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 leading-snug">{k.label}</p>
            <p className={`mt-2 font-mono text-2xl font-semibold tabular-nums ${k.accent}`}>
              {k.value}
            </p>
          </Panel>
        ))}
      </div>

      {/* Charts Row 1 */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mb-6">
        <Panel className="p-5 lg:col-span-2">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.sections.activityTrend}
          </h2>
          {trendData.length === 0 ? (
            <EmptyState
              title="No trend data yet"
              description="Upload complaint datasets in Indicator Extraction or load sample data to populate trend charts."
            />
          ) : (
            <div className="h-60">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData}>
                  <defs>
                    <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#0B5FFF" stopOpacity={0.28} />
                      <stop offset="95%" stopColor="#06B6D4" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="date" tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Area
                    type="monotone"
                    dataKey="cases"
                    stroke="#0B5FFF"
                    strokeWidth={2}
                    fill="url(#trendGrad)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.sections.riskDistribution}
          </h2>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={riskDistData}>
                <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                <XAxis dataKey="level" tick={{ fill: axisColor, fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="count" radius={[6, 6, 0, 0]}>
                  {riskDistData.map((entry) => (
                    <Cell key={entry.key} fill={RISK_COLORS[entry.key]} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>

      {/* Charts Row 2 */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 mb-6">
        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.sections.fraudCategories}
          </h2>
          {categoryData.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">{t.table.noData}</p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={categoryData} layout="vertical" margin={{ left: 20 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis type="number" allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={125} tick={{ fill: axisColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#0B5FFF" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-4">
            {t.sections.districtDistribution}
          </h2>
          {districtData.length === 0 ? (
            <p className="text-xs text-slate-500 py-10 text-center">{t.table.noData}</p>
          ) : (
            <div className="h-56">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={districtData}>
                  <CartesianGrid strokeDasharray="3 3" stroke={gridColor} />
                  <XAxis dataKey="district" tick={{ fill: axisColor, fontSize: 11 }} />
                  <YAxis allowDecimals={false} tick={{ fill: axisColor, fontSize: 11 }} />
                  <Tooltip contentStyle={tooltipStyle} />
                  <Bar dataKey="count" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </Panel>
      </div>

      {/* Activity Table & Side Intelligence Panels */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel className="p-5 xl:col-span-2 overflow-hidden">
          <div className="flex items-center justify-between mb-4">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
              {t.sections.recentActivities}
            </h2>
            <button
              type="button"
              onClick={() => setActiveSection('cases')}
              className="inline-flex items-center gap-1 text-xs font-medium text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
            >
              {t.nav.cases}
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>
          {filteredCases.length === 0 ? (
            <EmptyState
              title="No investigation cases yet"
              description="Upload a complaint CSV/XLSX dataset or load the clearly labelled sample dataset to begin."
              action={
                <button
                  type="button"
                  onClick={() => setActiveSection('indicators')}
                  className="px-4 py-2 text-xs font-medium rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1]"
                >
                  {t.nav.indicators}
                </button>
              }
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">{t.table.caseId}</th>
                    <th className="py-2.5 pr-3 font-medium">{t.table.category}</th>
                    <th className="py-2.5 pr-3 font-medium">{t.table.riskLevel}</th>
                    <th className="py-2.5 pr-3 font-medium">{t.table.detectionDate}</th>
                    <th className="py-2.5 pr-3 font-medium">{t.table.status}</th>
                    <th className="py-2.5 font-medium">{t.table.analyst}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {filteredCases.slice(0, 8).map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => {
                        setSelectedCaseId(c.id);
                        setActiveSection('cases');
                      }}
                      className="cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-2.5 pr-3 font-mono font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">
                        {c.caseCode}
                        {c.isSampleData && (
                          <span className="ml-1.5 text-[10px] text-amber-600 dark:text-amber-400">
                            SAMPLE
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{c.category}</td>
                      <td className="py-2.5 pr-3">
                        <RiskText level={c.riskLevel} score={c.riskScore} />
                      </td>
                      <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-500 dark:text-slate-400 whitespace-nowrap">
                        {c.detectionDate}
                      </td>
                      <td className="py-2.5 pr-3">
                        <StatusText status={c.status} />
                      </td>
                      <td className="py-2.5 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                        {c.assignedToName || 'Unassigned'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100 mb-3">
              {t.sections.repeatedIndicators}
            </h2>
            {repeatedIndicators.length === 0 ? (
              <p className="text-xs text-slate-500">{t.table.noData}</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {repeatedIndicators.map((ind) => (
                  <div key={ind.id} className="py-2 flex items-center justify-between gap-2 text-xs">
                    <div className="min-w-0">
                      <p className="font-mono text-slate-800 dark:text-slate-200 truncate">
                        {ind.value}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {ind.type} · <RiskText level={ind.riskLevel} />
                      </p>
                    </div>
                    <span className="font-mono text-xs tabular-nums text-slate-600 dark:text-slate-300 shrink-0">
                      {ind.occurrences}×
                    </span>
                  </div>
                ))}
              </div>
            )}
          </Panel>

          <Panel className="p-5">
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-sm font-semibold text-slate-900 dark:text-slate-100">
                {t.sections.pendingQueue}
              </h2>
              <button
                type="button"
                onClick={() => setActiveSection('verification')}
                className="text-xs text-[#0B5FFF] dark:text-[#06B6D4] hover:underline"
              >
                {t.nav.verification}
              </button>
            </div>
            {pendingQueue.length === 0 ? (
              <p className="text-xs text-slate-500">All cases verified or none queued.</p>
            ) : (
              <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {pendingQueue.map((c) => (
                  <button
                    key={c.id}
                    type="button"
                    onClick={() => {
                      setSelectedCaseId(c.id);
                      setActiveSection('verification');
                    }}
                    className="w-full text-left py-2 hover:bg-slate-50 dark:hover:bg-slate-800/40 rounded px-1 -mx-1 transition-colors"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
                        {c.caseCode}
                      </span>
                      <RiskText level={c.riskLevel} score={c.riskScore} />
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                      {c.title}
                    </p>
                  </button>
                ))}
              </div>
            )}
          </Panel>
        </div>
      </div>
    </div>
  );
};
