import React, { useState } from 'react';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { CreditCard } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { classifyPaymentIndicator } from '../../lib/extraction';
import { db, formatTimestamp } from '../../lib/firebase';
import { recordAuditLog } from '../../lib/audit';
import { EmptyState, ModuleHeader, Panel, RiskText } from '../common/SharedUI';

export const PaymentIntelligenceModule: React.FC = () => {
  const { data, profile, refreshData, t, showToast } = useApp();
  const [indicatorValue, setIndicatorValue] = useState('');
  const [caseId, setCaseId] = useState('');
  const [saving, setSaving] = useState(false);

  const handleClassify = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile || !indicatorValue.trim()) return;
    setSaving(true);
    try {
      const result = classifyPaymentIndicator(indicatorValue);
      await addDoc(collection(db, 'paymentAnalyses'), {
        ...(caseId ? { caseId } : {}),
        indicatorValue: indicatorValue.trim().slice(0, 480),
        paymentType: result.paymentType,
        provider: result.provider,
        riskScore: result.riskScore,
        riskLevel: result.riskLevel,
        redFlags: result.redFlags.slice(0, 15),
        explanation: result.explanation,
        createdByUid: profile.uid,
        createdAt: serverTimestamp(),
      });
      await recordAuditLog(profile, 'PAYMENT_INDICATOR_CLASSIFIED', 'paymentAnalyses', indicatorValue.slice(0, 80), `${result.paymentType} (${result.riskScore}% ${result.riskLevel}).`);
      setIndicatorValue('');
      await refreshData();
      showToast(`Classified as ${result.paymentType} (${result.riskScore}% ${result.riskLevel}).`, 'success');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Unable to save payment analysis.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <ModuleHeader
        title={`4. ${t.nav.payments}`}
        description={t.modules.paymentsDesc}
        note="Passive classification only. Never initiate payments or enter financial credentials."
      />

      <Panel className="p-5 mb-6">
        <form onSubmit={(e) => void handleClassify(e)} className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-6">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">
              Payment Indicator (UPI ID, QR URI, Link, Crypto Wallet, IMPS/NEFT/RTGS, Gift Card)
            </label>
            <input
              type="text"
              required
              value={indicatorValue}
              onChange={(e) => setIndicatorValue(e.target.value)}
              placeholder="e.g. kycverify.helpdesk@ybl, https://rzp.io/l/..., 0x..., gift card"
              className="w-full px-3 py-2 text-xs font-mono rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            />
          </div>
          <div className="md:col-span-4">
            <label className="block text-xs text-slate-600 dark:text-slate-400 mb-1">Link to Case (optional)</label>
            <select
              value={caseId}
              onChange={(e) => setCaseId(e.target.value)}
              className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-[#070E1B]"
            >
              <option value="">None</option>
              {data.cases.map((c) => (
                <option key={c.id} value={c.id}>{c.caseCode}</option>
              ))}
            </select>
          </div>
          <div className="md:col-span-2">
            <button
              type="submit"
              disabled={saving}
              className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-[#0B5FFF] text-white hover:bg-[#094ED1] disabled:opacity-50"
            >
              <CreditCard className="w-3.5 h-3.5" />
              {saving ? 'Saving...' : 'Classify'}
            </button>
          </div>
        </form>
      </Panel>

      <Panel className="p-5">
        <h2 className="font-display text-sm font-semibold mb-3">Payment Risk Assessments ({data.paymentAnalyses.length})</h2>
        {data.paymentAnalyses.length === 0 ? (
          <EmptyState title="No payment indicators assessed" description="Submit a UPI ID, payment link, crypto address, or bank rail reference above." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                  <th className="py-2 pr-3 font-medium">Payment Type</th>
                  <th className="py-2 pr-3 font-medium">Indicator</th>
                  <th className="py-2 pr-3 font-medium">Provider</th>
                  <th className="py-2 pr-3 font-medium">Risk</th>
                  <th className="py-2 pr-3 font-medium">Key Red Flag</th>
                  <th className="py-2 font-medium">Assessed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800/70">
                {data.paymentAnalyses.map((p) => (
                  <tr key={p.id}>
                    <td className="py-2.5 pr-3 font-medium whitespace-nowrap">{p.paymentType}</td>
                    <td className="py-2.5 pr-3 font-mono break-all max-w-xs">{p.indicatorValue}</td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-300">{p.provider || '—'}</td>
                    <td className="py-2.5 pr-3"><RiskText level={p.riskLevel} score={p.riskScore} /></td>
                    <td className="py-2.5 pr-3 text-slate-600 dark:text-slate-400">{p.redFlags[0] || '—'}</td>
                    <td className="py-2.5 font-mono text-slate-500 whitespace-nowrap">{formatTimestamp(p.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Panel>
    </div>
  );
};
