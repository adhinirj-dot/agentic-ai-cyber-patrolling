import React, { useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { Bot, CheckCircle2, FileDown, FileText, Save } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { apiRequest } from '../../lib/api';
import { exportNoticeDocx, exportNoticePdf } from '../../lib/exports';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog, recordTimelineEvent } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel, StatusText } from '../common/SharedUI';
import type { DraftNotice } from '../../types';

const DEFAULT_LEGAL_REF = 'Section 79(3)(b), Information Technology Act, 2000 (subject to legal review & applicability)';

export const DraftNoticesModule: React.FC = () => {
  const { data, profile, refreshData, t, showToast } = useApp();
  const [caseId, setCaseId] = useState(data.cases[0]?.id || '');
  const [recipientType, setRecipientType] = useState<'bank' | 'psp' | 'registrar' | 'telecom'>('bank');
  const [recipientName, setRecipientName] = useState('');
  const [legalReference, setLegalReference] = useState(DEFAULT_LEGAL_REF);
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const [saving, setSaving] = useState(false);
  const [draftingAi, setDraftingAi] = useState(false);

  const canApprove = profile && ['admin', 'senior_officer'].includes(profile.role);
  const activeCaseId = caseId || data.cases[0]?.id || '';
  const activeCase = data.cases.find((c) => c.id === activeCaseId);
  const caseIndicators = data.indicators.filter((i) => i.caseId === activeCaseId);

  const handleLoadTemplate = () => {
    const code = activeCase?.caseCode || 'CASE-REF';
    const indList = caseIndicators.slice(0, 10).map((i) => `- [${i.type.toUpperCase()}] ${i.value}`).join('\n') || '- [Add verified indicator]';
    setSubject(`DRAFT Notice — Preservation & Action Request (${code})`);
    setBody(
      `DRAFT — SUBJECT TO LEGAL REVIEW AND AUTHORISED HUMAN APPROVAL\n\nTo: Nodal Officer, ${recipientName || '[Recipient Organisation]'}\nCase Reference: ${code}\nLegal Reference: ${legalReference}\n\nDear Sir/Madam,\n\nPursuant to cybercrime complaint review, the following indicators have been logged for verification and preliminary preservation review:\n${indList}\n\nSummary:\n${activeCase?.description || '[Insert verified case summary]'}\n\nPlease confirm receipt and preserve relevant logs in accordance with applicable statutory procedures.\n\n[Authorised Signatory — Pending Approval]`
    );
  };

  const handleAiDraft = async () => {
    if (!activeCase) return;
    setDraftingAi(true);
    try {
      const res = await apiRequest<{ body: string }>('/api/ai/draft-notice', {
        method: 'POST',
        body: {
          recipientType,
          recipientName: recipientName || `${recipientType.toUpperCase()} Nodal Officer`,
          caseCode: activeCase.caseCode,
          legalReference,
          indicators: caseIndicators.slice(0, 20).map((i) => `${i.type}: ${i.value}`),
          summary: activeCase.description,
        },
      });
      setSubject(`DRAFT Notice — ${activeCase.caseCode} (${recipientType.toUpperCase()})`);
      setBody(res.body);
      showToast('AI draft generated. Review carefully before saving.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'AI drafting unavailable; use template button instead.', 'error');
    } finally {
      setDraftingAi(false);
    }
  };

  const handleSaveNotice = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !activeCase || !subject.trim() || !body.trim()) return;
    setSaving(true);
    try {
      const ref = await addDoc(collection(db, 'notices'), {
        caseId: activeCase.id,
        recipientType,
        recipientName: (recipientName || 'Nodal Officer').slice(0, 190),
        legalReference: legalReference.slice(0, 190),
        subject: subject.slice(0, 290),
        body: body.slice(0, 15500),
        verifiedIndicators: caseIndicators.slice(0, 40).map((i) => i.value),
        status: 'draft',
        createdByUid: profile.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      await recordTimelineEvent(profile, activeCase.id, 'notice_drafted', 'Draft Notice Prepared', `${recipientType.toUpperCase()} notice saved as draft.`);
      await recordAuditLog(profile, 'NOTICE_DRAFT_CREATED', 'notices', ref.id, `Draft ${recipientType} notice for ${activeCase.caseCode}.`);
      setSubject('');
      setBody('');
      await refreshData();
      showToast('Notice saved as DRAFT pending authorised approval.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to save draft notice.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleApprove = async (notice: DraftNotice) => {
    if (!profile || !canApprove) return;
    try {
      await updateDoc(doc(db, 'notices', notice.id), {
        status: 'approved',
        approvedByUid: profile.uid,
        approvedByName: profile.displayName,
        updatedAt: serverTimestamp(),
      });
      await recordAuditLog(profile, 'NOTICE_APPROVED', 'notices', notice.id, `Approved notice ${notice.subject}.`);
      await refreshData();
      showToast('Notice marked approved.', 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Approval failed.', 'error');
    }
  };

  return (
    <div>
      <ModuleHeader
        title={`7. ${t.nav.notices}`}
        description={t.modules.noticesDesc}
        note={t.disclaimer.noticeDraftNote}
      />

      <Panel className="p-5 mb-6">
        <form onSubmit={(e) => void handleSaveNotice(e)} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Case</label>
              <select value={activeCaseId} onChange={(e) => setCaseId(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]">
                {data.cases.length === 0 && <option value="">No cases</option>}
                {data.cases.map((c) => <option key={c.id} value={c.id}>{c.caseCode}</option>)}
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Recipient Type</label>
              <select value={recipientType} onChange={(e) => setRecipientType(e.target.value as typeof recipientType)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]">
                <option value="bank">Bank</option>
                <option value="psp">Payment Service Provider (PSP)</option>
                <option value="registrar">Domain Registrar</option>
                <option value="telecom">Telecom Operator</option>
              </select>
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Recipient Name</label>
              <input value={recipientName} onChange={(e) => setRecipientName(e.target.value)} placeholder="e.g. Nodal Officer, Bank / Registrar" className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
            </div>
            <div>
              <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Legal Reference</label>
              <input value={legalReference} onChange={(e) => setLegalReference(e.target.value)} className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]" />
            </div>
          </div>

          <input
            required
            value={subject}
            onChange={(e) => setSubject(e.target.value)}
            placeholder="Notice Subject..."
            className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
          />
          <textarea
            required
            rows={8}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            placeholder="Editable draft notice body..."
            className="w-full px-3 py-2 text-xs font-mono leading-relaxed rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
          />
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={handleLoadTemplate} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
              <FileText className="w-3.5 h-3.5" />
              Load Section 79(3)(b) Template
            </button>
            <button type="button" onClick={() => void handleAiDraft()} disabled={!activeCase || draftingAi} className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 disabled:opacity-50">
              <Bot className="w-3.5 h-3.5" />
              {draftingAi ? 'Drafting...' : 'Draft with AI'}
            </button>
            <button type="submit" disabled={!activeCase || saving} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50">
              <Save className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Save as Draft'}
            </button>
          </div>
        </form>
      </Panel>

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Saved Notices ({data.notices.length})</h2>
        {data.notices.length === 0 ? (
          <EmptyState title="No draft notices saved" description="Generate a template or AI draft above and save it for review." />
        ) : (
          <div className="space-y-3">
            {data.notices.map((n) => {
              const code = data.cases.find((c) => c.id === n.caseId)?.caseCode || n.caseId;
              return (
                <div key={n.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="font-semibold text-slate-900 dark:text-slate-100">{n.subject}</span>
                      <span className="mx-2 text-slate-400">·</span>
                      <span className="font-mono text-slate-500">{code}</span>
                      <span className="mx-2 text-slate-400">·</span>
                      <StatusText status={n.status} />
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{formatTimestamp(n.updatedAt)}</span>
                  </div>
                  <p className="mt-1 text-slate-500">{n.recipientType.toUpperCase()} — {n.recipientName} · {n.legalReference}</p>
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => exportNoticePdf(n, code)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <FileDown className="w-3.5 h-3.5" />
                      {t.exportPdf}
                    </button>
                    <button type="button" onClick={() => void exportNoticeDocx(n, code)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800">
                      <FileDown className="w-3.5 h-3.5" />
                      {t.exportDocx}
                    </button>
                    {n.status === 'draft' && canApprove && (
                      <button type="button" onClick={() => void handleApprove(n)} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-700">
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve Notice
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Panel>
    </div>
  );
};
