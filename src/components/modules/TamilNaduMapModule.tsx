import React, { useMemo, useState } from 'react';
import { useApp } from '../../context/AppContext';
import { TAMIL_NADU_SAMPLE_DISTRICTS, type TnDistrictSample } from '../../lib/sampleData';
import { FRAUD_CATEGORIES } from '../../types';
import { ModuleHeader, Panel } from '../common/SharedUI';

// Stylised outline polygon of Tamil Nadu (illustrative choropleth canvas)
const TN_OUTLINE_PATH =
  'M 342 54 L 368 62 L 372 110 L 352 152 L 356 210 L 358 278 L 320 318 L 308 386 L 288 430 L 250 478 L 210 518 L 166 544 L 154 510 L 164 468 L 178 418 L 162 368 L 122 318 L 96 266 L 106 212 L 158 176 L 188 128 L 236 86 L 296 76 Z';

export const TamilNaduMapModule: React.FC = () => {
  const { data, t, theme } = useApp();
  const [selectedDistrict, setSelectedDistrict] = useState<TnDistrictSample>(
    TAMIL_NADU_SAMPLE_DISTRICTS[0]
  );
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [regionFilter, setRegionFilter] = useState('all');

  const mergedDistricts = useMemo(() => {
    const liveCounts = new Map<string, number>();
    const liveHigh = new Map<string, number>();
    for (const c of data.cases) {
      liveCounts.set(c.district, (liveCounts.get(c.district) || 0) + 1);
      if (c.riskLevel === 'high' || c.riskLevel === 'critical') {
        liveHigh.set(c.district, (liveHigh.get(c.district) || 0) + 1);
      }
    }
    return TAMIL_NADU_SAMPLE_DISTRICTS.map((d) => ({
      ...d,
      liveCases: liveCounts.get(d.name) || 0,
      liveHigh: liveHigh.get(d.name) || 0,
    })).filter((d) => {
      if (regionFilter !== 'all' && d.region !== regionFilter) return false;
      if (categoryFilter !== 'all' && d.dominantCategory !== categoryFilter) return false;
      return true;
    });
  }, [data.cases, categoryFilter, regionFilter]);

  return (
    <div>
      <ModuleHeader
        title={t.nav.map}
        description={t.modules.mapDesc}
        note={t.disclaimer.sampleMapNote}
        action={
          <>
            <select
              value={regionFilter}
              onChange={(e) => setRegionFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829]"
            >
              <option value="all">All Regions</option>
              <option value="North">North</option>
              <option value="West">West</option>
              <option value="Central">Central</option>
              <option value="Delta">Delta</option>
              <option value="South">South</option>
            </select>
            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#0D1829]"
            >
              <option value="all">All Categories</option>
              {FRAUD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </>
        }
      />

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <Panel className="p-4 lg:col-span-2 flex flex-col items-center">
          <div className="w-full max-w-[460px]">
            <svg viewBox="0 0 460 580" className="w-full h-auto">
              <path
                d={TN_OUTLINE_PATH}
                fill={theme === 'dark' ? '#101F38' : '#EFF6FF'}
                stroke={theme === 'dark' ? '#1E3A5F' : '#93C5FD'}
                strokeWidth={2}
              />
              {mergedDistricts.map((d) => {
                const isSelected = selectedDistrict.name === d.name;
                const intensity =
                  d.highRisk >= 35
                    ? '#DC2626'
                    : d.highRisk >= 18
                      ? '#EA580C'
                      : d.highRisk >= 10
                        ? '#0B5FFF'
                        : '#06B6D4';
                return (
                  <g
                    key={d.name}
                    className="cursor-pointer"
                    onClick={() => setSelectedDistrict(d)}
                  >
                    <circle
                      cx={d.x}
                      cy={d.y}
                      r={d.r}
                      fill={intensity}
                      fillOpacity={isSelected ? 0.92 : 0.62}
                      stroke={isSelected ? (theme === 'dark' ? '#FFFFFF' : '#0A1426') : 'transparent'}
                      strokeWidth={isSelected ? 2.5 : 0}
                    />
                    {(d.r >= 15 || isSelected) && (
                      <text
                        x={d.x}
                        y={d.y - d.r - 4}
                        textAnchor="middle"
                        fill={theme === 'dark' ? '#E2E8F0' : '#0F172A'}
                        fontSize={10}
                        fontWeight={isSelected ? 700 : 500}
                      >
                        {d.name}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-[11px] text-slate-600 dark:text-slate-400">
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#DC2626]" />High Volume / Critical (Sample)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#EA580C]" />Elevated (Sample)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#0B5FFF]" />Moderate (Sample)</span>
            <span className="inline-flex items-center gap-1.5"><span className="w-2.5 h-2.5 rounded-full bg-[#06B6D4]" />Baseline (Sample)</span>
          </div>
        </Panel>

        <div className="space-y-4">
          <Panel className="p-5">
            <p className="text-[11px] font-medium text-amber-700 dark:text-amber-400 mb-1">
              {t.sampleDataLabel}
            </p>
            <h2 className="font-display text-lg font-semibold">{selectedDistrict.name}</h2>
            <p className="text-xs text-slate-500 mb-4">{selectedDistrict.region} Region · Tamil Nadu</p>

            <div className="grid grid-cols-2 gap-3 text-xs border-t border-slate-200 dark:border-slate-800 pt-4">
              <div>
                <p className="text-slate-500">Sample Indicators</p>
                <p className="font-mono text-xl font-semibold tabular-nums mt-0.5">
                  {selectedDistrict.complaints}
                </p>
              </div>
              <div>
                <p className="text-slate-500">High/Critical (Sample)</p>
                <p className="font-mono text-xl font-semibold text-rose-600 dark:text-rose-400 tabular-nums mt-0.5">
                  {selectedDistrict.highRisk}
                </p>
              </div>
              <div className="col-span-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <p className="text-slate-500">Dominant Category</p>
                <p className="font-medium mt-0.5">{selectedDistrict.dominantCategory}</p>
              </div>
              <div className="col-span-2">
                <p className="text-slate-500">Database Cases Linked</p>
                <p className="font-mono font-semibold tabular-nums mt-0.5">
                  {data.cases.filter((c) => c.district === selectedDistrict.name).length}
                </p>
              </div>
            </div>
          </Panel>

          <Panel className="p-5">
            <h3 className="font-display text-sm font-semibold mb-2">District Ranking ({mergedDistricts.length})</h3>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800/70">
              {[...mergedDistricts]
                .sort((a, b) => b.complaints - a.complaints)
                .map((d) => (
                  <button
                    key={d.name}
                    type="button"
                    onClick={() => setSelectedDistrict(d)}
                    className="w-full py-2 flex items-center justify-between text-xs hover:bg-slate-50 dark:hover:bg-slate-800/40 px-1 rounded"
                  >
                    <span>{d.name}</span>
                    <span className="font-mono tabular-nums text-slate-500">{d.complaints}</span>
                  </button>
                ))}
            </div>
          </Panel>
        </div>
      </div>
    </div>
  );
};
