import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { UserCheck } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel, RiskText, StatusText } from '../common/SharedUI';
import type { CaseStatus } from '../../types';

const RED_FLAG_OPTIONS = [
  'Phishing / lookalike domain verified',
  'Active UPI/payment collection confirmed',
  'Urgency / social-engineering pattern',
  'Impersonation of bank or official entity',
  'Suspicious redirect or untrusted TLS',
];

export const HumanVerificationModule: React.FC = () => {
  const { data, profile, selectedCaseId, setSelectedCaseId, refreshData, t, showToast } = useApp();
  const [decision, setDecision] = useState<'accepted' | 'rejected' | 'modified' | 'further_examination' | 'benign'>('accepted');
  const [newClassification, setNewClassification] = useState('');
  const [remarks, setRemarks] = useState('');
  const [confirmedFlags, setConfirmedFlags] = useState<string[]>([]);
  const [saving, setSaving] = useState(false);

  const canReview = profile && ['admin', 'senior_officer', 'reviewer'].includes(profile.role);
  const activeCaseId = selectedCaseId || data.cases[0]?.id || '';
  const activeCase = data.cases.find((c) => c.id === activeCaseId);

  const toggleFlag = (flag: string) => {
    setConfirmedFlags((prev) =>
      prev.includes(flag) ? prev.filter((f) => f !== flag) : [...prev, flag]
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activeCase || !canReview) return;
    setSaving(true);
    try {
      await addDoc(collection(db, 'verifications'), {
        caseId: activeCase.id,
        decision,
        previousClassification: activeCase.category,
        newClassification: newClassification.trim() || activeCase.category,
        remarks: remarks.trim().slice(0, 2900),
        confirmedRedFlags: confirmedFlags,
        reviewerUid: profile.uid,
        reviewerName: profile.displayName,
        reviewerRole: profile.role,
        createdAt: serverTimestamp(),
      });

      const statusMap: Record<typeof decision, CaseStatus> = {
        accepted: 'verified',
        rejected: 'rejected',
        modified: 'verified',
        further_examination: 'further_examination',
        benign: 'benign',
      };

      await updateDoc(doc(db, 'cases', activeCase.id), {
        status: statusMap[decision],
        updatedAt: serverTimestamp(),
      });

      await recordTimelineEvent(profile, activeCase.id, 'human_verified', `Reviewer Decision: ${decision.replace(/_/g, ' ')}`, remarks || 'Classification reviewed.');
      await recordAuditLog(profile, 'HUMAN_VERIFICATION_RECORDED', 'cases', activeCase.id, `Decision: ${decision}. Remarks: ${remarks.slice(0, 200)}`);
      setRemarks('');
      setConfirmedFlags([]);
      setNewClassification('');
      await refreshData();
      showToast('Human verification decision recorded.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save verification decision.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={`6. ${t.nav.verification}`}
        description={t.modules.verificationDesc}
        note={t.disclaimer.humanReviewNote}
      />

      {!canReview && (
        <Panel className="p-4 mb-6 border-amber-200 dark:border-amber-900 bg-amber-50/60 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-300">
          Your current role ({profile?.role}) has read-only access to the verification workspace. Submitting decisions requires Administrator, Senior Officer, or Reviewer permissions.
        </Panel>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 mb-6">
        <Panel className="p-5 xl:col-span-1">
          <h2 className="font-display text-sm font-semibold mb-3">Cases Queue ({data.cases.length})</h2>
          <div className="space-y-1.5 max-h-96 overflow-y-auto">
            {data.cases.length === 0 ? (
              <p className="text-xs text-slate-500 py-4">{t.table.noData}</p>
            ) : (
              data.cases.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setSelectedCaseId(c.id)}
                  className={`w-full text-left p-2.5 rounded-lg border transition-colors ${
                    c.id === activeCaseId
                      ? 'border-[#0B5FFF] bg-sky-50/60 dark:bg-sky-950/30'
                      : 'border-slate-200 dark:border-slate-800 hover:bg-slate-50 dark:hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono font-semibold">{c.caseCode}</span>
                    <RiskText level={c.riskLevel} score={c.riskScore} />
                  </div>
                  <p className="text-[11px] text-slate-600 dark:text-slate-400 truncate mt-0.5">{c.title}</p>
                  <div className="mt-1"><StatusText status={c.status} /></div>
                </button>
              ))
            )}
          </div>
        </Panel>

        <Panel className="p-5 xl:col-span-2">
          {!activeCase ? (
            <EmptyState title="Select a case" description="Choose an investigation case from the queue to inspect and verify." />
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="space-y-4">
              <div className="border-b border-slate-200 dark:border-slate-800 pb-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="font-display text-base font-semibold">{activeCase.caseCode} — {activeCase.title}</h2>
                  <RiskText level={activeCase.riskLevel} score={activeCase.riskScore} />
                </div>
                <p className="text-xs text-slate-600 dark:text-slate-400 mt-1">{activeCase.description}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Reviewer Decision</label>
                  <select
                    value={decision}
                    onChange={(e) => setDecision(e.target.value as typeof decision)}
                    disabled={!canReview}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
                  >
                    <option value="accepted">Accept Classification</option>
                    <option value="rejected">Reject Classification</option>
                    <option value="modified">Modify Classification</option>
                    <option value="further_examination">Requires Further Examination</option>
                    <option value="benign">Benign / False Positive</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Updated Classification (if modified)</label>
                  <input
                    value={newClassification}
                    onChange={(e) => setNewClassification(e.target.value)}
                    disabled={!canReview}
                    placeholder={activeCase.category}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
                  />
                </div>
              </div>

              <div>
                <p className="text-xs font-medium text-slate-700 dark:text-slate-300 mb-2">Confirm Individual Red Flags</p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {RED_FLAG_OPTIONS.map((flag) => (
                    <label key={flag} className="flex items-center gap-2 text-xs text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        disabled={!canReview}
                        checked={confirmedFlags.includes(flag)}
                        onChange={() => toggleFlag(flag)}
                        className="rounded border-slate-300"
                      />
                      <span>{flag}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Reviewer Remarks</label>
                <textarea
                  required
                  rows={3}
                  disabled={!canReview}
                  value={remarks}
                  onChange={(e) => setRemarks(e.target.value)}
                  placeholder="Document rationale, corroborating evidence, or follow-up requirements..."
                  className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
                />
              </div>

              <button
                type="submit"
                disabled={!canReview || saving}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
              >
                <UserCheck className="w-3.5 h-3.5" />
                {saving ? 'Recording...' : 'Record Verification Decision'}
              </button>
            </form>
          )}
        </Panel>
      </div>

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Verification History ({data.verifications.length})</h2>
        {data.verifications.length === 0 ? (
          <EmptyState title="No verification decisions recorded yet" description="Reviewer decisions will appear here with timestamps and remarks." />
        ) : (
          <div className="divide-y divide-slate-100 dark:divide-slate-800/70">
            {data.verifications.map((v) => {
              const c = data.cases.find((x) => x.id === v.caseId);
              return (
                <div key={v.id} className="py-3 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-mono font-semibold">{c?.caseCode || v.caseId}</span>
                      <span className="mx-2 text-slate-400">·</span>
                      <StatusText status={v.decision} />
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="text-slate-600 dark:text-slate-300">{v.reviewerName} ({v.reviewerRole})</span>
                    </div>
                    <span className="font-mono text-slate-500">{formatTimestamp(v.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-slate-700 dark:text-slate-300">{v.remarks}</p>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
};
