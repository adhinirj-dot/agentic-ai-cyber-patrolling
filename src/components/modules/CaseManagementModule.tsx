import React, { useMemo, useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { Clock, Plus } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import { FRAUD_CATEGORIES, TAMIL_NADU_DISTRICTS } from '../../types';
import { EmptyState, ModuleHeader, Panel, RiskText, StatusText } from '../common/SharedUI';

export const CaseManagementModule: React.FC = () => {
  const { data, profile, selectedCaseId, setSelectedCaseId, refreshData, t, showToast } = useApp();
  const [creating, setCreating] = useState(false);
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState(FRAUD_CATEGORIES[0]);
  const [district, setDistrict] = useState(TAMIL_NADU_DISTRICTS[0]);
  const [description, setDescription] = useState('');

  const activeCaseId = selectedCaseId || data.cases[0]?.id || '';
  const activeCase = data.cases.find((c) => c.id === activeCaseId);

  const caseTimeline = useMemo(
    () => data.timelineEvents.filter((ev) => ev.caseId === activeCaseId),
    [data.timelineEvents, activeCaseId]
  );

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !title.trim()) return;
    setCreating(true);
    try {
      const code = `CP-TN-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const ref = await addDoc(collection(db, 'cases'), {
        caseCode: code,
        title: title.trim().slice(0, 230),
        category,
        district,
        riskLevel: 'medium',
        riskScore: 40,
        status: 'open',
        description: description.trim().slice(0, 3800),
        assignedToUid: profile.uid,
        assignedToName: profile.displayName,
        createdByUid: profile.uid,
        isSampleData: false,
        indicatorCount: 0,
        evidenceCount: 0,
        detectionDate: new Date().toISOString().slice(0, 10),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordTimelineEvent(profile, ref.id, 'case_created', 'Investigation Case Opened', title.trim());
      await recordAuditLog(profile, 'CASE_CREATED', 'cases', ref.id, `Created case ${code}.`);
      setTitle('');
      setDescription('');
      setSelectedCaseId(ref.id);
      await refreshData();
      showToast(`Case ${code} created.`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to create case.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div>
      <ModuleHeader title={t.nav.cases} description={t.modules.casesDesc} />

      <Panel className="p-5 mb-6">
        <h2 className="font-display text-sm font-semibold mb-3">Open New Case</h2>
        <form onSubmit={(e) => void handleCreate(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Case title..." className="md:col-span-4 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
          <select value={category} onChange={(e) => setCategory(e.target.value)} className="md:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]">
            {FRAUD_CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <select value={district} onChange={(e) => setDistrict(e.target.value)} className="md:col-span-3 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]">
            {TAMIL_NADU_DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
          </select>
          <button type="submit" disabled={creating} className="md:col-span-2 inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50">
            <Plus className="w-3.5 h-3.5" />
            Create
          </button>
          <textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} placeholder="Initial complaint summary..." className="md:col-span-12 px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
        </form>
      </Panel>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4">
        <Panel className="p-5 xl:col-span-2">
          <h2 className="font-display text-sm font-semibold mb-3">Investigation Cases ({data.cases.length})</h2>
          {data.cases.length === 0 ? (
            <EmptyState title="No cases recorded" description={t.table.noData} />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pr-3 font-medium">Case ID</th>
                    <th className="py-2 pr-3 font-medium">Title</th>
                    <th className="py-2 pr-3 font-medium">District</th>
                    <th className="py-2 pr-3 font-medium">Risk</th>
                    <th className="py-2 font-medium">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                  {data.cases.map((c) => (
                    <tr
                      key={c.id}
                      onClick={() => setSelectedCaseId(c.id)}
                      className={`cursor-pointer transition-colors ${
                        c.id === activeCaseId ? 'bg-sky-50/70 dark:bg-sky-950/30' : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                      }`}
                    >
                      <td className="py-2.5 pr-3 font-mono font-semibold whitespace-nowrap">
                        {c.caseCode}
                        {c.isSampleData && <span className="ml-1 text-[10px] text-amber-600">SAMPLE</span>}
                      </td>
                      <td className="py-2.5 pr-3 max-w-xs truncate">{c.title}</td>
                      <td className="py-2.5 pr-3">{c.district}</td>
                      <td className="py-2.5 pr-3"><RiskText level={c.riskLevel} score={c.riskScore} /></td>
                      <td className="py-2.5"><StatusText status={c.status} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </Panel>

        <Panel className="p-5">
          <div className="flex items-center gap-2 mb-3">
            <Clock className="w-4 h-4 text-[#0B5FFF] dark:text-[#06B6D4]" />
            <h2 className="font-display text-sm font-semibold">Case Timeline</h2>
          </div>
          {!activeCase ? (
            <p className="text-xs text-slate-500">Select a case to view chronological investigation events.</p>
          ) : (
            <div>
              <p className="text-xs font-mono font-semibold mb-3">{activeCase.caseCode}</p>
              {caseTimeline.length === 0 ? (
                <p className="text-xs text-slate-500">No timeline events recorded yet for this case.</p>
              ) : (
                <ol className="space-y-3 border-l border-slate-200 dark:border-slate-700 pl-4 ml-1">
                  {caseTimeline.map((ev) => (
                    <li key={ev.id} className="text-xs">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{ev.title}</p>
                      <p className="text-slate-600 dark:text-slate-400 mt-0.5">{ev.details}</p>
                      <p className="text-[11px] font-mono text-slate-400 mt-0.5">
                        {ev.actorName} · {formatTimestamp(ev.createdAt)}
                      </p>
                    </li>
                  ))}
                </ol>
              )}
            </div>
          )}
        </Panel>
      </div>
    </div>
  );
};
